import clsx from "clsx";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  CheckCircle2,
  Clock,
  Package,
  Phone,
  PackageCheck,
  StickyNote,
  XCircle,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Field,
  Money,
  ProductThumb,
  Select,
  StatusBadge,
  Steps,
  Textarea,
  useToast,
} from "@/components/ui";
import { date, time } from "@/lib/format";
import { DELIVERY_STATUS, lineLabel, productOf } from "@/mocks/data";
import { minutesSince, useOrder, useOrdersMeta } from "@/modules/orders/store";
import { POLICY, codAmount, orderCustomer } from "@/modules/orders/mocks";
import {
  completeDeliveryApi,
  failDeliveryApi,
  startDeliveryApi,
} from "../store";
import {
  BottomSheet,
  MobileTopBar,
  PhotoProof,
  StickyCta,
} from "../components/MobileBits";

const STEP = { assigned: 0, picked: 1, delivering: 1, delivered: 3, failed: 2 };
// [Sửa nhanh] Thêm/bớt lý do cho shipper chọn khi báo không giao được: chỉ cần thêm/xóa 1 dòng chuỗi ở 2 mảng dưới.
//            FAIL = giao hụt (còn giao lại); REFUSE = khách từ chối (đơn hoàn về). Không cần đụng backend.
const FAIL_REASONS = [
  "Khách vắng nhà, không nghe máy",
  "Sai địa chỉ / không tìm thấy",
  "Khách hẹn giao lại giờ khác",
  "Xe hỏng / sự cố trên đường",
  "Hàng hư hỏng khi vận chuyển",
];
const REFUSE_REASONS = [
  "Khách không còn nhu cầu",
  "Khách chê chất lượng / màu thịt",
  "Sai sản phẩm / thiếu hàng",
  "Khách không đồng ý số tiền",
];

function formatLineLabel(line) {
  if (line.productName) {
    return [
      line.productName,
      line.optionLabel,
      line.prep,
      line.deal && `Giá tốt −${line.deal.pct}%`,
    ]
      .filter(Boolean)
      .join(" · ");
  }
  return lineLabel(line);
}

export default function ShipperOrderPage() {
  const { id } = useParams();
  const order = useOrder(id);
  const ordersMeta = useOrdersMeta();
  const navigate = useNavigate();
  const toast = useToast();
  const [sheet, setSheet] = useState(null); // 'success' | 'fail'

  if (!order)
    return (
      <>
        <MobileTopBar
          title={ordersMeta.loading ? "Đang tải đơn..." : "Không tìm thấy đơn"}
          back="/shipper"
        />
        <EmptyState
          title={
            ordersMeta.loading
              ? "Đang tải thông tin đơn hàng..."
              : `Không có đơn ${id}`
          }
          action={
            !ordersMeta.loading && (
              <Button variant="secondary" onClick={() => navigate("/shipper")}>
                Về danh sách
              </Button>
            )
          }
        />
      </>
    );

  const c = orderCustomer(order);
  const cod = codAmount(order);
  const step = STEP[order.delivery] ?? 0;
  const lines = order.lines.filter((l) => !l.removed);
  const mins =
    order.delivery === "delivering"
      ? minutesSince(order.pickedAt ?? order.startedAt)
      : null;

  const start = async () => {
    try {
      await startDeliveryApi(order.id);
      toast("Đã nhận hàng và bắt đầu giao");
    } catch (err) {
      toast(err.message, "danger");
    }
  };

  return (
    <>
      <MobileTopBar
        title={order.id}
        subtitle={[order.date ? date(order.date).slice(0, 5) : null, order.slot]
          .filter(Boolean)
          .join(" · ")}
        back="/shipper"
        right={<StatusBadge map={DELIVERY_STATUS} value={order.delivery} />}
      />

      <div className="p-4 space-y-3">
        <div className="rounded-xl bg-surface border border-line p-4">
          <Steps
            steps={["Nhận hàng", "Đang giao", "Hoàn tất"]}
            current={Math.min(step, 3)}
            className="justify-between"
          />
          {mins != null && (
            <p
              className={clsx(
                "text-xs mt-3 inline-flex items-center gap-1",
                mins >= POLICY.freshDeliveryMaxMin
                  ? "text-danger font-medium"
                  : mins >= 45
                    ? "text-warning"
                    : "text-ink-muted",
              )}
            >
              <Clock className="size-3.5" /> Đã {mins} phút từ lúc lấy hàng ·
              hàng tươi tối đa {POLICY.freshDeliveryMaxMin} phút
            </p>
          )}
        </div>

        {order.delivery === "failed" && (
          <Alert
            tone="danger"
            title={
              order.status === "returned"
                ? "Khách từ chối nhận"
                : "Giao thất bại"
            }
          >
            {order.failReason} — mang hàng về tủ mát cửa hàng, điều phối sẽ phân
            công giao lại.
          </Alert>
        )}
        {order.delivery === "delivered" && (
          <Alert
            tone="fresh"
            title={`Giao thành công lúc ${time(order.deliveredAt)}`}
          >
            {order.codCollected
              ? `Đã thu COD ${cod.toLocaleString("vi-VN")} ₫`
              : order.codMethod === "transfer"
                ? "Khách đã chuyển khoản"
                : "Không thu tiền"}
            {order.proof ? " · có ảnh bằng chứng" : ""}
          </Alert>
        )}

        {/* Khách */}
        <section className="rounded-xl bg-surface border border-line p-4">
          <p className="text-xs text-ink-muted">Người nhận</p>
          <div className="flex items-center gap-3 mt-1">
            <div className="flex-1 min-w-0">
              <p className="font-semibold">{c.name}</p>
              <p className="num text-sm text-ink-muted">{c.phone}</p>
            </div>
            {c.phone && c.phone !== "—" && (
              <a
                href={`tel:${String(c.phone).replace(/\s/g, "")}`}
                className="size-12 rounded-full bg-fresh text-white inline-flex items-center justify-center"
                aria-label="Gọi khách"
              >
                <Phone className="size-5" />
              </a>
            )}
          </div>
          <div className="mt-3 pt-3 border-t border-line">
            <p className="text-sm">{order.address}</p>
            {(order.zoneName || order.distanceKm != null) && (
              <p className="text-xs text-ink-muted mt-1">
                {[
                  order.zoneName,
                  order.distanceKm != null ? `${order.distanceKm} km` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
          </div>
          {c.note && (
            <p className="mt-3 text-xs rounded-md bg-warning-soft text-[#B54708] px-3 py-2 flex gap-1.5">
              <StickyNote className="size-3.5 mt-0.5 shrink-0" /> {c.note}
            </p>
          )}
        </section>

        {/* Hàng */}
        <section className="rounded-xl bg-surface border border-line p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-ink-muted">Hàng cần giao</p>
            <span className="text-xs text-ink-muted inline-flex items-center gap-1">
              <Package className="size-3.5" /> {lines.length} kiện
            </span>
          </div>
          <ul className="mt-2 divide-y divide-line">
            {lines.map((l, i) => {
              const fallback = productOf(l.productId);
              const p = {
                ...fallback,
                name: l.productName ?? fallback?.name,
                imageUrl: l.imageUrl ?? fallback?.imageUrl,
                type: l.productType ?? fallback?.type,
                components: l.components ?? fallback?.components,
              };
              return (
                <li
                  key={l.orderItemId ?? i}
                  className="flex items-center gap-3 py-2.5"
                >
                  <ProductThumb product={p} size="md" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{formatLineLabel(l)}</p>
                    {p?.type === "combo" &&
                      Array.isArray(p.components) &&
                      p.components.length > 0 && (
                        <p className="text-xs text-ink-muted">
                          {p.components
                            .map(
                              (comp) =>
                                comp.name ?? productOf(comp.productId)?.name,
                            )
                            .filter(Boolean)
                            .join(", ")}
                        </p>
                      )}
                  </div>
                  <span className="num text-sm font-medium">x{l.qty ?? 1}</span>
                </li>
              );
            })}
          </ul>
          {order.packNote && (
            <p className="text-xs text-ink-muted mt-2">
              Ghi chú đóng gói: {order.packNote}
            </p>
          )}
          <p className="text-[11px] text-ink-subtle mt-2">
            Giữ lạnh, không để chung với hàng khác. Mỗi kiện có dán tem đơn
            hàng.
          </p>
        </section>

        {/* Tiền */}
        <section
          className={clsx(
            "rounded-xl border p-4",
            cod > 0
              ? "bg-warning-soft border-warning/30"
              : "bg-fresh-soft border-fresh/30",
          )}
        >
          {cod > 0 ? (
            <>
              <p className="text-xs text-[#B54708]">
                {order.delivery === "delivered"
                  ? "Đã thu tiền mặt (COD)"
                  : "Thu tiền khách (COD)"}
              </p>
              <Money value={cod} className="text-3xl font-bold block mt-1" />
              <p className="text-[11px] text-ink-muted mt-1">
                Tổng đơn {Number(order.total ?? 0).toLocaleString("vi-VN")} ₫ ·
                đã gồm phí giao {Number(order.fee ?? 0).toLocaleString("vi-VN")}{" "}
                ₫.
              </p>
            </>
          ) : (
            <p className="text-sm font-medium text-[#067647] inline-flex items-center gap-1.5">
              <CheckCircle2 className="size-4" /> Khách đã thanh toán — không
              thu tiền
            </p>
          )}
        </section>
      </div>

      {order.delivery === "assigned" && (
        <StickyCta>
          <Button
            size="touch"
            block
            icon={PackageCheck}
            onClick={start}
            disabled={order.status !== "ready"}
            title={
              order.status !== "ready"
                ? "Cửa hàng chưa soạn xong đơn"
                : undefined
            }
          >
            {order.status === "ready"
              ? "Nhận hàng & bắt đầu đi giao"
              : "Chờ cửa hàng soạn xong"}
          </Button>
        </StickyCta>
      )}
      {order.delivery === "delivering" && (
        <StickyCta>
          <Button
            size="touch"
            variant="secondary"
            onClick={() => setSheet("fail")}
            className="flex-1"
          >
            Không giao được
          </Button>
          <Button
            size="touch"
            variant="fresh"
            onClick={() => setSheet("success")}
            className="flex-1"
          >
            Giao thành công
          </Button>
        </StickyCta>
      )}
      {["delivered", "failed"].includes(order.delivery) && (
        <StickyCta>
          <Link to="/shipper" className="flex-1">
            <Button size="touch" variant="secondary" block>
              Về danh sách đơn
            </Button>
          </Link>
        </StickyCta>
      )}

      <SuccessSheet
        open={sheet === "success"}
        order={order}
        cod={cod}
        onClose={() => setSheet(null)}
        onDone={() => navigate("/shipper")}
      />
      <FailSheet
        open={sheet === "fail"}
        order={order}
        onClose={() => setSheet(null)}
        onDone={() => navigate("/shipper")}
      />
    </>
  );
}

function SuccessSheet({ open, order, cod, onClose, onDone }) {
  const toast = useToast();
  const [photo, setPhoto] = useState(null); // data URL ảnh bằng chứng (đã thu nhỏ)
  const [method, setMethod] = useState("cash");
  const [confirmed, setConfirmed] = useState(false);
  const valid = photo && (cod === 0 || confirmed);
  const submit = async () => {
    const transfer = cod > 0 && method === "transfer";
    try {
      await completeDeliveryApi(order.id, {
        proofPhoto: photo,
        codMethod: cod > 0 ? method : null,
        codConfirmed: cod === 0 || confirmed,
      });
      toast(
        cod > 0 && !transfer
          ? `Đã giao ${order.id} · thu ${cod.toLocaleString("vi-VN")} ₫`
          : `Đã giao ${order.id}`,
      );
      onClose();
      onDone();
    } catch (err) {
      toast(err.message, "danger");
    }
  };
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Xác nhận giao thành công"
      footer={
        <Button
          size="touch"
          variant="fresh"
          block
          onClick={submit}
          disabled={!valid}
        >
          Hoàn tất giao hàng
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Ảnh bằng chứng giao hàng" required>
          <PhotoProof
            taken={photo}
            onTake={setPhoto}
            label="Chụp ảnh kiện hàng tại nơi giao"
          />
        </Field>
        {cod > 0 && (
          <div className="rounded-lg border border-line p-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-ink-muted">Số tiền phải thu</span>
              <Money value={cod} strong className="text-xl" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                ["cash", "Tiền mặt"],
                ["transfer", "Khách chuyển khoản"],
              ].map(([v, label]) => (
                <button
                  key={v}
                  onClick={() => setMethod(v)}
                  className={clsx(
                    "h-12 rounded-lg border text-sm font-medium",
                    method === v
                      ? "border-primary bg-primary-soft text-primary"
                      : "border-line",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                className="size-5 accent-primary mt-0.5"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
              />
              <span className="text-sm">
                {method === "cash"
                  ? `Tôi đã thu đủ ${cod.toLocaleString("vi-VN")} ₫ tiền mặt`
                  : "Đã thấy giao dịch chuyển khoản thành công trên màn hình khách"}
              </span>
            </label>
            {method === "cash" && (
              <p className="text-[11px] text-ink-muted">
                Tiền mặt sẽ cộng vào COD đang giữ — nộp về cửa hàng cuối ngày.
              </p>
            )}
          </div>
        )}
      </div>
    </BottomSheet>
  );
}

function FailSheet({ open, order, onClose, onDone }) {
  const toast = useToast();
  const [kind, setKind] = useState("failed");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState(null);
  const reasons = kind === "failed" ? FAIL_REASONS : REFUSE_REASONS;
  const submit = async () => {
    const text = `${reason}${note ? ` — ${note}` : ""}`;
    try {
      await failDeliveryApi(order.id, {
        reason: text,
        retryable: kind === "failed",
      });
      toast(
        kind === "failed"
          ? `Đã báo giao thất bại ${order.id}`
          : `Đã ghi nhận khách từ chối ${order.id}`,
        "danger",
      );
      onClose();
      onDone();
    } catch (err) {
      toast(err.message, "danger");
    }
  };
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Không giao được"
      footer={
        <Button
          size="touch"
          variant="danger-solid"
          block
          onClick={submit}
          disabled={!reason}
        >
          Xác nhận
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {[
            ["failed", "Giao thất bại"],
            ["refused", "Khách từ chối nhận"],
          ].map(([v, label]) => (
            <button
              key={v}
              onClick={() => {
                setKind(v);
                setReason("");
              }}
              className={clsx(
                "h-12 rounded-lg border text-sm font-medium",
                kind === v
                  ? "border-danger bg-danger-soft text-danger"
                  : "border-line",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <Field label="Lý do" required>
          <Select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Chọn lý do"
            options={reasons}
            className="h-12"
          />
        </Field>
        <Field
          label="Ảnh bằng chứng"
          hint="Ảnh cửa nhà / kiện hàng — giúp xử lý khiếu nại"
        >
          <PhotoProof taken={photo} onTake={setPhoto} />
        </Field>
        <Field label="Ghi chú">
          <Textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="VD: đã gọi 3 lần, bảo vệ không cho lên"
          />
        </Field>
        <Badge tone="warning">Hàng mang về cửa hàng — bảo quản lạnh ngay</Badge>
      </div>
    </BottomSheet>
  );
}

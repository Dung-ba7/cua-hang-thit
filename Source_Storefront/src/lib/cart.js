// Giỏ hàng (lưu localStorage, tách riêng theo từng SĐT tài khoản & khách vãng lai).
// - Khi đang đăng nhập: mọi thay đổi lưu vào giỏ riêng của SĐT đó (`byUser[phone]`).
// - Khi đăng xuất (logout): xóa sạch giỏ hiển thị & giỏ guest để người sau không xem được, nhưng vẫn giữ `byUser[phone]`.
// - Khi đăng nhập lại: tự khôi phục giỏ của SĐT đó (nếu lúc chưa đăng nhập khách vừa chọn sẵn món thì gộp vào luôn).
import { createStore, useStore } from '@/lib/store'
import { sessionStore } from '@/lib/session'
import { lineAmount, lineBaseAmount, normalizePrep, productOf } from '@/lib/catalog'
import { ZONES, FREE_SHIP_FROM, PROMO_CODES } from '@/mocks/shop'

const keyOf = (l) => [l.productId, l.optionId ?? '', l.prep ?? '', l.deal?.pct ?? '', l.deal?.expiry ?? ''].join('|')

/** `prep` của dòng giỏ chỉ còn là "Thái miếng" hoặc không có (Nguyên tảng / cách sơ chế cũ đã bỏ) */
const prepOf = (line) => normalizePrep(line?.prep) || undefined

/**
 * Đưa `prep` của mọi dòng về danh sách cố định rồi tính lại khóa dòng;
 * hai dòng chỉ khác nhau ở cách sơ chế đã bỏ sẽ được gộp làm một. `cartNeedsSave` báo có dòng bị đổi.
 */
let cartNeedsSave = false
function sanitizeLines(lines) {
  const before = cartNeedsSave
  const out = []
  for (const raw of Array.isArray(lines) ? lines : []) {
    const prep = prepOf(raw)
    if (prep !== raw.prep) cartNeedsSave = true
    const line = { ...raw, prep }
    const key = keyOf(line)
    const hit = out.find((l) => l.key === key)
    if (hit) {
      hit.qty += line.qty ?? 1
      cartNeedsSave = true
    } else out.push({ ...line, qty: line.qty ?? 1, key })
  }
  // không dòng nào đổi → giữ nguyên mảng cũ để không ghi lại localStorage
  return cartNeedsSave === before ? (Array.isArray(lines) ? lines : []) : out
}

function mergeLines(base = [], incoming = []) {
  if (!incoming.length) return base
  const out = [...base]
  for (const line of incoming) {
    const key = line.key || keyOf(line)
    const idx = out.findIndex((x) => x.key === key)
    if (idx >= 0) out[idx] = { ...out[idx], qty: out[idx].qty + (line.qty ?? 1) }
    else out.push({ ...line, qty: line.qty ?? 1, key })
  }
  return out
}

export const cartStore = createStore(
  { lines: [], guestLines: [], byUser: {}, owner: null },
  { persist: 'fm.shop.cart' },
)

// Đồng bộ trạng thái khởi tạo (tương thích cả dữ liệu localStorage bản cũ chỉ có { lines });
// đồng thời bỏ cách sơ chế cũ còn lưu trong giỏ của khách (dòng giỏ không đổi khóa sau khi nạp xong)
;(function initCartOwner() {
  const curPhone = sessionStore.get()?.phone ?? null
  const s = cartStore.get()
  const hasBuckets = s && typeof s === 'object' && 'byUser' in s
  if (!hasBuckets) {
    const legacy = sanitizeLines(s?.lines)
    cartStore.set({ lines: legacy, guestLines: curPhone ? [] : legacy, byUser: curPhone ? { [curPhone]: legacy } : {}, owner: curPhone })
    return
  }
  const byUser = Object.fromEntries(Object.entries(s.byUser ?? {}).map(([phone, lines]) => [phone, sanitizeLines(lines)]))
  const guestLines = sanitizeLines(s.guestLines)
  const activeLines = curPhone ? (byUser[curPhone] ?? []) : guestLines
  if (cartNeedsSave || s.owner !== curPhone || s.lines !== activeLines)
    cartStore.set({ lines: activeLines, guestLines, byUser, owner: curPhone })
})()

// Theo dõi đăng nhập / đăng xuất để tách giỏ hàng theo tài khoản
let lastPhone = sessionStore.get()?.phone ?? null
sessionStore.subscribe(() => {
  const nextPhone = sessionStore.get()?.phone ?? null
  if (nextPhone === lastPhone) return
  const prevPhone = lastPhone
  lastPhone = nextPhone

  cartStore.set((s) => {
    const byUser = { ...s.byUser }
    if (prevPhone) {
      byUser[prevPhone] = s.lines ?? byUser[prevPhone] ?? []
    }

    // Đăng xuất → xóa sạch giỏ hiển thị & giỏ guest để guest không xem được giỏ của user vừa thoát
    if (!nextPhone) {
      return { lines: [], guestLines: [], byUser, owner: null }
    }

    // Đăng nhập → khôi phục giỏ đã lưu của SĐT đó (+ gộp món guest vừa chọn trước lúc bấm đăng nhập nếu có)
    const guestPending = !prevPhone ? (s.guestLines ?? s.lines ?? []) : []
    const restored = mergeLines(byUser[nextPhone] ?? [], guestPending)
    byUser[nextPhone] = restored
    return { lines: restored, guestLines: [], byUser, owner: nextPhone }
  })
})

function updateActiveLines(updater) {
  cartStore.set((s) => {
    const owner = sessionStore.get()?.phone ?? null
    const nextLines = updater(s.lines ?? [])
    const byUser = { ...s.byUser }
    if (owner) {
      byUser[owner] = nextLines
      return { ...s, lines: nextLines, byUser, owner }
    }
    return { ...s, lines: nextLines, guestLines: nextLines, byUser, owner: null }
  })
}

export const useCart = () => useStore(cartStore).lines
export const cartCount = (lines) => lines.reduce((s, l) => s + l.qty, 0)

/** Thêm dòng (gộp nếu trùng sản phẩm + quy cách + sơ chế + mức giá tốt); `prep` chỉ giữ "Thái miếng" */
export function addToCart(line) {
  const clean = { ...line, prep: prepOf(line) }
  const key = keyOf(clean)
  updateActiveLines((lines) => {
    const hit = lines.find((l) => l.key === key)
    if (hit) return lines.map((l) => (l.key === key ? { ...l, qty: l.qty + (clean.qty ?? 1) } : l))
    return [...lines, { ...clean, qty: clean.qty ?? 1, key }]
  })
}
export const setQty = (key, qty) => updateActiveLines((lines) => lines.map((l) => (l.key === key ? { ...l, qty } : l)))
export const removeLine = (key) => updateActiveLines((lines) => lines.filter((l) => l.key !== key))
export const clearCart = () => updateActiveLines(() => [])

/** Kiểm tra mã giảm giá với giỏ → { promo } hoặc { error } */
export function checkPromo(code, lines) {
  const c = PROMO_CODES.find((p) => p.code === String(code ?? '').trim().toUpperCase())
  if (!c) return { error: 'Mã không tồn tại hoặc đã hết hạn' }
  const regularSub = lines.filter((l) => !l.deal).reduce((s, l) => s + lineAmount(l), 0)
  if (regularSub < c.min) return { error: `Đơn hàng giá thường cần từ ${c.min.toLocaleString('vi-VN')} ₫ (không tính hàng giá tốt)` }
  if (c.combo && !lines.some((l) => productOf(l.productId)?.type === 'combo')) return { error: 'Mã chỉ áp dụng khi đơn có set lẩu / combo' }
  return { promo: c }
}

/**
 * Tổng tiền giỏ.
 * opts = { fulfillment: 'delivery' | 'pickup', zoneId, promoCode }
 * → { subtotal, saving (giảm giá tốt), fee, shipWaived, discount, total, promo, promoError, freeShipGap }
 */
export function cartTotals(lines, { fulfillment = 'delivery', zoneId, promoCode } = {}) {
  const subtotal = lines.reduce((s, l) => s + lineAmount(l), 0)
  const saving = lines.reduce((s, l) => s + lineBaseAmount(l) - lineAmount(l), 0)
  const zone = ZONES.find((z) => z.id === zoneId)
  const baseFee = fulfillment === 'pickup' ? 0 : (zone?.fee ?? 0)
  const { promo, error: promoError } = promoCode ? checkPromo(promoCode, lines) : {}
  const freeShip = subtotal >= FREE_SHIP_FROM || promo?.type === 'freeship'
  const fee = freeShip ? 0 : baseFee
  let discount = 0
  if (promo?.type === 'percent') {
    const regularSub = lines.filter((l) => !l.deal).reduce((s, l) => s + lineAmount(l), 0)
    discount = Math.min(promo.max ?? Infinity, Math.round((regularSub * promo.value) / 100 / 1000) * 1000)
  } else if (promo?.type === 'fixed') discount = promo.value
  discount = Math.min(discount, subtotal)
  return {
    subtotal, saving, fee, shipWaived: baseFee > 0 && fee === 0 ? baseFee : 0, discount,
    total: subtotal + fee - discount, promo, promoError,
    freeShipGap: fulfillment === 'delivery' && subtotal < FREE_SHIP_FROM ? FREE_SHIP_FROM - subtotal : 0,
  }
}

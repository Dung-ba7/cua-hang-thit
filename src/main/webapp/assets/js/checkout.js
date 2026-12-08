document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("checkout-form");
    if (!form) return;

    const submit = document.getElementById("checkout-submit");
    const status = document.getElementById("checkout-status");
    const fields = ["name", "phone", "address"].map((name) => document.getElementById(`checkout-${name}`));
    let inFlight = false;
    let completed = false;
    let retryPayload = null;
    let submittedCartRaw = null;
    let quotedSubtotal = null;

    function fieldError(field, message) {
        document.getElementById(`${field.id}-error`).textContent = message;
        field.classList.toggle("is-invalid", Boolean(message));
        field.setAttribute("aria-invalid", String(Boolean(message)));
    }

    function validateField(field) {
        const value = field.value.trim();
        let message = "";
        if (!value) message = "Vui lòng nhập thông tin này.";
        else if (value.length > field.maxLength) message = `Tối đa ${field.maxLength} ký tự.`;
        else if (field.id === "checkout-phone" && !/^(?:0\d{9}|\+84\d{9})$/.test(value.replace(/[\s().-]/g, ""))) {
            message = "Nhập số điện thoại Việt Nam gồm 10 số hoặc bắt đầu bằng +84.";
        }
        fieldError(field, message);
        return !message;
    }

    function readCart() {
        try {
            const raw = localStorage.getItem(CART_KEY);
            const cart = raw === null ? [] : JSON.parse(raw);
            if (!Array.isArray(cart) || !cart.every(isValidCartItem)) throw new Error("Invalid cart");
            const total = cart.reduce((sum, item) => sum + item.trayPrice * item.qty, 0);
            if (!Number.isFinite(total) || !Number.isSafeInteger(Math.round(total * 100))) throw new Error("Invalid total");
            return { cart, total: Math.round(total * 100) / 100, error: "" };
        } catch {
            return { cart: [], total: 0, error: "Không thể đọc giỏ hàng. Vui lòng kiểm tra giỏ hoặc thêm lại sản phẩm." };
        }
    }

    function renderSummary() {
        const state = readCart();
        const list = document.getElementById("checkout-items");
        list.replaceChildren();
        state.cart.forEach((item) => {
            const row = document.createElement("li");
            row.className = "checkout-item";
            const thumb = document.createElement("span");
            thumb.className = "checkout-thumb";
            const unitSale = item.saleMode === "UNIT";
            const unitLabel = unitSale ? (item.unit || "đơn vị") : "khay";
            thumb.textContent = unitSale ? unitLabel : `${item.grams}g`;
            thumb.setAttribute("aria-hidden", "true");
            const info = document.createElement("div");
            info.className = "checkout-item-info";
            const title = document.createElement("h3");
            title.textContent = item.name;
            const weight = document.createElement("p");
            weight.textContent = unitSale ? `Đơn vị: ${unitLabel}` : `Khối lượng: ${item.grams}g / khay`;
            info.append(title, weight);
            const quantity = document.createElement("div");
            quantity.className = "checkout-item-quantity";
            const count = document.createElement("p");
            count.textContent = `SL: ${item.qty}`;
            const unitPrice = document.createElement("p");
            unitPrice.textContent = `${formatVnd(item.trayPrice)}/${unitLabel}`;
            quantity.append(count, unitPrice);
            const amount = document.createElement("strong");
            amount.className = "checkout-item-amount";
            amount.textContent = formatVnd(item.trayPrice * item.qty);
            row.append(thumb, info, quantity, amount);
            list.append(row);
        });
        const displayedSubtotal = quotedSubtotal === null ? state.total : quotedSubtotal;
        document.getElementById("checkout-subtotal").textContent = displayedSubtotal.toLocaleString("vi-VN", { maximumFractionDigits: 2 }) + "đ";
        document.getElementById("checkout-total").textContent = formatVnd(displayedSubtotal);
        document.getElementById("checkout-empty").hidden = Boolean(state.cart.length || state.error);
        const error = document.getElementById("checkout-cart-error");
        error.textContent = state.error;
        error.hidden = !state.error;
        submit.disabled = Boolean(inFlight || completed || (!retryPayload && (state.error || !state.cart.length)));
        return state;
    }

    fields.forEach((field) => {
        field.addEventListener("blur", () => validateField(field));
        field.addEventListener("input", () => {
            if (!inFlight && !completed) status.textContent = "";
            if (field.getAttribute("aria-invalid") === "true") validateField(field);
        });
    });
    form.addEventListener("change", () => { if (!inFlight && !completed) status.textContent = ""; });
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (inFlight || completed) return;
        status.textContent = "";
        const cart = renderSummary();
        const validFields = retryPayload ? true : fields.map(validateField).every(Boolean);
        const payment = form.querySelector('input[name="paymentMethod"]:checked');
        const validPayment = retryPayload || (payment && payment.value === "cod");
        document.getElementById("checkout-payment-error").textContent = validPayment ? "" : "Vui lòng chọn phương thức thanh toán.";
        if (!retryPayload && (!validFields || !validPayment || cart.error || !cart.cart.length)) {
            const invalid = fields.find((field) => field.getAttribute("aria-invalid") === "true");
            if (invalid) invalid.focus();
            else if (!validPayment) form.querySelector('input[name="paymentMethod"]').focus();
            return;
        }
        const payload = retryPayload || {
            fullName: fields[0].value.trim(),
            phone: fields[1].value.trim(),
            address: fields[2].value.trim(),
            notes: document.getElementById("checkout-notes").value.trim(),
            paymentMethod: "cod",
            csrfToken: document.getElementById("checkout-csrf").value,
            requestToken: document.getElementById("checkout-request-token").value,
            expectedSubtotal: quotedSubtotal === null ? cart.total : quotedSubtotal,
            items: cart.cart.map((item) => ({ productId: item.id, grams: item.grams, qty: item.qty }))
        };
        if (!retryPayload) submittedCartRaw = localStorage.getItem(CART_KEY);
        retryPayload = payload;
        inFlight = true;
        renderSummary();
        status.textContent = "Đang xác nhận đơn hàng...";
        try {
            const response = await fetch(form.action, {
                method: "POST", credentials: "same-origin",
                headers: { "Content-Type": "application/json", "Accept": "application/json" },
                body: JSON.stringify(payload)
            });
            const result = await response.json();
            if (!result || typeof result.success !== "boolean" || typeof result.message !== "string") {
                throw new Error("Invalid checkout response");
            }
            retryPayload = null;
            const fieldMap = { fullName: fields[0], phone: fields[1], address: fields[2] };
            Object.entries(result.errors || {}).forEach(([name, message]) => {
                if (fieldMap[name]) fieldError(fieldMap[name], message);
            });
            if (response.ok && result.success && typeof result.orderCode === "string") {
                completed = true;
                let cartMessage = "";
                try {
                    if (localStorage.getItem(CART_KEY) === submittedCartRaw) {
                        saveCart([]);
                        renderCartUI();
                    } else cartMessage = " Giỏ đã thay đổi trong lúc gửi nên được giữ nguyên; hãy kiểm tra trước khi đặt tiếp.";
                } catch {
                    cartMessage = " Không cập nhật được giỏ trên trình duyệt; đơn đã tạo, không gửi lại.";
                }
                status.textContent = `${result.message} Mã đơn: ${result.orderCode}. Tổng COD: ${formatVnd(Number(result.total))}.${cartMessage}`;
            } else {
                if (result.code === "PRICE_CHANGED" && Number.isFinite(Number(result.subtotal))) {
                    quotedSubtotal = Number(result.subtotal);
                    status.textContent = `${result.message} Tổng COD mới: ${formatVnd(Number(result.total))}. Bấm xác nhận lần nữa nếu đồng ý.`;
                } else {
                    const extraErrors = Object.entries(result.errors || {}).filter(([key]) => !fieldMap[key]).map(([, message]) => message);
                    status.textContent = result.message + (extraErrors.length ? ` ${extraErrors.join(" ")}` : "")
                        + (result.orderCode ? ` Mã tham chiếu: ${result.orderCode}.` : "");
                }
                if (result.code === "COMMIT_UNCERTAIN" || result.code === "REQUEST_ALREADY_USED") completed = true;
                const invalid = fields.find((field) => field.getAttribute("aria-invalid") === "true");
                if (invalid) invalid.focus();
            }
        } catch {
            status.textContent = "Chưa nhận được kết quả. Giỏ được giữ nguyên. Bấm xác nhận lại để kiểm tra đúng yêu cầu trước đó, tránh tạo đơn trùng.";
        } finally {
            inFlight = false;
            renderSummary();
        }
    });
    document.getElementById("checkout-back").addEventListener("click", () => {
        const modal = document.getElementById("cartModal");
        modal.hidden = false;
        document.getElementById("closeCartModalBtn").focus();
    });
    document.addEventListener("freshfood:cart-updated", () => {
        quotedSubtotal = null;
        if (!inFlight && !completed) status.textContent = "";
        renderSummary();
    });
    window.addEventListener("storage", (event) => {
        if (event.key === CART_KEY || event.key === null) {
            quotedSubtotal = null;
            if (!inFlight && !completed) status.textContent = "";
            renderCartUI();
            renderSummary();
        }
    });
    renderSummary();
});

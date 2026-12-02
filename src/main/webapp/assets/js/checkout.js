document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("checkout-form");
    if (!form) return;

    const submit = document.getElementById("checkout-submit");
    const status = document.getElementById("checkout-status");
    const fields = ["name", "phone", "address"].map((name) => document.getElementById(`checkout-${name}`));

    function fieldError(field, message) {
        document.getElementById(`${field.id}-error`).textContent = message;
        field.classList.toggle("is-invalid", Boolean(message));
        field.setAttribute("aria-invalid", String(Boolean(message)));
    }

    function validateField(field) {
        const value = field.value.trim();
        let message = "";
        if (!value) message = "Vui lòng nhập thông tin này.";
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
            if (!Number.isSafeInteger(total)) throw new Error("Invalid total");
            return { cart, total, error: "" };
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
            thumb.textContent = `${item.grams}g`;
            thumb.setAttribute("aria-hidden", "true");
            const info = document.createElement("div");
            info.className = "checkout-item-info";
            const title = document.createElement("h3");
            title.textContent = item.name;
            const weight = document.createElement("p");
            weight.textContent = `Khối lượng: ${item.grams}g / khay`;
            info.append(title, weight);
            const quantity = document.createElement("div");
            quantity.className = "checkout-item-quantity";
            const count = document.createElement("p");
            count.textContent = `SL: ${item.qty}`;
            const unitPrice = document.createElement("p");
            unitPrice.textContent = `${formatVnd(item.trayPrice)}/khay`;
            quantity.append(count, unitPrice);
            const amount = document.createElement("strong");
            amount.className = "checkout-item-amount";
            amount.textContent = formatVnd(item.trayPrice * item.qty);
            row.append(thumb, info, quantity, amount);
            list.append(row);
        });
        document.getElementById("checkout-subtotal").textContent = formatVnd(state.total);
        document.getElementById("checkout-total").textContent = formatVnd(state.total);
        document.getElementById("checkout-empty").hidden = Boolean(state.cart.length || state.error);
        const error = document.getElementById("checkout-cart-error");
        error.textContent = state.error;
        error.hidden = !state.error;
        submit.disabled = Boolean(state.error || !state.cart.length);
        return state;
    }

    fields.forEach((field) => {
        field.addEventListener("blur", () => validateField(field));
        field.addEventListener("input", () => {
            status.textContent = "";
            if (field.getAttribute("aria-invalid") === "true") validateField(field);
        });
    });
    form.addEventListener("change", () => { status.textContent = ""; });
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        status.textContent = "";
        const cart = renderSummary();
        const validFields = fields.map(validateField).every(Boolean);
        const payment = form.querySelector('input[name="paymentMethod"]:checked');
        const validPayment = payment && ["cod", "bank"].includes(payment.value);
        document.getElementById("checkout-payment-error").textContent = validPayment ? "" : "Vui lòng chọn phương thức thanh toán.";
        if (!validFields || !validPayment || cart.error || !cart.cart.length) {
            const invalid = fields.find((field) => field.getAttribute("aria-invalid") === "true");
            if (invalid) invalid.focus();
            else if (!validPayment) form.querySelector('input[name="paymentMethod"]').focus();
            return;
        }
        status.textContent = "Backend chưa kết nối. Chưa tạo đơn hàng hoặc xử lý thanh toán. Giỏ hàng của bạn được giữ nguyên.";
    });
    document.getElementById("checkout-back").addEventListener("click", () => {
        const modal = document.getElementById("cartModal");
        modal.hidden = false;
        document.getElementById("closeCartModalBtn").focus();
    });
    document.addEventListener("freshfood:cart-updated", () => {
        status.textContent = "";
        renderSummary();
    });
    window.addEventListener("storage", (event) => {
        if (event.key === CART_KEY || event.key === null) {
            status.textContent = "";
            renderCartUI();
            renderSummary();
        }
    });
    renderSummary();
});

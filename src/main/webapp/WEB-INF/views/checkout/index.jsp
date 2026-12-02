<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<jsp:include page="/WEB-INF/views/layout/header.jsp"/>

<section class="checkout-page" aria-labelledby="checkout-title">
    <h1 id="checkout-title">Đặt hàng</h1>
    <form id="checkout-form" class="checkout-layout" novalidate>
        <section class="card checkout-customer" aria-labelledby="checkout-customer-title">
            <h2 id="checkout-customer-title">Thông tin cá nhân</h2>
            <div class="form-group">
                <label for="checkout-name">Họ và tên <span class="checkout-required">*</span></label>
                <input class="form-input" id="checkout-name" name="fullName" autocomplete="name"
                       maxlength="100" required aria-describedby="checkout-name-error">
                <p class="field-error" id="checkout-name-error"></p>
            </div>
            <div class="form-group">
                <label for="checkout-phone">Số điện thoại <span class="checkout-required">*</span></label>
                <input class="form-input" id="checkout-phone" name="phone" type="tel" autocomplete="tel"
                       maxlength="25" required aria-describedby="checkout-phone-error" placeholder="Ví dụ: 0912 345 678">
                <p class="field-error" id="checkout-phone-error"></p>
            </div>
            <div class="form-group">
                <label for="checkout-address">Địa chỉ giao hàng <span class="checkout-required">*</span></label>
                <input class="form-input" id="checkout-address" name="address" autocomplete="street-address"
                       maxlength="300" required aria-describedby="checkout-address-error">
                <p class="field-error" id="checkout-address-error"></p>
            </div>
            <div class="form-group">
                <label for="checkout-notes">Ghi chú giao hàng <span class="checkout-optional">(tùy chọn)</span></label>
                <textarea class="form-input" id="checkout-notes" name="notes" rows="4" maxlength="500"
                          placeholder="Ví dụ: Giao giờ hành chính, gọi trước khi giao..."></textarea>
            </div>
            <div class="checkout-actions">
                <button type="button" class="btn btn-outline" id="checkout-back">Quay lại giỏ hàng</button>
                <button type="submit" class="btn btn-primary" id="checkout-submit" disabled>Xác nhận đặt hàng</button>
            </div>
            <p id="checkout-status" class="checkout-status" role="status" aria-live="polite" aria-atomic="true"></p>
        </section>

        <section class="card checkout-summary" aria-labelledby="checkout-summary-title">
            <h2 id="checkout-summary-title">Tóm tắt giỏ hàng</h2>
            <div id="checkout-empty" class="empty-state" hidden>
                <p>Giỏ hàng đang trống. Vui lòng thêm sản phẩm để tiếp tục.</p>
                <a class="text-link" href="${pageContext.request.contextPath}/products">Xem sản phẩm</a>
            </div>
            <p id="checkout-cart-error" class="field-error" role="alert" hidden></p>
            <ul id="checkout-items" class="checkout-items" aria-label="Sản phẩm trong giỏ"></ul>
            <dl class="checkout-totals">
                <div><dt>Tạm tính</dt><dd id="checkout-subtotal">0đ</dd></div>
                <div><dt>Phí giao hàng</dt><dd>Chưa xác định</dd></div>
                <div class="checkout-total"><dt>Tổng tiền tạm tính</dt><dd id="checkout-total">0đ</dd></div>
            </dl>
            <p class="checkout-caption">Tổng tiền tạm tính chưa bao gồm phí giao hàng.</p>
            <fieldset class="checkout-payment" aria-describedby="checkout-payment-note checkout-payment-error">
                <legend>Phương thức thanh toán</legend>
                <label><input type="radio" name="paymentMethod" value="cod" required checked> COD (Thanh toán khi nhận hàng)</label>
                <label><input type="radio" name="paymentMethod" value="bank" required> Chuyển khoản ngân hàng</label>
                <p class="field-error" id="checkout-payment-error"></p>
                <p id="checkout-payment-note" class="checkout-caption">Lựa chọn minh họa, chưa xử lý thanh toán.</p>
            </fieldset>
        </section>
    </form>
    <noscript><p class="alert alert-warning">Vui lòng bật JavaScript để xem giỏ hàng và kiểm tra thông tin đặt hàng.</p></noscript>
</section>
<script src="${pageContext.request.contextPath}/assets/js/checkout.js" defer></script>
<jsp:include page="/WEB-INF/views/layout/footer.jsp"/>

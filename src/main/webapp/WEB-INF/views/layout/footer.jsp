<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
</main>

<!-- Giỏ hàng đơn giản -->
<div class="modal-backdrop" id="cartModal" hidden role="dialog" aria-modal="true" aria-labelledby="cartModalTitle">
    <div class="modal-dialog">
        <div class="modal-head">
            <h3 id="cartModalTitle">Giỏ hàng tạm tính</h3>
            <button type="button" class="modal-close" id="closeCartModalBtn" aria-label="Đóng">&times;</button>
        </div>
        <div class="modal-body" id="cartModalItems"></div>
        <div class="modal-foot">
            <div class="cart-total-row">
                <span>Tổng cộng:</span>
                <strong id="cartModalTotal">0đ</strong>
            </div>
            <div class="cart-foot-actions">
                <button type="button" class="btn btn-outline" id="clearCartBtn">Xóa giỏ</button>
                <button type="button" class="btn btn-primary" id="checkoutStubBtn"
                        data-checkout-url="${pageContext.request.contextPath}/checkout">Đặt hàng</button>
            </div>
        </div>
    </div>
</div>

<footer class="footer">
    <div class="container">
        <p>&copy; 2026 FreshFoodManagement — SWP391 Meat &amp; Fresh Seafood Store</p>
    </div>
</footer>
<script src="${pageContext.request.contextPath}/assets/js/main.js"></script>
</body>
</html>

<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib prefix="c" uri="jakarta.tags.core" %>
<jsp:include page="/WEB-INF/views/layout/header.jsp"/>

<section class="hero">
    <h1>Cửa hàng Thịt sạch &amp; Hải sản tươi sống</h1>
    <p>Cung cấp thịt Heo, thịt Bò, thịt Gà và Hải sản tươi mới mỗi ngày, đóng khay sạch sẽ và rõ ràng nguồn gốc.</p>
    <div class="actions">
        <a class="btn btn-primary" href="${pageContext.request.contextPath}/products">Xem thực đơn sản phẩm</a>
    </div>
</section>

<section class="section-block">
    <div class="section-header">
        <h2>Danh mục sản phẩm</h2>
    </div>
    <div class="grid category-grid">
        <a class="card category-card" href="${pageContext.request.contextPath}/products?category=heo">
            <h3>Thịt Heo</h3>
            <p>Ba rọi, nạc dăm, sườn non, thịt heo xay đóng khay.</p>
        </a>
        <a class="card category-card" href="${pageContext.request.contextPath}/products?category=bo">
            <h3>Thịt Bò</h3>
            <p>Bắp hoa bò, thăn nội, gầu bò thái lát tươi.</p>
        </a>
        <a class="card category-card" href="${pageContext.request.contextPath}/products?category=ga">
            <h3>Thịt Gà</h3>
            <p>Đùi góc tư, ức gà phi lê, cánh gà làm sạch.</p>
        </a>
        <a class="card category-card" href="${pageContext.request.contextPath}/products?category=haisan">
            <h3>Hải Sản</h3>
            <p>Ghẹ, cua, mực ống, mực mai, tôm sú, bề bề tươi.</p>
        </a>
    </div>
</section>

<section class="section-block">
    <div class="section-header section-header-row">
        <h2>Sản phẩm nổi bật hôm nay</h2>
        <a class="text-link" href="${pageContext.request.contextPath}/products">Xem tất cả &rarr;</a>
    </div>
    <div class="product-grid" id="homeFeaturedGrid"></div>
    <c:if test="${not empty errorMessage}">
        <p class="alert alert-warning"><c:out value="${errorMessage}"/></p>
    </c:if>
</section>

<script type="application/json" id="store-catalog">${catalogJson}</script>
<jsp:include page="/WEB-INF/views/layout/footer.jsp"/>

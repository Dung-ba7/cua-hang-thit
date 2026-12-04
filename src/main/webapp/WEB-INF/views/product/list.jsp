<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib prefix="c" uri="jakarta.tags.core" %>
<%@ taglib prefix="fmt" uri="jakarta.tags.fmt" %>
<jsp:include page="/WEB-INF/views/layout/header.jsp"/>

<section class="section-header">
    <h1>Thực đơn sản phẩm</h1>
</section>

<!-- Thanh tìm kiếm & tab danh mục đơn giản -->
<div class="card menu-filter-bar">
    <div class="menu-tabs" id="menuCategoryTabs">
        <button type="button" class="tab-btn is-active" data-category="all">Tất cả</button>
        <button type="button" class="tab-btn" data-category="heo">Thịt Heo</button>
        <button type="button" class="tab-btn" data-category="bo">Thịt Bò</button>
        <button type="button" class="tab-btn" data-category="ga">Thịt Gà</button>
        <button type="button" class="tab-btn" data-category="haisan">Hải Sản</button>
    </div>

    <div class="menu-search-sort">
        <input type="search" id="menuSearchInput" class="form-input" placeholder="Tìm tên sản phẩm...">
        <select id="menuSortSelect" class="form-input">
            <option value="default">Mặc định</option>
            <option value="price-asc">Giá: Thấp đến cao</option>
            <option value="price-desc">Giá: Cao đến thấp</option>
        </select>
    </div>
</div>

<div class="menu-layout">
    <!-- Bộ lọc trái -->
    <aside class="card menu-sidebar">
        <div class="sidebar-head">
            <h3>Bộ lọc</h3>
            <button type="button" class="btn-link-reset" id="resetFiltersBtn">Đặt lại</button>
        </div>

        <div class="filter-group" id="seafoodFilterGroup">
            <h4>Loại hải sản</h4>
            <p id="seafoodFilterNote" class="checkout-caption" hidden>Danh mục hiện chưa cung cấp phân loại hải sản chi tiết.</p>
            <label class="filter-check"><input type="checkbox" name="sub" value="ghe"> Ghẹ</label>
            <label class="filter-check"><input type="checkbox" name="sub" value="cua"> Cua</label>
            <label class="filter-check"><input type="checkbox" name="sub" value="muc-ong"> Mực ống</label>
            <label class="filter-check"><input type="checkbox" name="sub" value="muc-mai"> Mực mai</label>
            <label class="filter-check"><input type="checkbox" name="sub" value="tom"> Tôm</label>
            <label class="filter-check"><input type="checkbox" name="sub" value="be-be"> Bề bề</label>
        </div>

        <div class="filter-group">
            <h4>Khoảng giá (theo kg / đơn vị)</h4>
            <label class="filter-check"><input type="radio" name="priceRange" value="all" checked> Tất cả</label>
            <label class="filter-check"><input type="radio" name="priceRange" value="under150"> Dưới 150.000đ</label>
            <label class="filter-check"><input type="radio" name="priceRange" value="150to250"> 150.000đ – 250.000đ</label>
            <label class="filter-check"><input type="radio" name="priceRange" value="over250"> Trên 250.000đ</label>
        </div>
    </aside>

    <!-- Lưới sản phẩm -->
    <section class="menu-content">
        <div class="menu-result-bar">
            <span id="menuResultCount">0 sản phẩm</span>
        </div>

        <c:if test="${not empty errorMessage}">
            <div class="alert alert-warning">
                <c:out value="${errorMessage}"/>
            </div>
        </c:if>

        <div class="product-grid" id="menuProductGrid"></div>

        <div class="empty-state" id="menuEmptyState" hidden>
            Không tìm thấy sản phẩm phù hợp với bộ lọc hiện tại.
        </div>
    </section>
</div>

<script type="application/json" id="store-catalog">${catalogJson}</script>
<jsp:include page="/WEB-INF/views/layout/footer.jsp"/>

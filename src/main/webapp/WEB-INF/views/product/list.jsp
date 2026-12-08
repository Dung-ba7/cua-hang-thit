<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib prefix="c" uri="jakarta.tags.core" %>
<%@ taglib prefix="fmt" uri="jakarta.tags.fmt" %>
<jsp:include page="/WEB-INF/views/layout/header.jsp"/>

<section class="menu-hero-banner">
    <div>
        <h1>Thực đơn Thịt Tươi &amp; Hải Sản</h1>
        <p>Chọn danh mục, lọc theo mức giá hoặc hình thức bán, bấm vào từng món để xem chi tiết quy cách đóng gói và thêm nhanh vào giỏ hàng.</p>
    </div>
    <div class="menu-hero-stats">
        <div class="stat-box"><strong>4 Nhóm</strong><span>Heo, Bò, Gà, Hải sản</span></div>
        <div class="stat-box"><strong>300g – 1kg</strong><span>Chọn định lượng linh hoạt</span></div>
    </div>
</section>

<!-- Thanh tìm kiếm & tab danh mục -->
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

        <div class="filter-group">
            <h4>Hình thức bán</h4>
            <label class="filter-check"><input type="radio" name="saleMode" value="all" checked> Tất cả</label>
            <label class="filter-check"><input type="radio" name="saleMode" value="WEIGHT"> Bán theo cân (gram/kg)</label>
            <label class="filter-check"><input type="radio" name="saleMode" value="UNIT"> Bán theo đơn vị</label>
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
            <span class="menu-toolbar-hint">Bấm &ldquo;Chi tiết&rdquo; để xem thông tin sản phẩm</span>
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

<!-- Modal Chi tiết Sản phẩm -->
<div class="modal-backdrop" id="productDetailModal" hidden role="dialog" aria-modal="true" aria-labelledby="detailModalName">
    <div class="modal-dialog detail-modal-dialog">
        <div class="modal-head">
            <div>
                <span class="detail-modal-kicker" id="detailModalCategory">DANH MỤC</span>
                <h3 id="detailModalName">Tên sản phẩm</h3>
            </div>
            <button type="button" class="modal-close" id="closeDetailModalBtn" aria-label="Đóng">&times;</button>
        </div>
        <div class="modal-body">
            <div class="detail-grid">
                <div class="detail-item">
                    <span>Mã sản phẩm (SKU)</span>
                    <strong id="detailModalSku">-</strong>
                </div>
                <div class="detail-item">
                    <span>Hình thức bán</span>
                    <strong id="detailModalMode">-</strong>
                </div>
                <div class="detail-item">
                    <span>Đơn giá chuẩn</span>
                    <strong id="detailModalUnitPrice">-</strong>
                </div>
                <div class="detail-item">
                    <span>Trạng thái bán</span>
                    <strong id="detailModalStatus">Đang mở bán</strong>
                </div>
            </div>
            <p class="detail-modal-desc">Sản phẩm được đóng gói sạch sẽ theo định lượng chuẩn của cửa hàng, sẵn sàng đặt mua trực tiếp.</p>
        </div>
        <div class="modal-foot detail-modal-foot">
            <strong id="detailModalPreviewPrice" class="detail-preview-price">-</strong>
            <button type="button" class="btn btn-primary" id="detailModalAddBtn">+ Thêm vào giỏ</button>
        </div>
    </div>
</div>

<script type="application/json" id="store-catalog">${catalogJson}</script>
<jsp:include page="/WEB-INF/views/layout/footer.jsp"/>

<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib prefix="c" uri="jakarta.tags.core" %>
<c:set var="pageTitle" value="Hồ sơ cá nhân - FreshFoodManagement" scope="request"/>
<jsp:include page="/WEB-INF/views/layout/header.jsp"/>

<c:if test="${not empty successMessage}">
    <div class="alert-success">
        <c:out value="${successMessage}"/>
    </div>
</c:if>

<section class="profile-layout">
    <!-- Cột trái: Thẻ tóm tắt tài khoản -->
    <aside class="card profile-sidebar">
        <div class="profile-avatar" aria-label="Ảnh đại diện người dùng">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"
                 stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                <circle cx="12" cy="7" r="4"/>
            </svg>
        </div>

        <h2 class="profile-name">
            <c:out value="${profileUser.fullName}" default="Nguyễn Văn A"/>
        </h2>
        <p class="profile-email">
            <c:out value="${profileUser.email}" default="user@email.com"/>
        </p>

        <div class="profile-actions">
            <button type="button"
                    class="profile-btn profile-btn-outline"
                    data-open-modal="editProfileModal">
                Chỉnh sửa hồ sơ
            </button>
            <a class="profile-btn profile-btn-soft"
               href="${pageContext.request.contextPath}/profile/change-password"
               onclick="event.preventDefault();"
               title="Chức năng đang dựng khung — sẽ kết nối khi có dữ liệu và đăng nhập">
                Đổi mật khẩu
            </a>
        </div>
    </aside>

    <!-- Cột phải: Thông tin liên hệ -->
    <div class="profile-main">
        <section class="card profile-card">
            <h3 class="profile-card-title">Thông tin</h3>
            <div class="profile-info-list">
                <div class="profile-info-row">
                    <span class="profile-info-label">Họ và tên:</span>
                    <span class="profile-info-value">
                        <c:out value="${profileUser.fullName}" default="Nguyễn Văn A"/>
                    </span>
                </div>
                <div class="profile-info-row">
                    <span class="profile-info-label">Email:</span>
                    <span class="profile-info-value">
                        <c:out value="${profileUser.email}" default="user@email.com"/>
                    </span>
                </div>
                <div class="profile-info-row">
                    <span class="profile-info-label">Số điện thoại:</span>
                    <span class="profile-info-value">
                        <c:out value="${profileUser.phone}" default="+84 912 345 678"/>
                    </span>
                </div>
                <div class="profile-info-row">
                    <span class="profile-info-label">Địa chỉ:</span>
                    <span class="profile-info-value">
                        <c:out value="${profileUser.address}" default="123 Đường Láng, Hà Nội"/>
                    </span>
                </div>
            </div>
        </section>
    </div>
</section>

<jsp:include page="/WEB-INF/views/profile/edit-modal.jsp"/>

<jsp:include page="/WEB-INF/views/layout/footer.jsp"/>

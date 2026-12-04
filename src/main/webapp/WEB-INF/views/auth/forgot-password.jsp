<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib prefix="c" uri="jakarta.tags.core" %>
<jsp:include page="/WEB-INF/views/layout/header.jsp"/>

<section class="password-page">
    <div class="password-card">
        <div class="password-card-header">
            <span class="password-card-icon" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
                     stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="2" y="4" width="20" height="16" rx="2"/>
                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
                </svg>
            </span>
            <h1>Quên mật khẩu</h1>
        </div>

        <c:if test="${not empty successMessage}">
            <div class="alert alert-success" role="status">
                <c:out value="${successMessage}"/>
                <c:if test="${not empty demoResetToken}">
                    <p class="alert-subline">
                        <a class="alert-link"
                           href="${pageContext.request.contextPath}/auth/reset-password?token=${demoResetToken}">
                            Mở liên kết đặt lại mật khẩu (xem trước giao diện)
                        </a>
                    </p>
                </c:if>
            </div>
        </c:if>

        <c:if test="${not empty errorMessage}">
            <div class="alert alert-error" role="alert">
                <c:out value="${errorMessage}"/>
            </div>
        </c:if>

        <form id="forgotPasswordForm"
              class="password-form"
              method="post"
              action="${pageContext.request.contextPath}/auth/forgot-password"
              novalidate>

            <div class="form-group">
                <label for="email">Email đã đăng ký</label>
                <div class="input-wrapper">
                    <input type="email"
                           id="email"
                           name="email"
                           class="form-input"
                           placeholder="example@gmail.com"
                           maxlength="100"
                           autocomplete="email"
                           value="<c:out value='${emailValue}'/>"
                           required>
                </div>
                <p class="form-hint">Nhập email tài khoản để nhận liên kết xác thực đặt lại mật khẩu.</p>
                <span class="field-error" id="emailError"></span>
            </div>

            <div class="form-actions">
                <button type="submit" class="btn btn-primary">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
                         stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
                         aria-hidden="true">
                        <path d="m22 2-7 20-4-9-9-4Z"/>
                        <path d="M22 2 11 13"/>
                    </svg>
                    <span>Gửi yêu cầu</span>
                </button>
                <a href="${pageContext.request.contextPath}/auth/login" class="btn btn-outline">Quay lại đăng nhập</a>
            </div>
        </form>
    </div>
</section>

<jsp:include page="/WEB-INF/views/layout/footer.jsp"/>

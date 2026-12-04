<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib prefix="c" uri="jakarta.tags.core" %>
<jsp:include page="/WEB-INF/views/layout/header.jsp"/>

<section class="password-page">
    <div class="password-card">
        <div class="password-card-header">
            <span class="password-card-icon" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
                     stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                    <circle cx="12" cy="11" r="1.4" fill="currentColor" stroke="none"/>
                    <path d="M12 12.4v2.6"/>
                </svg>
            </span>
            <h1>Đặt lại mật khẩu mới</h1>
        </div>

        <c:if test="${not empty successMessage}">
            <div class="alert alert-success" role="status">
                <c:out value="${successMessage}"/>
            </div>
        </c:if>

        <c:if test="${not empty errorMessage}">
            <div class="alert alert-error" role="alert">
                <c:out value="${errorMessage}"/>
            </div>
        </c:if>

        <c:choose>
            <c:when test="${resetCompleted}">
                <div class="form-actions">
                    <a href="${pageContext.request.contextPath}/auth/login" class="btn btn-primary">
                        Đăng nhập ngay
                    </a>
                </div>
            </c:when>
            <c:when test="${invalidToken}">
                <div class="form-actions">
                    <a href="${pageContext.request.contextPath}/auth/forgot-password" class="btn btn-primary">
                        Gửi lại yêu cầu quên mật khẩu
                    </a>
                    <a href="${pageContext.request.contextPath}/auth/login" class="btn btn-outline">
                        Quay lại đăng nhập
                    </a>
                </div>
            </c:when>
            <c:otherwise>
                <form id="resetPasswordForm"
                      class="password-form"
                      method="post"
                      action="${pageContext.request.contextPath}/auth/reset-password"
                      novalidate>
                    <input type="hidden" name="token" value="<c:out value='${token}'/>">

                    <div class="form-row-2">
                        <div class="form-group">
                            <label for="newPassword">Mật khẩu mới</label>
                            <div class="input-wrapper">
                                <input type="password"
                                       id="newPassword"
                                       name="newPassword"
                                       class="form-input"
                                       placeholder="Tối thiểu 8 ký tự"
                                       autocomplete="new-password"
                                       required>
                                <button type="button"
                                        class="toggle-password"
                                        data-target="newPassword"
                                        aria-label="Hiện hoặc ẩn mật khẩu mới"
                                        aria-pressed="false">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
                                         stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                                        <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/>
                                        <circle cx="12" cy="12" r="3"/>
                                    </svg>
                                </button>
                            </div>
                            <p class="form-hint">Gồm chữ hoa, số và ký tự đặc biệt.</p>
                            <span class="field-error" id="newPasswordError"></span>
                        </div>

                        <div class="form-group">
                            <label for="confirmPassword">Xác nhận mật khẩu mới</label>
                            <div class="input-wrapper">
                                <input type="password"
                                       id="confirmPassword"
                                       name="confirmPassword"
                                       class="form-input"
                                       placeholder="Nhập lại mật khẩu mới"
                                       autocomplete="new-password"
                                       required>
                                <button type="button"
                                        class="toggle-password"
                                        data-target="confirmPassword"
                                        aria-label="Hiện hoặc ẩn xác nhận mật khẩu"
                                        aria-pressed="false">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
                                         stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                                        <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/>
                                        <circle cx="12" cy="12" r="3"/>
                                    </svg>
                                </button>
                            </div>
                            <span class="field-error" id="confirmPasswordError"></span>
                        </div>
                    </div>

                    <div class="form-actions">
                        <button type="submit" class="btn btn-primary">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
                                 stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
                                 aria-hidden="true">
                                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                                <path d="M9 12l2 2 4-4"/>
                            </svg>
                            <span>Đặt lại mật khẩu</span>
                        </button>
                        <a href="${pageContext.request.contextPath}/auth/login" class="btn btn-outline">Quay lại đăng nhập</a>
                    </div>
                </form>
            </c:otherwise>
        </c:choose>
    </div>
</section>

<jsp:include page="/WEB-INF/views/layout/footer.jsp"/>

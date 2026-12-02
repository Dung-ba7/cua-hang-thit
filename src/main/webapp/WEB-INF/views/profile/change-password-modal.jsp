<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib prefix="c" uri="jakarta.tags.core" %>

<div id="changePasswordModal"
     class="profile-modal-backdrop ${openChangePasswordModal ? 'is-open' : ''}"
     role="dialog"
     aria-modal="true"
     aria-labelledby="changePasswordModalTitle"
     aria-hidden="${openChangePasswordModal ? 'false' : 'true'}">
    <div class="profile-modal-dialog">
        <div class="profile-modal-header">
            <h3 id="changePasswordModalTitle" class="profile-modal-title">Đổi mật khẩu</h3>
            <button type="button"
                    class="profile-modal-close"
                    data-close-modal="changePasswordModal"
                    aria-label="Đóng">
                &times;
            </button>
        </div>

        <form method="post" action="${pageContext.request.contextPath}/profile/change-password" class="profile-form">
            <div class="profile-modal-body">
                <c:if test="${not empty passwordErrorMessage}">
                    <div class="alert-warning">
                        <c:out value="${passwordErrorMessage}"/>
                    </div>
                </c:if>

                <div class="profile-form-group">
                    <label for="currentPassword" class="profile-form-label">Mật khẩu hiện tại</label>
                    <input type="password"
                           id="currentPassword"
                           name="currentPassword"
                           class="profile-form-input"
                           placeholder="••••••••"
                           autocomplete="current-password"
                           required>
                </div>

                <div class="profile-form-group">
                    <label for="newPassword" class="profile-form-label">Mật khẩu mới</label>
                    <input type="password"
                           id="newPassword"
                           name="newPassword"
                           class="profile-form-input"
                           placeholder="••••••••"
                           minlength="6"
                           autocomplete="new-password"
                           required>
                </div>

                <div class="profile-form-group">
                    <label for="confirmPassword" class="profile-form-label">Xác nhận mật khẩu mới</label>
                    <input type="password"
                           id="confirmPassword"
                           name="confirmPassword"
                           class="profile-form-input"
                           placeholder="••••••••"
                           minlength="6"
                           autocomplete="new-password"
                           required>
                </div>
            </div>

            <div class="profile-modal-footer">
                <button type="button"
                        class="profile-modal-btn profile-modal-btn-cancel"
                        data-close-modal="changePasswordModal">
                    Hủy
                </button>
                <button type="submit" class="profile-modal-btn profile-modal-btn-save">
                    Đổi mật khẩu
                </button>
            </div>
        </form>
    </div>
</div>

<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib prefix="c" uri="jakarta.tags.core" %>

<div id="editProfileModal"
     class="profile-modal-backdrop ${openEditModal ? 'is-open' : ''}"
     role="dialog"
     aria-modal="true"
     aria-labelledby="editProfileModalTitle"
     aria-hidden="${openEditModal ? 'false' : 'true'}">
    <div class="profile-modal-dialog">
        <div class="profile-modal-header">
            <h3 id="editProfileModalTitle" class="profile-modal-title">Chỉnh sửa thông tin cá nhân</h3>
            <button type="button" class="profile-modal-close" data-close-modal="editProfileModal" aria-label="Đóng">
                &times;
            </button>
        </div>

        <form method="post" action="${pageContext.request.contextPath}/profile/update" class="profile-form">
            <div class="profile-modal-body">
                <c:if test="${not empty errorMessage}">
                    <div class="alert-warning">
                        <c:out value="${errorMessage}"/>
                    </div>
                </c:if>

                <div class="profile-form-group">
                    <label for="profileFullName" class="profile-form-label">Họ và tên</label>
                    <input type="text"
                           id="profileFullName"
                           name="fullName"
                           class="profile-form-input"
                           value="<c:out value='${profileUser.fullName}' default='Nguyễn Văn A'/>"
                           placeholder="Nhập họ và tên"
                           required>
                </div>

                <div class="profile-form-group">
                    <label for="profileEmail" class="profile-form-label">Email</label>
                    <input type="email"
                           id="profileEmail"
                           name="email"
                           class="profile-form-input"
                           value="<c:out value='${profileUser.email}' default='user@email.com'/>"
                           placeholder="Nhập địa chỉ email"
                           required>
                </div>

                <div class="profile-form-group">
                    <label for="profilePhone" class="profile-form-label">Số điện thoại</label>
                    <input type="tel"
                           id="profilePhone"
                           name="phone"
                           class="profile-form-input"
                           value="<c:out value='${profileUser.phone}' default='+84 912 345 678'/>"
                           placeholder="Nhập số điện thoại">
                </div>

                <div class="profile-form-group">
                    <label for="profileAddress" class="profile-form-label">Địa chỉ</label>
                    <input type="text"
                           id="profileAddress"
                           name="address"
                           class="profile-form-input"
                           value="<c:out value='${profileUser.address}' default='123 Đường Láng, Hà Nội'/>"
                           placeholder="Nhập địa chỉ liên hệ">
                </div>
            </div>

            <div class="profile-modal-footer">
                <button type="button"
                        class="profile-modal-btn profile-modal-btn-cancel"
                        data-close-modal="editProfileModal">
                    Hủy
                </button>
                <button type="submit" class="profile-modal-btn profile-modal-btn-save">
                    Lưu thay đổi
                </button>
            </div>
        </form>
    </div>
</div>

<script>
    (function () {
        if (window.__profileModalBound) return;
        window.__profileModalBound = true;

        function openModal(modalId) {
            var modal = document.getElementById(modalId);
            if (!modal) return;
            modal.classList.add("is-open");
            modal.setAttribute("aria-hidden", "false");
            var firstInput = modal.querySelector("input");
            if (firstInput) firstInput.focus();
        }

        function closeModal(modalId) {
            var modal = document.getElementById(modalId);
            if (!modal) return;
            modal.classList.remove("is-open");
            modal.setAttribute("aria-hidden", "true");
        }

        document.addEventListener("click", function (event) {
            var openBtn = event.target.closest("[data-open-modal]");
            if (openBtn) {
                openModal(openBtn.getAttribute("data-open-modal"));
                return;
            }
            var closeBtn = event.target.closest("[data-close-modal]");
            if (closeBtn) {
                closeModal(closeBtn.getAttribute("data-close-modal"));
                return;
            }
            if (event.target.classList && event.target.classList.contains("profile-modal-backdrop")) {
                closeModal(event.target.id);
            }
        });

        document.addEventListener("keydown", function (event) {
            if (event.key === "Escape") {
                document.querySelectorAll(".profile-modal-backdrop.is-open").forEach(function (modal) {
                    closeModal(modal.id);
                });
            }
        });
    })();
</script>

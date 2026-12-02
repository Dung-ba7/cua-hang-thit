// FreshFoodManagement - Frontend scripts
document.addEventListener("DOMContentLoaded", () => {
    initPasswordToggles();
    initChangePasswordValidation();
});

function initPasswordToggles() {
    const toggleButtons = document.querySelectorAll(".toggle-password");
    toggleButtons.forEach((button) => {
        button.addEventListener("click", () => {
            const targetId = button.getAttribute("data-target");
            const input = document.getElementById(targetId);
            if (!input) {
                return;
            }
            const isHidden = input.type === "password";
            input.type = isHidden ? "text" : "password";
            button.setAttribute("aria-pressed", String(isHidden));
        });
    });
}

function initChangePasswordValidation() {
    const form = document.getElementById("changePasswordForm");
    if (!form) {
        return;
    }

    const currentInput = document.getElementById("currentPassword");
    const newInput = document.getElementById("newPassword");
    const confirmInput = document.getElementById("confirmPassword");

    const validators = {
        currentPassword: () => {
            if (!currentInput.value.trim()) {
                return "Vui lòng nhập mật khẩu hiện tại.";
            }
            return "";
        },
        newPassword: () => validateNewPassword(newInput.value, currentInput.value),
        confirmPassword: () => {
            if (!confirmInput.value) {
                return "Vui lòng xác nhận mật khẩu mới.";
            }
            if (confirmInput.value !== newInput.value) {
                return "Mật khẩu xác nhận không khớp.";
            }
            return "";
        }
    };

    const inputs = [currentInput, newInput, confirmInput];
    inputs.forEach((input) => {
        input.addEventListener("input", () => {
            setFieldError(input, "");
            if (input === newInput && confirmInput.value) {
                setFieldError(confirmInput, validators.confirmPassword());
            }
        });
        input.addEventListener("blur", () => {
            setFieldError(input, validators[input.id]());
        });
    });

    form.addEventListener("submit", (event) => {
        let hasError = false;
        inputs.forEach((input) => {
            const message = validators[input.id]();
            setFieldError(input, message);
            if (message) {
                hasError = true;
            }
        });

        if (hasError) {
            event.preventDefault();
        }
    });
}

function validateNewPassword(newPassword, currentPassword) {
    if (!newPassword) {
        return "Vui lòng nhập mật khẩu mới.";
    }
    if (newPassword.length < 8) {
        return "Mật khẩu mới phải có tối thiểu 8 ký tự.";
    }
    if (!/[A-Z]/.test(newPassword)) {
        return "Mật khẩu mới phải chứa ít nhất 1 chữ hoa.";
    }
    if (!/[0-9]/.test(newPassword)) {
        return "Mật khẩu mới phải chứa ít nhất 1 chữ số.";
    }
    if (!/[^A-Za-z0-9\s]/.test(newPassword)) {
        return "Mật khẩu mới phải chứa ít nhất 1 ký tự đặc biệt.";
    }
    if (currentPassword && newPassword === currentPassword) {
        return "Mật khẩu mới phải khác mật khẩu hiện tại.";
    }
    return "";
}

function setFieldError(input, message) {
    const errorEl = document.getElementById(input.id + "Error");
    if (errorEl) {
        errorEl.textContent = message;
    }
    input.classList.toggle("is-invalid", Boolean(message));
}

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

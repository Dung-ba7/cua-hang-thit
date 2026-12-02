(() => {
    "use strict";

    const form = document.getElementById("register-form");
    if (!form) return;

    const fields = Array.from(form.querySelectorAll("input"));
    const status = document.getElementById("register-status");
    const password = form.elements.namedItem("password");
    const confirmPassword = form.elements.namedItem("confirmPassword");
    const requiredMessages = {
        lastName: "Vui lòng nhập họ.",
        firstName: "Vui lòng nhập tên.",
        email: "Vui lòng nhập email.",
        password: "Vui lòng nhập mật khẩu.",
        confirmPassword: "Vui lòng xác nhận mật khẩu."
    };
    let submitted = false;

    function validate(field) {
        const isPassword = field.type === "password";
        const value = isPassword ? field.value : field.value.trim();
        let message = "";

        if (field.required && value === "") {
            message = requiredMessages[field.name];
        } else if (field.name === "email") {
            field.value = value;
            if (field.validity.typeMismatch) message = "Vui lòng nhập email hợp lệ.";
        } else if (field === confirmPassword && value !== password.value) {
            message = "Mật khẩu xác nhận chưa khớp.";
        }

        const error = document.getElementById(`${field.id}-error`);
        error.textContent = message;
        error.hidden = message === "";
        if (message) {
            field.setAttribute("aria-invalid", "true");
        } else {
            field.removeAttribute("aria-invalid");
        }
        return message === "";
    }

    // Preview only: prevent default before validating; never send registration data.
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        submitted = true;
        const invalidFields = fields.filter((field) => !validate(field));

        if (invalidFields.length) {
            status.textContent = "Vui lòng kiểm tra các trường được đánh dấu.";
            invalidFields[0].focus();
        } else {
            status.textContent = "Chức năng đăng ký chưa được kết nối.";
        }
    });

    fields.forEach((field) => {
        field.addEventListener("input", () => {
            status.textContent = "";
            if (!submitted) return;
            validate(field);
            if (field === password) validate(confirmPassword);
        });
    });

    // Disabled in markup so a missing script cannot enable normal submission.
    document.getElementById("register-submit").disabled = false;
})();

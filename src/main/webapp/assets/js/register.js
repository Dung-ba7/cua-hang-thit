(() => {
    "use strict";

    const form = document.getElementById("register-form");
    if (!form) return;

    const fields = Array.from(form.querySelectorAll("input:not([type='hidden'])"));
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
        } else if (field.name === "phone" && value !== "" && !/^0[35789][0-9]{8}$/.test(value)) {
            message = "Số điện thoại gồm 10 chữ số, bắt đầu bằng 03, 05, 07, 08 hoặc 09.";
        } else if (field === password && (value.length < 8 || value.length > 128)) {
            message = "Mật khẩu phải có từ 8 đến 128 ký tự.";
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

    form.addEventListener("submit", (event) => {
        submitted = true;
        const invalidFields = fields.filter((field) => !validate(field));

        if (invalidFields.length) {
            event.preventDefault();
            status.textContent = "Vui lòng kiểm tra các trường được đánh dấu.";
            invalidFields[0].focus();
        } else {
            status.textContent = "Đang gửi đăng ký…";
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

})();

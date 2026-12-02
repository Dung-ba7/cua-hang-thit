<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Đăng ký — FreshFoodManagement</title>
    <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/style.css">
    <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/register.css">
    <script src="${pageContext.request.contextPath}/assets/js/register.js" defer></script>
</head>
<body class="register-page">
<main class="register-panel" aria-labelledby="register-title">
    <h1 id="register-title">Đăng ký</h1>
    <%-- Frontend preview only: no submission until a backend contract is approved. --%>
    <form id="register-form" novalidate>
        <div class="register-field">
            <label for="lastName">Họ</label>
            <div class="register-control">
                <input id="lastName" name="lastName" type="text" autocomplete="family-name"
                       required aria-describedby="lastName-error">
                <p id="lastName-error" class="register-error" hidden></p>
            </div>
        </div>
        <div class="register-field">
            <label for="middleName">Tên đệm <span class="register-optional">(tùy chọn)</span></label>
            <div class="register-control">
                <input id="middleName" name="middleName" type="text" autocomplete="additional-name"
                       aria-describedby="middleName-error">
                <p id="middleName-error" class="register-error" hidden></p>
            </div>
        </div>
        <div class="register-field">
            <label for="firstName">Tên</label>
            <div class="register-control">
                <input id="firstName" name="firstName" type="text" autocomplete="given-name"
                       required aria-describedby="firstName-error">
                <p id="firstName-error" class="register-error" hidden></p>
            </div>
        </div>
        <div class="register-field">
            <label for="email">Email</label>
            <div class="register-control">
                <input id="email" name="email" type="email" autocomplete="email" spellcheck="false"
                       required aria-describedby="email-error">
                <p id="email-error" class="register-error" hidden></p>
            </div>
        </div>
        <div class="register-field">
            <label for="password">Mật khẩu</label>
            <div class="register-control">
                <input id="password" name="password" type="password" autocomplete="new-password"
                       required aria-describedby="password-error">
                <p id="password-error" class="register-error" hidden></p>
            </div>
        </div>
        <div class="register-field">
            <label for="confirmPassword">Xác nhận mật khẩu</label>
            <div class="register-control">
                <input id="confirmPassword" name="confirmPassword" type="password" autocomplete="new-password"
                       required aria-describedby="confirmPassword-error">
                <p id="confirmPassword-error" class="register-error" hidden></p>
            </div>
        </div>
        <div class="register-actions">
            <button id="register-submit" class="btn btn-primary" type="submit" disabled>Đăng ký</button>
        </div>
        <p id="register-status" class="register-status" role="status" aria-live="polite" aria-atomic="true"></p>
    </form>
    <p class="register-login">Đã có tài khoản?
        <a class="register-login-link" href="${pageContext.request.contextPath}/login">Đăng nhập</a>
    </p>

    <noscript><p class="register-note">Vui lòng bật JavaScript để kiểm tra biểu mẫu trong bản xem trước.</p></noscript>
</main>
</body>
</html>

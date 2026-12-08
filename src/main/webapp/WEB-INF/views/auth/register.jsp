<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib prefix="c" uri="jakarta.tags.core" %>
<% synchronized (session) {
    if (session.getAttribute("registrationCsrf") == null) {
        session.setAttribute("registrationCsrf", java.util.UUID.randomUUID().toString());
    }
} %>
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
    <c:if test="${registrationSuccess}">
        <p class="register-status" role="status">Đăng ký thành công. Tài khoản CUSTOMER đã được tạo.</p>
    </c:if>
    <form id="register-form" action="${pageContext.request.contextPath}/auth/register" method="post" novalidate>
        <input type="hidden" name="csrfToken" value="<c:out value='${sessionScope.registrationCsrf}'/>">
        <div class="register-field">
            <label for="lastName">Họ</label>
            <div class="register-control">
                <input id="lastName" name="lastName" type="text" autocomplete="family-name"
                       value="<c:out value='${values.lastName}'/>" maxlength="100" required aria-describedby="lastName-error">
                <p id="lastName-error" class="register-error"><c:out value="${errors.lastName}"/></p>
            </div>
        </div>
        <div class="register-field">
            <label for="middleName">Tên đệm <span class="register-optional">(tùy chọn)</span></label>
            <div class="register-control">
                <input id="middleName" name="middleName" type="text" autocomplete="additional-name"
                       value="<c:out value='${values.middleName}'/>" maxlength="100" aria-describedby="middleName-error">
                <p id="middleName-error" class="register-error"><c:out value="${errors.middleName}"/></p>
            </div>
        </div>
        <div class="register-field">
            <label for="firstName">Tên</label>
            <div class="register-control">
                <input id="firstName" name="firstName" type="text" autocomplete="given-name"
                       value="<c:out value='${values.firstName}'/>" maxlength="100" required aria-describedby="firstName-error">
                <p id="firstName-error" class="register-error"><c:out value="${errors.firstName}"/></p>
            </div>
        </div>
        <div class="register-field">
            <label for="email">Email</label>
            <div class="register-control">
                <input id="email" name="email" type="email" autocomplete="email" spellcheck="false"
                       value="<c:out value='${values.email}'/>" maxlength="100" required aria-describedby="email-error">
                <p id="email-error" class="register-error"><c:out value="${errors.email}"/></p>
            </div>
        </div>
        <div class="register-field">
            <label for="phone">Số điện thoại <span class="register-optional">(tùy chọn)</span></label>
            <div class="register-control">
                <input id="phone" name="phone" type="tel" autocomplete="tel" maxlength="10"
                       value="<c:out value='${values.phone}'/>" aria-describedby="phone-error">
                <p id="phone-error" class="register-error"><c:out value="${errors.phone}"/></p>
            </div>
        </div>
        <div class="register-field">
            <label for="password">Mật khẩu</label>
            <div class="register-control">
                <input id="password" name="password" type="password" autocomplete="new-password"
                       minlength="8" maxlength="128" required aria-describedby="password-error">
                <p id="password-error" class="register-error"><c:out value="${errors.password}"/></p>
            </div>
        </div>
        <div class="register-field">
            <label for="confirmPassword">Xác nhận mật khẩu</label>
            <div class="register-control">
                <input id="confirmPassword" name="confirmPassword" type="password" autocomplete="new-password"
                       maxlength="128" required aria-describedby="confirmPassword-error">
                <p id="confirmPassword-error" class="register-error"><c:out value="${errors.confirmPassword}"/></p>
            </div>
        </div>
        <div class="register-actions">
            <button id="register-submit" class="btn btn-primary" type="submit">Đăng ký</button>
        </div>
        <p id="register-status" class="register-status" role="status" aria-live="polite" aria-atomic="true"><c:out value="${errors.form}"/></p>
    </form>
    <p class="register-login">Đã có tài khoản?
        <a class="register-login-link" href="${pageContext.request.contextPath}/login">Đăng nhập</a>
    </p>

    <noscript><p class="register-note">Biểu mẫu sẽ được kiểm tra tại máy chủ khi gửi.</p></noscript>
</main>
</body>
</html>

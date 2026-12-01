<%@page contentType="text/html" pageEncoding="UTF-8"%>
<%@ taglib prefix="c" uri="jakarta.tags.core" %>
<%@ taglib prefix="fmt" uri="jakarta.tags.fmt" %>
<jsp:include page="/WEB-INF/views/layout/header.jsp"/>
<!DOCTYPE html>
<html lang="vi">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Đăng nhập</title>
        <link rel="stylesheet" href="style.css">
    </head>
    <body>
        <div class="login-container">
            <h1 class="login-title">Đăng nhập</h1>

            <form action="POST" class="login-form">
                <div class="form-group">
                    <label for="email">Email:</label>
                    <input type="email" id="email" name="email" required>
                </div>

                <div class="form-group password-group">
                    <div class="input-wrapper">
                                <label for="password">Mật khẩu:</label>
                                <input type="password" id="password" name="password" required>
                    </div>
                </div>
                <a href="#" class="forgot-password">Quên mật khẩu?</a>
                <div class="button-group">
                    <button type="submit" class="btn">Đăng nhập</button>
                    <button type ="submit" href="#" class="btn">Đăng ký tài khoản</button>
                </div>
            </form>
        </div>
    </body>
</html>
<jsp:include page="/WEB-INF/views/layout/footer.jsp"/>

<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib prefix="c" uri="jakarta.tags.core" %>
<c:set var="pageTitle" value="Đăng nhập - FreshFoodManagement" scope="request"/>
<jsp:include page="/WEB-INF/views/layout/header.jsp"/>

<link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/login.css">

<div class="login-page">
    <div class="login-container">
        <h1 class="login-title">Đăng nhập</h1>

        <form action="${pageContext.request.contextPath}/auth/login" method="POST" class="login-form">
            <div class="form-group">
                <label for="email">Email:</label>
                <div class="input-wrapper">
                    <input type="email" id="email" name="email" required>
                </div>
            </div>

            <div class="form-group password-group">
                <label for="password">Mật khẩu:</label>
                <div class="input-wrapper">
                    <input type="password" id="password" name="password" required>
                    <a href="${pageContext.request.contextPath}/auth/forgot-password" class="forgot-password">Quên mật khẩu</a>
                </div>
            </div>

            <div class="button-group">
                <button type="submit" class="btn">Đăng nhập</button>
                <a href="#" class="btn">Đăng ký tài khoản</a>
            </div>
        </form>
    </div>
</div>

<jsp:include page="/WEB-INF/views/layout/footer.jsp"/>

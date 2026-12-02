<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib prefix="c" uri="jakarta.tags.core" %>
<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><c:out value="${pageTitle}" default="FreshFoodManagement"/></title>
    <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/style.css">
</head>
<body>
<header class="navbar">
    <div class="container navbar-inner">
        <a class="brand" href="${pageContext.request.contextPath}/home">FreshFoodManagement</a>
        <nav class="nav-links">
            <a href="${pageContext.request.contextPath}/home">Trang chủ</a>
            <a href="${pageContext.request.contextPath}/products">Sản phẩm</a>
            <a href="#cart" id="headerCartBtn">Giỏ hàng (<span id="headerCartCount">0</span>)</a>
            <a href="${pageContext.request.contextPath}/change-password">Đổi mật khẩu</a>
            <a href="${pageContext.request.contextPath}/auth/login">Đăng nhập</a>
        </nav>
    </div>
</header>
<main class="container main-content">

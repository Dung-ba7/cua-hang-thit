<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib prefix="c" uri="jakarta.tags.core" %>
<jsp:include page="/WEB-INF/views/layout/header.jsp"/>

<section class="hero">
    <h1>FreshFoodManagement</h1>
    <p>Hệ thống quản lý thực phẩm sạch — kiến trúc Java JSP/Servlet theo mô hình MVC.</p>
    <div class="actions">
        <a class="btn btn-primary" href="${pageContext.request.contextPath}/products">Xem danh sách sản phẩm</a>
    </div>
</section>

<section class="grid">
    <div class="card">
        <h3>Controller</h3>
        <p>Tiếp nhận request HTTP và điều hướng luồng xử lý (<code>com.freshfood.controller</code>).</p>
    </div>
    <div class="card">
        <h3>Service &amp; DAO</h3>
        <p>Tách riêng nghiệp vụ và truy vấn SQL Server (<code>com.freshfood.service</code>, <code>com.freshfood.dao</code>).</p>
    </div>
    <div class="card">
        <h3>View (JSP + JSTL)</h3>
        <p>Hiển thị giao diện trong <code>/WEB-INF/views</code>, không truy cập trực tiếp file JSP.</p>
    </div>
</section>

<jsp:include page="/WEB-INF/views/layout/footer.jsp"/>

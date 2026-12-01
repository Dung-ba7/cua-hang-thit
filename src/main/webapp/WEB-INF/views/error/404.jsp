<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<jsp:include page="/WEB-INF/views/common/header.jsp"/>

<section class="hero">
    <h1>404 - Không tìm thấy trang</h1>
    <p>Đường dẫn bạn truy cập không tồn tại hoặc đã bị thay đổi.</p>
    <div class="actions">
        <a class="btn btn-primary" href="${pageContext.request.contextPath}/home">Quay về trang chủ</a>
    </div>
</section>

<jsp:include page="/WEB-INF/views/common/footer.jsp"/>

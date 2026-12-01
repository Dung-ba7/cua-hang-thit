<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib prefix="c" uri="jakarta.tags.core" %>
<%@ taglib prefix="fmt" uri="jakarta.tags.fmt" %>
<jsp:include page="/WEB-INF/views/layout/header.jsp"/>

<section class="section-header">
    <h1>Danh sách sản phẩm</h1>
</section>

<c:if test="${not empty errorMessage}">
    <div class="alert alert-warning">
        <c:out value="${errorMessage}"/>
    </div>
</c:if>

<c:choose>
    <c:when test="${empty products}">
        <p class="empty-state">Chưa có sản phẩm nào. Hãy cấu hình <code>db.properties</code> và tạo bảng <code>Products</code> trong SQL Server để hiển thị dữ liệu.</p>
    </c:when>
    <c:otherwise>
        <table class="data-table">
            <thead>
            <tr>
                <th>ID</th>
                <th>Tên sản phẩm</th>
                <th>Giá bán</th>
                <th>Đơn vị</th>
                <th>Tồn kho</th>
            </tr>
            </thead>
            <tbody>
            <c:forEach var="item" items="${products}">
                <tr>
                    <td><c:out value="${item.id}"/></td>
                    <td><c:out value="${item.name}"/></td>
                    <td><fmt:formatNumber value="${item.price}" type="number" groupingUsed="true"/> đ</td>
                    <td><c:out value="${item.unit}"/></td>
                    <td><c:out value="${item.stockQuantity}"/></td>
                </tr>
            </c:forEach>
            </tbody>
        </table>
    </c:otherwise>
</c:choose>

<jsp:include page="/WEB-INF/views/layout/footer.jsp"/>

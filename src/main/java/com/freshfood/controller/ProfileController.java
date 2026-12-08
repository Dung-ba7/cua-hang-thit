package com.freshfood.controller;

import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/**
 * Scaffold controller tạm thời cho màn hình xem, cập nhật hồ sơ cá nhân và đổi mật khẩu.
 * Khi có tính năng đăng nhập và database sẽ thay xử lý tạm bằng UserService + Session.
 */
@WebServlet(
        name = "ProfileController",
        urlPatterns = {"/profile", "/profile/edit", "/profile/update", "/profile/change-password"}
)
public class ProfileController extends HttpServlet {

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        request.setAttribute("pageTitle", "Hồ sơ cá nhân - FreshFoodManagement");

        String path = request.getServletPath();
        if ("/profile/change-password".equals(path)) {
            response.sendRedirect(request.getContextPath() + "/change-password");
            return;
        }
        if ("/profile/edit".equals(path)) {
            request.setAttribute("openEditModal", true);
        }

        request.getRequestDispatcher("/WEB-INF/views/profile/view.jsp").forward(request, response);
    }

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        request.setCharacterEncoding("UTF-8");
        request.setAttribute("pageTitle", "Hồ sơ cá nhân - FreshFoodManagement");

        if ("/profile/change-password".equals(request.getServletPath())) {
            handleChangePassword(request);
        } else {
            handleUpdateProfile(request);
        }

        request.getRequestDispatcher("/WEB-INF/views/profile/view.jsp").forward(request, response);
    }

    private void handleUpdateProfile(HttpServletRequest request) {
        String fullName = trimOrEmpty(request.getParameter("fullName"));
        String email = trimOrEmpty(request.getParameter("email"));
        String phone = trimOrEmpty(request.getParameter("phone"));
        String address = trimOrEmpty(request.getParameter("address"));

        Map<String, String> profileUser = new HashMap<>();
        profileUser.put("fullName", fullName);
        profileUser.put("email", email);
        profileUser.put("phone", phone);
        profileUser.put("address", address);
        request.setAttribute("profileUser", profileUser);

        if (fullName.isEmpty() || email.isEmpty()) {
            request.setAttribute("errorMessage", "Vui lòng nhập đầy đủ Họ và tên và Email.");
            request.setAttribute("openEditModal", true);
        } else {
            // Khi có DB và đăng nhập sẽ gọi UserService để cập nhật thông tin người dùng.
            request.setAttribute(
                    "successMessage",
                    "Cập nhật thông tin cá nhân thành công (dữ liệu hiển thị tạm — chưa lưu database)."
            );
        }
    }

    private void handleChangePassword(HttpServletRequest request) {
        String currentPassword = trimOrEmpty(request.getParameter("currentPassword"));
        String newPassword = trimOrEmpty(request.getParameter("newPassword"));
        String confirmPassword = trimOrEmpty(request.getParameter("confirmPassword"));

        if (currentPassword.isEmpty() || newPassword.isEmpty() || confirmPassword.isEmpty()) {
            request.setAttribute("passwordErrorMessage", "Vui lòng nhập đầy đủ các trường mật khẩu.");
            request.setAttribute("openChangePasswordModal", true);
        } else if (newPassword.length() < 6) {
            request.setAttribute("passwordErrorMessage", "Mật khẩu mới phải có ít nhất 6 ký tự.");
            request.setAttribute("openChangePasswordModal", true);
        } else if (!newPassword.equals(confirmPassword)) {
            request.setAttribute("passwordErrorMessage", "Xác nhận mật khẩu mới không khớp.");
            request.setAttribute("openChangePasswordModal", true);
        } else if (newPassword.equals(currentPassword)) {
            request.setAttribute("passwordErrorMessage", "Mật khẩu mới không được trùng mật khẩu hiện tại.");
            request.setAttribute("openChangePasswordModal", true);
        } else {
            // Khi có DB và đăng nhập sẽ xác thực mật khẩu hiện tại và cập nhật mật khẩu mới qua UserService.
            request.setAttribute(
                    "successMessage",
                    "Đổi mật khẩu thành công (chế độ dựng khung — chưa lưu database)."
            );
        }
    }

    private String trimOrEmpty(String value) {
        return value == null ? "" : value.trim();
    }
}

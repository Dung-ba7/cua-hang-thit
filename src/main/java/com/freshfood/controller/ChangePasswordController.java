package com.freshfood.controller;

import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import java.io.IOException;
import java.util.regex.Pattern;

/**
 * Handles the Change Password page (Phase 1: UI + mock validation without DB).
 */
@WebServlet("/change-password")
public class ChangePasswordController extends HttpServlet {

    // Temporary password for UI testing before connecting UserDAO / SQL Server.
    private static final String MOCK_CURRENT_PASSWORD = "Admin@123";
    private static final Pattern HAS_UPPERCASE = Pattern.compile(".*[A-Z].*");
    private static final Pattern HAS_DIGIT = Pattern.compile(".*[0-9].*");
    private static final Pattern HAS_SPECIAL = Pattern.compile(".*[^A-Za-z0-9\\s].*");

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        request.setAttribute("pageTitle", "Đổi mật khẩu - FreshFoodManagement");
        request.getRequestDispatcher("/WEB-INF/views/account/change-password.jsp").forward(request, response);
    }

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        request.setCharacterEncoding("UTF-8");

        String currentPassword = valueOrEmpty(request.getParameter("currentPassword"));
        String newPassword = valueOrEmpty(request.getParameter("newPassword"));
        String confirmPassword = valueOrEmpty(request.getParameter("confirmPassword"));

        String validationError = validate(currentPassword, newPassword, confirmPassword);
        if (validationError != null) {
            request.setAttribute("errorMessage", validationError);
        } else if (!MOCK_CURRENT_PASSWORD.equals(currentPassword)) {
            // TODO (Phase 2): Replace mock check with AuthService + UserDAO password hash verification.
            request.setAttribute("errorMessage",
                    "Mật khẩu hiện tại không đúng (bản test đang dùng tạm: Admin@123).");
        } else {
            // TODO (Phase 2): Update hashed password in SQL Server for the logged-in user.
            request.setAttribute("successMessage",
                    "Cập nhật mật khẩu thành công (chế độ test giao diện, chưa lưu DB).");
        }

        request.setAttribute("pageTitle", "Đổi mật khẩu - FreshFoodManagement");
        request.getRequestDispatcher("/WEB-INF/views/account/change-password.jsp").forward(request, response);
    }

    private String validate(String currentPassword, String newPassword, String confirmPassword) {
        if (currentPassword.isBlank() || newPassword.isEmpty() || confirmPassword.isEmpty()) {
            return "Vui lòng nhập đầy đủ các trường mật khẩu.";
        }
        if (newPassword.length() < 8
                || !HAS_UPPERCASE.matcher(newPassword).matches()
                || !HAS_DIGIT.matcher(newPassword).matches()
                || !HAS_SPECIAL.matcher(newPassword).matches()) {
            return "Mật khẩu mới phải tối thiểu 8 ký tự, gồm chữ hoa, số và ký tự đặc biệt.";
        }
        if (!newPassword.equals(confirmPassword)) {
            return "Xác nhận mật khẩu không khớp.";
        }
        if (newPassword.equals(currentPassword)) {
            return "Mật khẩu mới phải khác mật khẩu hiện tại.";
        }
        return null;
    }

    private String valueOrEmpty(String value) {
        return value == null ? "" : value;
    }
}

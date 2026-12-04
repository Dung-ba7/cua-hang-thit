package com.freshfood.controller;

import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;

import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

/**
 * Frontend scaffold controller for the Reset Password screen reached via email verification link.
 * Token verification and password update against PasswordResetTokens will be integrated in the backend phase.
 */
@WebServlet("/auth/reset-password")
public class ResetPasswordController extends HttpServlet {

    private static final String VIEW_PATH = "/WEB-INF/views/auth/reset-password.jsp";
    private static final String FLASH_SUCCESS = "resetPasswordSuccess";
    private static final String FLASH_ERROR = "resetPasswordError";

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        response.setHeader("Cache-Control", "no-store");
        request.setAttribute("pageTitle", "Đặt lại mật khẩu mới - FreshFoodManagement");

        String token = trimToEmpty(request.getParameter("token"));
        HttpSession session = request.getSession(false);
        if (session != null) {
            ForgotPasswordController.consumeFlash(session, request, FLASH_SUCCESS, "successMessage");
            ForgotPasswordController.consumeFlash(session, request, FLASH_ERROR, "errorMessage");
        }

        boolean hasSuccess = request.getAttribute("successMessage") != null;
        if (hasSuccess) {
            request.setAttribute("resetCompleted", true);
        } else if (token.isEmpty()) {
            request.setAttribute("invalidToken", true);
            if (request.getAttribute("errorMessage") == null) {
                request.setAttribute("errorMessage", "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.");
            }
        } else {
            request.setAttribute("token", token);
        }

        request.getRequestDispatcher(VIEW_PATH).forward(request, response);
    }

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        request.setCharacterEncoding("UTF-8");
        response.setCharacterEncoding("UTF-8");
        response.setHeader("Cache-Control", "no-store");

        String token = trimToEmpty(request.getParameter("token"));
        String newPassword = request.getParameter("newPassword");
        String confirmPassword = request.getParameter("confirmPassword");
        HttpSession session = request.getSession();

        if (token.isEmpty()) {
            session.setAttribute(FLASH_ERROR, "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.");
            response.sendRedirect(request.getContextPath() + "/auth/reset-password");
            return;
        }

        String validationError = validatePassword(newPassword, confirmPassword);
        if (validationError != null) {
            session.setAttribute(FLASH_ERROR, validationError);
            response.sendRedirect(buildRedirectWithToken(request.getContextPath(), token));
            return;
        }

        // Frontend preview flow until PasswordResetTokens verification backend is connected.
        session.setAttribute(
                FLASH_SUCCESS,
                "Đặt lại mật khẩu thành công (xem trước giao diện). Bạn có thể quay lại đăng nhập."
        );
        response.sendRedirect(buildRedirectWithToken(request.getContextPath(), token));
    }

    private static String buildRedirectWithToken(String contextPath, String token) {
        return contextPath + "/auth/reset-password?token="
                + URLEncoder.encode(token, StandardCharsets.UTF_8);
    }

    private static String validatePassword(String newPassword, String confirmPassword) {
        if (newPassword == null || newPassword.length() < 8) {
            return "Mật khẩu mới phải có tối thiểu 8 ký tự.";
        }
        if (!newPassword.matches(".*[A-Z].*")
                || !newPassword.matches(".*[0-9].*")
                || !newPassword.matches(".*[^A-Za-z0-9\\s].*")) {
            return "Mật khẩu mới phải gồm chữ hoa, chữ số và ký tự đặc biệt.";
        }
        if (!newPassword.equals(confirmPassword)) {
            return "Mật khẩu xác nhận không khớp.";
        }
        return null;
    }

    private static String trimToEmpty(String value) {
        return value == null ? "" : value.strip();
    }
}

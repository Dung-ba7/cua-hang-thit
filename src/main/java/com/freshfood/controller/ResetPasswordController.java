package com.freshfood.controller;

import com.freshfood.service.PasswordResetService;
import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;

import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.sql.SQLException;
import java.util.Objects;

/**
 * Displays and processes password resets authenticated via email verification tokens.
 */
@WebServlet("/auth/reset-password")
public class ResetPasswordController extends HttpServlet {

    private static final String VIEW_PATH = "/WEB-INF/views/auth/reset-password.jsp";
    private static final String FLASH_SUCCESS = "resetPasswordSuccess";
    private static final String FLASH_ERROR = "resetPasswordError";
    private static final String INVALID_TOKEN_MESSAGE =
            "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.";

    private final PasswordResetService passwordResetService;

    public ResetPasswordController() {
        this(new PasswordResetService());
    }

    public ResetPasswordController(PasswordResetService passwordResetService) {
        this.passwordResetService = Objects.requireNonNull(
                passwordResetService, "passwordResetService must not be null");
    }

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

        if (request.getAttribute("successMessage") != null) {
            request.setAttribute("resetCompleted", true);
        } else {
            boolean validToken = false;
            try {
                validToken = passwordResetService.isTokenValid(token);
            } catch (SQLException ex) {
                request.setAttribute("errorMessage", "Không thể kiểm tra liên kết đặt lại mật khẩu lúc này.");
            }

            if (!validToken) {
                request.setAttribute("invalidToken", true);
                if (request.getAttribute("errorMessage") == null) {
                    request.setAttribute("errorMessage", INVALID_TOKEN_MESSAGE);
                }
            } else {
                request.setAttribute("token", token);
            }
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

        try {
            PasswordResetService.ResetResult result =
                    passwordResetService.resetPassword(token, newPassword, confirmPassword);
            if (result.success()) {
                session.setAttribute(FLASH_SUCCESS, result.message());
                response.sendRedirect(request.getContextPath() + "/auth/reset-password");
                return;
            }

            session.setAttribute(FLASH_ERROR, result.message());
            if (result.tokenInvalid()) {
                response.sendRedirect(request.getContextPath() + "/auth/reset-password");
            } else {
                response.sendRedirect(buildRedirectWithToken(request.getContextPath(), token));
            }
        } catch (SQLException ex) {
            session.setAttribute(FLASH_ERROR, "Không thể cập nhật mật khẩu lúc này. Vui lòng thử lại sau.");
            response.sendRedirect(token.isEmpty()
                    ? request.getContextPath() + "/auth/reset-password"
                    : buildRedirectWithToken(request.getContextPath(), token));
        }
    }

    private static String buildRedirectWithToken(String contextPath, String token) {
        return contextPath + "/auth/reset-password?token="
                + URLEncoder.encode(token, StandardCharsets.UTF_8);
    }

    private static String trimToEmpty(String value) {
        return value == null ? "" : value.strip();
    }
}

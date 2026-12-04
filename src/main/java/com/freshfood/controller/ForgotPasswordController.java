package com.freshfood.controller;

import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;

import java.io.IOException;
import java.util.Locale;
import java.util.UUID;

/**
 * Frontend scaffold controller for the Forgot Password screen.
 * Email sending and PasswordResetTokens persistence will be integrated in the backend phase.
 */
@WebServlet("/auth/forgot-password")
public class ForgotPasswordController extends HttpServlet {

    private static final String VIEW_PATH = "/WEB-INF/views/auth/forgot-password.jsp";
    private static final String FLASH_SUCCESS = "forgotPasswordSuccess";
    private static final String FLASH_ERROR = "forgotPasswordError";
    private static final String FLASH_EMAIL = "forgotPasswordEmail";
    private static final String FLASH_DEMO_TOKEN = "forgotPasswordDemoToken";
    private static final String EMAIL_REGEX =
            "[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\\.)+[A-Za-z]{2,63}";

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        response.setHeader("Cache-Control", "no-store");
        request.setAttribute("pageTitle", "Quên mật khẩu - FreshFoodManagement");

        HttpSession session = request.getSession(false);
        if (session != null) {
            consumeFlash(session, request, FLASH_SUCCESS, "successMessage");
            consumeFlash(session, request, FLASH_ERROR, "errorMessage");
            consumeFlash(session, request, FLASH_EMAIL, "emailValue");
            consumeFlash(session, request, FLASH_DEMO_TOKEN, "demoResetToken");
        }

        request.getRequestDispatcher(VIEW_PATH).forward(request, response);
    }

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        request.setCharacterEncoding("UTF-8");
        response.setCharacterEncoding("UTF-8");
        response.setHeader("Cache-Control", "no-store");

        String rawEmail = request.getParameter("email");
        String email = rawEmail == null ? "" : rawEmail.strip().toLowerCase(Locale.ROOT);
        HttpSession session = request.getSession();

        if (email.isEmpty() || email.length() > 100 || !email.matches(EMAIL_REGEX)) {
            session.setAttribute(FLASH_ERROR, "Vui lòng nhập email hợp lệ, tối đa 100 ký tự.");
            session.setAttribute(FLASH_EMAIL, email);
            response.sendRedirect(request.getContextPath() + "/auth/forgot-password");
            return;
        }

        // Frontend preview flow until email verification backend is connected.
        session.setAttribute(
                FLASH_SUCCESS,
                "Nếu email tồn tại trong hệ thống, liên kết xác thực đặt lại mật khẩu đã được gửi."
        );
        session.setAttribute(FLASH_DEMO_TOKEN, UUID.randomUUID().toString());
        response.sendRedirect(request.getContextPath() + "/auth/forgot-password");
    }

    static void consumeFlash(
            HttpSession session,
            HttpServletRequest request,
            String sessionKey,
            String requestKey) {
        Object value = session.getAttribute(sessionKey);
        if (value != null) {
            request.setAttribute(requestKey, value);
            session.removeAttribute(sessionKey);
        }
    }
}

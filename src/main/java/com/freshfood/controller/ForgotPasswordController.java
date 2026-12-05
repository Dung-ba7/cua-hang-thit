package com.freshfood.controller;

import com.freshfood.service.EmailSender;
import com.freshfood.service.PasswordResetService;
import com.freshfood.service.SmtpEmailSender;
import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;

import java.io.IOException;
import java.sql.SQLException;
import java.util.Locale;
import java.util.Objects;

/**
 * Displays and processes forgot-password email verification requests.
 */
@WebServlet("/auth/forgot-password")
public class ForgotPasswordController extends HttpServlet {

    private static final String VIEW_PATH = "/WEB-INF/views/auth/forgot-password.jsp";
    private static final String FLASH_SUCCESS = "forgotPasswordSuccess";
    private static final String FLASH_ERROR = "forgotPasswordError";
    private static final String FLASH_EMAIL = "forgotPasswordEmail";

    private final PasswordResetService passwordResetService;

    public ForgotPasswordController() {
        this(new PasswordResetService());
    }

    public ForgotPasswordController(PasswordResetService passwordResetService) {
        this.passwordResetService = Objects.requireNonNull(
                passwordResetService, "passwordResetService must not be null");
    }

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

        try {
            String resetEndpointUrl = resolveResetEndpointUrl(request);
            PasswordResetService.RequestResetResult result =
                    passwordResetService.requestPasswordReset(email, resetEndpointUrl);

            if (!result.validInput()) {
                session.setAttribute(FLASH_ERROR, result.message());
                session.setAttribute(FLASH_EMAIL, email);
            } else {
                session.setAttribute(FLASH_SUCCESS, result.message());
            }
        } catch (EmailSender.EmailDeliveryException ex) {
            session.setAttribute(
                    FLASH_ERROR,
                    "Không thể gửi email xác thực lúc này. Vui lòng kiểm tra cấu hình SMTP hoặc thử lại sau.");
            session.setAttribute(FLASH_EMAIL, email);
        } catch (SQLException ex) {
            session.setAttribute(
                    FLASH_ERROR,
                    "Hệ thống đang bận, không thể xử lý yêu cầu. Vui lòng thử lại sau.");
            session.setAttribute(FLASH_EMAIL, email);
        }

        response.sendRedirect(request.getContextPath() + "/auth/forgot-password");
    }

    private static String resolveResetEndpointUrl(HttpServletRequest request) {
        String scheme = request.getScheme();
        int port = request.getServerPort();
        boolean isDefaultPort = ("http".equalsIgnoreCase(scheme) && port == 80)
                || ("https".equalsIgnoreCase(scheme) && port == 443);
        String portSegment = isDefaultPort ? "" : ":" + port;
        String fallbackBaseUrl = scheme + "://" + request.getServerName() + portSegment + request.getContextPath();
        return SmtpEmailSender.resolveAppBaseUrl(fallbackBaseUrl) + "/auth/reset-password";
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

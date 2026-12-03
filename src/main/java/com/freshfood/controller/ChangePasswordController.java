package com.freshfood.controller;

import com.freshfood.model.Users;
import com.freshfood.service.UserService;
import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;

import java.io.IOException;
import java.sql.SQLException;
import java.util.Objects;

/**
 * Controller xử lý hiển thị và cập nhật mật khẩu cho người dùng đã đăng nhập.
 */
@WebServlet("/change-password")
public class ChangePasswordController extends HttpServlet {

    private static final String VIEW_PATH = "/WEB-INF/views/account/change-password.jsp";
    private static final String FLASH_SUCCESS_KEY = "changePasswordSuccess";
    private static final String[] SESSION_USER_KEYS = {"currentUser", "user", "loggedInUser"};

    private final UserService userService;

    public ChangePasswordController() {
        this(new UserService());
    }

    public ChangePasswordController(UserService userService) {
        this.userService = Objects.requireNonNull(userService, "userService must not be null");
    }

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        response.setHeader("Cache-Control", "no-store");
        HttpSession session = request.getSession(false);
        if (resolveSessionUserId(session) == null) {
            response.sendRedirect(request.getContextPath() + "/auth/login");
            return;
        }

        Object successMessage = session.getAttribute(FLASH_SUCCESS_KEY);
        if (successMessage instanceof String message && !message.isEmpty()) {
            session.removeAttribute(FLASH_SUCCESS_KEY);
            request.setAttribute("successMessage", message);
        }

        request.setAttribute("pageTitle", "Đổi mật khẩu - FreshFoodManagement");
        request.getRequestDispatcher(VIEW_PATH).forward(request, response);
    }

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        request.setCharacterEncoding("UTF-8");
        response.setCharacterEncoding("UTF-8");
        response.setHeader("Cache-Control", "no-store");

        HttpSession session = request.getSession(false);
        Integer userId = resolveSessionUserId(session);
        if (userId == null) {
            response.sendRedirect(request.getContextPath() + "/auth/login");
            return;
        }

        String currentPassword = valueOrEmpty(request.getParameter("currentPassword"));
        String newPassword = valueOrEmpty(request.getParameter("newPassword"));
        String confirmPassword = valueOrEmpty(request.getParameter("confirmPassword"));

        try {
            UserService.ChangePasswordResult result =
                    userService.changePassword(userId, currentPassword, newPassword, confirmPassword);

            if (result.success()) {
                syncSessionUserPassword(session, result.newPasswordHash());
                session.setAttribute(FLASH_SUCCESS_KEY, result.message());
                response.sendRedirect(request.getContextPath() + "/change-password");
                return;
            }
            request.setAttribute("errorMessage", result.message());
        } catch (SQLException | IllegalStateException exception) {
            // Không trả chi tiết lỗi SQL/credential ra giao diện.
            request.setAttribute("errorMessage", "Không thể đổi mật khẩu lúc này. Vui lòng thử lại sau.");
        }

        request.setAttribute("pageTitle", "Đổi mật khẩu - FreshFoodManagement");
        request.getRequestDispatcher(VIEW_PATH).forward(request, response);
    }

    private Integer resolveSessionUserId(HttpSession session) {
        if (session == null) {
            return null;
        }
        for (String key : SESSION_USER_KEYS) {
            Object value = session.getAttribute(key);
            if (value instanceof Users user && user.getUserId() > 0) {
                return user.getUserId();
            }
        }
        Object rawId = session.getAttribute("userId");
        if (rawId instanceof Number number && number.intValue() > 0) {
            return number.intValue();
        }
        return null;
    }

    private void syncSessionUserPassword(HttpSession session, String newPasswordHash) {
        if (session == null || newPasswordHash == null) {
            return;
        }
        for (String key : SESSION_USER_KEYS) {
            Object value = session.getAttribute(key);
            if (value instanceof Users user) {
                user.setPassword(newPasswordHash);
            }
        }
    }

    private String valueOrEmpty(String value) {
        return value == null ? "" : value;
    }
}

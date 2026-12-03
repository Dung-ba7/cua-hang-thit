package com.freshfood.controller;

import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import java.io.IOException;
import java.sql.SQLException;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import com.freshfood.dao.UserDAO;
import com.freshfood.util.PasswordUtil;

/** Displays and processes customer registration. */
@WebServlet("/auth/register")
public class RegisterController extends HttpServlet {

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        response.setHeader("Cache-Control", "no-store");
        Object success = request.getSession().getAttribute("registrationSuccess");
        request.getSession().removeAttribute("registrationSuccess");
        request.setAttribute("registrationSuccess", Boolean.TRUE.equals(success));
        request.getRequestDispatcher("/WEB-INF/views/auth/register.jsp").forward(request, response);
    }

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        request.setCharacterEncoding("UTF-8");
        response.setCharacterEncoding("UTF-8");
        response.setHeader("Cache-Control", "no-store");
        Map<String, String> values = new LinkedHashMap<>();
        for (String field : new String[]{"lastName", "middleName", "firstName", "email", "phone"}) {
            String value = request.getParameter(field);
            values.put(field, value == null ? "" : value.strip());
        }
        values.put("email", values.get("email").toLowerCase(Locale.ROOT));
        String password = request.getParameter("password");
        String confirmation = request.getParameter("confirmPassword");
        Map<String, String> errors = validate(values, password, confirmation);
        String token = request.getParameter("csrfToken");
        Object expected = request.getSession().getAttribute("registrationCsrf");
        if (!(expected instanceof String) || !expected.equals(token)) {
            errors.put("form", "Phiên biểu mẫu đã hết hạn. Vui lòng gửi lại.");
        }
        if (errors.isEmpty()) {
            UserDAO dao = new UserDAO();
            try {
                if (dao.existsByEmail(values.get("email"))) {
                    errors.put("email", "Email đã được sử dụng.");
                }
                if (dao.existsByPhone(values.get("phone"))) {
                    errors.put("phone", "Số điện thoại đã được sử dụng.");
                }
                if (errors.isEmpty()) {
                    String fullName = fullName(values);
                    UserDAO.RegistrationResult result = dao.registerCustomer(values.get("email"),
                            PasswordUtil.hash(password), fullName, values.get("phone"));
                    if (result == UserDAO.RegistrationResult.CREATED) {
                        request.getSession().setAttribute("registrationSuccess", true);
                        request.getSession().setAttribute("registrationCsrf", UUID.randomUUID().toString());
                        response.sendRedirect(request.getContextPath() + "/auth/register");
                        return;
                    }
                    errors.put("form", result == UserDAO.RegistrationResult.DUPLICATE_CONTACT
                            ? "Email hoặc số điện thoại đã được sử dụng."
                            : "Đăng ký tạm thời không khả dụng. Vui lòng thử lại sau.");
                }
            } catch (SQLException | IllegalStateException exception) {
                // Do not log credentials, submitted values or driver exception messages.
                errors.put("form", "Đăng ký tạm thời không khả dụng. Vui lòng thử lại sau.");
            }
        }
        request.setAttribute("values", values);
        request.setAttribute("errors", errors);
        request.getRequestDispatcher("/WEB-INF/views/auth/register.jsp").forward(request, response);
    }

    static String fullName(Map<String, String> values) {
        return String.join(" ", values.get("lastName"), values.get("middleName"), values.get("firstName"))
                .replaceAll("\\s+", " ").strip();
    }

    static Map<String, String> validate(Map<String, String> values, String password, String confirmation) {
        Map<String, String> errors = new LinkedHashMap<>();
        if (values.get("lastName").isEmpty()) errors.put("lastName", "Vui lòng nhập họ.");
        if (values.get("firstName").isEmpty()) errors.put("firstName", "Vui lòng nhập tên.");
        if (fullName(values).length() > 100) errors.put("firstName", "Họ tên tối đa 100 ký tự.");
        String email = values.get("email");
        if (email.length() > 100 || !email.matches("[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\\.)+[A-Za-z]{2,63}")) {
            errors.put("email", "Vui lòng nhập email hợp lệ, tối đa 100 ký tự.");
        }
        String phone = values.get("phone");
        if (!phone.isEmpty() && !phone.matches("0[35789][0-9]{8}")) {
            errors.put("phone", "Số điện thoại gồm 10 chữ số, bắt đầu bằng 03, 05, 07, 08 hoặc 09.");
        }
        if (password == null || password.length() < 8 || password.length() > 128) {
            errors.put("password", "Mật khẩu phải có từ 8 đến 128 ký tự.");
        }
        if (confirmation == null || !confirmation.equals(password)) {
            errors.put("confirmPassword", "Mật khẩu xác nhận chưa khớp.");
        }
        return errors;
    }
}

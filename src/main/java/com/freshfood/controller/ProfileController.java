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
 * Scaffold controller tạm thời cho màn hình xem và cập nhật hồ sơ cá nhân.
 * Khi có tính năng đăng nhập và database sẽ thay Map tạm bằng UserService + Session.
 */
@WebServlet(name = "ProfileController", urlPatterns = {"/profile", "/profile/edit", "/profile/update"})
public class ProfileController extends HttpServlet {

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        request.setAttribute("pageTitle", "Hồ sơ cá nhân - FreshFoodManagement");

        if ("/profile/edit".equals(request.getServletPath())) {
            request.setAttribute("openEditModal", true);
        }

        request.getRequestDispatcher("/WEB-INF/views/profile/view.jsp").forward(request, response);
    }

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        request.setCharacterEncoding("UTF-8");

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
        request.setAttribute("pageTitle", "Hồ sơ cá nhân - FreshFoodManagement");

        if (fullName.isEmpty() || email.isEmpty()) {
            request.setAttribute("errorMessage", "Vui lòng nhập đầy đủ Họ và tên và Email.");
            request.setAttribute("openEditModal", true);
        } else {
            // TODO: Lưu thông tin xuống Database thông qua UserService khi đã có DB và đăng nhập.
            request.setAttribute("successMessage", "Cập nhật thông tin cá nhân thành công (dữ liệu hiển thị tạm — chưa lưu database).");
        }

        request.getRequestDispatcher("/WEB-INF/views/profile/view.jsp").forward(request, response);
    }

    private String trimOrEmpty(String value) {
        return value == null ? "" : value.trim();
    }
}

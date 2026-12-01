package com.freshfood.controller;

import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import java.io.IOException;

/**
 * Scaffold controller tạm thời cho màn hình xem hồ sơ cá nhân.
 * Khi có tính năng đăng nhập và database sẽ nạp đối tượng user từ Session/Service.
 */
@WebServlet(name = "ProfileController", urlPatterns = {"/profile"})
public class ProfileController extends HttpServlet {

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        request.setAttribute("pageTitle", "Hồ sơ cá nhân - FreshFoodManagement");
        request.getRequestDispatcher("/WEB-INF/views/profile/view.jsp").forward(request, response);
    }
}

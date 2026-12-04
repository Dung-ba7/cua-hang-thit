package com.freshfood.controller;

import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import java.io.IOException;
import java.sql.SQLException;
import com.freshfood.dao.ProductDAO;
import com.google.gson.Gson;

/**
 * Displays the application home page.
 */
@WebServlet("/home")
public class HomeController extends HttpServlet {

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        request.setAttribute("pageTitle", "Trang chủ - FreshFoodManagement");
        try {
            request.setAttribute("catalogJson", new Gson().toJson(new ProductDAO().listStorefront()));
        } catch (SQLException exception) {
            request.setAttribute("catalogJson", "[]");
            request.setAttribute("errorMessage", "Không thể tải sản phẩm lúc này. Vui lòng thử lại sau.");
        }
        request.getRequestDispatcher("/WEB-INF/views/home.jsp").forward(request, response);
    }
}

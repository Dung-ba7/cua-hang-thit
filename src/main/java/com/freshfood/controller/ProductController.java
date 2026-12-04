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

@WebServlet(name = "ProductController", urlPatterns = {"/products"})
public class ProductController extends HttpServlet {

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        request.setAttribute("pageTitle", "Menu Thịt mát & Hải sản — FreshFood");
        try {
            request.setAttribute("catalogJson", new Gson().toJson(new ProductDAO().listStorefront()));
        } catch (SQLException exception) {
            request.setAttribute("catalogJson", "[]");
            request.setAttribute("errorMessage", "Không thể tải sản phẩm lúc này. Vui lòng thử lại sau.");
        }
        request.getRequestDispatcher("/WEB-INF/views/product/list.jsp").forward(request, response);
    }
}

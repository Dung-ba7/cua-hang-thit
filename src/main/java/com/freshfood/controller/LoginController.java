package com.freshfood.controller;

import com.freshfood.dao.UserDAO;
import com.freshfood.model.Users;
import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;

import java.io.IOException;
import java.sql.SQLException;

@WebServlet(name = "LoginController", urlPatterns = {"/login"})
public class LoginController extends HttpServlet {
    protected void doGet(HttpServletRequest request, HttpServletResponse response) throws ServletException, IOException {
        request.setAttribute("pageTitle", "");
        request.getRequestDispatcher("WEB-INF/views/auth/login.jsp").forward(request, response);
    }

    protected void doPost(HttpServletRequest request, HttpServletResponse response) throws ServletException, IOException {
        String email = request.getParameter("email");
        String password = request.getParameter("password");

        UserDAO userDAO = new UserDAO();
        try {
            Users u = userDAO.findByEmail(email.trim());
            HttpSession session = request.getSession(true);
            session.setAttribute("currentUser",u);
            response.sendRedirect(request.getContextPath() + "/home");

        } catch (SQLException e) {
            throw new RuntimeException(e);
        }


    }

}

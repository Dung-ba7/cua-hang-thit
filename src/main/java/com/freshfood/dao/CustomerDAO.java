package com.freshfood.dao;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;

public class CustomerDAO {
    /** Never identifies or links an existing customer by a guest-supplied phone. */
    public int resolve(Connection connection, Integer userId, String name, String phone, String address)
            throws SQLException {
        if (userId != null) {
            try (PreparedStatement statement = connection.prepareStatement("""
                    SELECT u.user_id FROM dbo.Users u JOIN dbo.Roles r ON r.role_id = u.role_id
                    WHERE u.user_id = ? AND u.is_active = 1 AND r.role_code = 'CUSTOMER'
                    """)) {
                statement.setInt(1, userId);
                try (ResultSet result = statement.executeQuery()) {
                    if (!result.next()) throw new CustomerException("SESSION_INVALID");
                }
            }
            try (PreparedStatement statement = connection.prepareStatement(
                    "SELECT customer_id FROM dbo.Customers WHERE user_id = ?")) {
                statement.setInt(1, userId);
                try (ResultSet result = statement.executeQuery()) {
                    if (result.next()) return result.getInt(1);
                }
            }
        }
        try (PreparedStatement statement = connection.prepareStatement(
                "SELECT 1 FROM dbo.Customers WHERE phone = ?")) {
            statement.setString(1, phone);
            try (ResultSet result = statement.executeQuery()) {
                if (result.next()) throw new CustomerException("PHONE_IN_USE");
            }
        }
        try (PreparedStatement statement = connection.prepareStatement("""
                INSERT INTO dbo.Customers (user_id, customer_group, full_name, phone, default_address)
                OUTPUT inserted.customer_id VALUES (?, 'NEW', ?, ?, ?)
                """)) {
            if (userId == null) statement.setNull(1, Types.INTEGER);
            else statement.setInt(1, userId);
            statement.setNString(2, name);
            statement.setString(3, phone);
            statement.setNString(4, address);
            try (ResultSet result = statement.executeQuery()) {
                if (!result.next()) throw new SQLException("Customer insert returned no key");
                return result.getInt(1);
            }
        } catch (SQLException exception) {
            if (exception.getErrorCode() == 2601 || exception.getErrorCode() == 2627) {
                throw new CustomerException("PHONE_IN_USE");
            }
            throw exception;
        }
    }

    public static final class CustomerException extends SQLException {
        public CustomerException(String code) { super(code); }
    }
}

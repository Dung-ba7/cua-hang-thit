package com.freshfood.dao;

import com.freshfood.util.DatabaseConnection;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;

/** Customer registration persistence. All connections are owned by each operation. */
public class UserDAO {
    public enum RegistrationResult {
        CREATED, DUPLICATE_CONTACT, CUSTOMER_ROLE_MISSING
    }

    public boolean existsByEmail(String email) throws SQLException {
        return exists("SELECT 1 FROM dbo.Users WHERE email = ?", email);
    }

    public boolean existsByPhone(String phone) throws SQLException {
        return phone != null && !phone.isBlank()
                && exists("SELECT 1 FROM dbo.Users WHERE phone = ?", phone);
    }

    private boolean exists(String sql, String value) throws SQLException {
        try (Connection connection = DatabaseConnection.open();
             PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setString(1, value);
            try (ResultSet result = statement.executeQuery()) {
                return result.next();
            }
        }
    }

    /**
     * The caller supplies validated contact data and a PasswordUtil hash, never plaintext.
     * Role lookup and insert are one statement; unique constraints arbitrate concurrent requests.
     */
    public RegistrationResult registerCustomer(String email, String passwordHash,
                                               String fullName, String phone) throws SQLException {
        if (passwordHash == null || !passwordHash.startsWith("pbkdf2_sha256$")) {
            throw new IllegalArgumentException("A PasswordUtil hash is required");
        }
        String sql = """
                INSERT INTO dbo.Users (email, password_hash, full_name, phone, role_id)
                OUTPUT inserted.user_id
                SELECT ?, ?, ?, ?, role_id FROM dbo.Roles WHERE role_code = ?
                """;
        try (Connection connection = DatabaseConnection.open();
             PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setString(1, email);
            statement.setString(2, passwordHash);
            statement.setNString(3, fullName);
            if (phone == null || phone.isBlank()) {
                statement.setNull(4, Types.VARCHAR);
            } else {
                statement.setString(4, phone);
            }
            statement.setString(5, "CUSTOMER");
            try (ResultSet result = statement.executeQuery()) {
                return result.next() ? RegistrationResult.CREATED : RegistrationResult.CUSTOMER_ROLE_MISSING;
            }
        } catch (SQLException exception) {
            for (SQLException current = exception; current != null; current = current.getNextException()) {
                if (current.getErrorCode() == 2601 || current.getErrorCode() == 2627) {
                    return RegistrationResult.DUPLICATE_CONTACT;
                }
            }
            throw exception;
        }
    }
}

package com.freshfood.dao;

import com.freshfood.model.Users;
import com.freshfood.util.DatabaseConnection;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.sql.Types;
import java.time.LocalDateTime;

/** User persistence operations. All connections are owned by each operation. */
public class UserDAO {
    private static final String USER_COLUMNS = """
            user_id, email, password_hash, full_name, phone, address, avatar_url,
            role_id, is_active, created_at, updated_at, last_login_at
            """;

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

    /** Finds a user by primary key, returning null if not found. */
    public Users findById(int userId) throws SQLException {
        String sql = "SELECT " + USER_COLUMNS + " FROM dbo.Users WHERE user_id = ?";
        try (Connection connection = DatabaseConnection.open();
             PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setInt(1, userId);
            try (ResultSet result = statement.executeQuery()) {
                return result.next() ? mapUser(result) : null;
            }
        }
    }

    /** Finds a user by email address (case-insensitive in SQL Server collation), returning null if not found. */
    public Users findByEmail(String email) throws SQLException {
        if (email == null || email.isBlank()) {
            return null;
        }
        String sql = "SELECT " + USER_COLUMNS + " FROM dbo.Users WHERE email = ?";
        try (Connection connection = DatabaseConnection.open();
             PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setString(1, email.trim());
            try (ResultSet result = statement.executeQuery()) {
                return result.next() ? mapUser(result) : null;
            }
        }
    }

    /** Updates the password hash of an active user; rejects unhashed plaintext passwords. */
    public boolean updatePassword(int userId, String newPasswordHash) throws SQLException {
        if (newPasswordHash == null || !newPasswordHash.startsWith("pbkdf2_sha256$")) {
            throw new IllegalArgumentException("A PasswordUtil hash is required");
        }
        String sql = "UPDATE dbo.Users SET password_hash = ?, updated_at = SYSDATETIME() "
                + "WHERE user_id = ? AND is_active = 1";
        try (Connection connection = DatabaseConnection.open();
             PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setString(1, newPasswordHash);
            statement.setInt(2, userId);
            return statement.executeUpdate() > 0;
        }
    }

    private Users mapUser(ResultSet result) throws SQLException {
        return Users.builder()
                .userId(result.getInt("user_id"))
                .email(result.getString("email"))
                .password(result.getString("password_hash"))
                .fullName(result.getNString("full_name"))
                .phone(result.getString("phone"))
                .address(result.getNString("address"))
                .avatarUrl(result.getString("avatar_url"))
                .roleId(result.getInt("role_id"))
                .isActive(result.getBoolean("is_active"))
                .createdAt(toLocalDateTime(result.getTimestamp("created_at")))
                .updatedAt(toLocalDateTime(result.getTimestamp("updated_at")))
                .lastLoginAt(toLocalDateTime(result.getTimestamp("last_login_at")))
                .build();
    }

    private LocalDateTime toLocalDateTime(Timestamp timestamp) {
        return timestamp == null ? null : timestamp.toLocalDateTime();
    }
}

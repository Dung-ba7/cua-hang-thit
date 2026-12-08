package com.freshfood.dao;

import com.freshfood.model.PasswordResetToken;
import com.freshfood.util.DatabaseConnection;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDateTime;

/**
 * Persistence operations for dbo.PasswordResetTokens.
 */
public class PasswordResetTokenDAO {

    /**
     * Marks any existing active tokens for the user as used and inserts a new token atomically.
     */
    public void createToken(int userId, String tokenHash, LocalDateTime expiresAt) throws SQLException {
        if (tokenHash == null || tokenHash.isBlank()) {
            throw new IllegalArgumentException("tokenHash must not be blank");
        }
        if (expiresAt == null) {
            throw new IllegalArgumentException("expiresAt must not be null");
        }

        String invalidateSql = """
                UPDATE dbo.PasswordResetTokens
                SET used_at = SYSDATETIME()
                WHERE user_id = ? AND used_at IS NULL AND expires_at > SYSDATETIME()
                """;
        String insertSql = """
                INSERT INTO dbo.PasswordResetTokens (user_id, token_hash, expires_at)
                VALUES (?, ?, ?)
                """;

        try (Connection connection = DatabaseConnection.open()) {
            boolean originalAutoCommit = connection.getAutoCommit();
            connection.setAutoCommit(false);
            try {
                try (PreparedStatement invalidateStmt = connection.prepareStatement(invalidateSql)) {
                    invalidateStmt.setInt(1, userId);
                    invalidateStmt.executeUpdate();
                }
                try (PreparedStatement insertStmt = connection.prepareStatement(insertSql)) {
                    insertStmt.setInt(1, userId);
                    insertStmt.setString(2, tokenHash);
                    insertStmt.setTimestamp(3, Timestamp.valueOf(expiresAt));
                    insertStmt.executeUpdate();
                }
                connection.commit();
            } catch (SQLException ex) {
                connection.rollback();
                throw ex;
            } finally {
                connection.setAutoCommit(originalAutoCommit);
            }
        }
    }

    /**
     * Finds an unused, unexpired token belonging to an active user; returns null otherwise.
     */
    public PasswordResetToken findValidByTokenHash(String tokenHash) throws SQLException {
        if (tokenHash == null || tokenHash.isBlank()) {
            return null;
        }
        String sql = """
                SELECT t.token_id, t.user_id, t.token_hash, t.expires_at, t.used_at, t.created_at
                FROM dbo.PasswordResetTokens t
                INNER JOIN dbo.Users u ON u.user_id = t.user_id
                WHERE t.token_hash = ?
                  AND t.used_at IS NULL
                  AND t.expires_at > SYSDATETIME()
                  AND u.is_active = 1
                """;
        try (Connection connection = DatabaseConnection.open();
             PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setString(1, tokenHash);
            try (ResultSet result = statement.executeQuery()) {
                if (!result.next()) {
                    return null;
                }
                Timestamp usedTs = result.getTimestamp("used_at");
                Timestamp createdTs = result.getTimestamp("created_at");
                return PasswordResetToken.builder()
                        .tokenId(result.getInt("token_id"))
                        .userId(result.getInt("user_id"))
                        .tokenHash(result.getString("token_hash"))
                        .expiresAt(result.getTimestamp("expires_at").toLocalDateTime())
                        .usedAt(usedTs == null ? null : usedTs.toLocalDateTime())
                        .createdAt(createdTs == null ? null : createdTs.toLocalDateTime())
                        .build();
            }
        }
    }

    /**
     * Atomically marks a valid token as used and updates the active user's password hash.
     */
    public boolean consumeTokenAndUpdatePassword(String tokenHash, String newPasswordHash) throws SQLException {
        if (tokenHash == null || tokenHash.isBlank()) {
            return false;
        }
        if (newPasswordHash == null || !newPasswordHash.startsWith("pbkdf2_sha256$")) {
            throw new IllegalArgumentException("A PasswordUtil hash is required");
        }

        String consumeSql = """
                UPDATE dbo.PasswordResetTokens
                SET used_at = SYSDATETIME()
                OUTPUT inserted.user_id
                WHERE token_hash = ?
                  AND used_at IS NULL
                  AND expires_at > SYSDATETIME()
                """;
        String updatePasswordSql = """
                UPDATE dbo.Users
                SET password_hash = ?, updated_at = SYSDATETIME()
                WHERE user_id = ? AND is_active = 1
                """;

        try (Connection connection = DatabaseConnection.open()) {
            boolean originalAutoCommit = connection.getAutoCommit();
            connection.setAutoCommit(false);
            try {
                Integer userId = null;
                try (PreparedStatement consumeStmt = connection.prepareStatement(consumeSql)) {
                    consumeStmt.setString(1, tokenHash);
                    try (ResultSet result = consumeStmt.executeQuery()) {
                        if (result.next()) {
                            userId = result.getInt(1);
                        }
                    }
                }
                if (userId == null) {
                    connection.rollback();
                    return false;
                }

                int updatedRows;
                try (PreparedStatement updateStmt = connection.prepareStatement(updatePasswordSql)) {
                    updateStmt.setString(1, newPasswordHash);
                    updateStmt.setInt(2, userId);
                    updatedRows = updateStmt.executeUpdate();
                }
                if (updatedRows == 0) {
                    connection.rollback();
                    return false;
                }

                connection.commit();
                return true;
            } catch (SQLException ex) {
                connection.rollback();
                throw ex;
            } finally {
                connection.setAutoCommit(originalAutoCommit);
            }
        }
    }
}

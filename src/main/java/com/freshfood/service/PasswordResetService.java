package com.freshfood.service;

import com.freshfood.dao.PasswordResetTokenDAO;
import com.freshfood.dao.UserDAO;
import com.freshfood.model.Users;
import com.freshfood.util.PasswordUtil;
import com.freshfood.util.TokenUtil;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.sql.SQLException;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Locale;
import java.util.Objects;
import java.util.regex.Pattern;

/**
 * Handles forgot-password token issuance, email delivery, and token-verified password resets.
 */
public class PasswordResetService {

    public static final int TOKEN_TTL_MINUTES = 15;
    static final String GENERIC_REQUEST_SUCCESS_MESSAGE =
            "Nếu email tồn tại trong hệ thống, liên kết đặt lại mật khẩu (hiệu lực 15 phút) đã được gửi.";
    static final String INVALID_OR_EXPIRED_TOKEN_MESSAGE =
            "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.";

    private static final Pattern EMAIL_PATTERN = Pattern.compile(
            "[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@"
                    + "(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\\.)+[A-Za-z]{2,63}");

    private final UserDAO userDAO;
    private final PasswordResetTokenDAO tokenDAO;
    private final EmailSender emailSender;
    private final Clock clock;

    public PasswordResetService() {
        this(new UserDAO(), new PasswordResetTokenDAO(), new SmtpEmailSender(), Clock.systemDefaultZone());
    }

    public PasswordResetService(
            UserDAO userDAO,
            PasswordResetTokenDAO tokenDAO,
            EmailSender emailSender) {
        this(userDAO, tokenDAO, emailSender, Clock.systemDefaultZone());
    }

    public PasswordResetService(
            UserDAO userDAO,
            PasswordResetTokenDAO tokenDAO,
            EmailSender emailSender,
            Clock clock) {
        this.userDAO = Objects.requireNonNull(userDAO, "userDAO must not be null");
        this.tokenDAO = Objects.requireNonNull(tokenDAO, "tokenDAO must not be null");
        this.emailSender = Objects.requireNonNull(emailSender, "emailSender must not be null");
        this.clock = Objects.requireNonNull(clock, "clock must not be null");
    }

    /** Outcome of submitting a forgot-password email request. */
    public record RequestResetResult(boolean validInput, String message) {
    }

    /** Outcome of submitting a new password with a verification token. */
    public record ResetResult(boolean success, boolean tokenInvalid, String message) {
    }

    /**
     * Validates the submitted email and, for active accounts, issues a 15-minute token and sends a verification email.
     */
    public RequestResetResult requestPasswordReset(String rawEmail, String resetEndpointBaseUrl) throws SQLException {
        String email = rawEmail == null ? "" : rawEmail.strip().toLowerCase(Locale.ROOT);
        if (email.isEmpty() || email.length() > 100 || !EMAIL_PATTERN.matcher(email).matches()) {
            return new RequestResetResult(false, "Vui lòng nhập email hợp lệ, tối đa 100 ký tự.");
        }

        Users user = userDAO.findByEmail(email);
        if (user == null || !user.isActive()) {
            // Return identical message so callers cannot enumerate registered emails.
            return new RequestResetResult(true, GENERIC_REQUEST_SUCCESS_MESSAGE);
        }

        String rawToken = TokenUtil.generateRawToken();
        String tokenHash = TokenUtil.sha256Hex(rawToken);
        LocalDateTime expiresAt = LocalDateTime.now(clock).plusMinutes(TOKEN_TTL_MINUTES);
        tokenDAO.createToken(user.getUserId(), tokenHash, expiresAt);

        String resetUrl = resetEndpointBaseUrl + "?token=" + URLEncoder.encode(rawToken, StandardCharsets.UTF_8);
        String subject = "[FreshFoodManagement] Đặt lại mật khẩu tài khoản";
        String body = buildResetEmailHtml(user.getFullName(), resetUrl);
        emailSender.send(user.getEmail(), subject, body);

        return new RequestResetResult(true, GENERIC_REQUEST_SUCCESS_MESSAGE);
    }

    /** Returns true when the raw token maps to an unused, unexpired token for an active user. */
    public boolean isTokenValid(String rawToken) throws SQLException {
        if (rawToken == null || rawToken.isBlank()) {
            return false;
        }
        String tokenHash = TokenUtil.sha256Hex(rawToken.strip());
        return tokenDAO.findValidByTokenHash(tokenHash) != null;
    }

    /** Validates password rules and atomically consumes the token while updating the user's password hash. */
    public ResetResult resetPassword(String rawToken, String newPassword, String confirmPassword) throws SQLException {
        if (rawToken == null || rawToken.isBlank()) {
            return new ResetResult(false, true, INVALID_OR_EXPIRED_TOKEN_MESSAGE);
        }

        String policyError = UserService.validateNewPasswordPolicy(newPassword, confirmPassword);
        if (policyError != null) {
            return new ResetResult(false, false, policyError);
        }

        String tokenHash = TokenUtil.sha256Hex(rawToken.strip());
        String newPasswordHash = PasswordUtil.hash(newPassword);
        boolean updated = tokenDAO.consumeTokenAndUpdatePassword(tokenHash, newPasswordHash);
        if (!updated) {
            return new ResetResult(false, true, INVALID_OR_EXPIRED_TOKEN_MESSAGE);
        }

        return new ResetResult(true, false, "Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.");
    }

    private static String buildResetEmailHtml(String fullName, String resetUrl) {
        String safeName = escapeHtml(fullName == null || fullName.isBlank() ? "Quý khách" : fullName);
        String safeUrl = escapeHtml(resetUrl);
        return """
                <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2933; max-width: 560px;">
                    <h2 style="color: #1f8a4c; margin-bottom: 12px;">Đặt lại mật khẩu — FreshFoodManagement</h2>
                    <p>Xin chào <strong>%s</strong>,</p>
                    <p>Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn.</p>
                    <p style="margin: 20px 0;">
                        <a href="%s"
                           style="display: inline-block; padding: 12px 20px; background: #1f8a4c; color: #ffffff;
                                  text-decoration: none; border-radius: 8px; font-weight: 600;">
                            Đặt lại mật khẩu mới
                        </a>
                    </p>
                    <p>Hoặc sao chép đường dẫn sau vào trình duyệt:</p>
                    <p style="word-break: break-all; color: #2563eb;">%s</p>
                    <p>Liên kết này có hiệu lực trong <strong>%d phút</strong> và chỉ sử dụng được một lần.</p>
                    <p style="color: #616e7c; font-size: 13px;">
                        Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email này.
                    </p>
                </div>
                """.formatted(safeName, safeUrl, safeUrl, TOKEN_TTL_MINUTES);
    }

    private static String escapeHtml(String value) {
        return value
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }
}

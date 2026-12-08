package com.freshfood.service;

import com.freshfood.dao.UserDAO;
import com.freshfood.model.Users;
import com.freshfood.util.PasswordUtil;

import java.sql.SQLException;
import java.util.Objects;
import java.util.regex.Pattern;

/**
 * Xử lý nghiệp vụ liên quan đến tài khoản người dùng (đổi mật khẩu).
 */
public class UserService {

    private static final int MIN_PASSWORD_LENGTH = 8;
    private static final int MAX_PASSWORD_LENGTH = 128;
    private static final Pattern HAS_UPPERCASE = Pattern.compile(".*[A-Z].*");
    private static final Pattern HAS_DIGIT = Pattern.compile(".*[0-9].*");
    private static final Pattern HAS_SPECIAL = Pattern.compile(".*[^A-Za-z0-9\\s].*");

    private final UserDAO userDAO;

    public UserService() {
        this(new UserDAO());
    }

    public UserService(UserDAO userDAO) {
        this.userDAO = Objects.requireNonNull(userDAO, "userDAO must not be null");
    }

    /** Kết quả xử lý đổi mật khẩu trả về cho Controller. */
    public record ChangePasswordResult(boolean success, String message, String newPasswordHash) {
        public static ChangePasswordResult ok(String message, String newPasswordHash) {
            return new ChangePasswordResult(true, message, newPasswordHash);
        }

        public static ChangePasswordResult fail(String message) {
            return new ChangePasswordResult(false, message, null);
        }
    }

    /**
     * Kiểm tra hợp lệ, xác thực mật khẩu hiện tại trong DB và cập nhật mật khẩu mới đã băm.
     */
    public ChangePasswordResult changePassword(int userId, String currentPassword,
                                               String newPassword, String confirmPassword) throws SQLException {
        String current = currentPassword == null ? "" : currentPassword;
        String next = newPassword == null ? "" : newPassword;
        String confirm = confirmPassword == null ? "" : confirmPassword;

        String validationError = validatePasswordChange(current, next, confirm);
        if (validationError != null) {
            return ChangePasswordResult.fail(validationError);
        }

        Users user = userDAO.findById(userId);
        if (user == null || !user.isActive()) {
            return ChangePasswordResult.fail("Tài khoản không tồn tại hoặc đã bị vô hiệu hóa.");
        }

        if (!PasswordUtil.verify(current, user.getPassword())) {
            return ChangePasswordResult.fail("Mật khẩu hiện tại không đúng.");
        }

        String newHash = PasswordUtil.hash(next);
        boolean updated = userDAO.updatePassword(userId, newHash);
        if (!updated) {
            return ChangePasswordResult.fail("Không thể cập nhật mật khẩu. Vui lòng thử lại sau.");
        }

        return ChangePasswordResult.ok("Đổi mật khẩu thành công.", newHash);
    }

    /** Kiểm tra quy tắc mật khẩu đồng bộ với validation phía client. */
    public String validatePasswordChange(String currentPassword, String newPassword, String confirmPassword) {
        if (currentPassword == null || currentPassword.isBlank()
                || newPassword == null || newPassword.isEmpty()
                || confirmPassword == null || confirmPassword.isEmpty()) {
            return "Vui lòng nhập đầy đủ các trường mật khẩu.";
        }
        String policyError = validateNewPasswordPolicy(newPassword, confirmPassword);
        if (policyError != null) {
            return policyError;
        }
        if (newPassword.equals(currentPassword)) {
            return "Mật khẩu mới phải khác mật khẩu hiện tại.";
        }
        return null;
    }

    /** Kiểm tra quy tắc độ mạnh và xác nhận mật khẩu mới dùng chung cho đổi và đặt lại mật khẩu. */
    public static String validateNewPasswordPolicy(String newPassword, String confirmPassword) {
        if (newPassword == null || newPassword.isEmpty()
                || confirmPassword == null || confirmPassword.isEmpty()) {
            return "Vui lòng nhập đầy đủ mật khẩu mới và xác nhận mật khẩu.";
        }
        if (newPassword.length() < MIN_PASSWORD_LENGTH
                || newPassword.length() > MAX_PASSWORD_LENGTH
                || !HAS_UPPERCASE.matcher(newPassword).matches()
                || !HAS_DIGIT.matcher(newPassword).matches()
                || !HAS_SPECIAL.matcher(newPassword).matches()) {
            return "Mật khẩu mới phải từ 8 đến 128 ký tự, gồm chữ hoa, số và ký tự đặc biệt.";
        }
        if (!newPassword.equals(confirmPassword)) {
            return "Xác nhận mật khẩu không khớp.";
        }
        return null;
    }
}

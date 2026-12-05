package com.freshfood.service;

import com.freshfood.dao.PasswordResetTokenDAO;
import com.freshfood.dao.UserDAO;
import com.freshfood.model.PasswordResetToken;
import com.freshfood.model.Users;
import com.freshfood.util.PasswordUtil;
import com.freshfood.util.TokenUtil;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class PasswordResetServiceTest {

    private static final Instant FIXED_INSTANT = Instant.parse("2026-12-04T11:00:00Z");
    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final Clock FIXED_CLOCK = Clock.fixed(FIXED_INSTANT, ZONE);

    private static class InMemoryUserDAO extends UserDAO {
        private final Map<String, Users> byEmail = new HashMap<>();

        void save(Users user) {
            byEmail.put(user.getEmail().toLowerCase(), user);
        }

        Users findByIdInStore(int userId) {
            return byEmail.values().stream()
                    .filter(u -> u.getUserId() == userId)
                    .findFirst()
                    .orElse(null);
        }

        @Override
        public Users findByEmail(String email) {
            return email == null ? null : byEmail.get(email.trim().toLowerCase());
        }
    }

    private static class InMemoryTokenDAO extends PasswordResetTokenDAO {
        private final InMemoryUserDAO userDAO;
        private final List<PasswordResetToken> tokens = new ArrayList<>();
        private LocalDateTime currentTime = LocalDateTime.now(FIXED_CLOCK);

        InMemoryTokenDAO(InMemoryUserDAO userDAO) {
            this.userDAO = userDAO;
        }

        void advanceMinutes(long minutes) {
            currentTime = currentTime.plusMinutes(minutes);
        }

        List<PasswordResetToken> allTokens() {
            return tokens;
        }

        @Override
        public void createToken(int userId, String tokenHash, LocalDateTime expiresAt) {
            for (PasswordResetToken existing : tokens) {
                if (existing.getUserId() == userId && existing.getUsedAt() == null
                        && existing.getExpiresAt().isAfter(currentTime)) {
                    existing.setUsedAt(currentTime);
                }
            }
            tokens.add(PasswordResetToken.builder()
                    .tokenId(tokens.size() + 1)
                    .userId(userId)
                    .tokenHash(tokenHash)
                    .expiresAt(expiresAt)
                    .createdAt(currentTime)
                    .build());
        }

        @Override
        public PasswordResetToken findValidByTokenHash(String tokenHash) {
            return tokens.stream()
                    .filter(t -> t.getTokenHash().equals(tokenHash))
                    .filter(t -> t.getUsedAt() == null && t.getExpiresAt().isAfter(currentTime))
                    .filter(t -> {
                        Users user = userDAO.findByIdInStore(t.getUserId());
                        return user != null && user.isActive();
                    })
                    .findFirst()
                    .orElse(null);
        }

        @Override
        public boolean consumeTokenAndUpdatePassword(String tokenHash, String newPasswordHash) {
            PasswordResetToken valid = findValidByTokenHash(tokenHash);
            if (valid == null) {
                return false;
            }
            Users user = userDAO.findByIdInStore(valid.getUserId());
            if (user == null || !user.isActive()) {
                return false;
            }
            valid.setUsedAt(currentTime);
            user.setPassword(newPasswordHash);
            return true;
        }
    }

    private record SentEmail(String to, String subject, String htmlBody) {
    }

    private static class CapturingEmailSender implements EmailSender {
        final List<SentEmail> sent = new ArrayList<>();

        @Override
        public void send(String toEmail, String subject, String htmlBody) {
            sent.add(new SentEmail(toEmail, subject, htmlBody));
        }
    }

    @Test
    void rejectsMalformedEmailAndDoesNotSend() throws Exception {
        InMemoryUserDAO userDAO = new InMemoryUserDAO();
        InMemoryTokenDAO tokenDAO = new InMemoryTokenDAO(userDAO);
        CapturingEmailSender emailSender = new CapturingEmailSender();
        PasswordResetService service = new PasswordResetService(userDAO, tokenDAO, emailSender, FIXED_CLOCK);

        PasswordResetService.RequestResetResult result =
                service.requestPasswordReset("not-an-email", "http://localhost:8080/auth/reset-password");

        assertFalse(result.validInput());
        assertTrue(tokenDAO.allTokens().isEmpty());
        assertTrue(emailSender.sent.isEmpty());
    }

    @Test
    void returnsGenericSuccessWithoutSendingEmailForUnknownOrInactiveUsers() throws Exception {
        InMemoryUserDAO userDAO = new InMemoryUserDAO();
        userDAO.save(Users.builder()
                .userId(10)
                .email("inactive@gmail.com")
                .password(PasswordUtil.hash("OldPass@1"))
                .isActive(false)
                .build());
        InMemoryTokenDAO tokenDAO = new InMemoryTokenDAO(userDAO);
        CapturingEmailSender emailSender = new CapturingEmailSender();
        PasswordResetService service = new PasswordResetService(userDAO, tokenDAO, emailSender, FIXED_CLOCK);

        PasswordResetService.RequestResetResult unknownResult =
                service.requestPasswordReset("missing@gmail.com", "http://localhost:8080/auth/reset-password");
        PasswordResetService.RequestResetResult inactiveResult =
                service.requestPasswordReset("inactive@gmail.com", "http://localhost:8080/auth/reset-password");

        assertTrue(unknownResult.validInput());
        assertTrue(inactiveResult.validInput());
        assertEquals(unknownResult.message(), inactiveResult.message());
        assertTrue(tokenDAO.allTokens().isEmpty());
        assertTrue(emailSender.sent.isEmpty());
    }

    @Test
    void issues15MinuteHashedTokenSendsLinkAndAllowsSingleUseReset() throws Exception {
        InMemoryUserDAO userDAO = new InMemoryUserDAO();
        userDAO.save(Users.builder()
                .userId(5)
                .email("customer@gmail.com")
                .fullName("Nguyễn Văn A")
                .password(PasswordUtil.hash("Customer@123"))
                .isActive(true)
                .build());
        InMemoryTokenDAO tokenDAO = new InMemoryTokenDAO(userDAO);
        CapturingEmailSender emailSender = new CapturingEmailSender();
        PasswordResetService service = new PasswordResetService(userDAO, tokenDAO, emailSender, FIXED_CLOCK);

        PasswordResetService.RequestResetResult reqResult =
                service.requestPasswordReset("CUSTOMER@gmail.com", "http://localhost:8080/auth/reset-password");

        assertTrue(reqResult.validInput());
        assertEquals(1, tokenDAO.allTokens().size());
        assertEquals(1, emailSender.sent.size());

        PasswordResetToken stored = tokenDAO.allTokens().get(0);
        assertEquals(LocalDateTime.now(FIXED_CLOCK).plusMinutes(15), stored.getExpiresAt());

        String body = emailSender.sent.get(0).htmlBody();
        String marker = "http://localhost:8080/auth/reset-password?token=";
        int start = body.indexOf(marker);
        assertTrue(start >= 0);
        String rawToken = body.substring(start + marker.length(), body.indexOf('"', start));

        assertNotEquals(rawToken, stored.getTokenHash());
        assertEquals(TokenUtil.sha256Hex(rawToken), stored.getTokenHash());
        assertTrue(service.isTokenValid(rawToken));

        PasswordResetService.ResetResult weakResult =
                service.resetPassword(rawToken, "weak", "weak");
        assertFalse(weakResult.success());
        assertFalse(weakResult.tokenInvalid());
        assertTrue(service.isTokenValid(rawToken));

        PasswordResetService.ResetResult resetResult =
                service.resetPassword(rawToken, "NewStrong@9", "NewStrong@9");
        assertTrue(resetResult.success());
        assertFalse(service.isTokenValid(rawToken));
        assertTrue(PasswordUtil.verify("NewStrong@9", userDAO.findByEmail("customer@gmail.com").getPassword()));

        // Reusing the same token must fail.
        PasswordResetService.ResetResult reuseResult =
                service.resetPassword(rawToken, "Another@99", "Another@99");
        assertFalse(reuseResult.success());
        assertTrue(reuseResult.tokenInvalid());
    }

    @Test
    void rejectsExpiredTokenAfter15Minutes() throws Exception {
        InMemoryUserDAO userDAO = new InMemoryUserDAO();
        userDAO.save(Users.builder()
                .userId(1)
                .email("admin@gmail.com")
                .password(PasswordUtil.hash("Admin@123"))
                .isActive(true)
                .build());
        InMemoryTokenDAO tokenDAO = new InMemoryTokenDAO(userDAO);
        CapturingEmailSender emailSender = new CapturingEmailSender();
        PasswordResetService service = new PasswordResetService(userDAO, tokenDAO, emailSender, FIXED_CLOCK);

        service.requestPasswordReset("admin@gmail.com", "http://localhost:8080/auth/reset-password");
        String body = emailSender.sent.get(0).htmlBody();
        String marker = "token=";
        int start = body.indexOf(marker);
        String rawToken = body.substring(start + marker.length(), body.indexOf('"', start));

        tokenDAO.advanceMinutes(16);

        assertFalse(service.isTokenValid(rawToken));
        PasswordResetService.ResetResult expiredResult =
                service.resetPassword(rawToken, "NewAdmin@1", "NewAdmin@1");
        assertFalse(expiredResult.success());
        assertTrue(expiredResult.tokenInvalid());
    }
}

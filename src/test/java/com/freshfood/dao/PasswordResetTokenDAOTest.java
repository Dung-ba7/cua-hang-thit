package com.freshfood.dao;

import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.*;

class PasswordResetTokenDAOTest {

    private final PasswordResetTokenDAO dao = new PasswordResetTokenDAO();

    @Test
    void rejectsBlankOrInvalidInputsWithoutOpeningDatabaseConnection() throws Exception {
        assertNull(dao.findValidByTokenHash(null));
        assertNull(dao.findValidByTokenHash("   "));
        assertFalse(dao.consumeTokenAndUpdatePassword("", "pbkdf2_sha256$65536$salt$hash"));

        assertThrows(IllegalArgumentException.class,
                () -> dao.createToken(1, "  ", LocalDateTime.now().plusMinutes(15)));
        assertThrows(IllegalArgumentException.class,
                () -> dao.createToken(1, "abc", null));
        assertThrows(IllegalArgumentException.class,
                () -> dao.consumeTokenAndUpdatePassword("abc", "plaintext"));
    }
}

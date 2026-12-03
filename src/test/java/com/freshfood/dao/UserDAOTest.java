package com.freshfood.dao;

import com.freshfood.util.PasswordUtil;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class UserDAOTest {
    @Test
    void absentPhoneDoesNotRequireDatabaseConnection() throws Exception {
        UserDAO dao = new UserDAO();
        assertFalse(dao.existsByPhone(null));
        assertFalse(dao.existsByPhone(""));
        assertFalse(dao.existsByPhone("   "));
    }

    @Test
    void rejectsPlaintextBeforeOpeningConnection() {
        UserDAO dao = new UserDAO();
        assertThrows(IllegalArgumentException.class,
                () -> dao.registerCustomer("customer@example.com", "plaintext", "Nguyễn An", null));
        assertThrows(IllegalArgumentException.class,
                () -> dao.registerCustomer("customer@example.com", null, "Nguyễn An", null));
        assertThrows(IllegalArgumentException.class,
                () -> dao.updatePassword(1, "plaintext"));
        assertThrows(IllegalArgumentException.class,
                () -> dao.updatePassword(1, null));
    }

    @Test
    void blankEmailDoesNotRequireDatabaseConnection() throws Exception {
        UserDAO dao = new UserDAO();
        assertNull(dao.findByEmail(null));
        assertNull(dao.findByEmail(""));
        assertNull(dao.findByEmail("   "));
    }

    @Test
    void passwordHashIsSaltedAndVerifiable() {
        String first = PasswordUtil.hash("password for test");
        String second = PasswordUtil.hash("password for test");
        assertNotEquals(first, second);
        assertTrue(first.length() <= 255);
        assertTrue(PasswordUtil.verify("password for test", first));
        assertFalse(PasswordUtil.verify("different password", first));
    }
}

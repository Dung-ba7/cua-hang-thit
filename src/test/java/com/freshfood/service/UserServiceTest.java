package com.freshfood.service;

import com.freshfood.dao.UserDAO;
import com.freshfood.model.Users;
import com.freshfood.util.PasswordUtil;
import org.junit.jupiter.api.Test;

import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class UserServiceTest {

    private static class InMemoryUserDAO extends UserDAO {
        private final Map<Integer, Users> store = new HashMap<>();

        void save(Users user) {
            store.put(user.getUserId(), user);
        }

        @Override
        public Users findById(int userId) {
            return store.get(userId);
        }

        @Override
        public boolean updatePassword(int userId, String newPasswordHash) {
            if (newPasswordHash == null || !newPasswordHash.startsWith("pbkdf2_sha256$")) {
                throw new IllegalArgumentException("A PasswordUtil hash is required");
            }
            Users user = store.get(userId);
            if (user == null || !user.isActive()) {
                return false;
            }
            user.setPassword(newPasswordHash);
            return true;
        }
    }

    @Test
    void rejectsWeakMismatchedOrSamePasswordBeforeQueryingDao() throws Exception {
        UserService service = new UserService(new InMemoryUserDAO());

        assertFalse(service.changePassword(1, "", "NewPass@1", "NewPass@1").success());
        assertFalse(service.changePassword(1, "OldPass@1", "Short@1", "Short@1").success());
        assertFalse(service.changePassword(1, "OldPass@1", "noupper1!", "noupper1!").success());
        assertFalse(service.changePassword(1, "OldPass@1", "NoDigit@@", "NoDigit@@").success());
        assertFalse(service.changePassword(1, "OldPass@1", "NoSpecial1", "NoSpecial1").success());
        assertFalse(service.changePassword(1, "OldPass@1", "NewPass@1", "OtherPass@1").success());
        assertFalse(service.changePassword(1, "OldPass@1", "OldPass@1", "OldPass@1").success());
    }

    @Test
    void rejectsMissingOrInactiveUser() throws Exception {
        InMemoryUserDAO dao = new InMemoryUserDAO();
        dao.save(Users.builder()
                .userId(2)
                .email("inactive@gmail.com")
                .password(PasswordUtil.hash("OldPass@1"))
                .isActive(false)
                .build());
        UserService service = new UserService(dao);

        assertFalse(service.changePassword(99, "OldPass@1", "NewPass@1", "NewPass@1").success());
        assertFalse(service.changePassword(2, "OldPass@1", "NewPass@1", "NewPass@1").success());
    }

    @Test
    void rejectsWrongCurrentPassword() throws Exception {
        InMemoryUserDAO dao = new InMemoryUserDAO();
        String originalHash = PasswordUtil.hash("Manager@123");
        dao.save(Users.builder()
                .userId(2)
                .email("manager@gmail.com")
                .password(originalHash)
                .isActive(true)
                .build());
        UserService service = new UserService(dao);

        UserService.ChangePasswordResult result =
                service.changePassword(2, "Wrong@123", "NewPass@1", "NewPass@1");

        assertFalse(result.success());
        assertEquals(originalHash, dao.findById(2).getPassword());
    }

    @Test
    void updatesHashedPasswordWhenCurrentPasswordMatches() throws Exception {
        InMemoryUserDAO dao = new InMemoryUserDAO();
        dao.save(Users.builder()
                .userId(2)
                .email("manager@gmail.com")
                .password(PasswordUtil.hash("Manager@123"))
                .isActive(true)
                .build());
        UserService service = new UserService(dao);

        UserService.ChangePasswordResult result =
                service.changePassword(2, "Manager@123", "NewStrong@1", "NewStrong@1");

        assertTrue(result.success());
        assertNotNull(result.newPasswordHash());
        assertTrue(result.newPasswordHash().startsWith("pbkdf2_sha256$"));
        assertTrue(PasswordUtil.verify("NewStrong@1", dao.findById(2).getPassword()));
        assertFalse(PasswordUtil.verify("Manager@123", dao.findById(2).getPassword()));
    }
}

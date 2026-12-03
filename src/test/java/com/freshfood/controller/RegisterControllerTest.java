package com.freshfood.controller;

import java.util.LinkedHashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class RegisterControllerTest {
    @Test void malformedEmailDotsAndDomainLabelsAreRejected() {
        Map<String, String> values = valid();
        for (String email : new String[]{".a@example.com", "a.@example.com", "a..b@example.com",
                "a@b..com", "a@-example.com", "a@example-.com"}) {
            values.put("email", email);
            assertTrue(RegisterController.validate(values, "password1", "password1").containsKey("email"), email);
        }
        for (String email : new String[]{"a.b+tag@example.com", "a@sub-domain.example.com"}) {
            values.put("email", email);
            assertFalse(RegisterController.validate(values, "password1", "password1").containsKey("email"), email);
        }
    }
    private Map<String, String> valid() {
        return new LinkedHashMap<>(Map.of("lastName", "Nguyễn", "middleName", "Văn",
                "firstName", "An", "email", "an@example.com", "phone", ""));
    }

    @Test void validOptionalPhoneAndVietnameseFullName() {
        Map<String, String> values = valid();
        assertTrue(RegisterController.validate(values, "password1", "password1").isEmpty());
        assertEquals("Nguyễn Văn An", RegisterController.fullName(values));
        values.put("middleName", "");
        assertEquals("Nguyễn An", RegisterController.fullName(values));
    }

    @Test void missingRequiredFieldsFailWithoutJavascript() {
        Map<String, String> values = valid();
        values.put("lastName", ""); values.put("firstName", ""); values.put("email", "");
        Map<String, String> errors = RegisterController.validate(values, null, null);
        assertTrue(errors.keySet().containsAll(java.util.Set.of("lastName", "firstName", "email", "password", "confirmPassword")));
    }

    @Test void phoneUsesApprovedVietnameseMobilePattern() {
        Map<String, String> values = valid();
        for (String phone : new String[]{"0312345678", "0512345678", "0712345678", "0812345678", "0912345678"}) {
            values.put("phone", phone);
            assertFalse(RegisterController.validate(values, "password1", "password1").containsKey("phone"));
        }
        for (String phone : new String[]{"0212345678", "+84912345678", "091234567", "09123456789", "09abcdefgh"}) {
            values.put("phone", phone);
            assertTrue(RegisterController.validate(values, "password1", "password1").containsKey("phone"));
        }
    }

    @Test void passwordBoundariesAndExactConfirmation() {
        Map<String, String> values = valid();
        for (int length : new int[]{8, 128}) {
            String password = "a".repeat(length);
            assertTrue(RegisterController.validate(values, password, password).isEmpty());
        }
        for (int length : new int[]{7, 129}) {
            String password = "a".repeat(length);
            assertTrue(RegisterController.validate(values, password, password).containsKey("password"));
        }
        assertTrue(RegisterController.validate(values, "password1", "password1 ").containsKey("confirmPassword"));
        assertTrue(RegisterController.validate(values, " password1 ", " password1 ").isEmpty());
    }

    @Test void schemaLengthsAndInvalidEmailAreRejected() {
        Map<String, String> values = valid();
        values.put("firstName", "A".repeat(100));
        assertTrue(RegisterController.validate(values, "password1", "password1").containsKey("firstName"));
        values = valid();
        for (String email : new String[]{"invalid", "a@", "a b@example.com", "a".repeat(95) + "@example.com"}) {
            values.put("email", email);
            assertTrue(RegisterController.validate(values, "password1", "password1").containsKey("email"));
        }
    }
}

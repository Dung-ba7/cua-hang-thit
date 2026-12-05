package com.freshfood.util;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class TokenUtilTest {

    @Test
    void generatesDistinctUrlSafeTokens() {
        String first = TokenUtil.generateRawToken();
        String second = TokenUtil.generateRawToken();

        assertNotNull(first);
        assertFalse(first.isBlank());
        assertNotEquals(first, second);
        assertTrue(first.matches("[A-Za-z0-9_-]+"));
    }

    @Test
    void hashesTokensDeterministicallyWithSha256Hex() {
        String raw = TokenUtil.generateRawToken();
        String hash1 = TokenUtil.sha256Hex(raw);
        String hash2 = TokenUtil.sha256Hex(raw);

        assertEquals(hash1, hash2);
        assertNotEquals(raw, hash1);
        assertEquals(64, hash1.length());
        assertTrue(hash1.matches("[0-9a-f]{64}"));
        assertThrows(IllegalArgumentException.class, () -> TokenUtil.sha256Hex("  "));
    }
}

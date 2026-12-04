package com.freshfood.service;

import com.freshfood.model.Product;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class CheckoutServiceTest {
    private static CheckoutRequest request(String name, String phone, String address, String method,
                                           List<CheckoutRequest.Item> items) {
        return new CheckoutRequest(name, phone, address, "", method, "csrf", "request", items, new BigDecimal("100"));
    }

    private static Product product(String mode, String unit, String price, String status, Integer min, Integer step) {
        return new Product(1, "TEST", "Test product", mode, unit, new BigDecimal(price), status,
                500, min, step, "test", null);
    }

    @Test
    void acceptsNormalizedVietnamesePhoneAndBoundaryLengths() {
        var request = request("A".repeat(100), "+84 912 345 678", "B".repeat(255), "cod",
                List.of(new CheckoutRequest.Item("1", 300, 1)));
        assertTrue(CheckoutService.validate(request).isEmpty());
        assertEquals("0912345678", CheckoutService.normalizePhone(request.phone()));
    }

    @Test
    void rejectsUnboundedInputsUnsupportedPaymentAndMockProductIds() {
        var errors = CheckoutService.validate(request("A".repeat(101), "123", "B".repeat(256), "bank",
                List.of(new CheckoutRequest.Item("heo-1", 300, 1))));
        assertTrue(errors.keySet().containsAll(List.of("fullName", "phone", "address", "paymentMethod", "cart")));
        assertFalse(CheckoutService.validate(request("A", "0912345678", "B", "cod", List.of())).isEmpty());
        assertFalse(CheckoutService.validate(request("A", "0912345678", "B", "cod",
                List.of(new CheckoutRequest.Item("2147483648", 300, 1)))).isEmpty());
    }

    @Test
    void rejectsZeroNegativeAndOversizedQuantities() {
        for (var item : List.of(new CheckoutRequest.Item("1", 0, 1), new CheckoutRequest.Item("1", 300, -1),
                new CheckoutRequest.Item("1", 300, 1001), new CheckoutRequest.Item("1", 1_000_001, 1))) {
            assertTrue(CheckoutService.validate(request("A", "0912345678", "B", "cod", List.of(item))).containsKey("cart"));
        }
    }

    @Test
    void usesKilogramsForWeightAndAnchorsStepAtMinimum() {
        Product beef = product("WEIGHT", "kg", "165001", "SELLING", 250, 100);
        assertEquals(new BigDecimal("0.700"), CheckoutService.quantityFor(beef, new CheckoutRequest.Item("1", 350, 2)));
        assertThrows(IllegalArgumentException.class,
                () -> CheckoutService.quantityFor(beef, new CheckoutRequest.Item("1", 300, 1)));
        assertThrows(IllegalArgumentException.class,
                () -> CheckoutService.quantityFor(beef, new CheckoutRequest.Item("1", 150, 1)));
    }

    @Test
    void usesCountForUnitSaleIgnoringDisplayWeight() {
        Product unit = product("UNIT", "khay", "55000", "SELLING", null, null);
        var quantity = CheckoutService.quantityFor(unit, new CheckoutRequest.Item("1", 500, 3));
        assertEquals(new BigDecimal("3.000"), quantity);
        assertEquals(new BigDecimal("165000.00"), CheckoutService.lineTotal(unit, quantity));
    }

    @Test
    void roundsLineTotalsToSqlScaleWithoutAlteringAuthoritativeUnitPrice() {
        Product weight = product("WEIGHT", "kg", "100.01", "SELLING", 300, 100);
        assertEquals(new BigDecimal("30.00"), CheckoutService.lineTotal(weight, new BigDecimal("0.300")));
        assertEquals(new BigDecimal("100.01"), weight.unitPrice());
        assertEquals(new BigDecimal("10.01"), CheckoutService.lineTotal(
                product("WEIGHT", "kg", "100.05", "SELLING", 100, 100), new BigDecimal("0.100")));
    }

    @Test
    void rejectsUnsellableProductsAndIncompleteWeightConfiguration() {
        assertThrows(IllegalArgumentException.class, () -> CheckoutService.quantityFor(
                product("WEIGHT", "kg", "100", "STOPPED", 300, 100), new CheckoutRequest.Item("1", 300, 1)));
        assertThrows(IllegalArgumentException.class, () -> CheckoutService.quantityFor(
                product("WEIGHT", "kg", "100", "SELLING", 300, null), new CheckoutRequest.Item("1", 300, 1)));
        assertThrows(IllegalArgumentException.class, () -> CheckoutService.quantityFor(
                product("WEIGHT", "g", "100", "SELLING", 300, 100), new CheckoutRequest.Item("1", 300, 1)));
    }
}

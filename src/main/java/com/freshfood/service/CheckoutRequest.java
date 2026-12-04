package com.freshfood.service;

import java.util.List;
import java.math.BigDecimal;

public record CheckoutRequest(String fullName, String phone, String address, String notes,
                              String paymentMethod, String csrfToken, String requestToken,
                              List<Item> items, BigDecimal expectedSubtotal) {
    public record Item(String productId, Integer grams, Integer qty) {
    }
}

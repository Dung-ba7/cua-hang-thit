package com.freshfood.service;

import java.math.BigDecimal;
import java.util.Map;

public record CheckoutResult(boolean success, String code, String message, Map<String, String> errors,
                             String orderCode, BigDecimal subtotal, BigDecimal total) {
    public static CheckoutResult error(String code, String message, Map<String, String> errors) {
        return new CheckoutResult(false, code, message, Map.copyOf(errors), null, null, null);
    }

    public static CheckoutResult created(String orderCode, BigDecimal subtotal, BigDecimal total) {
        return new CheckoutResult(true, "ORDER_CREATED", "Đã tạo đơn COD, đang chờ nhân viên kiểm tra hàng.",
                Map.of(), orderCode, subtotal, total);
    }
}

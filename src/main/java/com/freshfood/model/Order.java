package com.freshfood.model;

import java.math.BigDecimal;
import java.util.List;

public record Order(String orderCode, int customerId, String receiverName, String receiverPhone,
                    String address, String notes, BigDecimal subtotal, BigDecimal total,
                    List<OrderItem> items) {
}

package com.freshfood.model;

import java.math.BigDecimal;

public record OrderItem(int productId, BigDecimal quantity, BigDecimal unitPrice) {
}

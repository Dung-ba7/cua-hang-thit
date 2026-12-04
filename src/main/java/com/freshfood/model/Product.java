package com.freshfood.model;

import java.math.BigDecimal;

/** Only storefront fields; cost prices and supplier information stay server-side. */
public record Product(int productId, String sku, String name, String saleMode, String unit,
                      BigDecimal unitPrice, String sellStatus, Integer refWeightGram,
                      Integer minWeightGram, Integer weightStepGram, String categorySlug,
                      String imageUrl) {
}

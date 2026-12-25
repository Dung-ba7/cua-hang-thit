// Kho cung cấp số gam/khay nguyên và giá vốn gốc (đ/kg hoặc đ/khay).
export function isStockSnapshot(stock) {
  return stock != null && [stock.expiringStockQuantity, stock.freshStockQuantity].every(
    (quantity) => Number.isSafeInteger(quantity) && quantity >= 0,
  ) && Number.isSafeInteger(stock.expiringStockQuantity + stock.freshStockQuantity) && (
    stock.costPrice === null || (Number.isFinite(stock.costPrice) && stock.costPrice >= 0)
  );
}

export function hasSellableStock(unit, stock, minimumWeightGrams) {
  return stock.expiringStockQuantity + stock.freshStockQuantity >= (unit === 'kg' ? minimumWeightGrams : 1);
}

export function projectStock(product, stock, minimumWeightGrams) {
  let displayStatus = null;
  if (product.status === 'tạm ngừng') displayStatus = product.status;
  else if (stock && (product.unit === 'khay' || minimumWeightGrams != null)) {
    displayStatus = hasSellableStock(product.unit, stock, minimumWeightGrams) ? 'đang bán' : 'hết hàng';
  }

  return {
    ...product,
    expiringStockQuantity: stock?.expiringStockQuantity ?? null,
    freshStockQuantity: stock?.freshStockQuantity ?? null,
    costPrice: stock?.costPrice == null ? null : product.unit === 'kg' ? Math.round(stock.costPrice / 10) : stock.costPrice,
    displayStatus,
  };
}

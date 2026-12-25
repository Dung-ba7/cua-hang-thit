// Hình dạng dữ liệu API nội bộ của feature (PLAN §5).
// Mỗi hàm chỉ chọn đúng trường cần trả về nên trường nội bộ của dòng dữ liệu (đường dẫn lưu trữ,
// cột phục vụ truy vấn) không bị chép ra phản hồi. Tệp được tham chiếu bằng khóa lưu trữ, đọc qua
// endpoint có kiểm soát quyền.

// Sản phẩm kg dùng số gam nguyên; sản phẩm khay dùng số khay nguyên.
const QUANTITY_UNITS = Object.freeze({ kg: 'g', khay: 'khay' });

export function toCategory(row) {
  return { id: row.id, name: row.name, status: row.status };
}

function toDocument(row) {
  return {
    type: row.documentType,
    fileName: row.fileName,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    key: row.storageKey,
  };
}

export function toProductListItem(row) {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    category: { id: row.categoryId, name: row.categoryName },
    productType: row.productType,
    unit: row.unit,
    storageType: row.storageType,
    price: row.price,
    costPrice: row.costPrice,
    stock: { quantityUnit: QUANTITY_UNITS[row.unit], expiring: row.expiringStockQuantity, fresh: row.freshStockQuantity },
    displayStatus: row.displayStatus,
    imageKey: row.imageKey,
  };
}

export function toProductDetail(row) {
  return {
    ...toProductListItem(row),
    description: row.description,
    origin: row.origin,
    storageInstructions: row.storageInstructions,
    documents: row.documents.map(toDocument),
    updatedBy: row.updatedBy,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toChangeLogEntry(row) {
  return {
    id: row.id,
    productId: row.productId,
    productCode: row.productCode,
    productName: row.productName,
    changeType: row.changeType,
    actorId: row.actorId,
    createdAt: row.createdAt.toISOString(),
    changes: JSON.parse(row.changes),
    reason: row.reason,
  };
}

export function toPage({ items, total, page, pageSize }, toItem) {
  return { items: items.map(toItem), total, page, pageSize };
}

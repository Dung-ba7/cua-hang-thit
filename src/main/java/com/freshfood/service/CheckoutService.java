package com.freshfood.service;

import com.freshfood.dao.CustomerDAO;
import com.freshfood.dao.OrderDAO;
import com.freshfood.dao.ProductDAO;
import com.freshfood.model.Order;
import com.freshfood.model.OrderItem;
import com.freshfood.model.Product;
import com.freshfood.util.DatabaseConnection;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

public class CheckoutService {
    private static final BigDecimal MAX_MONEY = new BigDecimal("9999999999999999.99");
    private final ConnectionFactory connections;
    private final ProductDAO products;
    private final CustomerDAO customers;
    private final OrderDAO orders;

    @FunctionalInterface
    public interface ConnectionFactory { Connection open() throws SQLException; }

    public CheckoutService() {
        this(DatabaseConnection::open, new ProductDAO(), new CustomerDAO(), new OrderDAO());
    }

    public CheckoutService(ConnectionFactory connections, ProductDAO products, CustomerDAO customers, OrderDAO orders) {
        this.connections = java.util.Objects.requireNonNull(connections);
        this.products = java.util.Objects.requireNonNull(products);
        this.customers = java.util.Objects.requireNonNull(customers);
        this.orders = java.util.Objects.requireNonNull(orders);
    }

    public CheckoutResult checkout(CheckoutRequest request, Integer authenticatedUserId) {
        Map<String, String> errors = validate(request);
        if (!errors.isEmpty()) return CheckoutResult.error("VALIDATION_ERROR", "Vui lòng kiểm tra thông tin đặt hàng.", errors);
        Connection connection = null;
        boolean committing = false;
        String orderCode = null;
        try {
            connection = connections.open();
            connection.setAutoCommit(false);
            var lines = new ArrayList<OrderItem>();
            var requiredStock = new HashMap<Integer, BigDecimal>();
            var catalog = new HashMap<Integer, Product>();
            BigDecimal subtotal = BigDecimal.ZERO.setScale(2);
            for (CheckoutRequest.Item item : request.items()) {
                int productId = Integer.parseInt(item.productId());
                Product product = catalog.get(productId);
                if (product == null) {
                    product = products.findById(connection, productId);
                    if (product == null) throw new CheckoutFailure("PRODUCT_UNAVAILABLE", "Sản phẩm không còn tồn tại. Vui lòng cập nhật giỏ hàng.");
                    catalog.put(productId, product);
                }
                BigDecimal quantity;
                try {
                    quantity = quantityFor(product, item);
                } catch (IllegalArgumentException exception) {
                    throw new CheckoutFailure("PRODUCT_UNAVAILABLE", exception.getMessage());
                }
                lines.add(new OrderItem(productId, quantity, product.unitPrice()));
                requiredStock.merge(productId, quantity, BigDecimal::add);
                subtotal = subtotal.add(lineTotal(product, quantity));
            }
            for (var entry : requiredStock.entrySet()) {
                if (products.availableQuantity(connection, entry.getKey()).compareTo(entry.getValue()) < 0) {
                    throw new CheckoutFailure("INSUFFICIENT_STOCK", "Không đủ hàng khả dụng. Vui lòng giảm số lượng hoặc chọn sản phẩm khác.");
                }
            }
            // Free delivery is the explicitly approved temporary MVP policy. No inventory is reserved.
            BigDecimal total = subtotal.setScale(0, RoundingMode.HALF_UP);
            if (subtotal.compareTo(MAX_MONEY) > 0 || total.compareTo(MAX_MONEY) > 0) {
                throw new CheckoutFailure("VALIDATION_ERROR", "Giá trị giỏ hàng vượt giới hạn cho phép.");
            }
            if (request.expectedSubtotal().compareTo(subtotal) != 0) {
                rollback(connection);
                return new CheckoutResult(false, "PRICE_CHANGED", "Giá đã được cập nhật từ hệ thống. Vui lòng kiểm tra tổng mới và xác nhận lại.",
                        Map.of(), null, subtotal, total);
            }
            int customerId = customers.resolve(connection, authenticatedUserId, clean(request.fullName()),
                    normalizePhone(request.phone()), clean(request.address()));
            orderCode = "WEB-" + UUID.randomUUID().toString().replace("-", "").substring(0, 26);
            Order order = new Order(orderCode, customerId, clean(request.fullName()), normalizePhone(request.phone()),
                    clean(request.address()), clean(request.notes()), subtotal, total, java.util.List.copyOf(lines));
            orders.insert(connection, order);
            committing = true;
            connection.commit();
            return CheckoutResult.created(orderCode, subtotal, total);
        } catch (CustomerDAO.CustomerException exception) {
            rollback(connection);
            if ("SESSION_INVALID".equals(exception.getMessage())) {
                return CheckoutResult.error("SESSION_INVALID", "Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.", Map.of());
            }
            return CheckoutResult.error("PHONE_IN_USE", "Số điện thoại đã có hồ sơ khách hàng. Vui lòng đăng nhập hoặc dùng số khác; hệ thống không tự liên kết hồ sơ.",
                    Map.of("phone", "Số điện thoại đã được sử dụng."));
        } catch (CheckoutFailure exception) {
            rollback(connection);
            return CheckoutResult.error(exception.code, exception.getMessage(), Map.of());
        } catch (SQLException | RuntimeException exception) {
            rollback(connection);
            if (committing) {
                // A lost commit acknowledgement must not result in an automatic second order.
                return new CheckoutResult(false, "COMMIT_UNCERTAIN", "Chưa xác định được kết quả xác nhận đơn. Không gửi lại; vui lòng liên hệ cửa hàng với mã tham chiếu này.",
                        Map.of(), orderCode, null, null);
            }
            return CheckoutResult.error("DATABASE_ERROR", "Chưa thể tạo đơn hàng. Vui lòng thử lại sau; giỏ hàng được giữ nguyên.", Map.of());
        } finally {
            if (connection != null) {
                try { connection.close(); } catch (SQLException ignored) {
                    // The commit result is authoritative; a close failure must not turn it into a retry.
                }
            }
        }
    }

    public static Map<String, String> validate(CheckoutRequest request) {
        Map<String, String> errors = new LinkedHashMap<>();
        if (request == null) return Map.of("form", "Yêu cầu đặt hàng không hợp lệ.");
        if (clean(request.fullName()).isEmpty() || clean(request.fullName()).length() > 100
                || containsControl(clean(request.fullName()))) errors.put("fullName", "Họ tên bắt buộc, tối đa 100 ký tự.");
        if (!normalizePhone(request.phone()).matches("0[0-9]{9}")) errors.put("phone", "Nhập số điện thoại Việt Nam hợp lệ.");
        if (clean(request.address()).isEmpty() || clean(request.address()).length() > 255
                || containsControl(clean(request.address()))) errors.put("address", "Địa chỉ bắt buộc, tối đa 255 ký tự.");
        if (clean(request.notes()).length() > 500 || clean(request.notes()).indexOf('\0') >= 0) errors.put("notes", "Ghi chú tối đa 500 ký tự.");
        if (!"cod".equals(request.paymentMethod())) errors.put("paymentMethod", "Hiện chỉ hỗ trợ thanh toán COD.");
        if (request.expectedSubtotal() == null || request.expectedSubtotal().signum() < 0
                || request.expectedSubtotal().compareTo(MAX_MONEY) > 0) errors.put("cart", "Tạm tính giỏ hàng không hợp lệ.");
        if (request.items() == null || request.items().isEmpty() || request.items().size() > 100) {
            errors.put("cart", "Giỏ hàng phải có từ 1 đến 100 dòng sản phẩm.");
        } else {
            for (CheckoutRequest.Item item : request.items()) {
                if (item == null || item.productId() == null || !item.productId().matches("[1-9][0-9]{0,9}")
                        || !validId(item.productId()) || item.grams() == null || item.grams() < 1 || item.grams() > 1_000_000
                        || item.qty() == null || item.qty() < 1 || item.qty() > 1000) {
                    errors.put("cart", "Giỏ hàng có mã sản phẩm hoặc số lượng không hợp lệ. Vui lòng thêm lại sản phẩm từ danh mục thật.");
                    break;
                }
            }
        }
        return errors;
    }

    public static BigDecimal quantityFor(Product product, CheckoutRequest.Item item) {
        if (!"SELLING".equals(product.sellStatus()) || product.unitPrice() == null || product.unitPrice().signum() < 0) {
            throw new IllegalArgumentException("Sản phẩm không còn được bán hoặc chưa có giá hợp lệ.");
        }
        if ("UNIT".equals(product.saleMode())) return BigDecimal.valueOf(item.qty()).setScale(3);
        if (!"WEIGHT".equals(product.saleMode()) || !"kg".equalsIgnoreCase(product.unit())
                || product.minWeightGram() == null || product.minWeightGram() <= 0
                || product.weightStepGram() == null || product.weightStepGram() <= 0) {
            throw new IllegalArgumentException("Sản phẩm chưa có quy tắc đơn vị/khối lượng hợp lệ.");
        }
        if (item.grams() < product.minWeightGram()
                || (item.grams() - product.minWeightGram()) % product.weightStepGram() != 0) {
            throw new IllegalArgumentException("Khối lượng không phù hợp mức tối thiểu và bước cân của sản phẩm.");
        }
        return BigDecimal.valueOf(item.grams()).multiply(BigDecimal.valueOf(item.qty())).movePointLeft(3).setScale(3);
    }

    public static BigDecimal lineTotal(Product product, BigDecimal quantity) {
        return product.unitPrice().multiply(quantity).setScale(2, RoundingMode.HALF_UP);
    }

    public static String normalizePhone(String phone) {
        String value = clean(phone).replaceAll("[\\s().-]", "");
        return value.startsWith("+84") ? "0" + value.substring(3) : value;
    }

    private static String clean(String value) { return value == null ? "" : value.strip(); }
    private static boolean containsControl(String value) { return value.codePoints().anyMatch(Character::isISOControl); }
    private static boolean validId(String value) {
        try { return Integer.parseInt(value) > 0; } catch (NumberFormatException exception) { return false; }
    }
    private static void rollback(Connection connection) {
        if (connection != null) try { connection.rollback(); } catch (SQLException ignored) { }
    }

    private static final class CheckoutFailure extends RuntimeException {
        private final String code;
        private CheckoutFailure(String code, String message) { super(message); this.code = code; }
    }
}

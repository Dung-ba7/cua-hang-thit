package com.freshfood.dao;

import com.freshfood.model.Order;
import com.freshfood.model.OrderItem;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;

/** Does not open, commit or close the caller's transaction connection. */
public class OrderDAO {
    public int insert(Connection connection, Order order) throws SQLException {
        String sql = """
                INSERT INTO dbo.Orders
                    (order_code, customer_id, order_channel, fulfillment_type, order_status,
                     payment_status, delivery_status, subtotal_estimated, discount_amount,
                     shipping_fee, total_amount, is_price_finalized, receiver_name,
                     receiver_phone, shipping_address, customer_note)
                OUTPUT inserted.order_id
                VALUES (?, ?, 'ONLINE', 'DELIVERY', 'NEW', 'COD_PENDING', 'UNASSIGNED', ?, 0, 0, ?, 0, ?, ?, ?, ?)
                """;
        int orderId;
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setString(1, order.orderCode());
            statement.setInt(2, order.customerId());
            statement.setBigDecimal(3, order.subtotal());
            statement.setBigDecimal(4, order.total());
            statement.setNString(5, order.receiverName());
            statement.setString(6, order.receiverPhone());
            statement.setNString(7, order.address());
            statement.setNString(8, order.notes());
            try (ResultSet result = statement.executeQuery()) {
                if (!result.next()) throw new SQLException("Order insert returned no key");
                orderId = result.getInt(1);
            }
        }
        insertItems(connection, orderId, order.items());
        return orderId;
    }

    private void insertItems(Connection connection, int orderId, java.util.List<OrderItem> items) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement("""
                INSERT INTO dbo.OrderItems (order_id, product_id, ordered_quantity, unit_price, processing_fee)
                VALUES (?, ?, ?, ?, 0)
                """)) {
            for (OrderItem item : items) {
                statement.setInt(1, orderId);
                statement.setInt(2, item.productId());
                statement.setBigDecimal(3, item.quantity());
                statement.setBigDecimal(4, item.unitPrice());
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }
}

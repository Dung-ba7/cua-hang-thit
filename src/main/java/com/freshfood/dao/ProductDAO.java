package com.freshfood.dao;

import com.freshfood.model.Product;
import com.freshfood.util.DatabaseConnection;

import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;

public class ProductDAO {
    private static final String COLUMNS = """
            p.product_id, p.sku, p.product_name, p.sale_mode, p.unit, p.unit_price,
            CASE WHEN c.is_active = 1 AND c.show_online = 1
                   AND (parent.category_id IS NULL OR (parent.is_active = 1 AND parent.show_online = 1))
                 THEN p.sell_status ELSE 'STOPPED' END AS sell_status,
            p.ref_weight_gram, p.min_weight_gram, p.weight_step_gram,
            COALESCE(parent.slug, c.slug) AS slug, p.image_url
            """;

    public Product findById(Connection connection, int productId) throws SQLException {
        String sql = "SELECT " + COLUMNS + " FROM dbo.Products p JOIN dbo.Categories c "
                + "ON c.category_id = p.category_id LEFT JOIN dbo.Categories parent ON parent.category_id = c.parent_id "
                + "WHERE p.product_id = ?";
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setInt(1, productId);
            try (ResultSet result = statement.executeQuery()) {
                return result.next() ? map(result) : null;
            }
        }
    }

    public List<Product> listStorefront() throws SQLException {
        try (Connection connection = DatabaseConnection.open()) {
            return listStorefront(connection);
        }
    }

    public List<Product> listStorefront(Connection connection) throws SQLException {
        String sql = "SELECT " + COLUMNS + " FROM dbo.Products p JOIN dbo.Categories c "
                + "ON c.category_id = p.category_id LEFT JOIN dbo.Categories parent ON parent.category_id = c.parent_id "
                + "WHERE p.sell_status = 'SELLING' AND c.is_active = 1 AND c.show_online = 1 "
                + "AND (parent.category_id IS NULL OR (parent.is_active = 1 AND parent.show_online = 1)) ORDER BY p.product_id";
        List<Product> products = new ArrayList<>();
        try (PreparedStatement statement = connection.prepareStatement(sql);
             ResultSet result = statement.executeQuery()) {
            while (result.next()) products.add(map(result));
        }
        return List.copyOf(products);
    }

    /** Advisory stock check only: no reservation or deduction occurs in this MVP. */
    public BigDecimal availableQuantity(Connection connection, int productId) throws SQLException {
        String sql = """
                SELECT COALESCE(SUM(remaining_quantity - reserved_quantity), 0)
                FROM dbo.ProductBatches
                WHERE product_id = ? AND batch_status IN ('ACTIVE', 'NEAR_EXPIRY')
                  AND expiry_date >= CAST(SYSDATETIME() AS date)
                  AND remaining_quantity > reserved_quantity
                """;
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setInt(1, productId);
            try (ResultSet result = statement.executeQuery()) {
                result.next();
                return result.getBigDecimal(1);
            }
        }
    }

    private Product map(ResultSet result) throws SQLException {
        return new Product(result.getInt("product_id"), result.getString("sku"),
                result.getNString("product_name"), result.getString("sale_mode"), result.getNString("unit"),
                result.getBigDecimal("unit_price"), result.getString("sell_status"),
                result.getObject("ref_weight_gram", Integer.class), result.getObject("min_weight_gram", Integer.class),
                result.getObject("weight_step_gram", Integer.class), result.getString("slug"), result.getString("image_url"));
    }
}

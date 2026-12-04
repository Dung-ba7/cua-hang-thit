package com.freshfood.service;

import com.freshfood.dao.CustomerDAO;
import com.freshfood.dao.OrderDAO;
import com.freshfood.dao.ProductDAO;
import com.freshfood.model.Order;
import com.freshfood.util.DatabaseConnection;
import org.junit.jupiter.api.*;

import java.math.BigDecimal;
import java.sql.*;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

/** Opt-in real SQL Server tests. Only exact, newly created fixture rows are removed. */
class CheckoutDatabaseTest {
    private static final String FIXTURE = "checkout-it-" + UUID.randomUUID().toString().substring(0, 12);
    private static final List<String> PHONES = new ArrayList<>();
    private static int categoryId;
    private static int weightProduct;
    private static int unitProduct;

    private static Connection localDatabase() throws SQLException {
        Connection connection = DatabaseConnection.open();
        String url = connection.getMetaData().getURL();
        if (!"FreshFoodManagement_v4".equals(connection.getCatalog())
                || !url.matches("(?i)^jdbc:sqlserver://(?:localhost|127\\.0\\.0\\.1)(?=[:;\\\\]).*")) {
            connection.close();
            throw new SQLException("Integration tests require the authorized local v4 database");
        }
        return connection;
    }

    @BeforeAll static void fixtures() throws Exception {
        assumeTrue(Boolean.getBoolean("checkout.integration"), "Enable with -Dcheckout.integration=true");
        try (Connection c = localDatabase()) {
            try (PreparedStatement s = c.prepareStatement("INSERT INTO dbo.Categories(category_name,slug) OUTPUT inserted.category_id VALUES (?,?)")) {
                s.setNString(1, FIXTURE); s.setString(2, FIXTURE);
                try (ResultSet r = s.executeQuery()) { r.next(); categoryId = r.getInt(1); }
            }
            weightProduct = product(c, "weight", "WEIGHT", "kg", "12345.67");
            unitProduct = product(c, "unit", "UNIT", "pack", "10101.49");
        }
    }

    private static int product(Connection c, String suffix, String mode, String unit, String price) throws SQLException {
        int id;
        try (PreparedStatement s = c.prepareStatement("""
                INSERT INTO dbo.Products(category_id,sku,product_name,sale_mode,unit,unit_price,
                    min_weight_gram,weight_step_gram,ref_weight_gram)
                OUTPUT inserted.product_id VALUES (?,?,?,?,?,?,300,100,500)
                """)) {
            s.setInt(1, categoryId); s.setString(2, FIXTURE + "-" + suffix); s.setNString(3, FIXTURE + " " + suffix);
            s.setString(4, mode); s.setNString(5, unit); s.setBigDecimal(6, new BigDecimal(price));
            try (ResultSet r = s.executeQuery()) { r.next(); id = r.getInt(1); }
        }
        try (PreparedStatement s = c.prepareStatement("""
                INSERT INTO dbo.ProductBatches(batch_code,product_id,import_quantity,remaining_quantity,
                    import_unit_cost,manufacture_date,expiry_date)
                VALUES (?,?,100,100,1,CAST(SYSDATETIME() AS date),DATEADD(day,30,CAST(SYSDATETIME() AS date)))
                """)) {
            s.setString(1, FIXTURE + "-" + suffix); s.setInt(2, id); s.executeUpdate();
        }
        return id;
    }

    private static String phone() throws SQLException {
        try (Connection c = localDatabase(); PreparedStatement s = c.prepareStatement("SELECT COUNT(*) FROM dbo.Customers WHERE phone=?")) {
            for (;;) {
                String value = "09" + String.format("%08d", java.util.concurrent.ThreadLocalRandom.current().nextInt(100_000_000));
                s.setString(1, value);
                try (ResultSet r = s.executeQuery()) {
                    r.next();
                    if (r.getInt(1) == 0 && !PHONES.contains(value)) { PHONES.add(value); return value; }
                }
            }
        }
    }

    private static CheckoutRequest request(String phone, int product, int grams, int qty, String expected) {
        return new CheckoutRequest("Checkout Integration", phone, "Authorized local test address", "",
                "cod", "test-csrf", UUID.randomUUID().toString(),
                List.of(new CheckoutRequest.Item(Integer.toString(product), grams, qty)), new BigDecimal(expected));
    }

    private static CheckoutService service(OrderDAO orders) {
        return new CheckoutService(CheckoutDatabaseTest::localDatabase, new ProductDAO(), new CustomerDAO(), orders);
    }

    @Test void commitsRealWeightOrderAndKeepsStockUnchanged() throws Exception {
        String phone = phone();
        CheckoutResult result = service(new OrderDAO()).checkout(request(phone, weightProduct, 500, 2, "12345.67"), null);
        assertTrue(result.success(), result.code());
        assertEquals(0, new BigDecimal("12346").compareTo(result.total()));
        try (Connection c = localDatabase(); PreparedStatement s = c.prepareStatement("""
                SELECT o.order_status,o.payment_status,o.shipping_fee,o.total_amount,i.ordered_quantity,
                       i.unit_price,i.line_total,i.actual_quantity,i.batch_id
                FROM dbo.Orders o JOIN dbo.OrderItems i ON i.order_id=o.order_id WHERE o.order_code=?
                """)) {
            s.setString(1, result.orderCode());
            try (ResultSet r = s.executeQuery()) {
                assertTrue(r.next()); assertEquals("NEW", r.getString(1)); assertEquals("COD_PENDING", r.getString(2));
                assertEquals(0, r.getBigDecimal(3).signum());
                assertEquals(0, new BigDecimal("12346").compareTo(r.getBigDecimal(4)));
                assertEquals(0, new BigDecimal("1.000").compareTo(r.getBigDecimal(5)));
                assertEquals(0, new BigDecimal("12345.67").compareTo(r.getBigDecimal(6)));
                assertEquals(0, new BigDecimal("12345.67").compareTo(r.getBigDecimal(7)));
                assertNull(r.getObject(8)); assertNull(r.getObject(9)); assertFalse(r.next());
            }
            try (PreparedStatement stock = c.prepareStatement("SELECT remaining_quantity,reserved_quantity FROM dbo.ProductBatches WHERE product_id=?")) {
                stock.setInt(1, weightProduct);
                try (ResultSet r = stock.executeQuery()) {
                    assertTrue(r.next()); assertEquals(0,new BigDecimal("100").compareTo(r.getBigDecimal(1)));
                    assertEquals(0,r.getBigDecimal(2).signum());
                }
            }
        }
    }

    @Test void unitProductsUseCountAndAuthoritativePrice() throws Exception {
        CheckoutResult result = service(new OrderDAO()).checkout(request(phone(), unitProduct, 1, 2, "20202.98"), null);
        assertTrue(result.success(), result.code());
        assertEquals(0, new BigDecimal("20203").compareTo(result.total()));
    }

    @Test void priceMismatchDoesNotCreateOrderOrCustomer() throws Exception {
        String phone = phone();
        CheckoutResult result = service(new OrderDAO()).checkout(request(phone, weightProduct, 500, 2, "1"), null);
        assertEquals("PRICE_CHANGED", result.code());
        assertNoRows(phone);
    }

    @Test void insufficientStockCreatesNothing() throws Exception {
        String phone = phone();
        CheckoutResult result = service(new OrderDAO()).checkout(request(phone, weightProduct, 1000, 101, "1246912.67"), null);
        assertEquals("INSUFFICIENT_STOCK", result.code());
        assertNoRows(phone);
    }

    @Test void failureAfterRealInsertsRollsBackOrderItemsAndCustomer() throws Exception {
        String phone = phone();
        String[] attemptedCode = {null};
        OrderDAO failAfterRealInsert = new OrderDAO() {
            @Override public int insert(Connection c, Order order) throws SQLException {
                int id = super.insert(c, order);
                attemptedCode[0] = order.orderCode();
                throw new SQLException("Intentional integration test failure after real inserts");
            }
        };
        CheckoutResult result = service(failAfterRealInsert).checkout(request(phone, weightProduct, 500, 2, "12345.67"), null);
        assertEquals("DATABASE_ERROR", result.code()); assertNotNull(attemptedCode[0]);
        assertNoRows(phone);
        try (Connection c = localDatabase(); PreparedStatement s = c.prepareStatement("SELECT COUNT(*) FROM dbo.Orders WHERE order_code=?")) {
            s.setString(1, attemptedCode[0]); try (ResultSet r = s.executeQuery()) { r.next(); assertEquals(0, r.getInt(1)); }
        }
    }

    @Test void guestCannotLinkExistingCustomerByPhone() throws Exception {
        String phone = phone();
        CheckoutRequest request = request(phone, weightProduct, 500, 2, "12345.67");
        assertTrue(service(new OrderDAO()).checkout(request, null).success());
        CheckoutResult duplicate = service(new OrderDAO()).checkout(request, null);
        assertEquals("PHONE_IN_USE", duplicate.code());
        try (Connection c = localDatabase(); PreparedStatement s = c.prepareStatement("SELECT COUNT(*) FROM dbo.Orders WHERE receiver_phone=?")) {
            s.setString(1, phone); try (ResultSet r = s.executeQuery()) { r.next(); assertEquals(1, r.getInt(1)); }
        }
    }

    private static void assertNoRows(String phone) throws SQLException {
        try (Connection c = localDatabase()) {
            for (String query : List.of("SELECT COUNT(*) FROM dbo.Customers WHERE phone=?", "SELECT COUNT(*) FROM dbo.Orders WHERE receiver_phone=?")) {
                try (PreparedStatement s = c.prepareStatement(query)) {
                    s.setString(1, phone); try (ResultSet r = s.executeQuery()) { r.next(); assertEquals(0, r.getInt(1)); }
                }
            }
        }
    }

    @AfterAll static void cleanup() throws Exception {
        if (!Boolean.getBoolean("checkout.integration") || categoryId == 0) return;
        try (Connection c = localDatabase()) {
            c.setAutoCommit(false);
            try {
                for (String phone : PHONES) {
                    try (PreparedStatement s = c.prepareStatement("DELETE FROM dbo.Orders WHERE receiver_phone=? AND receiver_name='Checkout Integration'")) {
                        s.setString(1, phone); s.executeUpdate();
                    }
                    try (PreparedStatement s = c.prepareStatement("DELETE FROM dbo.Customers WHERE phone=? AND full_name='Checkout Integration'")) {
                        s.setString(1, phone); s.executeUpdate();
                    }
                }
                try (PreparedStatement s = c.prepareStatement("DELETE FROM dbo.ProductBatches WHERE product_id IN (SELECT product_id FROM dbo.Products WHERE category_id=?)")) {
                    s.setInt(1,categoryId); s.executeUpdate();
                }
                try (PreparedStatement s = c.prepareStatement("DELETE FROM dbo.Products WHERE category_id=?")) { s.setInt(1,categoryId); s.executeUpdate(); }
                try (PreparedStatement s = c.prepareStatement("DELETE FROM dbo.Categories WHERE category_id=? AND slug=?")) {
                    s.setInt(1,categoryId); s.setString(2,FIXTURE); s.executeUpdate();
                }
                c.commit();
            } catch (Exception e) { c.rollback(); throw e; }
        }
    }
}

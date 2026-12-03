package com.freshfood.util;

import java.io.IOException;
import java.io.InputStream;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.Properties;

/** Opens a caller-owned connection using the existing classpath configuration. */
public final class DatabaseConnection {
    private DatabaseConnection() {
    }

    public static Connection open() throws SQLException {
        // Tomcat may initialize DriverManager before application JDBC drivers are visible.
        try {
            Class.forName("com.microsoft.sqlserver.jdbc.SQLServerDriver");
        } catch (ClassNotFoundException e) {
            throw new SQLException("Database driver is unavailable");
        }
        Properties properties = new Properties();
        try (InputStream input = DatabaseConnection.class.getResourceAsStream("/db.properties")) {
            if (input == null) {
                throw new SQLException("Database configuration is unavailable");
            }
            properties.load(input);
        } catch (IOException e) {
            throw new SQLException("Database configuration could not be loaded");
        }
        for (String key : new String[]{"db.url", "db.user", "db.password"}) {
            if (properties.getProperty(key) == null) {
                throw new SQLException("Database configuration is incomplete");
            }
        }
        return DriverManager.getConnection(properties.getProperty("db.url"),
                properties.getProperty("db.user"), properties.getProperty("db.password"));
    }
}

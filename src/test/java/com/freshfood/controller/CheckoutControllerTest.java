package com.freshfood.controller;

import com.google.gson.JsonParser;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.Test;

import java.io.BufferedReader;
import java.io.PrintWriter;
import java.io.StringReader;
import java.io.StringWriter;
import java.lang.reflect.Proxy;

import static org.junit.jupiter.api.Assertions.*;

class CheckoutControllerTest {
    private record Response(int[] status, StringWriter body, HttpServletResponse servlet) { }

    private static HttpServletRequest request(String type, String body) {
        return (HttpServletRequest) Proxy.newProxyInstance(CheckoutControllerTest.class.getClassLoader(),
                new Class<?>[]{HttpServletRequest.class}, (proxy, method, arguments) -> switch (method.getName()) {
                    case "getContentType" -> type;
                    case "getReader" -> new BufferedReader(new StringReader(body));
                    case "getSession" -> null;
                    default -> null;
                });
    }

    private static Response response() {
        int[] status = {200};
        var body = new StringWriter();
        var servlet = (HttpServletResponse) Proxy.newProxyInstance(CheckoutControllerTest.class.getClassLoader(),
                new Class<?>[]{HttpServletResponse.class}, (proxy, method, arguments) -> {
                    if (method.getName().equals("setStatus")) status[0] = (Integer) arguments[0];
                    if (method.getName().equals("getWriter")) return new PrintWriter(body);
                    return null;
                });
        return new Response(status, body, servlet);
    }

    @Test
    void rejectsNonJsonAndOversizedBodiesWithoutDatabaseAccess() throws Exception {
        var response = response();
        new CheckoutController().doPost(request("application/x-www-form-urlencoded", ""), response.servlet());
        assertEquals(415, response.status()[0]);
        response = response();
        new CheckoutController().doPost(request("application/json", " ".repeat(32_769)), response.servlet());
        assertEquals(413, response.status()[0]);
    }

    @Test
    void rejectsMalformedJsonFractionalQuantitiesAndWrongTypes() throws Exception {
        for (String body : new String[]{"{broken", "null", "{}",
                "{\"expectedSubtotal\":0,\"items\":[{\"productId\":\"1\",\"grams\":300,\"qty\":1.5}]}",
                "{\"expectedSubtotal\":0,\"fullName\":123,\"items\":[]}"}) {
            var response = response();
            new CheckoutController().doPost(request("application/json", body), response.servlet());
            assertEquals(400, response.status()[0], body);
            assertFalse(JsonParser.parseString(response.body().toString()).getAsJsonObject().get("success").getAsBoolean());
        }
    }

    @Test
    void refusesMissingSessionBeforeServiceOrPersistence() throws Exception {
        var response = response();
        new CheckoutController().doPost(request("application/json", "{\"expectedSubtotal\":0,\"items\":[]}"), response.servlet());
        assertEquals(403, response.status()[0]);
        assertEquals("CSRF_INVALID", JsonParser.parseString(response.body().toString()).getAsJsonObject().get("code").getAsString());
    }
}

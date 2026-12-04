package com.freshfood.controller;

import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import com.freshfood.model.Users;
import com.freshfood.service.CheckoutRequest;
import com.freshfood.service.CheckoutResult;
import com.freshfood.service.CheckoutService;
import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParseException;
import com.google.gson.Strictness;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@WebServlet("/checkout")
public class CheckoutController extends HttpServlet {
    private static final int MAX_BODY_CHARS = 32_768;
    private static final String SESSION_KEY = "checkoutState";
    private static final Gson JSON = new GsonBuilder().setStrictness(Strictness.STRICT).create();
    private final CheckoutService service;

    public CheckoutController() { this(new CheckoutService()); }
    public CheckoutController(CheckoutService service) { this.service = java.util.Objects.requireNonNull(service); }

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        response.setHeader("Cache-Control", "no-store");
        SessionState state = state(request.getSession());
        synchronized (state) {
            request.setAttribute("checkoutCsrf", state.csrf);
            request.setAttribute("checkoutRequestToken", state.issue());
        }
        request.setAttribute("pageTitle", "Đặt hàng - FreshFoodManagement");
        request.getRequestDispatcher("/WEB-INF/views/checkout/index.jsp").forward(request, response);
    }

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response) throws IOException {
        request.setCharacterEncoding("UTF-8");
        response.setCharacterEncoding("UTF-8");
        response.setContentType("application/json");
        response.setHeader("Cache-Control", "no-store");
        response.setHeader("X-Content-Type-Options", "nosniff");
        if (request.getContentType() == null || !request.getContentType().split(";", 2)[0].strip().equalsIgnoreCase("application/json")) {
            write(response, 415, CheckoutResult.error("UNSUPPORTED_MEDIA_TYPE", "Yêu cầu phải dùng JSON.", Map.of()));
            return;
        }
        CheckoutRequest payload;
        try {
            StringBuilder body = new StringBuilder();
            char[] buffer = new char[2048];
            int count;
            var reader = request.getReader();
            while ((count = reader.read(buffer)) != -1) {
                body.append(buffer, 0, count);
                if (body.length() > MAX_BODY_CHARS) {
                    write(response, 413, CheckoutResult.error("REQUEST_TOO_LARGE", "Yêu cầu đặt hàng quá lớn.", Map.of()));
                    return;
                }
            }
            JsonObject object = JSON.fromJson(body.toString(), JsonObject.class);
            validateJsonTypes(object);
            payload = JSON.fromJson(object, CheckoutRequest.class);
        } catch (JsonParseException | IllegalArgumentException | IllegalStateException exception) {
            write(response, 400, CheckoutResult.error("INVALID_REQUEST", "Dữ liệu đặt hàng không hợp lệ.", Map.of()));
            return;
        }
        HttpSession session = request.getSession(false);
        SessionState state = session == null ? null : existingState(session);
        if (state == null) {
            write(response, 403, CheckoutResult.error("CSRF_INVALID", "Phiên biểu mẫu đã hết hạn. Vui lòng tải lại trang.", Map.of()));
            return;
        }
        CheckoutResult result;
        int httpStatus;
        String fingerprint = fingerprint(payload);
        synchronized (state) {
            if (!state.csrf.equals(payload.csrfToken()) || payload.requestToken() == null
                    || !state.submissions.containsKey(payload.requestToken())) {
                result = CheckoutResult.error("CSRF_INVALID", "Phiên biểu mẫu đã hết hạn. Vui lòng tải lại trang.", Map.of());
                httpStatus = 403;
            } else {
                Submission previous = state.submissions.get(payload.requestToken());
                if (previous != null) {
                    if (previous.fingerprint.equals(fingerprint)) {
                        result = previous.result;
                        httpStatus = result.success() ? 200 : statusFor(result);
                    } else {
                        result = CheckoutResult.error("REQUEST_ALREADY_USED", "Mã yêu cầu đã được xử lý với dữ liệu khác. Vui lòng tải lại trang trước khi đặt đơn mới.", Map.of());
                        httpStatus = 409;
                    }
                } else {
                    result = service.checkout(payload, authenticatedUserId(session));
                    httpStatus = result.success() ? 201 : statusFor(result);
                    if (result.success() || "COMMIT_UNCERTAIN".equals(result.code())) {
                        state.submissions.put(payload.requestToken(), new Submission(fingerprint, result));
                    }
                }
            }
        }
        write(response, httpStatus, result);
    }

    private static void validateJsonTypes(JsonObject object) {
        if (object == null) throw new IllegalArgumentException("Missing request");
        for (String field : new String[]{"fullName", "phone", "address", "notes", "paymentMethod", "csrfToken", "requestToken"}) {
            JsonElement value = object.get(field);
            if (value != null && !value.isJsonNull() && (!value.isJsonPrimitive() || !value.getAsJsonPrimitive().isString())) {
                throw new IllegalArgumentException("Invalid text field");
            }
        }
        JsonElement expected = object.get("expectedSubtotal");
        if (expected == null || !expected.isJsonPrimitive() || !expected.getAsJsonPrimitive().isNumber()
                || !expected.getAsString().matches("[0-9]{1,16}(?:\\.[0-9]{1,2})?")) throw new IllegalArgumentException("Invalid expected total");
        JsonElement items = object.get("items");
        if (items != null && !items.isJsonNull()) {
            if (!items.isJsonArray() || items.getAsJsonArray().size() > 100) throw new IllegalArgumentException("Invalid cart");
            for (JsonElement item : items.getAsJsonArray()) {
                if (!item.isJsonObject()) throw new IllegalArgumentException("Invalid item");
                for (String field : new String[]{"grams", "qty"}) {
                    JsonElement number = item.getAsJsonObject().get(field);
                    if (number == null || !number.isJsonPrimitive() || !number.getAsJsonPrimitive().isNumber()
                            || !number.getAsString().matches("[0-9]{1,7}")) throw new IllegalArgumentException("Invalid quantity");
                }
                JsonElement id = item.getAsJsonObject().get("productId");
                if (id != null && !id.isJsonNull() && (!id.isJsonPrimitive() || !id.getAsJsonPrimitive().isString())) {
                    throw new IllegalArgumentException("Invalid product ID");
                }
            }
        }
    }

    private static Integer authenticatedUserId(HttpSession session) {
        for (String key : new String[]{"currentUser", "user", "loggedInUser"}) {
            if (session.getAttribute(key) instanceof Users user && user.getUserId() > 0) return user.getUserId();
        }
        return null;
    }

    private static int statusFor(CheckoutResult result) {
        return switch (result.code()) {
            case "VALIDATION_ERROR" -> 400;
            case "SESSION_INVALID" -> 401;
            case "DATABASE_ERROR", "COMMIT_UNCERTAIN" -> 503;
            default -> 409;
        };
    }

    private static void write(HttpServletResponse response, int status, CheckoutResult result) throws IOException {
        response.setStatus(status);
        JSON.toJson(result, response.getWriter());
    }

    private static String fingerprint(CheckoutRequest request) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(JSON.toJson(request).getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException exception) { throw new IllegalStateException("SHA-256 unavailable", exception); }
    }

    private static SessionState existingState(HttpSession session) {
        Object state = session.getAttribute(SESSION_KEY);
        return state instanceof SessionState value ? value : null;
    }

    private static SessionState state(HttpSession session) {
        synchronized (session) {
            SessionState state = existingState(session);
            if (state == null) { state = new SessionState(); session.setAttribute(SESSION_KEY, state); }
            return state;
        }
    }

    private record Submission(String fingerprint, CheckoutResult result) { }
    private static final class SessionState {
        private final String csrf = UUID.randomUUID().toString();
        private final LinkedHashMap<String, Submission> submissions = new LinkedHashMap<>();
        private String issue() {
            String token = UUID.randomUUID().toString();
            submissions.put(token, null);
            while (submissions.size() > 32) submissions.remove(submissions.keySet().iterator().next());
            return token;
        }
    }
}

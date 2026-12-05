package com.freshfood.service;

import jakarta.mail.Authenticator;
import jakarta.mail.Message;
import jakarta.mail.MessagingException;
import jakarta.mail.PasswordAuthentication;
import jakarta.mail.Session;
import jakarta.mail.Transport;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;

import java.io.IOException;
import java.io.InputStream;
import java.io.UnsupportedEncodingException;
import java.nio.charset.StandardCharsets;
import java.util.Properties;

/**
 * Sends UTF-8 HTML emails using SMTP settings loaded from classpath /mail.properties.
 */
public class SmtpEmailSender implements EmailSender {

    private static final String CONFIG_RESOURCE = "/mail.properties";

    @Override
    public void send(String toEmail, String subject, String htmlBody) {
        Properties config = loadConfig();
        Session session = createMailSession(config);
        String fromAddress = config.getProperty("mail.from", config.getProperty("mail.username"));
        String fromName = config.getProperty("mail.fromName", "FreshFoodManagement");

        try {
            MimeMessage message = new MimeMessage(session);
            message.setFrom(new InternetAddress(fromAddress, fromName, StandardCharsets.UTF_8.name()));
            message.setRecipients(Message.RecipientType.TO, InternetAddress.parse(toEmail, false));
            message.setSubject(subject, StandardCharsets.UTF_8.name());
            message.setContent(htmlBody, "text/html; charset=UTF-8");
            Transport.send(message);
        } catch (MessagingException | UnsupportedEncodingException ex) {
            throw new EmailDeliveryException("Failed to send email via SMTP", ex);
        }
    }

    /**
     * Returns app.baseUrl from /mail.properties if configured, otherwise returns fallbackBaseUrl.
     */
    public static String resolveAppBaseUrl(String fallbackBaseUrl) {
        try (InputStream input = SmtpEmailSender.class.getResourceAsStream(CONFIG_RESOURCE)) {
            if (input != null) {
                Properties props = new Properties();
                props.load(input);
                String configured = props.getProperty("app.baseUrl");
                if (configured != null && !configured.isBlank()) {
                    return configured.strip().replaceAll("/+$", "");
                }
            }
        } catch (IOException ignored) {
            // Fall back to request-derived base URL when optional property cannot be read.
        }
        return fallbackBaseUrl;
    }

    private static Properties loadConfig() {
        Properties props = new Properties();
        try (InputStream input = SmtpEmailSender.class.getResourceAsStream(CONFIG_RESOURCE)) {
            if (input == null) {
                throw new EmailDeliveryException("Mail configuration (/mail.properties) is unavailable");
            }
            props.load(input);
        } catch (IOException ex) {
            throw new EmailDeliveryException("Mail configuration could not be loaded", ex);
        }

        for (String requiredKey : new String[]{"mail.smtp.host", "mail.smtp.port", "mail.username", "mail.password"}) {
            String value = props.getProperty(requiredKey);
            if (value == null || value.isBlank()) {
                throw new EmailDeliveryException("Mail configuration is incomplete: missing " + requiredKey);
            }
        }
        return props;
    }

    private static Session createMailSession(Properties config) {
        Properties smtpProps = new Properties();
        smtpProps.put("mail.smtp.host", config.getProperty("mail.smtp.host").strip());
        smtpProps.put("mail.smtp.port", config.getProperty("mail.smtp.port").strip());
        smtpProps.put("mail.smtp.auth", config.getProperty("mail.smtp.auth", "true").strip());
        smtpProps.put("mail.smtp.starttls.enable", config.getProperty("mail.smtp.starttls.enable", "true").strip());
        smtpProps.put("mail.smtp.connectiontimeout", "10000");
        smtpProps.put("mail.smtp.timeout", "10000");
        smtpProps.put("mail.smtp.writetimeout", "10000");

        String username = config.getProperty("mail.username").strip();
        String password = config.getProperty("mail.password");
        boolean authEnabled = Boolean.parseBoolean(smtpProps.getProperty("mail.smtp.auth"));

        if (!authEnabled) {
            return Session.getInstance(smtpProps);
        }
        return Session.getInstance(smtpProps, new Authenticator() {
            @Override
            protected PasswordAuthentication getPasswordAuthentication() {
                return new PasswordAuthentication(username, password);
            }
        });
    }
}

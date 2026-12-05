package com.freshfood.service;

/**
 * Abstraction for sending transactional emails so services remain testable without live SMTP.
 */
public interface EmailSender {

    void send(String toEmail, String subject, String htmlBody);

    /** Thrown when email configuration is missing or SMTP delivery fails. */
    class EmailDeliveryException extends RuntimeException {
        public EmailDeliveryException(String message) {
            super(message);
        }

        public EmailDeliveryException(String message, Throwable cause) {
            super(message, cause);
        }
    }
}

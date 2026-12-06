package com.example.backend.service;

public interface QrCodeService {

    /**
     * Generates a PNG byte array for a QR code encoding the provided text.
     */
    byte[] generateQrCodeImage(String text, int width, int height);

    /**
     * Generates a base64 Data URI string (data:image/png;base64,...) for a QR code.
     */
    String generateQrCodeBase64(String text, int width, int height);

    /**
     * Generates a cryptographically secure, random attendance token.
     * Contains no sensitive participant details.
     */
    String generateSecureToken();
}

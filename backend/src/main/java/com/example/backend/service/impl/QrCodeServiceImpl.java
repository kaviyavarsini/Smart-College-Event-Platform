package com.example.backend.service.impl;

import com.example.backend.service.QrCodeService;
import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.EnumMap;
import java.util.HexFormat;
import java.util.Map;

@Service
public class QrCodeServiceImpl implements QrCodeService {

    private static final Logger log = LoggerFactory.getLogger(QrCodeServiceImpl.class);
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    @Override
    public byte[] generateQrCodeImage(String text, int width, int height) {
        if (text == null || text.trim().isEmpty()) {
            throw new IllegalArgumentException("Text for QR code cannot be empty.");
        }
        int w = width > 0 ? width : 300;
        int h = height > 0 ? height : 300;

        try {
            QRCodeWriter qrCodeWriter = new QRCodeWriter();
            Map<EncodeHintType, Object> hints = new EnumMap<>(EncodeHintType.class);
            hints.put(EncodeHintType.CHARACTER_SET, "UTF-8");
            hints.put(EncodeHintType.MARGIN, 1);

            BitMatrix bitMatrix = qrCodeWriter.encode(text, BarcodeFormat.QR_CODE, w, h, hints);
            ByteArrayOutputStream outputStream = new ByteArrayOutputStream();
            MatrixToImageWriter.writeToStream(bitMatrix, "PNG", outputStream);
            return outputStream.toByteArray();
        } catch (Exception e) {
            log.error("Failed to generate QR code image: {}", e.getMessage(), e);
            throw new RuntimeException("Could not generate QR code image: " + e.getMessage(), e);
        }
    }

    @Override
    public String generateQrCodeBase64(String text, int width, int height) {
        byte[] imageBytes = generateQrCodeImage(text, width, height);
        return "data:image/png;base64," + Base64.getEncoder().encodeToString(imageBytes);
    }

    @Override
    public String generateSecureToken() {
        // 16 random bytes = 128-bit cryptographically secure random token (32 hex characters)
        byte[] randomBytes = new byte[16];
        SECURE_RANDOM.nextBytes(randomBytes);
        String hex = HexFormat.of().formatHex(randomBytes).toUpperCase();
        return "ATT-" + hex;
    }
}

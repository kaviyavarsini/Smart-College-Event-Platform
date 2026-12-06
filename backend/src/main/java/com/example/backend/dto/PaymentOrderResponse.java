package com.example.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PaymentOrderResponse {
    private String orderId;
    private Long amount; // in paise (e.g. 80000 for ₹800)
    private String currency;
    private String keyId; // Razorpay test Key ID for checkout popup
    private String collegeRegistrationId;
    private Long totalAmount; // in INR (e.g. 800)
}

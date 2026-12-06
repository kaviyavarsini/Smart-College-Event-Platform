package com.example.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PaymentVerificationResponse {
    private boolean success;
    private String message;
    private String collegeRegistrationId;
    private String paymentId;
    private String orderId;
    private String paymentStatus;
    private String lotName;
}

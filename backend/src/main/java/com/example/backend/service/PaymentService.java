package com.example.backend.service;

import com.example.backend.dto.PaymentOrderRequest;
import com.example.backend.dto.PaymentOrderResponse;
import com.example.backend.dto.PaymentVerificationRequest;
import com.example.backend.dto.PaymentVerificationResponse;

public interface PaymentService {
    PaymentOrderResponse createOrder(PaymentOrderRequest request);
    PaymentVerificationResponse verifyPayment(PaymentVerificationRequest request);
    PaymentVerificationResponse getPaymentStatus(String collegeRegistrationId);
}

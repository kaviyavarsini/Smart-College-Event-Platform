package com.example.backend.controller;

import com.example.backend.dto.PaymentOrderRequest;
import com.example.backend.dto.PaymentOrderResponse;
import com.example.backend.dto.PaymentVerificationRequest;
import com.example.backend.dto.PaymentVerificationResponse;
import com.example.backend.service.PaymentService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/public/payment")
public class PaymentController {

    private final PaymentService paymentService;

    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    /**
     * Create Razorpay TEST MODE order for a college delegation registration.
     */
    @PostMapping("/create-order")
    public ResponseEntity<PaymentOrderResponse> createOrder(@RequestBody PaymentOrderRequest request) {
        PaymentOrderResponse response = paymentService.createOrder(request);
        return ResponseEntity.ok(response);
    }

    /**
     * Verify Razorpay payment signature and mark registration as PAID.
     */
    @PostMapping("/verify")
    public ResponseEntity<PaymentVerificationResponse> verifyPayment(@RequestBody PaymentVerificationRequest request) {
        PaymentVerificationResponse response = paymentService.verifyPayment(request);
        if (!response.isSuccess()) {
            return ResponseEntity.badRequest().body(response);
        }
        return ResponseEntity.ok(response);
    }

    /**
     * Get payment status for a college registration ID.
     */
    @GetMapping("/status/{collegeRegistrationId}")
    public ResponseEntity<PaymentVerificationResponse> getPaymentStatus(@PathVariable String collegeRegistrationId) {
        PaymentVerificationResponse response = paymentService.getPaymentStatus(collegeRegistrationId);
        return ResponseEntity.ok(response);
    }
}

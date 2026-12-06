package com.example.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StudentRegistrationDto {
    private Long id;
    private String studentName;
    private String rollNumber;
    private String email;
    private String phone;
    private String year;
    private String college;
    private String department;
    private String competition;
    private String teamName;
    private String foodType;
    private Double registrationFee;
    private String collegeRegistrationId;
    private LocalDateTime registeredAt;
    private String paymentStatus;
    private String razorpayOrderId;
    private String razorpayPaymentId;
    private String lotName;
    private Long eventId;
    private String eventName;
    private Double mark;
    private String attendanceStatus;
}

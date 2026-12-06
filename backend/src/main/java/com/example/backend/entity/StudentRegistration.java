package com.example.backend.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "student_registrations")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StudentRegistration {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "student_name", nullable = false, length = 100)
    private String studentName;

    @Column(name = "roll_number", nullable = false, length = 50)
    private String rollNumber;

    @Column(nullable = false, length = 150)
    private String email;

    @Column(nullable = false, length = 20)
    private String phone;

    @Column(nullable = false, length = 50)
    private String year;

    @Column(nullable = false, length = 150)
    private String college;

    @Column(nullable = false, length = 100)
    private String department;

    @Column(name = "college_registration_id", length = 50)
    private String collegeRegistrationId;

    @Column(length = 500)
    private String competition;

    @Column(name = "team_name", length = 100)
    private String teamName;

    @Column(name = "food_type", nullable = false, length = 20)
    private String foodType; // VEG or NON_VEG

    @Column(name = "registration_fee", nullable = false)
    private Double registrationFee;

    @CreationTimestamp
    @Column(name = "registered_at", updatable = false)
    private LocalDateTime registeredAt;

    @Column(name = "payment_status", length = 20)
    private String paymentStatus;

    @Column(name = "razorpay_order_id", length = 100)
    private String razorpayOrderId;

    @Column(name = "razorpay_payment_id", length = 100)
    private String razorpayPaymentId;

    @Column(name = "lot_name", length = 100)
    private String lotName;
}

package com.example.backend.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "attendances", uniqueConstraints = {
    @UniqueConstraint(name = "uk_attendance_token", columnNames = {"token"}),
    @UniqueConstraint(name = "uk_student_event_attendance", columnNames = {"student_registration_id", "event_id"})
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Attendance {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /**
     * Unique secure random token embedded in the QR code.
     * Contains no sensitive participant details.
     */
    @Column(name = "token", nullable = false, unique = true, length = 100)
    private String token;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "student_registration_id", nullable = false)
    private StudentRegistration studentRegistration;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "event_id", nullable = false)
    private Event event;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "organizer_id")
    private Organizer organizer;

    /** Email of the organizer/staff who scanned and verified the attendance. */
    @Column(name = "marked_by_organizer_email", length = 150)
    private String markedByOrganizerEmail;

    /**
     * Attendance status: "PENDING" (initial after registration/payment) or "PRESENT".
     */
    @Column(name = "attendance_status", nullable = false, length = 20)
    @Builder.Default
    private String attendanceStatus = "PENDING";

    /** Exact timestamp when the QR code was scanned and verified. */
    @Column(name = "attendance_time")
    private LocalDateTime attendanceTime;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}

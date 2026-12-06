package com.example.backend.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "events")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Event {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false, length = 100)
    private String venue;

    /** Legacy field for admin-seeded events. Organizer-created events use `time` instead. */
    @Column(name = "event_date", length = 100)
    private String eventDate;

    @Column(name = "registration_fee", nullable = false)
    @Builder.Default
    private Double registrationFee = 0.0;

    @Column(length = 50)
    private String category;

    @Column(name = "max_participants")
    private Integer maxParticipants;

    // ── Organizer-created event fields ──────────────────────────────────────

    /** Competition name (e.g. "Coding Competition"). */
    @Column(name = "competition_name", length = 150)
    private String competitionName;

    /** Time of the event (e.g. "10:00 AM"). No date required. */
    @Column(length = 50)
    private String time;

    @Column(columnDefinition = "TEXT")
    private String rules;

    @Column(name = "contact_info", length = 200)
    private String contactInfo;

    /** ID of the Organizer who created this event. Null for admin-seeded events. */
    @Column(name = "created_by_organizer_id")
    private Long createdByOrganizerId;

    /** Organizer name for display (denormalized). */
    @Column(name = "organizer_name", length = 100)
    private String organizerName;

    /** Organizer email for display (denormalized). */
    @Column(name = "organizer_email", length = 150)
    private String organizerEmail;

    /** ACTIVE | INACTIVE */
    @Column(length = 20)
    @Builder.Default
    private String status = "ACTIVE";

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}

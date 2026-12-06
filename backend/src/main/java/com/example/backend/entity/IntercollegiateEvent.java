package com.example.backend.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "intercollegiate_event_settings")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class IntercollegiateEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "event_name", nullable = false, length = 150)
    @Builder.Default
    private String eventName = "TECHNOVA 2K26";

    @Column(name = "event_date", nullable = false, length = 100)
    @Builder.Default
    private String eventDate = "2026-11-15";

    @Column(name = "event_time", nullable = false, length = 100)
    @Builder.Default
    private String eventTime = "09:30 AM – 04:30 PM (IST)";

    @Column(name = "reporting_time", length = 100)
    @Builder.Default
    private String reportingTime = "08:30 AM";

    @Column(name = "venue", nullable = false, length = 200)
    @Builder.Default
    private String venue = "Main Auditorium & Computer Science Block";

    @Column(name = "location", length = 300)
    @Builder.Default
    private String location = "Ayya Nadar Janaki Ammal College (Autonomous), Sivakasi – 626 124";

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}

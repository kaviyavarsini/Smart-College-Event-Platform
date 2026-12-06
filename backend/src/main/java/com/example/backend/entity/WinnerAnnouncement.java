package com.example.backend.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "winner_announcements", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"event_id", "lot_name"})
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class WinnerAnnouncement {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "event_id", nullable = false)
    private Event event;

    @Column(name = "lot_name", nullable = false, length = 100)
    private String lotName;

    @Column(name = "college_name", length = 200)
    private String collegeName;

    @Column(name = "college_registration_id", length = 100)
    private String collegeRegistrationId;

    @Column(nullable = false)
    private Double mark;

    @Column(name = "winner_rank", nullable = false)
    private Integer rank; // 1, 2, 3...

    @Column(name = "prize_title", nullable = false, length = 100)
    private String prizeTitle; // "1st Prize", "2nd Prize", "3rd Prize", etc.

    @Column(name = "total_members")
    private Integer totalMembers;

    @Column(name = "published_by_admin_email", length = 150)
    private String publishedByAdminEmail;

    @Column(length = 30)
    private String status; // "PUBLISHED"

    @CreationTimestamp
    @Column(name = "published_at", updatable = false)
    private LocalDateTime publishedAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}

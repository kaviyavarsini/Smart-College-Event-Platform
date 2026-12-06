package com.example.backend.dto;

import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AttendanceScanRequestDto {
    /** The scanned QR code token. */
    private String token;

    /** Optional event ID if the organizer pre-selected a specific event in the scanner. */
    private Long eventId;
}

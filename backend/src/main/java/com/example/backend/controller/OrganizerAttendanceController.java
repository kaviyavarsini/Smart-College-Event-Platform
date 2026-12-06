package com.example.backend.controller;

import com.example.backend.dto.AttendanceScanRequestDto;
import com.example.backend.dto.AttendanceScanResponseDto;
import com.example.backend.dto.AttendanceSummaryDto;
import com.example.backend.dto.EventDto;
import com.example.backend.service.AttendanceService;
import com.example.backend.service.OrganizerEventService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/organizer/attendance")
public class OrganizerAttendanceController {

    private final AttendanceService attendanceService;
    private final OrganizerEventService organizerEventService;

    public OrganizerAttendanceController(AttendanceService attendanceService,
                                         OrganizerEventService organizerEventService) {
        this.attendanceService = attendanceService;
        this.organizerEventService = organizerEventService;
    }

    /**
     * Scans and verifies participant's QR code token.
     * Enforces:
     * - QR token is valid.
     * - Participant exists.
     * - Participant belongs to the event.
     * - Participant belongs to the logged-in organizer.
     * - Attendance has not already been marked.
     */
    @PostMapping("/scan")
    public ResponseEntity<AttendanceScanResponseDto> scanAttendance(
            @RequestBody AttendanceScanRequestDto request,
            Authentication authentication) {
        String organizerEmail = authentication != null ? authentication.getName() : null;
        AttendanceScanResponseDto response = attendanceService.scanAndMarkAttendance(organizerEmail, request);
        return ResponseEntity.ok(response);
    }

    /**
     * Gets attendance list & stats (total registered, total present, total pending)
     * for the logged-in organizer's events.
     */
    @GetMapping("/list")
    public ResponseEntity<AttendanceSummaryDto> getAttendanceList(
            @RequestParam(required = false) Long eventId,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String status,
            Authentication authentication) {
        String organizerEmail = authentication != null ? authentication.getName() : null;
        AttendanceSummaryDto summary = attendanceService.getOrganizerAttendanceList(
                organizerEmail, eventId, search, status);
        return ResponseEntity.ok(summary);
    }

    /**
     * Returns the list of events assigned to or owned by the logged-in organizer.
     */
    @GetMapping("/events")
    public ResponseEntity<List<EventDto>> getMyEvents(Authentication authentication) {
        String organizerEmail = authentication != null ? authentication.getName() : null;
        List<EventDto> myEvents = organizerEventService.getMyEvents(organizerEmail);
        List<EventDto> assignedEvents = organizerEventService.getAssignedEvents(organizerEmail);

        // Combine both unique events
        java.util.Map<Long, EventDto> combined = new java.util.LinkedHashMap<>();
        for (EventDto ev : myEvents) {
            combined.put(ev.getId(), ev);
        }
        for (EventDto ev : assignedEvents) {
            combined.put(ev.getId(), ev);
        }

        return ResponseEntity.ok(new java.util.ArrayList<>(combined.values()));
    }

    /**
     * Organizer endpoint to send distinct QR code pass for a specific participant's registration.
     */
    @PostMapping("/send-qr/{registrationId}")
    public ResponseEntity<java.util.Map<String, Object>> sendQrCodeForRegistration(
            @PathVariable Long registrationId) {
        int count = attendanceService.sendQrCodeEmailForRegistration(registrationId);
        return ResponseEntity.ok(java.util.Map.of(
                "success", true,
                "message", "Successfully emailed QR code pass to participant.",
                "sentCount", count
        ));
    }

    /**
     * Organizer endpoint to send distinct QR code passes for all participants in a college delegation.
     */
    @PostMapping("/send-qr/delegation/{collegeRegistrationId}")
    public ResponseEntity<java.util.Map<String, Object>> sendQrCodesForDelegation(
            @PathVariable String collegeRegistrationId) {
        int count = attendanceService.sendQrCodeEmailsForCollege(collegeRegistrationId);
        return ResponseEntity.ok(java.util.Map.of(
                "success", true,
                "message", "Successfully emailed " + count + " distinct competition QR passes to college delegation.",
                "sentCount", count
        ));
    }
}

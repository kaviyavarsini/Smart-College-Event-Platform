package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.EventDto;
import com.example.backend.dto.OrganizerEventRequest;
import com.example.backend.service.OrganizerEventService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/organizer/events")
public class OrganizerEventController {

    private final OrganizerEventService eventService;

    public OrganizerEventController(OrganizerEventService eventService) {
        this.eventService = eventService;
    }

    // ── GET: events created by the logged-in organizer ────────────────────────

    @GetMapping("/my-events")
    public ResponseEntity<List<EventDto>> getMyEvents(Authentication authentication) {
        List<EventDto> events = eventService.getMyEvents(authentication.getName());
        return ResponseEntity.ok(events);
    }

    // ── GET: events the organizer is assigned to by Admin ─────────────────────

    @GetMapping("/assigned-events")
    public ResponseEntity<List<EventDto>> getAssignedEvents(Authentication authentication) {
        List<EventDto> events = eventService.getAssignedEvents(authentication.getName());
        return ResponseEntity.ok(events);
    }

    // ── GET: participants registered for events assigned to/owned by the organizer ──

    @GetMapping("/participants")
    public ResponseEntity<List<com.example.backend.dto.StudentRegistrationDto>> getAssignedParticipants(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String eventName,
            Authentication authentication) {
        List<com.example.backend.dto.StudentRegistrationDto> participants = eventService.getAssignedParticipants(
                authentication != null ? authentication.getName() : null,
                search,
                eventName);
        return ResponseEntity.ok(participants);
    }

    // ── POST: legacy create (backward-compatible) ─────────────────────────────

    @PostMapping("/create")
    public ResponseEntity<ApiResponse> createEvent(
            @Valid @RequestBody OrganizerEventRequest request,
            Authentication authentication) {
        ApiResponse response = eventService.createEvent(authentication.getName(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // ── PUT: publish details into an assigned event (assignment-enforced) ──────
    //
    // Business rule:
    // The organizer MUST be listed in staff_event_assignments for {eventId}.
    // → HTTP 200 if authorized.
    // → HTTP 403 if not assigned.

    @PutMapping("/{eventId}/publish")
    public ResponseEntity<ApiResponse> publishAssignedEvent(
            @PathVariable Long eventId,
            @Valid @RequestBody OrganizerEventRequest request,
            Authentication authentication) {
        ApiResponse response = eventService.publishAssignedEvent(authentication.getName(), eventId, request);
        return ResponseEntity.ok(response);
    }

    // ── DELETE: organizers are NOT allowed to delete events ──────────────────
    // HTTP 403 is returned via the local @ExceptionHandler below.

    @DeleteMapping("/{eventId}")
    public ResponseEntity<ApiResponse> deleteEvent(@PathVariable Long eventId) {
        throw new AccessDeniedException("Organizers are not allowed to delete events. Contact the Admin.");
    }

    // ── Local exception handler: AccessDeniedException → 403 ─────────────────

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ApiResponse> handleAccessDenied(AccessDeniedException ex) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(new ApiResponse(ex.getMessage(), false));
    }
}

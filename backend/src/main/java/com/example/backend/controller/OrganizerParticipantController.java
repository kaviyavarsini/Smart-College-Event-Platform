package com.example.backend.controller;

import com.example.backend.dto.EnterMarkRequestDto;
import com.example.backend.dto.StudentRegistrationDto;
import com.example.backend.service.OrganizerEventService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/organizer/participants")
public class OrganizerParticipantController {

    private final OrganizerEventService organizerEventService;

    public OrganizerParticipantController(OrganizerEventService organizerEventService) {
        this.organizerEventService = organizerEventService;
    }

    @GetMapping
    public ResponseEntity<List<StudentRegistrationDto>> getAssignedParticipants(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String eventName,
            Authentication authentication) {
        List<StudentRegistrationDto> participants = organizerEventService.getAssignedParticipants(
                authentication != null ? authentication.getName() : null,
                search,
                eventName);
        return ResponseEntity.ok(participants);
    }

    @PostMapping("/mark")
    public ResponseEntity<StudentRegistrationDto> enterMark(
            @RequestBody EnterMarkRequestDto request,
            Authentication authentication) {
        String organizerEmail = authentication != null ? authentication.getName() : null;
        StudentRegistrationDto updated = organizerEventService.saveStudentMark(organizerEmail, request);
        return ResponseEntity.ok(updated);
    }

    /**
     * Awards ONE mark to an entire LOT in a competition.
     * The same mark is applied to all members of that LOT.
     */
    @PostMapping("/lot-mark")
    public ResponseEntity<com.example.backend.dto.CompetitionLotGroupDto> enterLotMark(
            @RequestBody com.example.backend.dto.EnterLotMarkRequestDto request,
            Authentication authentication) {
        String organizerEmail = authentication != null ? authentication.getName() : null;
        com.example.backend.dto.CompetitionLotGroupDto updated = organizerEventService.saveLotMark(organizerEmail, request);
        return ResponseEntity.ok(updated);
    }

    /**
     * Retrieves participants grouped into LOTs in natural LOT order for a competition,
     * including attendance counts, common marks, and winner rankings.
     */
    @GetMapping("/lot-groups")
    public ResponseEntity<List<com.example.backend.dto.CompetitionLotGroupDto>> getCompetitionLotGroups(
            @RequestParam(required = false) Long eventId,
            @RequestParam(required = false) String eventName,
            Authentication authentication) {
        String organizerEmail = authentication != null ? authentication.getName() : null;
        List<com.example.backend.dto.CompetitionLotGroupDto> lotGroups = organizerEventService.getCompetitionLotGroups(
                organizerEmail, eventId, eventName);
        return ResponseEntity.ok(lotGroups);
    }

    @PostMapping("/attendance")
    public ResponseEntity<StudentRegistrationDto> updateAttendance(
            @RequestBody com.example.backend.dto.UpdateAttendanceRequestDto request,
            Authentication authentication) {
        String organizerEmail = authentication != null ? authentication.getName() : null;
        StudentRegistrationDto updated = organizerEventService.updateAttendance(organizerEmail, request);
        return ResponseEntity.ok(updated);
    }
}

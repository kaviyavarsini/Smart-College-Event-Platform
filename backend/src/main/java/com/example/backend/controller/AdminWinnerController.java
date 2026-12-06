package com.example.backend.controller;

import com.example.backend.dto.CompetitionLotGroupDto;
import com.example.backend.dto.PublishWinnersRequestDto;
import com.example.backend.dto.WinnerDto;
import com.example.backend.service.WinnerAnnouncementService;
import com.example.backend.entity.Event;
import com.example.backend.entity.StudentRegistration;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.EventRepository;
import com.example.backend.repository.StudentRegistrationRepository;
import com.example.backend.service.CertificateService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/winners")
@PreAuthorize("hasRole('ADMIN')")
public class AdminWinnerController {

    private final WinnerAnnouncementService winnerService;
    private final CertificateService certificateService;
    private final StudentRegistrationRepository studentRegistrationRepository;
    private final EventRepository eventRepository;

    public AdminWinnerController(WinnerAnnouncementService winnerService,
                                 CertificateService certificateService,
                                 StudentRegistrationRepository studentRegistrationRepository,
                                 EventRepository eventRepository) {
        this.winnerService = winnerService;
        this.certificateService = certificateService;
        this.studentRegistrationRepository = studentRegistrationRepository;
        this.eventRepository = eventRepository;
    }

    /**
     * Admin views the complete marks list entered by organizers,
     * grouped by LOT with all members and attendance statuses.
     */
    @GetMapping("/marks-overview")
    public ResponseEntity<List<CompetitionLotGroupDto>> getMarksOverview(
            @RequestParam(required = false) Long eventId) {
        List<CompetitionLotGroupDto> overview = winnerService.getCompleteMarksOverview(eventId);
        return ResponseEntity.ok(overview);
    }

    /**
     * Admin checks currently published official winners for a specific event or all events.
     */
    @GetMapping("/published")
    public ResponseEntity<List<WinnerDto>> getPublishedWinners(
            @RequestParam(required = false) Long eventId) {
        List<WinnerDto> published = winnerService.getPublishedWinners(eventId);
        return ResponseEntity.ok(published);
    }

    /**
     * Admin publishes the official winners announcement for an event.
     * Selects Top 1, Top 3, Top 5, or custom N.
     * Assigns 1st Prize, 2nd Prize, 3rd Prize, etc.
     * Automatically dispatches congratulation emails to every student in each winning LOT.
     * Automatically generates and sends Participation Certificate PDFs to all confirmed attendees.
     */
    @PostMapping("/publish")
    public ResponseEntity<List<WinnerDto>> publishWinners(
            @RequestBody PublishWinnersRequestDto request,
            Authentication authentication) {
        String adminEmail = authentication != null ? authentication.getName() : "admin@college.edu";
        List<WinnerDto> published = winnerService.publishWinners(adminEmail, request);
        return ResponseEntity.ok(published);
    }

    /**
     * Admin preview or download of an official Participation Certificate PDF.
     */
    @GetMapping("/certificate/download")
    public ResponseEntity<byte[]> downloadCertificate(
            @RequestParam Long studentId,
            @RequestParam Long eventId) {
        StudentRegistration student = studentRegistrationRepository.findById(studentId)
                .orElseThrow(() -> new ResourceNotFoundException("Student registration not found: " + studentId));
        Event event = eventRepository.findById(eventId)
                .orElseThrow(() -> new ResourceNotFoundException("Event not found: " + eventId));

        byte[] pdfBytes = certificateService.generateParticipationCertificatePdf(student, event, null);
        String filename = String.format("Certificate_%s_%s.pdf",
                event.getName().replaceAll("[^a-zA-Z0-9]", "_"),
                student.getStudentName().replaceAll("[^a-zA-Z0-9]", "_"));

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(pdfBytes);
    }
}

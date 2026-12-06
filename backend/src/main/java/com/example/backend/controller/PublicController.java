package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.EventDto;
import com.example.backend.dto.StudentRegistrationDto;
import com.example.backend.service.EventService;
import com.example.backend.service.StudentRegistrationService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/public")
public class PublicController {

    private final EventService eventService;
    private final StudentRegistrationService registrationService;
    private final com.example.backend.service.IntercollegiateEventService intercollegiateEventService;

    public PublicController(EventService eventService,
                            StudentRegistrationService registrationService,
                            com.example.backend.service.IntercollegiateEventService intercollegiateEventService) {
        this.eventService = eventService;
        this.registrationService = registrationService;
        this.intercollegiateEventService = intercollegiateEventService;
    }

    /**
     * Public endpoint to validate email format and check duplicate registration.
     */
    @GetMapping("/check-email")
    public ResponseEntity<ApiResponse> checkEmail(
            @RequestParam String email,
            @RequestParam(required = false) String collegeRegistrationId) {
        ApiResponse response = registrationService.checkEmailAvailability(email, collegeRegistrationId);
        if (!response.isSuccess()) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(response);
        }
        return ResponseEntity.ok(response);
    }

    /**
     * Public endpoint to check duplicate college registration.
     */
    @GetMapping("/check-college")
    public ResponseEntity<ApiResponse> checkCollege(
            @RequestParam String college,
            @RequestParam(required = false) String collegeRegistrationId) {
        ApiResponse response = registrationService.checkCollegeAvailability(college, collegeRegistrationId);
        if (!response.isSuccess()) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(response);
        }
        return ResponseEntity.ok(response);
    }

    /**
     * Public endpoint to fetch all available events.
     * No authentication or registration required.
     */
    @GetMapping("/events")
    public ResponseEntity<List<EventDto>> getPublicEvents() {
        List<EventDto> events = eventService.getPublishedEvents();
        return ResponseEntity.ok(events);
    }

    /**
     * Public endpoint for college / student event registrations.
     * No user login or user account required.
     */
    @PostMapping("/registrations")
    public ResponseEntity<StudentRegistrationDto> registerCollege(@RequestBody StudentRegistrationDto dto) {
        StudentRegistrationDto created = registrationService.createRegistration(dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    /**
     * Public endpoint for registering all students from a college delegation together.
     * All students share the same collegeRegistrationId.
     */
    @PostMapping("/registrations/batch")
    public ResponseEntity<List<StudentRegistrationDto>> registerBatch(@RequestBody List<StudentRegistrationDto> dtos) {
        List<StudentRegistrationDto> created = registrationService.createBatchRegistrations(dtos);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    /**
     * Public endpoint to update event assignments for registered students.
     */
    @PutMapping("/registrations/assignments")
    public ResponseEntity<List<StudentRegistrationDto>> updateAssignments(@RequestBody List<StudentRegistrationDto> dtos) {
        List<StudentRegistrationDto> updated = registrationService.updateEventAssignments(dtos);
        return ResponseEntity.ok(updated);
    }

    /**
     * Public endpoint to fetch registrations for a specific college registration ID.
     */
    @GetMapping("/registrations/college/{collegeRegistrationId}")
    public ResponseEntity<List<StudentRegistrationDto>> getByCollegeRegistrationId(@PathVariable String collegeRegistrationId) {
        List<StudentRegistrationDto> list = registrationService.getRegistrationsByCollegeRegistrationId(collegeRegistrationId);
        return ResponseEntity.ok(list);
    }

    /**
     * Public endpoint to get all registered college registration IDs.
     */
    @GetMapping("/registrations/colleges")
    public ResponseEntity<List<String>> getAllCollegeRegistrationIds() {
        return ResponseEntity.ok(registrationService.getAllCollegeRegistrationIds());
    }

    /**
     * Public endpoint to fetch the latest registered college delegation.
     */
    @GetMapping("/registrations/latest")
    public ResponseEntity<List<StudentRegistrationDto>> getLatestCollegeRegistration() {
        return ResponseEntity.ok(registrationService.getLatestCollegeRegistration());
    }

    /**
     * Public endpoint to update the leader's registered email address.
     */
    @PutMapping("/registrations/leader-email")
    public ResponseEntity<ApiResponse> updateLeaderEmail(@RequestBody java.util.Map<String, String> payload) {
        String collegeRegistrationId = payload.get("collegeRegistrationId");
        String oldEmail = payload.get("oldEmail");
        String newEmail = payload.get("newEmail");
        ApiResponse response = registrationService.updateStudentEmail(collegeRegistrationId, oldEmail, newEmail);
        if (!response.isSuccess()) {
            return ResponseEntity.badRequest().body(response);
        }
        return ResponseEntity.ok(response);
    }

    /**
     * Public endpoint to update any registered student's email address by delegation leader.
     */
    @PutMapping("/registrations/student-email")
    public ResponseEntity<ApiResponse> updateStudentEmail(@RequestBody java.util.Map<String, String> payload) {
        String collegeRegistrationId = payload.get("collegeRegistrationId");
        String oldEmail = payload.get("oldEmail");
        String newEmail = payload.get("newEmail");
        ApiResponse response = registrationService.updateStudentEmail(collegeRegistrationId, oldEmail, newEmail);
        if (!response.isSuccess()) {
            return ResponseEntity.badRequest().body(response);
        }
        return ResponseEntity.ok(response);
    }

    /**
     * Public endpoint to fetch active Intercollegiate Event details (Name, Date, Time, Venue).
     */
    @GetMapping("/intercollegiate-event")
    public ResponseEntity<com.example.backend.dto.IntercollegiateEventDto> getIntercollegiateEvent() {
        return ResponseEntity.ok(intercollegiateEventService.getEventSettings());
    }

    /**
     * Endpoint to update Intercollegiate Event details (Name, Date, Time, Venue).
     */
    @PutMapping("/intercollegiate-event")
    public ResponseEntity<com.example.backend.dto.IntercollegiateEventDto> updateIntercollegiateEvent(
            @RequestBody com.example.backend.dto.IntercollegiateEventDto dto) {
        return ResponseEntity.ok(intercollegiateEventService.updateEventSettings(dto));
    }
}


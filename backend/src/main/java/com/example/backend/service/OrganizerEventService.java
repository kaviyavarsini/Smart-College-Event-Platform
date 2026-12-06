package com.example.backend.service;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.EventDto;
import com.example.backend.dto.OrganizerEventRequest;

import com.example.backend.dto.StudentRegistrationDto;

import java.util.List;

public interface OrganizerEventService {
    ApiResponse createEvent(String organizerEmail, OrganizerEventRequest request);

    List<EventDto> getMyEvents(String organizerEmail);

    List<EventDto> getAssignedEvents(String organizerEmail);

    /**
     * Publishes (fills in organizer details for) an event that the organizer
     * has been explicitly assigned to by an Admin.
     * Throws AccessDeniedException (HTTP 403) if the organizer is not assigned.
     */
    ApiResponse publishAssignedEvent(String organizerEmail, Long eventId, OrganizerEventRequest request);

    /**
     * Retrieves student registrations for events assigned to or managed by this organizer.
     */
    List<StudentRegistrationDto> getAssignedParticipants(String organizerEmail, String search, String eventName);

    /**
     * Saves or updates a student's mark for a specific event.
     * Enforces that only the organizer assigned to/in-charge of that event can enter or update marks.
     */
    StudentRegistrationDto saveStudentMark(String organizerEmail, com.example.backend.dto.EnterMarkRequestDto request);

    /**
     * Updates a student's attendance status ("Present" or "Absent") for a specific event.
     * Enforces that only the organizer assigned to/in-charge of that event can update attendance.
     */
    StudentRegistrationDto updateAttendance(String organizerEmail, com.example.backend.dto.UpdateAttendanceRequestDto request);

    /**
     * Saves or updates a mark for an entire LOT for a specific competition.
     * Enforces that the same mark applies to all members of that LOT in that competition.
     */
    com.example.backend.dto.CompetitionLotGroupDto saveLotMark(String organizerEmail, com.example.backend.dto.EnterLotMarkRequestDto request);

    /**
     * Retrieves LOT groups in LOT ORDER for the given competition with members, attendance, and ranks.
     */
    List<com.example.backend.dto.CompetitionLotGroupDto> getCompetitionLotGroups(String organizerEmail, Long eventId, String eventName);
}

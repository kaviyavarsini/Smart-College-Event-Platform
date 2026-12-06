package com.example.backend.service;

import com.example.backend.dto.AttendanceScanRequestDto;
import com.example.backend.dto.AttendanceScanResponseDto;
import com.example.backend.dto.AttendanceSummaryDto;
import com.example.backend.entity.Attendance;
import com.example.backend.entity.Event;
import com.example.backend.entity.StudentRegistration;

import java.util.List;

public interface AttendanceService {

    /**
     * Gets existing attendance record or creates a new one with a secure random token
     * for the given participant and event.
     */
    Attendance getOrCreateAttendance(StudentRegistration registration, Event event);

    /**
     * Generates/ensures attendance tokens exist for all given student registrations.
     */
    List<Attendance> generateTokensForRegistrations(List<StudentRegistration> registrations);

    /**
     * Retrieves all attendance records for a student registration.
     */
    List<Attendance> getAttendancesForStudent(Long studentRegistrationId);

    /**
     * Verifies scanned token and records attendance.
     * Enforces:
     * - Token is valid
     * - Participant exists
     * - Participant belongs to the event
     * - Participant belongs to the logged-in organizer
     * - Attendance has not already been marked
     */
    AttendanceScanResponseDto scanAndMarkAttendance(String organizerEmail, AttendanceScanRequestDto request);

    /**
     * Retrieves attendance list and stats for events managed by the organizer.
     */
    AttendanceSummaryDto getOrganizerAttendanceList(String organizerEmail, Long eventId, String search, String statusFilter);

    /**
     * Generates PNG QR code bytes for a specific attendance token.
     */
    byte[] getQrCodeImageByToken(String token, int size);

    /**
     * Sends distinct QR code passes for each competition to each participant in a college delegation.
     */
    int sendQrCodeEmailsForCollege(String collegeRegistrationId);

    /**
     * Sends distinct QR code passes for a specific registration record.
     */
    int sendQrCodeEmailForRegistration(Long registrationId);

    /**
     * Sends distinct QR code passes for all competitions registered under a student email.
     */
    int sendQrCodeEmailsForStudent(String email);
}

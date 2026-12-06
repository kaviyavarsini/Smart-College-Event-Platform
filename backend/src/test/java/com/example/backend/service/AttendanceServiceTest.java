package com.example.backend.service;

import com.example.backend.dto.AttendanceScanRequestDto;
import com.example.backend.dto.AttendanceScanResponseDto;
import com.example.backend.entity.*;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.*;
import com.example.backend.service.impl.AttendanceServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class AttendanceServiceTest {

    @Mock
    private AttendanceRepository attendanceRepository;
    @Mock
    private StudentRegistrationRepository registrationRepository;
    @Mock
    private EventRepository eventRepository;
    @Mock
    private OrganizerRepository organizerRepository;
    @Mock
    private StaffRepository staffRepository;
    @Mock
    private StaffEventAssignmentRepository assignmentRepository;
    @Mock
    private StudentMarkRepository studentMarkRepository;
    @Mock
    private QrCodeService qrCodeService;

    @InjectMocks
    private AttendanceServiceImpl attendanceService;

    private StudentRegistration testStudent;
    private Event testEvent;
    private Organizer testOrganizer;
    private Attendance testAttendance;

    @BeforeEach
    void setUp() {
        testStudent = StudentRegistration.builder()
                .id(1L)
                .studentName("Aarav Sharma")
                .rollNumber("23CS101")
                .email("aarav@gmail.com")
                .college("ANJAC College")
                .competition("Web Design")
                .lotName("LOT-ALPHA")
                .build();

        testEvent = Event.builder()
                .id(10L)
                .name("Web Design")
                .venue("Lab 3")
                .time("10:00 AM")
                .createdByOrganizerId(100L)
                .organizerEmail("org@college.edu")
                .build();

        testOrganizer = Organizer.builder()
                .id(100L)
                .name("Dr. Rajesh")
                .email("org@college.edu")
                .build();

        testAttendance = Attendance.builder()
                .id(50L)
                .token("ATT-TEST-TOKEN-12345")
                .studentRegistration(testStudent)
                .event(testEvent)
                .attendanceStatus("PENDING")
                .build();
    }

    @Test
    void testScanAndMarkAttendance_Success() {
        when(attendanceRepository.findByToken("ATT-TEST-TOKEN-12345")).thenReturn(Optional.of(testAttendance));
        when(organizerRepository.findByEmailIgnoreCase("org@college.edu")).thenReturn(Optional.of(testOrganizer));
        when(attendanceRepository.save(any(Attendance.class))).thenReturn(testAttendance);
        when(studentMarkRepository.findByStudentRegistrationIdAndEventId(1L, 10L)).thenReturn(Optional.empty());

        AttendanceScanRequestDto request = AttendanceScanRequestDto.builder()
                .token("ATT-TEST-TOKEN-12345")
                .build();

        AttendanceScanResponseDto response = attendanceService.scanAndMarkAttendance("org@college.edu", request);

        assertNotNull(response);
        assertTrue(response.isSuccess());
        assertEquals("PRESENT", response.getAttendanceStatus());
        assertEquals("Aarav Sharma", response.getStudentName());
        assertEquals("Web Design", response.getEventName());
        assertEquals("org@college.edu", response.getMarkedByOrganizerEmail());

        verify(attendanceRepository, times(1)).save(any(Attendance.class));
        verify(studentMarkRepository, times(1)).save(any(StudentMark.class));
    }

    @Test
    void testScanAndMarkAttendance_InvalidToken_ThrowsInvalidQr() {
        when(attendanceRepository.findByToken("INVALID-TOKEN")).thenReturn(Optional.empty());
        when(attendanceRepository.findByTokenIgnoreCase("INVALID-TOKEN")).thenReturn(Optional.empty());

        AttendanceScanRequestDto request = AttendanceScanRequestDto.builder()
                .token("INVALID-TOKEN")
                .build();

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () ->
                attendanceService.scanAndMarkAttendance("org@college.edu", request)
        );
        assertTrue(ex.getMessage().contains("Invalid QR code"));
    }

    @Test
    void testScanAndMarkAttendance_AlreadyMarked_ThrowsIllegalState() {
        testAttendance.setAttendanceStatus("PRESENT");
        testAttendance.setAttendanceTime(LocalDateTime.now().minusMinutes(10));
        when(attendanceRepository.findByToken("ATT-TEST-TOKEN-12345")).thenReturn(Optional.of(testAttendance));

        AttendanceScanRequestDto request = AttendanceScanRequestDto.builder()
                .token("ATT-TEST-TOKEN-12345")
                .build();

        IllegalStateException ex = assertThrows(IllegalStateException.class, () ->
                attendanceService.scanAndMarkAttendance("org@college.edu", request)
        );
        assertTrue(ex.getMessage().contains("Attendance already marked"));
    }

    @Test
    void testScanAndMarkAttendance_QrFromAnotherEvent_ThrowsException() {
        when(attendanceRepository.findByToken("ATT-TEST-TOKEN-12345")).thenReturn(Optional.of(testAttendance));
        when(eventRepository.findById(99L)).thenReturn(Optional.of(Event.builder().id(99L).name("Other Event").build()));

        AttendanceScanRequestDto request = AttendanceScanRequestDto.builder()
                .token("ATT-TEST-TOKEN-12345")
                .eventId(99L) // Scanner set to event 99, but pass is for event 10
                .build();

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () ->
                attendanceService.scanAndMarkAttendance("org@college.edu", request)
        );
        assertTrue(ex.getMessage().contains("Attendance not marked") || ex.getMessage().contains("scanner is set to"));
        verify(attendanceRepository, never()).save(any());
    }

    @Test
    void testScanAndMarkAttendance_UnauthorizedOrganizer_ThrowsAccessDenied() {
        when(attendanceRepository.findByToken("ATT-TEST-TOKEN-12345")).thenReturn(Optional.of(testAttendance));
        when(organizerRepository.findByEmailIgnoreCase("other.org@college.edu")).thenReturn(Optional.of(
                Organizer.builder().id(200L).email("other.org@college.edu").build()
        ));
        when(staffRepository.findByEmailIgnoreCase("other.org@college.edu")).thenReturn(Optional.empty());

        AttendanceScanRequestDto request = AttendanceScanRequestDto.builder()
                .token("ATT-TEST-TOKEN-12345")
                .build();

        AccessDeniedException ex = assertThrows(AccessDeniedException.class, () ->
                attendanceService.scanAndMarkAttendance("other.org@college.edu", request)
        );
        assertTrue(ex.getMessage().contains("Access Denied"));
    }

    @Test
    void testScanAndMarkAttendance_CleanTokenUrlAndJson() {
        when(attendanceRepository.findByToken("ATT-TEST-TOKEN-12345")).thenReturn(Optional.of(testAttendance));
        when(organizerRepository.findByEmailIgnoreCase("org@college.edu")).thenReturn(Optional.of(testOrganizer));
        when(attendanceRepository.save(any(Attendance.class))).thenReturn(testAttendance);
        when(studentMarkRepository.findByStudentRegistrationIdAndEventId(1L, 10L)).thenReturn(Optional.empty());

        // Test with URL-embedded token
        AttendanceScanRequestDto urlRequest = AttendanceScanRequestDto.builder()
                .token("http://localhost:8081/api/public/attendance/qr/ATT-TEST-TOKEN-12345")
                .build();

        AttendanceScanResponseDto response = attendanceService.scanAndMarkAttendance("org@college.edu", urlRequest);
        assertNotNull(response);
        assertEquals("PRESENT", response.getAttendanceStatus());
    }
}

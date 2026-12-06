package com.example.backend.service;

import com.example.backend.dto.AttendanceScanRequestDto;
import com.example.backend.dto.AttendanceScanResponseDto;
import com.example.backend.dto.PaymentVerificationRequest;
import com.example.backend.dto.StudentRegistrationDto;
import com.example.backend.entity.Attendance;
import com.example.backend.entity.Event;
import com.example.backend.entity.Organizer;
import com.example.backend.entity.StudentRegistration;
import com.example.backend.repository.AttendanceRepository;
import com.example.backend.repository.EventRepository;
import com.example.backend.repository.OrganizerRepository;
import com.example.backend.repository.StaffEventAssignmentRepository;
import com.example.backend.repository.StaffRepository;
import com.example.backend.repository.StudentMarkRepository;
import com.example.backend.repository.StudentRegistrationRepository;
import com.example.backend.service.impl.AttendanceServiceImpl;
import com.example.backend.service.impl.PaymentServiceImpl;
import com.example.backend.service.impl.QrCodeServiceImpl;
import com.example.backend.service.impl.StudentRegistrationServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class MultiCompetitionRegistrationTest {

    @Mock
    private StudentRegistrationRepository registrationRepository;

    @Mock
    private EventRepository eventRepository;

    @Mock
    private AttendanceRepository attendanceRepository;

    @Mock
    private StudentMarkRepository studentMarkRepository;

    @Mock
    private OrganizerRepository organizerRepository;

    @Mock
    private StaffRepository staffRepository;

    @Mock
    private StaffEventAssignmentRepository assignmentRepository;

    @Mock
    private EmailService emailService;

    @Mock
    private LotService lotService;

    private QrCodeServiceImpl qrCodeService;
    private AttendanceServiceImpl attendanceService;
    private StudentRegistrationServiceImpl registrationService;
    private PaymentServiceImpl paymentService;

    private Event eventA;
    private Event eventB;
    private Organizer organizer;

    @BeforeEach
    void setUp() {
        qrCodeService = new QrCodeServiceImpl();

        attendanceService = new AttendanceServiceImpl(
                attendanceRepository,
                registrationRepository,
                eventRepository,
                organizerRepository,
                staffRepository,
                assignmentRepository,
                studentMarkRepository,
                qrCodeService
        );

        registrationService = new StudentRegistrationServiceImpl(
                registrationRepository,
                eventRepository,
                studentMarkRepository
        );

        paymentService = new PaymentServiceImpl(
                registrationRepository,
                lotService,
                emailService,
                eventRepository
        );
        paymentService.setAttendanceService(attendanceService);
        paymentService.setQrCodeService(qrCodeService);

        ReflectionTestUtils.setField(paymentService, "razorpayKeyId", "rzp_test_key");
        ReflectionTestUtils.setField(paymentService, "razorpayKeySecret", "rzp_test_secret");

        organizer = Organizer.builder()
                .id(10L)
                .name("Alex Organizer")
                .email("alex@college.edu")
                .build();

        eventA = Event.builder()
                .id(1L)
                .name("Competition A")
                .competitionName("Competition A")
                .venue("Hall 1")
                .time("10:00 AM")
                .createdByOrganizerId(10L)
                .organizerEmail("alex@college.edu")
                .maxParticipants(10)
                .build();

        eventB = Event.builder()
                .id(2L)
                .name("Competition B")
                .competitionName("Competition B")
                .venue("Hall 2")
                .time("02:00 PM")
                .createdByOrganizerId(10L)
                .organizerEmail("alex@college.edu")
                .maxParticipants(10)
                .build();
    }

    @Test
    @DisplayName("Student registers for Competition A + B -> 2 records, 2 emails, 2 unique QRs, isolated attendance, duplicate blocked")
    void testEndToEndMultiCompetitionFlow() throws Exception {
        // ── 1. Separate Registration Records ──────────────────────────────────────────
        // Student registers for "Competition A, Competition B"
        StudentRegistrationDto registrationInput = StudentRegistrationDto.builder()
                .studentName("Kavya")
                .rollNumber("23CS501")
                .email("kavya@gmail.com")
                .phone("9876543210")
                .college("ANJAC College")
                .department("Computer Science")
                .competition("Competition A, Competition B")
                .collegeRegistrationId("CR-2026-MULTI")
                .registrationFee(200.0)
                .build();

        when(eventRepository.findByNameIgnoreCase("Competition A")).thenReturn(Optional.of(eventA));
        when(eventRepository.findByNameIgnoreCase("Competition B")).thenReturn(Optional.of(eventB));
        when(registrationRepository.existsByCollegeIgnoreCaseAndCollegeRegistrationIdNot(any(), any())).thenReturn(false);
        when(registrationRepository.existsByEmailIgnoreCaseAndCompetitionIgnoreCaseAndCollegeRegistrationIdNot(any(), any(), any())).thenReturn(false);

        List<StudentRegistration> savedEntities = new ArrayList<>();
        when(registrationRepository.save(any(StudentRegistration.class))).thenAnswer(invocation -> {
            StudentRegistration reg = invocation.getArgument(0);
            if (reg.getId() == null) {
                reg.setId((long) (savedEntities.size() + 101));
            }
            savedEntities.add(reg);
            return reg;
        });

        registrationService.createRegistration(registrationInput);

        // Verify: 2 registration records created
        assertEquals(2, savedEntities.size(), "Must create 2 separate registration records for 2 competitions");
        StudentRegistration regA = savedEntities.get(0);
        StudentRegistration regB = savedEntities.get(1);

        assertEquals("Competition A", regA.getCompetition());
        assertEquals(101L, regA.getId());
        assertEquals("kavya@gmail.com", regA.getEmail());

        assertEquals("Competition B", regB.getCompetition());
        assertEquals(102L, regB.getId());
        assertEquals("kavya@gmail.com", regB.getEmail());

        // ── 2. Payment verification & Token generation (QR A and QR B) ─────────────────
        when(registrationRepository.findByCollegeRegistrationId("CR-2026-MULTI")).thenReturn(savedEntities);
        when(eventRepository.findAll()).thenReturn(List.of(eventA, eventB));

        // When getOrCreateAttendance is invoked for (regA, eventA) and (regB, eventB)
        Map<String, Attendance> attendanceMap = new HashMap<>();
        when(attendanceRepository.findByStudentRegistrationIdAndEventId(anyLong(), anyLong()))
                .thenAnswer(inv -> {
                    Long regId = inv.getArgument(0);
                    Long evId = inv.getArgument(1);
                    return Optional.ofNullable(attendanceMap.get(regId + "-" + evId));
                });

        when(attendanceRepository.save(any(Attendance.class))).thenAnswer(inv -> {
            Attendance att = inv.getArgument(0);
            if (att.getId() == null) {
                att.setId((long) (attendanceMap.size() + 1));
            }
            attendanceMap.put(att.getStudentRegistration().getId() + "-" + att.getEvent().getId(), att);
            return att;
        });

        // Compute valid Razorpay HMAC signature
        String orderId = "order_test_123";
        String paymentId = "pay_test_456";
        String data = orderId + "|" + paymentId;
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec("rzp_test_secret".getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        String signature = HexFormat.of().formatHex(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));

        when(lotService.assignLotForCollege(eq("CR-2026-MULTI"), any())).thenReturn("LOT-ALPHA");

        PaymentVerificationRequest verifyRequest = new PaymentVerificationRequest(
                "CR-2026-MULTI",
                orderId,
                paymentId,
                signature
        );

        paymentService.verifyPayment(verifyRequest);

        // Verify: 2 unique QR codes created
        assertEquals(2, attendanceMap.size(), "Must generate 2 attendance records with QR tokens");
        Attendance attA = attendanceMap.get("101-1");
        Attendance attB = attendanceMap.get("102-2");

        assertNotNull(attA, "Attendance for Competition A must exist");
        assertNotNull(attB, "Attendance for Competition B must exist");

        String qrTokenA = attA.getToken();
        String qrTokenB = attB.getToken();

        assertNotNull(qrTokenA);
        assertNotNull(qrTokenB);
        assertNotEquals(qrTokenA, qrTokenB, "QR A and QR B must be completely different unique tokens");
        assertEquals(101L, attA.getStudentRegistration().getId(), "QR A must be linked to Registration 101");
        assertEquals(102L, attB.getStudentRegistration().getId(), "QR B must be linked to Registration 102");

        // ── 3. 2 Separate Confirmation Emails ──────────────────────────────────────────
        // Verify: emailService.sendRegistrationConfirmationEmail was called twice
        ArgumentCaptor<List<EmailService.EventDetails>> emailEventsCaptor = ArgumentCaptor.forClass(List.class);
        verify(emailService, times(2)).sendRegistrationConfirmationEmail(
                eq("kavya@gmail.com"),
                eq("Kavya"),
                eq("LOT-ALPHA"),
                emailEventsCaptor.capture()
        );

        List<List<EmailService.EventDetails>> sentEmailEvents = emailEventsCaptor.getAllValues();
        assertEquals(2, sentEmailEvents.size());

        // Email 1 has only Competition A pass
        assertEquals(1, sentEmailEvents.get(0).size());
        assertEquals("Competition A", sentEmailEvents.get(0).get(0).eventName());
        assertEquals(qrTokenA, sentEmailEvents.get(0).get(0).token());

        // Email 2 has only Competition B pass
        assertEquals(1, sentEmailEvents.get(1).size());
        assertEquals("Competition B", sentEmailEvents.get(1).get(0).eventName());
        assertEquals(qrTokenB, sentEmailEvents.get(1).get(0).token());

        // ── 4. QR A marks ONLY Competition A Attendance ─────────────────────────────────
        when(attendanceRepository.findByToken(qrTokenA)).thenReturn(Optional.of(attA));
        when(attendanceRepository.findByToken(qrTokenB)).thenReturn(Optional.of(attB));
        when(organizerRepository.findByEmailIgnoreCase("alex@college.edu")).thenReturn(Optional.of(organizer));

        // Scan QR A when scanner is set to Competition A
        AttendanceScanRequestDto scanRequestA = AttendanceScanRequestDto.builder()
                .token(qrTokenA)
                .eventId(1L) // Competition A
                .build();

        AttendanceScanResponseDto scanResponseA = attendanceService.scanAndMarkAttendance("alex@college.edu", scanRequestA);
        assertTrue(scanResponseA.isSuccess());
        assertEquals("PRESENT", attA.getAttendanceStatus());
        assertEquals("PRESENT", scanResponseA.getAttendanceStatus());

        // Verify Competition B attendance is still PENDING!
        assertEquals("PENDING", attB.getAttendanceStatus(), "Competition B attendance must remain PENDING when QR A is scanned");

        // ── 5. Cross-event QR scanning is rejected ────────────────────────────────────
        // Attempt to scan QR A when scanner is set to Competition B (event 2)
        AttendanceScanRequestDto crossScanRequest = AttendanceScanRequestDto.builder()
                .token(qrTokenA)
                .eventId(2L) // Scanner set to Competition B
                .build();
        when(eventRepository.findById(2L)).thenReturn(Optional.of(eventB));

        IllegalArgumentException crossEventEx = assertThrows(
                IllegalArgumentException.class,
                () -> attendanceService.scanAndMarkAttendance("alex@college.edu", crossScanRequest)
        );
        assertTrue(crossEventEx.getMessage().contains("This QR pass is for event 'Competition A', but the scanner is set to 'Competition B'"));

        // ── 6. Duplicate scanning is prevented ─────────────────────────────────────────
        // Scanning QR A a second time for Competition A
        IllegalStateException dupScanEx = assertThrows(
                IllegalStateException.class,
                () -> attendanceService.scanAndMarkAttendance("alex@college.edu", scanRequestA)
        );
        assertTrue(dupScanEx.getMessage().contains("Attendance already marked"));

        // ── 7. QR B marks Competition B Attendance ─────────────────────────────────────
        // Scan QR B when scanner is set to Competition B
        AttendanceScanRequestDto scanRequestB = AttendanceScanRequestDto.builder()
                .token(qrTokenB)
                .eventId(2L) // Competition B
                .build();

        AttendanceScanResponseDto scanResponseB = attendanceService.scanAndMarkAttendance("alex@college.edu", scanRequestB);
        assertTrue(scanResponseB.isSuccess());
        assertEquals("PRESENT", attB.getAttendanceStatus());
        assertEquals("PRESENT", scanResponseB.getAttendanceStatus());

        // Duplicate scanning for QR B is also prevented
        IllegalStateException dupScanBEx = assertThrows(
                IllegalStateException.class,
                () -> attendanceService.scanAndMarkAttendance("alex@college.edu", scanRequestB)
        );
        assertTrue(dupScanBEx.getMessage().contains("Attendance already marked"));
    }
}

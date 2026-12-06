package com.example.backend.service;

import com.example.backend.dto.CompetitionLotGroupDto;
import com.example.backend.dto.PublishWinnersRequestDto;
import com.example.backend.dto.WinnerDto;
import com.example.backend.entity.Event;
import com.example.backend.entity.StudentMark;
import com.example.backend.entity.StudentRegistration;
import com.example.backend.entity.WinnerAnnouncement;
import com.example.backend.repository.AttendanceRepository;
import com.example.backend.repository.EventRepository;
import com.example.backend.repository.StudentMarkRepository;
import com.example.backend.repository.StudentRegistrationRepository;
import com.example.backend.repository.WinnerAnnouncementRepository;
import com.example.backend.service.impl.WinnerAnnouncementServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class WinnerAnnouncementServiceTest {

    @Mock
    private WinnerAnnouncementRepository winnerRepository;

    @Mock
    private EventRepository eventRepository;

    @Mock
    private StudentRegistrationRepository studentRegistrationRepository;

    @Mock
    private StudentMarkRepository studentMarkRepository;

    @Mock
    private AttendanceRepository attendanceRepository;

    @Mock
    private EmailService emailService;

    @Mock
    private CertificateService certificateService;

    private WinnerAnnouncementServiceImpl winnerService;

    private Event codingEvent;
    private List<StudentRegistration> testStudents;

    @BeforeEach
    void setUp() {
        winnerService = new WinnerAnnouncementServiceImpl(
                winnerRepository,
                eventRepository,
                studentRegistrationRepository,
                studentMarkRepository,
                attendanceRepository,
                emailService,
                certificateService
        );

        codingEvent = Event.builder()
                .id(1L)
                .name("CodeSprint National Hackathon")
                .competitionName("CodeSprint National Hackathon")
                .venue("Lab 1")
                .time("10:00 AM")
                .build();

        when(eventRepository.findById(1L)).thenReturn(Optional.of(codingEvent));
        when(eventRepository.findAll()).thenReturn(List.of(codingEvent));

        // Create 4 LOTs with 2 members each
        testStudents = new ArrayList<>();
        // Lot 1 (Mark: 90) -> 2 members
        testStudents.add(createStudent(1L, "Alice", "alice@test.com", "Lot 1", "College A"));
        testStudents.add(createStudent(2L, "Adam", "adam@test.com", "Lot 1", "College A"));
        // Lot 2 (Mark: 85) -> 2 members
        testStudents.add(createStudent(3L, "Bob", "bob@test.com", "Lot 2", "College B"));
        testStudents.add(createStudent(4L, "Betty", "betty@test.com", "Lot 2", "College B"));
        // Lot 3 (Mark: 78) -> 2 members
        testStudents.add(createStudent(5L, "Charlie", "charlie@test.com", "Lot 3", "College C"));
        testStudents.add(createStudent(6L, "Chloe", "chloe@test.com", "Lot 3", "College C"));
        // Lot 4 (Mark: 92) -> 2 members
        testStudents.add(createStudent(7L, "David", "david@test.com", "Lot 4", "College D"));
        testStudents.add(createStudent(8L, "Diana", "diana@test.com", "Lot 4", "College D"));

        when(studentRegistrationRepository.findAll()).thenReturn(testStudents);

        mockStudentMark(1L, 90.0);
        mockStudentMark(2L, 90.0);
        mockStudentMark(3L, 85.0);
        mockStudentMark(4L, 85.0);
        mockStudentMark(5L, 78.0);
        mockStudentMark(6L, 78.0);
        mockStudentMark(7L, 92.0);
        mockStudentMark(8L, 92.0);

        // When saving winners, return the passed list
        when(winnerRepository.saveAll(any())).thenAnswer(invocation -> invocation.getArgument(0));
    }

    private StudentRegistration createStudent(Long id, String name, String email, String lot, String college) {
        return StudentRegistration.builder()
                .id(id)
                .studentName(name)
                .email(email)
                .rollNumber("ROLL" + id)
                .competition("CodeSprint National Hackathon")
                .lotName(lot)
                .college(college)
                .department("Computer Science")
                .build();
    }

    private void mockStudentMark(Long studentId, Double mark) {
        StudentMark sm = StudentMark.builder()
                .id(studentId * 10)
                .event(codingEvent)
                .mark(mark)
                .attendanceStatus("Present")
                .build();
        when(studentMarkRepository.findByStudentRegistrationIdAndEventId(studentId, 1L))
                .thenReturn(Optional.of(sm));
    }

    @Test
    @DisplayName("Admin can view complete marks overview grouped by LOT")
    void testGetCompleteMarksOverview() {
        List<CompetitionLotGroupDto> overview = winnerService.getCompleteMarksOverview(1L);

        assertNotNull(overview);
        assertEquals(4, overview.size());

        // Verify natural ordering
        assertEquals("Lot 1", overview.get(0).getLotName());
        assertEquals(90.0, overview.get(0).getMark());

        assertEquals("Lot 4", overview.get(3).getLotName());
        assertEquals(92.0, overview.get(3).getMark());
        assertEquals(1, overview.get(3).getRank(), "Lot 4 with mark 92 should be provisional Rank 1");
    }

    @Test
    @DisplayName("Publish Top 3 Winners: Assigns 1st, 2nd, 3rd Prize and sends emails to ALL members in winning LOTs")
    void testPublishTop3Winners() {
        PublishWinnersRequestDto request = PublishWinnersRequestDto.builder()
                .eventId(1L)
                .topCount(3)
                .build();

        List<WinnerDto> published = winnerService.publishWinners("admin@college.edu", request);

        assertNotNull(published);
        assertEquals(3, published.size(), "Should publish Top 3 winners");

        // Rank 1: Lot 4 (92.0) -> 1st Prize (Winner)
        assertEquals("Lot 4", published.get(0).getLotName());
        assertEquals(92.0, published.get(0).getMark());
        assertEquals(1, published.get(0).getRank());
        assertEquals("1st Prize (Winner)", published.get(0).getPrizeTitle());
        assertEquals(2, published.get(0).getMembers().size());

        // Rank 2: Lot 1 (90.0) -> 2nd Prize (Runner-up)
        assertEquals("Lot 1", published.get(1).getLotName());
        assertEquals(90.0, published.get(1).getMark());
        assertEquals(2, published.get(1).getRank());
        assertEquals("2nd Prize (Runner-up)", published.get(1).getPrizeTitle());

        // Rank 3: Lot 2 (85.0) -> 3rd Prize
        assertEquals("Lot 2", published.get(2).getLotName());
        assertEquals(85.0, published.get(2).getMark());
        assertEquals(3, published.get(2).getRank());
        assertEquals("3rd Prize", published.get(2).getPrizeTitle());

        // Verify winner announcements were saved
        verify(winnerRepository, times(1)).deleteByEventId(1L);
        verify(winnerRepository, times(1)).saveAll(any());

        // Verify congratulation emails sent to EVERY student in the 3 winning LOTs (2 students per LOT * 3 = 6 emails)
        verify(emailService, times(6)).sendWinnerCongratulationsEmail(
                anyString(), anyString(), eq("CodeSprint National Hackathon"), anyString(), anyInt(), anyString(), anyString());

        // Specific checks for members of Lot 4 (David & Diana)
        verify(emailService).sendWinnerCongratulationsEmail(
                eq("david@test.com"), eq("David"), eq("CodeSprint National Hackathon"), eq("1st Prize (Winner)"), eq(1), eq("Lot 4"), eq("College D"));
        verify(emailService).sendWinnerCongratulationsEmail(
                eq("diana@test.com"), eq("Diana"), eq("CodeSprint National Hackathon"), eq("1st Prize (Winner)"), eq(1), eq("Lot 4"), eq("College D"));

        // Members of Lot 1 (Alice & Adam)
        verify(emailService).sendWinnerCongratulationsEmail(
                eq("alice@test.com"), eq("Alice"), eq("CodeSprint National Hackathon"), eq("2nd Prize (Runner-up)"), eq(2), eq("Lot 1"), eq("College A"));
        verify(emailService).sendWinnerCongratulationsEmail(
                eq("adam@test.com"), eq("Adam"), eq("CodeSprint National Hackathon"), eq("2nd Prize (Runner-up)"), eq(2), eq("Lot 1"), eq("College A"));
    }

    @Test
    @DisplayName("Publish Top 1 Winner: Only Rank 1 Lot published and receives emails")
    void testPublishTop1Winner() {
        PublishWinnersRequestDto request = PublishWinnersRequestDto.builder()
                .eventId(1L)
                .topCount(1)
                .build();

        List<WinnerDto> published = winnerService.publishWinners("admin@college.edu", request);

        assertEquals(1, published.size());
        assertEquals("Lot 4", published.get(0).getLotName());
        assertEquals("1st Prize (Winner)", published.get(0).getPrizeTitle());

        // Exactly 2 emails for the 2 students in Lot 4
        verify(emailService, times(2)).sendWinnerCongratulationsEmail(
                anyString(), anyString(), eq("CodeSprint National Hackathon"), eq("1st Prize (Winner)"), eq(1), eq("Lot 4"), anyString());
    }

    @Test
    @DisplayName("Cannot publish winners if no marks have been entered")
    void testPublishWinners_FailsIfNoMarksEntered() {
        Event emptyEvent = Event.builder().id(99L).name("Empty Contest").build();
        when(eventRepository.findById(99L)).thenReturn(Optional.of(emptyEvent));

        PublishWinnersRequestDto request = PublishWinnersRequestDto.builder()
                .eventId(99L)
                .topCount(3)
                .build();

        IllegalStateException ex = assertThrows(IllegalStateException.class, () -> {
            winnerService.publishWinners("admin@college.edu", request);
        });

        assertTrue(ex.getMessage().contains("because organizers have not entered any LOT marks yet"));
        verifyNoInteractions(emailService);
    }

    @Test
    @DisplayName("Publish Winners: Automatically sends Participation Certificate PDFs to confirmed attendees")
    void testPublishWinners_SendsParticipationCertificatesToAttendedStudents() {
        // Setup certificate mock
        byte[] dummyPdf = new byte[]{1, 2, 3, 4, 5};
        when(certificateService.generateParticipationCertificatePdf(any(), any(), any()))
                .thenReturn(dummyPdf);

        PublishWinnersRequestDto request = PublishWinnersRequestDto.builder()
                .eventId(1L)
                .topCount(3)
                .build();

        winnerService.publishWinners("admin@college.edu", request);

        // Verify Certificate Service was called to generate PDF for attended students
        verify(certificateService, atLeastOnce()).generateParticipationCertificatePdf(any(), eq(codingEvent), any());

        // Verify emailService sent Participation Certificate emails with the PDF bytes
        verify(emailService, atLeastOnce()).sendParticipationCertificateEmail(
                anyString(), anyString(), eq("CodeSprint National Hackathon"), anyString(), anyString(), eq(dummyPdf), anyString());
    }
}

package com.example.backend.service;

import com.example.backend.dto.CompetitionLotGroupDto;
import com.example.backend.dto.EnterLotMarkRequestDto;
import com.example.backend.dto.EnterMarkRequestDto;
import com.example.backend.entity.Event;
import com.example.backend.entity.Organizer;
import com.example.backend.entity.Staff;
import com.example.backend.entity.StaffEventAssignment;
import com.example.backend.entity.StudentMark;
import com.example.backend.entity.StudentRegistration;
import com.example.backend.repository.EventRepository;
import com.example.backend.repository.OrganizerRepository;
import com.example.backend.repository.StaffEventAssignmentRepository;
import com.example.backend.repository.StaffRepository;
import com.example.backend.repository.StudentMarkRepository;
import com.example.backend.repository.StudentRegistrationRepository;
import com.example.backend.service.impl.OrganizerEventServiceImpl;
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
class TeamLotMarkingTest {

    @Mock
    private EventRepository eventRepository;

    @Mock
    private OrganizerRepository organizerRepository;

    @Mock
    private StaffRepository staffRepository;

    @Mock
    private StaffEventAssignmentRepository assignmentRepository;

    @Mock
    private StudentRegistrationRepository studentRegistrationRepository;

    @Mock
    private StudentMarkRepository studentMarkRepository;

    private OrganizerEventServiceImpl organizerEventService;

    private final String organizerEmail = "organizer@example.com";
    private Event competitionEvent;
    private Organizer organizer;
    private Staff staff;

    @BeforeEach
    void setUp() {
        organizerEventService = new OrganizerEventServiceImpl(
                eventRepository,
                organizerRepository,
                staffRepository,
                assignmentRepository,
                studentRegistrationRepository,
                studentMarkRepository
        );

        staff = Staff.builder().id(100L).name("Staff Organizer").email(organizerEmail).build();
        organizer = Organizer.builder().id(200L).name("Staff Organizer").email(organizerEmail).staff(staff).build();

        competitionEvent = Event.builder()
                .id(1L)
                .name("CodeSprint National Hackathon")
                .competitionName("CodeSprint National Hackathon")
                .organizerEmail(organizerEmail)
                .createdByOrganizerId(200L)
                .build();

        when(organizerRepository.findByEmailIgnoreCase(organizerEmail)).thenReturn(Optional.of(organizer));
        when(staffRepository.findByEmailIgnoreCase(organizerEmail)).thenReturn(Optional.of(staff));
        when(eventRepository.findById(1L)).thenReturn(Optional.of(competitionEvent));
        when(eventRepository.findAll()).thenReturn(List.of(competitionEvent));
        when(assignmentRepository.existsByStaffIdAndEventId(100L, 1L)).thenReturn(true);
    }

    private StudentRegistration createStudent(Long id, String name, String roll, String lotName) {
        return StudentRegistration.builder()
                .id(id)
                .studentName(name)
                .rollNumber(roll)
                .email(roll.toLowerCase() + "@college.edu")
                .college("College of Engineering")
                .department("Computer Science")
                .competition("CodeSprint National Hackathon")
                .lotName(lotName)
                .build();
    }

    @Test
    @DisplayName("Organizer enters ONE mark for LOT 1 -> All 4 members receive the exact same mark")
    void testSaveLotMark_AppliesCommonMarkToAllLotMembers() {
        // Lot 1 has 4 members
        StudentRegistration s1 = createStudent(1L, "Alice", "CS101", "Lot 1");
        StudentRegistration s2 = createStudent(2L, "Bob", "CS102", "Lot 1");
        StudentRegistration s3 = createStudent(3L, "Charlie", "CS103", "Lot 1");
        StudentRegistration s4 = createStudent(4L, "Diana", "CS104", "Lot 1");

        when(studentRegistrationRepository.findAll()).thenReturn(List.of(s1, s2, s3, s4));

        // When organizer awards mark 90.0 to Lot 1
        EnterLotMarkRequestDto request = EnterLotMarkRequestDto.builder()
                .lotName("Lot 1")
                .eventId(1L)
                .mark(90.0)
                .build();

        CompetitionLotGroupDto result = organizerEventService.saveLotMark(organizerEmail, request);

        // Verify group DTO
        assertNotNull(result);
        assertEquals("Lot 1", result.getLotName());
        assertEquals(90.0, result.getMark());
        assertEquals(4, result.getTotalMembers());
        assertEquals(4, result.getMembers().size());

        // Verify every member has mark 90.0
        for (var member : result.getMembers()) {
            assertEquals(90.0, member.getMark(), "All members of Lot 1 must share the common mark 90.0");
        }

        // Verify persistence was called for all 4 members
        ArgumentCaptor<StudentMark> captor = ArgumentCaptor.forClass(StudentMark.class);
        verify(studentMarkRepository, times(4)).save(captor.capture());

        List<StudentMark> savedMarks = captor.getAllValues();
        assertEquals(4, savedMarks.size());
        for (StudentMark sm : savedMarks) {
            assertEquals(90.0, sm.getMark());
            assertEquals(competitionEvent.getId(), sm.getEvent().getId());
        }
    }

    @Test
    @DisplayName("Only LOTs belonging to the selected competition can be marked")
    void testSaveLotMark_RejectsLotNotBelongingToSelectedCompetition() {
        StudentRegistration s1 = createStudent(1L, "Alice", "CS101", "Lot 1");
        when(studentRegistrationRepository.findAll()).thenReturn(List.of(s1));

        // Attempting to mark "Lot 99" which has no participants in this competition
        EnterLotMarkRequestDto request = EnterLotMarkRequestDto.builder()
                .lotName("Lot 99")
                .eventId(1L)
                .mark(85.0)
                .build();

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () -> {
            organizerEventService.saveLotMark(organizerEmail, request);
        });

        assertTrue(ex.getMessage().contains("Only LOTs belonging to the selected competition can be marked"));
    }

    @Test
    @DisplayName("Display LOTs in natural order (Lot 1, Lot 2, Lot 3, Lot 4) and calculate winner ranks using LOT marks")
    void testGetCompetitionLotGroups_DisplaysInLotOrderWithCalculatedRanks() {
        // Example from requirements:
        // Lot 1 → 4 members → Mark: 90 (Rank 2)
        // Lot 2 → 4 members → Mark: 85 (Rank 3)
        // Lot 3 → 4 members → Mark: 78 (Rank 4)
        // Lot 4 → 4 members → Mark: 92 (Rank 1 - Winner)
        List<StudentRegistration> allStudents = new ArrayList<>();
        Map<Long, StudentMark> marksMap = new HashMap<>();

        String[] lotNames = {"Lot 1", "Lot 2", "Lot 3", "Lot 4"};
        Double[] marks = {90.0, 85.0, 78.0, 92.0};

        long idSeq = 1;
        for (int l = 0; l < lotNames.length; l++) {
            String lot = lotNames[l];
            Double mark = marks[l];
            for (int m = 1; m <= 4; m++) {
                long sid = idSeq++;
                StudentRegistration reg = createStudent(sid, "Student " + sid, "ROLL" + sid, lot);
                allStudents.add(reg);

                StudentMark sm = StudentMark.builder()
                        .id(sid * 10)
                        .studentRegistration(reg)
                        .event(competitionEvent)
                        .mark(mark)
                        .attendanceStatus("Present")
                        .build();
                marksMap.put(sid, sm);

                when(studentMarkRepository.findByStudentRegistrationIdAndEventId(sid, 1L))
                        .thenReturn(Optional.of(sm));
            }
        }

        // Shuffle students input to test natural sorting in LOT order
        Collections.shuffle(allStudents);
        when(studentRegistrationRepository.findAll()).thenReturn(allStudents);

        List<CompetitionLotGroupDto> lotGroups = organizerEventService.getCompetitionLotGroups(organizerEmail, 1L, null);

        assertNotNull(lotGroups);
        assertEquals(4, lotGroups.size());

        // 1. Verify strict natural LOT ORDER: Lot 1, Lot 2, Lot 3, Lot 4
        assertEquals("Lot 1", lotGroups.get(0).getLotName());
        assertEquals("Lot 2", lotGroups.get(1).getLotName());
        assertEquals("Lot 3", lotGroups.get(2).getLotName());
        assertEquals("Lot 4", lotGroups.get(3).getLotName());

        // 2. Verify marks match
        assertEquals(90.0, lotGroups.get(0).getMark());
        assertEquals(85.0, lotGroups.get(1).getMark());
        assertEquals(78.0, lotGroups.get(2).getMark());
        assertEquals(92.0, lotGroups.get(3).getMark());

        // 3. Verify Results/Winners calculated using the LOT mark:
        // Lot 4 (92) -> Rank 1
        // Lot 1 (90) -> Rank 2
        // Lot 2 (85) -> Rank 3
        // Lot 3 (78) -> Rank 4
        assertEquals(2, lotGroups.get(0).getRank());
        assertEquals(3, lotGroups.get(1).getRank());
        assertEquals(4, lotGroups.get(2).getRank());
        assertEquals(1, lotGroups.get(3).getRank());
    }

    @Test
    @DisplayName("Entering mark via saveStudentMark synchronizes across all peers in the same LOT")
    void testSaveStudentMark_SynchronizesMarkToAllPeersInSameLot() {
        StudentRegistration s1 = createStudent(1L, "Alice", "CS101", "Lot 2");
        StudentRegistration s2 = createStudent(2L, "Bob", "CS102", "Lot 2");

        when(studentRegistrationRepository.findById(1L)).thenReturn(Optional.of(s1));
        when(studentRegistrationRepository.findAll()).thenReturn(List.of(s1, s2));

        StudentMark markS1 = StudentMark.builder()
                .studentRegistration(s1)
                .event(competitionEvent)
                .attendanceStatus("Present")
                .build();
        when(studentMarkRepository.findByStudentRegistrationIdAndEventId(1L, 1L)).thenReturn(Optional.of(markS1));

        EnterMarkRequestDto request = EnterMarkRequestDto.builder()
                .studentRegistrationId(1L)
                .eventId(1L)
                .mark(85.0)
                .build();

        organizerEventService.saveStudentMark(organizerEmail, request);

        // Verify mark was saved for s1 AND synchronized to peer s2
        ArgumentCaptor<StudentMark> captor = ArgumentCaptor.forClass(StudentMark.class);
        verify(studentMarkRepository, atLeast(2)).save(captor.capture());

        List<StudentMark> list = captor.getAllValues();
        assertTrue(list.stream().allMatch(sm -> sm.getMark().equals(85.0)),
                "All members of Lot 2 must receive the exact same mark");
    }

    @Test
    @DisplayName("Natural alphanumeric sorting orders Lot 2 before Lot 10")
    void testNaturalAlphanumericLotSorting() {
        assertTrue(OrganizerEventServiceImpl.compareLotNames("Lot 1", "Lot 2") < 0);
        assertTrue(OrganizerEventServiceImpl.compareLotNames("Lot 2", "Lot 10") < 0);
        assertTrue(OrganizerEventServiceImpl.compareLotNames("Lot 10", "Lot 3") > 0);
        assertTrue(OrganizerEventServiceImpl.compareLotNames("Lot 2", "Lot 2") == 0);
    }
}

package com.example.backend;

import com.example.backend.dto.StudentRegistrationDto;
import com.example.backend.service.OrganizerEventService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class OrganizerViewParticipantsLiveTest {

    @Autowired
    private OrganizerEventService organizerEventService;

    @Autowired
    private com.example.backend.repository.StudentRegistrationRepository studentRegistrationRepository;

    @Autowired
    private com.example.backend.repository.EventRepository eventRepository;

    @BeforeEach
    void setUpTestData() {
        if (!studentRegistrationRepository.existsByEmailIgnoreCase("aarav.sharma@gmail.com")) {
            studentRegistrationRepository.save(com.example.backend.entity.StudentRegistration.builder()
                    .studentName("Aarav Sharma")
                    .rollNumber("21CS101")
                    .email("aarav.sharma@gmail.com")
                    .phone("9812345678")
                    .year("3rd Year")
                    .college("PSG College of Technology")
                    .department("Computer Science")
                    .competition("CodeSprint - National Hackathon")
                    .teamName("BinaryBosses")
                    .foodType("VEG")
                    .registrationFee(250.0)
                    .build());
        }
        if (!studentRegistrationRepository.existsByEmailIgnoreCase("priya.v@gmail.com")) {
            studentRegistrationRepository.save(com.example.backend.entity.StudentRegistration.builder()
                    .studentName("Priya Venkatesh")
                    .rollNumber("22IT204")
                    .email("priya.v@gmail.com")
                    .phone("9823456789")
                    .year("2nd Year")
                    .college("Loyola Institute of Tech")
                    .department("Information Technology")
                    .competition("WebCraft - Modern UI/UX & Web")
                    .teamName("PixelCrafters")
                    .foodType("NON_VEG")
                    .registrationFee(200.0)
                    .build());
        }
    }

    @Test
    void testOrganizerSeesOnlyAssignedEventStudents() {
        // Staff 0: Dr. Rajesh Kumar (rajesh.kumar@college.edu) is assigned to "CodeSprint - National Hackathon"
        List<StudentRegistrationDto> rajeshStudents = organizerEventService.getAssignedParticipants(
                "rajesh.kumar@college.edu", null, "ALL");

        assertNotNull(rajeshStudents);
        assertFalse(rajeshStudents.isEmpty(), "Dr. Rajesh Kumar should have participants for his assigned event");
        assertTrue(rajeshStudents.stream().allMatch(s -> s.getCompetition().toLowerCase().contains("codesprint")),
                "All participants for Dr. Rajesh Kumar must be registered for CodeSprint");
        assertTrue(rajeshStudents.stream().anyMatch(s -> "Aarav Sharma".equalsIgnoreCase(s.getStudentName())),
                "Aarav Sharma must be in the participants list for Dr. Rajesh Kumar");

        // Staff 1: Prof. Anita Sharma (anita.sharma@college.edu) is assigned to "WebCraft - Modern UI/UX & Web"
        List<StudentRegistrationDto> anitaStudents = organizerEventService.getAssignedParticipants(
                "anita.sharma@college.edu", null, "ALL");

        assertNotNull(anitaStudents);
        assertFalse(anitaStudents.isEmpty(), "Prof. Anita Sharma should have participants for her assigned event");
        assertTrue(anitaStudents.stream().allMatch(s -> s.getCompetition().toLowerCase().contains("webcraft")),
                "All participants for Prof. Anita Sharma must be registered for WebCraft");
        assertTrue(anitaStudents.stream().anyMatch(s -> "Priya Venkatesh".equalsIgnoreCase(s.getStudentName())),
                "Priya Venkatesh must be in the participants list for Prof. Anita Sharma");

        // Cross-check: Dr. Rajesh should NOT see Priya Venkatesh
        assertFalse(rajeshStudents.stream().anyMatch(s -> "Priya Venkatesh".equalsIgnoreCase(s.getStudentName())),
                "Dr. Rajesh Kumar must NOT see participants from events assigned to other organizers");

        // Cross-check: Prof. Anita should NOT see Aarav Sharma
        assertFalse(anitaStudents.stream().anyMatch(s -> "Aarav Sharma".equalsIgnoreCase(s.getStudentName())),
                "Prof. Anita Sharma must NOT see participants from events assigned to other organizers");

        // Unassigned organizer should see empty list
        List<StudentRegistrationDto> unassigned = organizerEventService.getAssignedParticipants(
                "notassigned@college.edu", null, "ALL");
        assertTrue(unassigned.isEmpty(), "Unassigned organizer must see zero participants");

        // Filter: Dr. Rajesh requests unauthorized event -> returns empty list
        List<StudentRegistrationDto> forbiddenEvent = organizerEventService.getAssignedParticipants(
                "rajesh.kumar@college.edu", null, "WebCraft - Modern UI/UX & Web");
        assertTrue(forbiddenEvent.isEmpty(), "Organizer querying unassigned event must receive empty list");
    }

    @Test
    void testSaveStudentMark_EnforcesAuthorizationAndStoresEventSpecificMark() {
        // 1. Dr. Rajesh is in-charge of CodeSprint
        List<StudentRegistrationDto> rajeshParticipants = organizerEventService.getAssignedParticipants(
                "rajesh.kumar@college.edu", null, "ALL");
        StudentRegistrationDto aarav = rajeshParticipants.stream()
                .filter(s -> "Aarav Sharma".equalsIgnoreCase(s.getStudentName()))
                .findFirst()
                .orElseThrow();

        // 2. Default attendance is Absent -> saving mark fails with IllegalStateException
        com.example.backend.dto.EnterMarkRequestDto markReq = com.example.backend.dto.EnterMarkRequestDto.builder()
                .studentRegistrationId(aarav.getId())
                .eventId(aarav.getEventId())
                .eventName(aarav.getEventName())
                .mark(92.5)
                .build();

        assertThrows(IllegalStateException.class, () -> {
            organizerEventService.saveStudentMark("rajesh.kumar@college.edu", markReq);
        }, "Cannot enter mark while student is Absent");

        // Dr. Rajesh updates Aarav's attendance to Present
        StudentRegistrationDto attendanceResult = organizerEventService.updateAttendance(
                "rajesh.kumar@college.edu",
                com.example.backend.dto.UpdateAttendanceRequestDto.builder()
                        .studentRegistrationId(aarav.getId())
                        .eventId(aarav.getEventId())
                        .eventName(aarav.getEventName())
                        .attendanceStatus("Present")
                        .build());
        assertEquals("Present", attendanceResult.getAttendanceStatus());

        // Now save mark as assigned organizer -> succeeds
        StudentRegistrationDto savedResult = organizerEventService.saveStudentMark("rajesh.kumar@college.edu", markReq);
        assertNotNull(savedResult);
        assertEquals(92.5, savedResult.getMark());
        assertEquals("Present", savedResult.getAttendanceStatus());

        // Verify mark & attendance persist in subsequent participant query
        List<StudentRegistrationDto> updatedList = organizerEventService.getAssignedParticipants(
                "rajesh.kumar@college.edu", null, "ALL");
        StudentRegistrationDto aaravUpdated = updatedList.stream()
                .filter(s -> "Aarav Sharma".equalsIgnoreCase(s.getStudentName()))
                .findFirst()
                .orElseThrow();
        assertEquals(92.5, aaravUpdated.getMark(), "Aarav's mark must persist and be returned in participant list");
        assertEquals("Present", aaravUpdated.getAttendanceStatus(), "Aarav's attendance must persist as Present");

        // 3. Prof. Anita (in-charge of WebCraft, NOT CodeSprint) tries to enter mark or update attendance for Aarav in CodeSprint -> AccessDeniedException
        com.example.backend.dto.EnterMarkRequestDto unauthorizedReq = com.example.backend.dto.EnterMarkRequestDto.builder()
                .studentRegistrationId(aarav.getId())
                .eventId(aarav.getEventId())
                .eventName(aarav.getEventName())
                .mark(75.0)
                .build();

        assertThrows(org.springframework.security.access.AccessDeniedException.class, () -> {
            organizerEventService.saveStudentMark("anita.sharma@college.edu", unauthorizedReq);
        }, "Unauthorized organizer must be rejected with AccessDeniedException for mark");

        assertThrows(org.springframework.security.access.AccessDeniedException.class, () -> {
            organizerEventService.updateAttendance("anita.sharma@college.edu", com.example.backend.dto.UpdateAttendanceRequestDto.builder()
                    .studentRegistrationId(aarav.getId())
                    .eventId(aarav.getEventId())
                    .eventName(aarav.getEventName())
                    .attendanceStatus("Absent")
                    .build());
        }, "Unauthorized organizer must be rejected with AccessDeniedException for attendance");

        // 4. Multi-event test: Student participating in both CodeSprint and WebCraft
        com.example.backend.entity.StudentRegistration multiStudent = com.example.backend.entity.StudentRegistration.builder()
                .studentName("Vikram MultiTest")
                .rollNumber("21CS999")
                .email("vikram.aditya.multi@gmail.com")
                .phone("9899999999")
                .year("3rd Year")
                .college("PSG College of Technology")
                .department("Computer Science")
                .competition("CodeSprint - National Hackathon, WebCraft - Modern UI/UX & Web")
                .teamName("DualThreat")
                .foodType("VEG")
                .registrationFee(400.0)
                .build();
        multiStudent = studentRegistrationRepository.save(multiStudent);

        com.example.backend.entity.Event codeSprintEvent = eventRepository.findByNameIgnoreCase("CodeSprint - National Hackathon").orElseThrow();
        com.example.backend.entity.Event webCraftEvent = eventRepository.findByNameIgnoreCase("WebCraft - Modern UI/UX & Web").orElseThrow();

        // Dr. Rajesh marks Vikram Present in CodeSprint and saves mark (85.0)
        organizerEventService.updateAttendance("rajesh.kumar@college.edu", com.example.backend.dto.UpdateAttendanceRequestDto.builder()
                .studentRegistrationId(multiStudent.getId())
                .eventId(codeSprintEvent.getId())
                .eventName(codeSprintEvent.getName())
                .attendanceStatus("Present")
                .build());

        organizerEventService.saveStudentMark("rajesh.kumar@college.edu", com.example.backend.dto.EnterMarkRequestDto.builder()
                .studentRegistrationId(multiStudent.getId())
                .eventId(codeSprintEvent.getId())
                .eventName(codeSprintEvent.getName())
                .mark(85.0)
                .build());

        // Prof. Anita marks Vikram Present in WebCraft and saves mark (96.0)
        organizerEventService.updateAttendance("anita.sharma@college.edu", com.example.backend.dto.UpdateAttendanceRequestDto.builder()
                .studentRegistrationId(multiStudent.getId())
                .eventId(webCraftEvent.getId())
                .eventName(webCraftEvent.getName())
                .attendanceStatus("Present")
                .build());

        organizerEventService.saveStudentMark("anita.sharma@college.edu", com.example.backend.dto.EnterMarkRequestDto.builder()
                .studentRegistrationId(multiStudent.getId())
                .eventId(webCraftEvent.getId())
                .eventName(webCraftEvent.getName())
                .mark(96.0)
                .build());

        // Check Dr. Rajesh's view: Vikram has 85.0 and Present for CodeSprint
        List<StudentRegistrationDto> rajeshResults = organizerEventService.getAssignedParticipants("rajesh.kumar@college.edu", "Vikram MultiTest", "ALL");
        assertEquals(1, rajeshResults.size());
        assertEquals("CodeSprint - National Hackathon", rajeshResults.get(0).getEventName());
        assertEquals(85.0, rajeshResults.get(0).getMark());
        assertEquals("Present", rajeshResults.get(0).getAttendanceStatus());

        // Check Prof. Anita's view: Vikram has 96.0 and Present for WebCraft
        List<StudentRegistrationDto> anitaResults = organizerEventService.getAssignedParticipants("anita.sharma@college.edu", "Vikram MultiTest", "ALL");
        assertEquals(1, anitaResults.size());
        assertEquals("WebCraft - Modern UI/UX & Web", anitaResults.get(0).getEventName());
        assertEquals(96.0, anitaResults.get(0).getMark());
        assertEquals("Present", anitaResults.get(0).getAttendanceStatus());
        assertEquals(96.0, anitaResults.get(0).getMark());
    }
}

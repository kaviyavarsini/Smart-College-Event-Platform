package com.example.backend.service;

import com.example.backend.dto.StudentRegistrationDto;
import com.example.backend.entity.StudentRegistration;
import com.example.backend.repository.StudentRegistrationRepository;
import com.example.backend.service.impl.StudentRegistrationServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class StudentRegistrationServiceTest {

    @Mock
    private StudentRegistrationRepository registrationRepository;

    private StudentRegistrationServiceImpl registrationService;

    @BeforeEach
    void setUp() {
        registrationService = new StudentRegistrationServiceImpl(registrationRepository);
    }

    @Test
    void testCreateRegistration_Success() {
        StudentRegistrationDto inputDto = StudentRegistrationDto.builder()
                .studentName("Vikram")
                .rollNumber("ME202")
                .email("vikram@gmail.com")
                .phone("9123456780")
                .college("PSG Tech")
                .department("Mechanical")
                .competition("Robo Wars")
                .year("IV")
                .foodType("Non-Veg")
                .registrationFee(300.0)
                .build();

        StudentRegistration savedEntity = StudentRegistration.builder()
                .id(99L)
                .studentName("Vikram")
                .rollNumber("ME202")
                .email("vikram@gmail.com")
                .college("PSG Tech")
                .department("Mechanical")
                .competition("Robo Wars")
                .foodType("Non-Veg")
                .registrationFee(300.0)
                .build();

        when(registrationRepository.save(any(StudentRegistration.class))).thenReturn(savedEntity);

        StudentRegistrationDto result = registrationService.createRegistration(inputDto);

        assertNotNull(result);
        assertEquals(99L, result.getId());
        assertEquals("Vikram", result.getStudentName());
        assertEquals("Robo Wars", result.getCompetition());

        ArgumentCaptor<StudentRegistration> captor = ArgumentCaptor.forClass(StudentRegistration.class);
        verify(registrationRepository).save(captor.capture());
        assertEquals("PSG Tech", captor.getValue().getCollege());
    }

    @Test
    void testCreateRegistration_MissingFields_ThrowsIllegalArgument() {
        StudentRegistrationDto dtoMissingName = StudentRegistrationDto.builder()
                .college("MIT")
                .competition("Web Dev")
                .email("mit@gmail.com")
                .build();

        assertThrows(IllegalArgumentException.class, () -> registrationService.createRegistration(dtoMissingName));
    }

    @Test
    void testCreateRegistration_InvalidEmail_ThrowsIllegalArgument() {
        String[] invalidEmails = {"student@", "@gmail.com", "studentgmail.com", "student @gmail.com"};
        for (String invalidEmail : invalidEmails) {
            StudentRegistrationDto invalidEmailDto = StudentRegistrationDto.builder()
                    .studentName("Vikram")
                    .college("PSG Tech")
                    .competition("Robo Wars")
                    .email(invalidEmail)
                    .build();

            IllegalArgumentException ex = assertThrows(
                    IllegalArgumentException.class,
                    () -> registrationService.createRegistration(invalidEmailDto),
                    "Should reject invalid email: " + invalidEmail
            );
            assertEquals("Please enter a valid email address.", ex.getMessage());
        }
    }

    @Test
    void testCheckEmailAvailability_AcceptsCustomCollegeAndProviderDomains() {
        when(registrationRepository.existsByEmailIgnoreCase(anyString())).thenReturn(false);

        String[] validEmails = {
                "student@gmail.com",
                "student@anjac.edu.in",
                "student@outlook.com",
                "student@yahoo.com",
                "user@company.com"
        };
        for (String validEmail : validEmails) {
            var res = registrationService.checkEmailAvailability(validEmail, null);
            assertTrue(res.isSuccess(), "Should accept valid email: " + validEmail);
        }

        var invalidRes = registrationService.checkEmailAvailability("student @gmail.com", null);
        assertFalse(invalidRes.isSuccess());
        assertEquals("Please enter a valid email address.", invalidRes.getMessage());
    }

    @Test
    void testCreateBatchRegistrations_Success() {
        StudentRegistrationDto s1 = StudentRegistrationDto.builder()
                .studentName("Student One")
                .email("s1@gmail.com")
                .college("Test College")
                .collegeRegistrationId("CR-2026-11111")
                .build();
        StudentRegistrationDto s2 = StudentRegistrationDto.builder()
                .studentName("Student Two")
                .email("s2@gmail.com")
                .college("Test College")
                .collegeRegistrationId("CR-2026-11111")
                .build();

        when(registrationRepository.save(any(StudentRegistration.class))).thenAnswer(i -> {
            StudentRegistration r = i.getArgument(0);
            r.setId(1L);
            return r;
        });

        java.util.List<StudentRegistrationDto> result = registrationService.createBatchRegistrations(java.util.List.of(s1, s2));

        assertEquals(2, result.size());
        assertEquals("CR-2026-11111", result.get(0).getCollegeRegistrationId());
        assertEquals("Unassigned", result.get(0).getCompetition());
    }

    @Test
    void testCreateBatchRegistrations_DuplicateEmail_ThrowsException() {
        StudentRegistrationDto s1 = StudentRegistrationDto.builder()
                .studentName("Student One")
                .email("duplicate@gmail.com")
                .college("Test College")
                .build();
        StudentRegistrationDto s2 = StudentRegistrationDto.builder()
                .studentName("Student Two")
                .email("duplicate@gmail.com")
                .college("Test College")
                .build();

        assertThrows(com.example.backend.exception.DuplicateEmailException.class, () ->
                registrationService.createBatchRegistrations(java.util.List.of(s1, s2)));
    }

    @Test
    void testUpdateEventAssignments_Success() {
        StudentRegistration existing = StudentRegistration.builder()
                .id(1L)
                .studentName("Student One")
                .email("s1@gmail.com")
                .competition("Unassigned")
                .build();

        when(registrationRepository.findById(1L)).thenReturn(java.util.Optional.of(existing));
        when(registrationRepository.save(any(StudentRegistration.class))).thenAnswer(i -> i.getArgument(0));

        StudentRegistrationDto updateDto = StudentRegistrationDto.builder()
                .id(1L)
                .competition("CodeSprint")
                .registrationFee(200.0)
                .build();

        java.util.List<StudentRegistrationDto> result = registrationService.updateEventAssignments(java.util.List.of(updateDto));

        assertEquals(1, result.size());
        assertEquals("CodeSprint", result.get(0).getCompetition());
        assertEquals(200.0, result.get(0).getRegistrationFee());
    }

    @Test
    void testCheckCollegeAvailability_Available() {
        when(registrationRepository.existsByCollegeIgnoreCase("ABC Engineering College")).thenReturn(false);

        com.example.backend.dto.ApiResponse response = registrationService.checkCollegeAvailability("ABC Engineering College", null);

        assertTrue(response.isSuccess());
        assertEquals("College is available.", response.getMessage());
    }

    @Test
    void testCheckCollegeAvailability_Duplicate_Blocked() {
        when(registrationRepository.existsByCollegeIgnoreCase("ABC Engineering College")).thenReturn(true);

        com.example.backend.dto.ApiResponse response = registrationService.checkCollegeAvailability("ABC Engineering College", null);

        assertFalse(response.isSuccess());
        assertEquals("This college is already registered.", response.getMessage());
    }

    @Test
    void testCreateRegistration_DuplicateCollege_ThrowsIllegalArgument() {
        StudentRegistrationDto inputDto = StudentRegistrationDto.builder()
                .studentName("Vikram")
                .rollNumber("ME202")
                .email("vikram@gmail.com")
                .college("Existing College")
                .competition("Robo Wars")
                .build();

        when(registrationRepository.existsByCollegeIgnoreCase("Existing College")).thenReturn(true);

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> registrationService.createRegistration(inputDto));
        assertEquals("This college is already registered.", ex.getMessage());
    }

    @Test
    void testEventAssignment_TwoHourGapValidation() {
        com.example.backend.repository.EventRepository eventRepo = org.mockito.Mockito.mock(com.example.backend.repository.EventRepository.class);
        StudentRegistrationServiceImpl serviceWithEvents = new StudentRegistrationServiceImpl(registrationRepository, eventRepo);

        com.example.backend.entity.Event quiz = com.example.backend.entity.Event.builder()
                .id(10L)
                .name("Quiz")
                .time("11:00 AM")
                .build();

        com.example.backend.entity.Event debugging = com.example.backend.entity.Event.builder()
                .id(11L)
                .name("Debugging")
                .time("1:30 PM") // 2.5 hours gap from 11:00 AM -> ALLOW
                .build();

        com.example.backend.entity.Event webDev = com.example.backend.entity.Event.builder()
                .id(12L)
                .name("Web Dev")
                .time("12:00 PM") // 1 hour gap from 11:00 AM -> BLOCK (< 2 hours)
                .build();

        when(eventRepo.findByNameIgnoreCase("Quiz")).thenReturn(java.util.Optional.of(quiz));
        when(eventRepo.findByNameIgnoreCase("Debugging")).thenReturn(java.util.Optional.of(debugging));
        when(eventRepo.findByNameIgnoreCase("Web Dev")).thenReturn(java.util.Optional.of(webDev));

        StudentRegistration existing = StudentRegistration.builder()
                .id(1L)
                .studentName("Student One")
                .email("s1@gmail.com")
                .competition("Unassigned")
                .build();
        when(registrationRepository.findById(1L)).thenReturn(java.util.Optional.of(existing));
        when(registrationRepository.save(any(StudentRegistration.class))).thenAnswer(i -> i.getArgument(0));

        // 1. Gap = 2.5 hours (Quiz 11:00 AM + Debugging 1:30 PM) -> MUST ALLOW
        StudentRegistrationDto allowDto = StudentRegistrationDto.builder()
                .id(1L)
                .competition("Quiz, Debugging")
                .build();
        assertDoesNotThrow(() -> serviceWithEvents.updateEventAssignments(java.util.List.of(allowDto)));

        // 2. Gap = 1.0 hour (Quiz 11:00 AM + Web Dev 12:00 PM) -> MUST BLOCK (< 2 hours)
        StudentRegistrationDto blockDto = StudentRegistrationDto.builder()
                .id(1L)
                .competition("Quiz, Web Dev")
                .build();
        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> serviceWithEvents.updateEventAssignments(java.util.List.of(blockDto)));
        assertTrue(ex.getMessage().contains("must be at least 2 hours"));
    }
}

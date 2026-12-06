package com.example.backend.service;

import com.example.backend.dto.StudentRegistrationDto;
import com.example.backend.entity.Event;
import com.example.backend.entity.StudentMark;
import com.example.backend.entity.StudentRegistration;
import com.example.backend.repository.EventRepository;
import com.example.backend.repository.StudentMarkRepository;
import com.example.backend.repository.StudentRegistrationRepository;
import com.example.backend.service.impl.StudentRegistrationServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class StudentRegistrationMarkTest {

    @Mock
    private StudentRegistrationRepository registrationRepository;

    @Mock
    private EventRepository eventRepository;

    @Mock
    private StudentMarkRepository studentMarkRepository;

    private StudentRegistrationServiceImpl service;

    private Event codingEvent;
    private Event webDesignEvent;
    private StudentRegistration studentAarav;
    private StudentRegistration studentVikram;

    @BeforeEach
    void setUp() {
        service = new StudentRegistrationServiceImpl(registrationRepository, eventRepository, studentMarkRepository);

        codingEvent = Event.builder()
                .id(1L)
                .name("CodeSprint - National Hackathon")
                .competitionName("CodeSprint - National Hackathon")
                .build();

        webDesignEvent = Event.builder()
                .id(2L)
                .name("WebCraft - Modern UI/UX & Web")
                .competitionName("WebCraft - Modern UI/UX & Web")
                .build();

        studentAarav = StudentRegistration.builder()
                .id(10L)
                .studentName("Aarav Sharma")
                .rollNumber("21CS101")
                .email("aarav.sharma@gmail.com")
                .college("PSG College of Technology")
                .department("Computer Science")
                .competition("CodeSprint - National Hackathon")
                .lotName("Lot A")
                .build();

        studentVikram = StudentRegistration.builder()
                .id(20L)
                .studentName("Vikram Aditya")
                .rollNumber("21CS999")
                .email("vikram.aditya@gmail.com")
                .college("PSG College of Technology")
                .department("Computer Science")
                .competition("CodeSprint - National Hackathon, WebCraft - Modern UI/UX & Web")
                .lotName("Lot B")
                .build();
    }

    @Test
    void testGetAllRegistrations_DisplaysSavedMarkWhenExists() {
        when(registrationRepository.searchRegistrations(null, null))
                .thenReturn(List.of(studentAarav));
        when(eventRepository.findAll())
                .thenReturn(List.of(codingEvent, webDesignEvent));

        StudentMark mark = StudentMark.builder()
                .id(100L)
                .studentRegistration(studentAarav)
                .event(codingEvent)
                .mark(88.5)
                .build();

        when(studentMarkRepository.findByStudentRegistrationIdAndEventId(10L, 1L))
                .thenReturn(Optional.of(mark));

        List<StudentRegistrationDto> list = service.getAllRegistrations(null, null);

        assertNotNull(list);
        assertEquals(1, list.size());
        StudentRegistrationDto dto = list.get(0);
        assertEquals("Aarav Sharma", dto.getStudentName());
        assertEquals("CodeSprint - National Hackathon", dto.getEventName());
        assertEquals(88.5, dto.getMark());
    }

    @Test
    void testGetAllRegistrations_ReturnsNullMarkWhenNoMarkEntered() {
        when(registrationRepository.searchRegistrations(null, null))
                .thenReturn(List.of(studentAarav));
        when(eventRepository.findAll())
                .thenReturn(List.of(codingEvent, webDesignEvent));

        when(studentMarkRepository.findByStudentRegistrationIdAndEventId(10L, 1L))
                .thenReturn(Optional.empty());

        List<StudentRegistrationDto> list = service.getAllRegistrations(null, null);

        assertNotNull(list);
        assertEquals(1, list.size());
        StudentRegistrationDto dto = list.get(0);
        assertEquals("Aarav Sharma", dto.getStudentName());
        assertEquals("CodeSprint - National Hackathon", dto.getEventName());
        assertNull(dto.getMark(), "Mark should be null when no mark entered in database");
    }

    @Test
    void testGetAllRegistrations_MultiEventStudentHasEventSpecificMarks() {
        when(registrationRepository.searchRegistrations(null, null))
                .thenReturn(List.of(studentVikram));
        when(eventRepository.findAll())
                .thenReturn(List.of(codingEvent, webDesignEvent));

        StudentMark codingMark = StudentMark.builder()
                .id(101L)
                .studentRegistration(studentVikram)
                .event(codingEvent)
                .mark(92.0)
                .build();

        when(studentMarkRepository.findByStudentRegistrationIdAndEventId(20L, 1L))
                .thenReturn(Optional.of(codingMark));
        when(studentMarkRepository.findByStudentRegistrationIdAndEventId(20L, 2L))
                .thenReturn(Optional.empty());

        List<StudentRegistrationDto> list = service.getAllRegistrations(null, null);

        assertNotNull(list);
        assertEquals(2, list.size());

        StudentRegistrationDto codingDto = list.stream()
                .filter(d -> d.getEventName().equals("CodeSprint - National Hackathon"))
                .findFirst().orElse(null);
        assertNotNull(codingDto);
        assertEquals(92.0, codingDto.getMark());

        StudentRegistrationDto webDto = list.stream()
                .filter(d -> d.getEventName().equals("WebCraft - Modern UI/UX & Web"))
                .findFirst().orElse(null);
        assertNotNull(webDto);
        assertNull(webDto.getMark());
    }

    @Test
    void testGetAllRegistrations_FilterByEventName() {
        when(registrationRepository.searchRegistrations(null, "CodeSprint - National Hackathon"))
                .thenReturn(List.of(studentAarav, studentVikram));
        when(eventRepository.findAll())
                .thenReturn(List.of(codingEvent, webDesignEvent));

        when(studentMarkRepository.findByStudentRegistrationIdAndEventId(10L, 1L))
                .thenReturn(Optional.of(StudentMark.builder().mark(75.0).build()));
        when(studentMarkRepository.findByStudentRegistrationIdAndEventId(20L, 1L))
                .thenReturn(Optional.of(StudentMark.builder().mark(85.0).build()));

        List<StudentRegistrationDto> list = service.getAllRegistrations(null, "CodeSprint - National Hackathon");

        assertEquals(2, list.size());
        assertTrue(list.stream().allMatch(d -> d.getEventName().equals("CodeSprint - National Hackathon")));
        assertEquals(75.0, list.get(0).getMark());
        assertEquals(85.0, list.get(1).getMark());
    }
}

package com.example.backend.service;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.EventDto;
import com.example.backend.dto.OrganizerEventRequest;
import com.example.backend.entity.Event;
import com.example.backend.entity.Organizer;
import com.example.backend.entity.Staff;
import com.example.backend.entity.StaffEventAssignment;
import com.example.backend.exception.DuplicateResourceException;
import com.example.backend.repository.EventRepository;
import com.example.backend.repository.OrganizerRepository;
import com.example.backend.repository.StaffEventAssignmentRepository;
import com.example.backend.repository.StaffRepository;
import com.example.backend.service.impl.EventServiceImpl;
import com.example.backend.service.impl.OrganizerEventServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EventServiceFlowTest {

        @Mock
        private EventRepository eventRepository;

        @Mock
        private StaffEventAssignmentRepository assignmentRepository;

        @Mock
        private OrganizerRepository organizerRepository;

        @Mock
        private StaffRepository staffRepository;

        @Mock
        private EmailService emailService;

        @Mock
        private com.example.backend.repository.StudentRegistrationRepository studentRegistrationRepository;

        private EventServiceImpl eventService;
        private OrganizerEventServiceImpl organizerEventService;

        @BeforeEach
        void setUp() {
                eventService = new EventServiceImpl(eventRepository, assignmentRepository, organizerRepository,
                                emailService);
                organizerEventService = new OrganizerEventServiceImpl(eventRepository, organizerRepository,
                                staffRepository, assignmentRepository, studentRegistrationRepository);
        }

        // ── Requirement: Admin must explicitly specify Event Type when adding an event ──────────
        @Test
        void testAdminAddEvent_WithExplicitCategory_Success() {
                EventDto inputDto = EventDto.builder()
                                .name("Coding Marathon")
                                .category("Non Technical")
                                .build();

                when(eventRepository.existsByName("Coding Marathon")).thenReturn(false);

                Event savedEvent = Event.builder()
                                .id(100L)
                                .name("Coding Marathon")
                                .venue("TBA")
                                .time("TBA")
                                .category("Non Technical")
                                .status("ACTIVE")
                                .build();

                when(eventRepository.save(any(Event.class))).thenReturn(savedEvent);
                when(assignmentRepository.findByEventId(100L)).thenReturn(Collections.emptyList());

                EventDto result = eventService.createEvent(inputDto);

                assertNotNull(result);
                assertEquals("Coding Marathon", result.getName());
                assertEquals("Non Technical", result.getCategory());
                assertEquals("TBA", result.getVenue());
                assertEquals("TBA", result.getTime());
                verify(eventRepository).save(any(Event.class));
        }

        @Test
        void testAdminAddEvent_MissingCategory_ThrowsException() {
                EventDto inputDto = EventDto.builder()
                                .name("Coding Marathon")
                                .build();

                when(eventRepository.existsByName("Coding Marathon")).thenReturn(false);

                IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () -> {
                        eventService.createEvent(inputDto);
                });
                assertEquals("Event Type is required.", ex.getMessage());
        }

        // ── Requirement 6, 8, 9, 10: Admin deletes event & sends notification to
        // assigned organizer ─
        @Test
        void testAdminDeleteEvent_NotifiesAssignedOrganizer_DeletesAssignmentsAndEvent() {
                Long eventId = 200L;
                String eventName = "Hackathon 2026";

                Event event = Event.builder()
                                .id(eventId)
                                .name(eventName)
                                .build();

                Staff staff = Staff.builder()
                                .id(10L)
                                .name("Prof. Alan")
                                .email("alan@college.edu")
                                .build();

                StaffEventAssignment assignment = StaffEventAssignment.builder()
                                .id(50L)
                                .event(event)
                                .staff(staff)
                                .build();

                Organizer organizer = Organizer.builder()
                                .id(5L)
                                .staff(staff)
                                .name("Prof. Alan")
                                .email("alan.organizer@college.edu")
                                .build();

                when(eventRepository.findById(eventId)).thenReturn(Optional.of(event));
                when(assignmentRepository.findByEventId(eventId)).thenReturn(List.of(assignment));
                when(organizerRepository.findByStaffId(10L)).thenReturn(Optional.of(organizer));

                ApiResponse response = eventService.deleteEvent(eventId);

                assertTrue(response.isSuccess());
                assertTrue(response.getMessage().contains("deleted successfully"));

                // Verify Email notification sent to assigned organizer
                verify(emailService).sendEventDeletionEmail(
                                eq("alan.organizer@college.edu"),
                                eq("Prof. Alan"),
                                eq("Hackathon 2026"));

                // Verify orphan assignments deleted first
                verify(assignmentRepository).deleteAll(List.of(assignment));

                // Verify event deleted
                verify(eventRepository).delete(event);
        }

        // ── Requirement 3: Assigned organizer can publish their assigned event ───────
        @Test
        void testOrganizerPublish_AssignedEvent_Success() {
                String organizerEmail = "org@college.edu";
                Long eventId = 300L;

                Staff staff = Staff.builder().id(20L).name("Staff Org").email(organizerEmail).build();
                Organizer organizer = Organizer.builder().id(7L).staff(staff).email(organizerEmail).name("Staff Org")
                                .build();
                Event event = Event.builder().id(eventId).name("Robotics Race").build();

                when(organizerRepository.findByEmailIgnoreCase(organizerEmail)).thenReturn(Optional.of(organizer));
                when(eventRepository.findAll()).thenReturn(Collections.emptyList()); // no other published events
                when(assignmentRepository.existsByStaffIdAndEventId(20L, eventId)).thenReturn(true);
                when(eventRepository.findById(eventId)).thenReturn(Optional.of(event));

                OrganizerEventRequest request = OrganizerEventRequest.builder()
                                .name("Robotics Race")
                                .category("Technical")
                                .time("11:00 AM")
                                .venue("Lab 4")
                                .maxParticipants(50)
                                .description("Build & race autonomous robots")
                                .rules("No remote control allowed")
                                .organizingStaffName("Staff Org")
                                .build();

                ApiResponse response = organizerEventService.publishAssignedEvent(organizerEmail, eventId, request);

                assertTrue(response.isSuccess());
                verify(eventRepository).save(event);
                assertEquals("Lab 4", event.getVenue());
                assertEquals("11:00 AM", event.getTime());
                assertEquals(organizerEmail, event.getOrganizerEmail());
        }

        // ── Requirement 4: Organizer CANNOT edit another organizer's event (403) ─────
        @Test
        void testOrganizerPublish_AnotherOrganizersEvent_ThrowsAccessDenied() {
                String organizerEmail = "org2@college.edu";
                Long eventId = 301L;

                Staff staff2 = Staff.builder().id(22L).name("Org Two").email(organizerEmail).build();
                Organizer organizer2 = Organizer.builder().id(8L).staff(staff2).email(organizerEmail).name("Org Two")
                                .build();

                Event eventAlreadyPublishedByOrg1 = Event.builder()
                                .id(eventId)
                                .name("Code Hunt")
                                .organizerEmail("org1@college.edu") // Published by Org 1!
                                .build();

                when(organizerRepository.findByEmailIgnoreCase(organizerEmail)).thenReturn(Optional.of(organizer2));
                when(eventRepository.findAll()).thenReturn(Collections.emptyList());
                when(assignmentRepository.existsByStaffIdAndEventId(22L, eventId)).thenReturn(true);
                when(eventRepository.findById(eventId)).thenReturn(Optional.of(eventAlreadyPublishedByOrg1));

                OrganizerEventRequest request = OrganizerEventRequest.builder()
                                .name("Code Hunt")
                                .category("Technical")
                                .time("02:00 PM")
                                .venue("Hall B")
                                .maxParticipants(30)
                                .build();

                AccessDeniedException ex = assertThrows(AccessDeniedException.class,
                                () -> organizerEventService.publishAssignedEvent(organizerEmail, eventId, request));

                assertEquals("You cannot edit another organizer's event.", ex.getMessage());
                verify(eventRepository, never()).save(any());
        }

        // ── Requirement 3: Organizer CANNOT publish unassigned event (403) ───────────
        @Test
        void testOrganizerPublish_UnassignedEvent_ThrowsAccessDenied() {
                String organizerEmail = "unassigned@college.edu";
                Long eventId = 400L;

                Staff staff = Staff.builder().id(30L).name("Unassigned").email(organizerEmail).build();
                Organizer organizer = Organizer.builder().id(9L).staff(staff).email(organizerEmail).build();

                when(organizerRepository.findByEmailIgnoreCase(organizerEmail)).thenReturn(Optional.of(organizer));
                when(eventRepository.findAll()).thenReturn(Collections.emptyList());
                when(assignmentRepository.existsByStaffIdAndEventId(30L, eventId)).thenReturn(false); // NOT assigned!

                OrganizerEventRequest request = OrganizerEventRequest.builder()
                                .name("Some Event")
                                .category("Technical")
                                .time("10:00 AM")
                                .venue("Auditorium")
                                .maxParticipants(100)
                                .build();

                assertThrows(AccessDeniedException.class,
                                () -> organizerEventService.publishAssignedEvent(organizerEmail, eventId, request));
        }

        // ── Requirement 5: One event per organizer (can edit existing event, cannot
        // publish second) ─
        @Test
        void testOrganizerPublish_SecondEvent_ThrowsDuplicateResource() {
                String organizerEmail = "singleevent@college.edu";
                Long event1Id = 501L;
                Long event2Id = 502L;

                Staff staff = Staff.builder().id(40L).name("Single Event Staff").email(organizerEmail).build();
                Organizer organizer = Organizer.builder().id(12L).staff(staff).email(organizerEmail).build();

                Event event1 = Event.builder()
                                .id(event1Id)
                                .name("First Event")
                                .organizerEmail(organizerEmail)
                                .createdByOrganizerId(12L)
                                .build();

                when(organizerRepository.findByEmailIgnoreCase(organizerEmail)).thenReturn(Optional.of(organizer));
                when(eventRepository.findAll()).thenReturn(List.of(event1)); // Already published event 1

                OrganizerEventRequest request = OrganizerEventRequest.builder()
                                .name("Second Event")
                                .category("Technical")
                                .time("10:00 AM")
                                .venue("Hall C")
                                .maxParticipants(40)
                                .build();

                // Attempting to publish event 2 when event 1 is already published must fail
                DuplicateResourceException ex = assertThrows(DuplicateResourceException.class,
                                () -> organizerEventService.publishAssignedEvent(organizerEmail, event2Id, request));

                assertTrue(ex.getMessage().contains("Each organizer can publish only one event"));
        }

        // ── Requirement 5: Organizer CAN edit their existing published event ─────────
        @Test
        void testOrganizerPublish_EditSameExistingEvent_Success() {
                String organizerEmail = "existing@college.edu";
                Long eventId = 600L;

                Staff staff = Staff.builder().id(50L).name("Existing Staff").email(organizerEmail).build();
                Organizer organizer = Organizer.builder().id(15L).staff(staff).email(organizerEmail).build();

                Event event = Event.builder()
                                .id(eventId)
                                .name("Existing Event")
                                .organizerEmail(organizerEmail)
                                .createdByOrganizerId(15L)
                                .venue("Old Venue")
                                .time("Old Time")
                                .build();

                when(organizerRepository.findByEmailIgnoreCase(organizerEmail)).thenReturn(Optional.of(organizer));
                when(eventRepository.findAll()).thenReturn(List.of(event)); // getMyEvents returns the same event
                when(assignmentRepository.existsByStaffIdAndEventId(50L, eventId)).thenReturn(true);
                when(eventRepository.findById(eventId)).thenReturn(Optional.of(event));

                OrganizerEventRequest updateRequest = OrganizerEventRequest.builder()
                                .name("Existing Event")
                                .category("Technical")
                                .time("New Time 03:00 PM")
                                .venue("New Venue Lab 1")
                                .maxParticipants(80)
                                .description("Updated description")
                                .rules("Updated rules")
                                .build();

                ApiResponse response = organizerEventService.publishAssignedEvent(organizerEmail, eventId,
                                updateRequest);

                assertTrue(response.isSuccess());
                assertEquals("New Venue Lab 1", event.getVenue());
                assertEquals("New Time 03:00 PM", event.getTime());
                verify(eventRepository).save(event);
        }

        @Test
        void testOrganizerGetAssignedParticipants_OnlyAssignedEventStudentsReturned() {
                String organizerEmail = "rajesh.kumar@college.edu";
                Staff staff = Staff.builder().id(10L).email(organizerEmail).name("Dr. Rajesh Kumar").build();
                Event event1 = Event.builder().id(101L).name("CodeSprint - National Hackathon").build();

                StaffEventAssignment assignment = StaffEventAssignment.builder()
                                .id(1L)
                                .staff(staff)
                                .event(event1)
                                .build();

                when(organizerRepository.findByEmailIgnoreCase(organizerEmail)).thenReturn(Optional.empty());
                when(staffRepository.findByEmailIgnoreCase(organizerEmail)).thenReturn(Optional.of(staff));
                when(assignmentRepository.findByStaffId(10L)).thenReturn(List.of(assignment));
                when(eventRepository.findAll()).thenReturn(List.of(event1));

                com.example.backend.entity.StudentRegistration reg1 = com.example.backend.entity.StudentRegistration.builder()
                                .id(1L)
                                .studentName("Aarav Sharma")
                                .competition("CodeSprint - National Hackathon")
                                .college("PSG College of Technology")
                                .rollNumber("21CS101")
                                .build();
                com.example.backend.entity.StudentRegistration reg2 = com.example.backend.entity.StudentRegistration.builder()
                                .id(2L)
                                .studentName("Priya Venkatesh")
                                .competition("WebCraft - Modern UI/UX & Web")
                                .college("Loyola Institute of Tech")
                                .rollNumber("22IT204")
                                .build();

                when(studentRegistrationRepository.searchRegistrations(null, null)).thenReturn(List.of(reg1, reg2));

                List<com.example.backend.dto.StudentRegistrationDto> participants =
                                organizerEventService.getAssignedParticipants(organizerEmail, null, "ALL");

                assertEquals(1, participants.size());
                assertEquals("Aarav Sharma", participants.get(0).getStudentName());
                assertEquals("CodeSprint - National Hackathon", participants.get(0).getCompetition());
        }

        @Test
        void testOrganizerGetAssignedParticipants_UnassignedOrganizer_ReturnsEmpty() {
                String organizerEmail = "unassigned@college.edu";
                when(organizerRepository.findByEmailIgnoreCase(organizerEmail)).thenReturn(Optional.empty());
                when(staffRepository.findByEmailIgnoreCase(organizerEmail)).thenReturn(Optional.empty());
                when(eventRepository.findAll()).thenReturn(Collections.emptyList());

                List<com.example.backend.dto.StudentRegistrationDto> participants =
                                organizerEventService.getAssignedParticipants(organizerEmail, null, "ALL");

                assertTrue(participants.isEmpty());
        }

        @Test
        void testOrganizerPublish_CannotModifyCategoryOrStaffName() {
                String organizerEmail = "org1@college.edu";
                Long eventId = 500L;

                Staff assignedStaff = Staff.builder().id(50L).name("Prof. Assigned").email(organizerEmail).build();
                Organizer organizer = Organizer.builder().id(5L).staff(assignedStaff).email(organizerEmail).name("Prof. Assigned").build();

                StaffEventAssignment assignment = StaffEventAssignment.builder().id(1L).event(Event.builder().id(eventId).build()).staff(assignedStaff).build();

                Event existingEvent = Event.builder()
                                .id(eventId)
                                .name("Creative Contest")
                                .category("Non Technical")
                                .venue("TBA")
                                .time("TBA")
                                .build();

                when(organizerRepository.findByEmailIgnoreCase(organizerEmail)).thenReturn(Optional.of(organizer));
                when(eventRepository.findAll()).thenReturn(Collections.emptyList());
                when(assignmentRepository.existsByStaffIdAndEventId(50L, eventId)).thenReturn(true);
                when(assignmentRepository.findByEventId(eventId)).thenReturn(List.of(assignment));
                when(eventRepository.findById(eventId)).thenReturn(Optional.of(existingEvent));

                OrganizerEventRequest request = OrganizerEventRequest.builder()
                                .name("Creative Contest Updated")
                                .category("Technical")
                                .organizingStaffName("Malicious Hacked Staff Name")
                                .venue("Auditorium Hall 1")
                                .time("11:00 AM")
                                .maxParticipants(50)
                                .build();

                ApiResponse response = organizerEventService.publishAssignedEvent(organizerEmail, eventId, request);

                assertTrue(response.isSuccess());
                assertEquals("Non Technical", existingEvent.getCategory());
                assertEquals("Prof. Assigned", existingEvent.getOrganizerName());
                verify(eventRepository).save(existingEvent);
        }
}

package com.example.backend.service.impl;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.EventDto;
import com.example.backend.dto.OrganizerEventRequest;
import com.example.backend.entity.Event;
import com.example.backend.entity.Organizer;
import com.example.backend.entity.StaffEventAssignment;
import com.example.backend.exception.DuplicateResourceException;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.EventRepository;
import com.example.backend.repository.OrganizerRepository;
import com.example.backend.repository.StaffEventAssignmentRepository;
import com.example.backend.service.OrganizerEventService;
import com.example.backend.repository.StaffRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.backend.dto.EnterMarkRequestDto;
import com.example.backend.dto.EnterLotMarkRequestDto;
import com.example.backend.dto.CompetitionLotGroupDto;
import com.example.backend.dto.StudentRegistrationDto;
import com.example.backend.entity.StudentMark;
import com.example.backend.entity.StudentRegistration;
import com.example.backend.repository.StudentMarkRepository;
import com.example.backend.repository.StudentRegistrationRepository;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
public class OrganizerEventServiceImpl implements OrganizerEventService {

    private final EventRepository eventRepository;
    private final OrganizerRepository organizerRepository;
    private final StaffRepository staffRepository;
    private final StaffEventAssignmentRepository assignmentRepository;
    private final StudentRegistrationRepository studentRegistrationRepository;
    private final com.example.backend.repository.StudentMarkRepository studentMarkRepository;

    public OrganizerEventServiceImpl(EventRepository eventRepository,
            OrganizerRepository organizerRepository,
            StaffRepository staffRepository,
            StaffEventAssignmentRepository assignmentRepository) {
        this(eventRepository, organizerRepository, staffRepository, assignmentRepository, null, null);
    }

    public OrganizerEventServiceImpl(EventRepository eventRepository,
            OrganizerRepository organizerRepository,
            StaffRepository staffRepository,
            StaffEventAssignmentRepository assignmentRepository,
            StudentRegistrationRepository studentRegistrationRepository) {
        this(eventRepository, organizerRepository, staffRepository, assignmentRepository, studentRegistrationRepository, null);
    }

    @org.springframework.beans.factory.annotation.Autowired
    public OrganizerEventServiceImpl(EventRepository eventRepository,
            OrganizerRepository organizerRepository,
            StaffRepository staffRepository,
            StaffEventAssignmentRepository assignmentRepository,
            StudentRegistrationRepository studentRegistrationRepository,
            com.example.backend.repository.StudentMarkRepository studentMarkRepository) {
        this.eventRepository = eventRepository;
        this.organizerRepository = organizerRepository;
        this.staffRepository = staffRepository;
        this.assignmentRepository = assignmentRepository;
        this.studentRegistrationRepository = studentRegistrationRepository;
        this.studentMarkRepository = studentMarkRepository;
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    /**
     * Returns the Staff.id linked to this organizer's email, or null if not found.
     */
    private Long resolveStaffId(String cleanEmail) {
        Organizer organizer = organizerRepository.findByEmailIgnoreCase(cleanEmail).orElse(null);
        if (organizer != null && organizer.getStaff() != null) {
            return organizer.getStaff().getId();
        }
        return staffRepository.findByEmailIgnoreCase(cleanEmail)
                .map(com.example.backend.entity.Staff::getId)
                .orElse(null);
    }

    /** Returns the Organizer.id for this email, or null if not found. */
    private Long resolveOrganizerId(String cleanEmail) {
        return organizerRepository.findByEmailIgnoreCase(cleanEmail)
                .map(Organizer::getId)
                .orElse(null);
    }

    /** Returns the display name to use for the organizer. */
    private String resolveOrganizerName(String cleanEmail, OrganizerEventRequest request) {
        if (request.getOrganizingStaffName() != null && !request.getOrganizingStaffName().trim().isEmpty()) {
            return request.getOrganizingStaffName().trim();
        }
        Organizer organizer = organizerRepository.findByEmailIgnoreCase(cleanEmail).orElse(null);
        if (organizer != null) {
            String name = organizer.getName();
            if (name == null && organizer.getStaff() != null)
                name = organizer.getStaff().getName();
            if (name != null)
                return name;
        }
        return staffRepository.findByEmailIgnoreCase(cleanEmail)
                .map(com.example.backend.entity.Staff::getName)
                .orElse("Organizer");
    }

    // ── createEvent (legacy / backward-compatible) ────────────────────────────

    @Override
    @Transactional
    public ApiResponse createEvent(String organizerEmail, OrganizerEventRequest request) {
        String cleanEmail = organizerEmail != null ? organizerEmail.trim().toLowerCase() : "";

        // Enforce one event per organizer rule
        List<EventDto> existingMyEvents = getMyEvents(cleanEmail);
        if (!existingMyEvents.isEmpty()) {
            throw new DuplicateResourceException(
                    "You have already published an event. Each organizer can publish only one event.");
        }

        Long organizerId = resolveOrganizerId(cleanEmail);
        String organizerName = resolveOrganizerName(cleanEmail, request);

        String category = (request.getCategory() != null && !request.getCategory().trim().isEmpty())
                ? request.getCategory().trim()
                : "Technical";

        Event event = Event.builder()
                .name(request.getName().trim())
                .description(request.getDescription() != null ? request.getDescription().trim() : "")
                .venue(request.getVenue().trim())
                .competitionName(request.getCompetitionName() != null && !request.getCompetitionName().trim().isEmpty()
                        ? request.getCompetitionName().trim()
                        : request.getName().trim())
                .time(request.getTime().trim())
                .rules(request.getRules() != null ? request.getRules().trim() : "")
                .contactInfo(request.getContactInfo() != null ? request.getContactInfo().trim() : "")
                .registrationFee(request.getRegistrationFee() != null ? request.getRegistrationFee() : 0.0)
                .category(category)
                .maxParticipants(request.getMaxParticipants())
                .createdByOrganizerId(organizerId)
                .organizerName(organizerName)
                .organizerEmail(cleanEmail)
                .status("PUBLISHED")
                .build();

        eventRepository.save(event);

        return new ApiResponse("Event created successfully by Organizer", true);
    }

    // ── publishAssignedEvent (assignment-enforced) ────────────────────────────

    /**
     * Publishes (fills in) organizer details for an existing event.
     *
     * Permission rule:
     * The logged-in organizer MUST be listed in staff_event_assignments for the
     * given eventId (i.e., the Admin must have assigned them).
     * If not → AccessDeniedException → HTTP 403.
     */
    @Override
    @Transactional
    public ApiResponse publishAssignedEvent(String organizerEmail, Long eventId, OrganizerEventRequest request) {
        String cleanEmail = organizerEmail != null ? organizerEmail.trim().toLowerCase() : "";

        // Enforce one event per organizer rule
        List<EventDto> existingMyEvents = getMyEvents(cleanEmail);
        boolean publishedAnotherEvent = existingMyEvents.stream().anyMatch(e -> !e.getId().equals(eventId));
        if (publishedAnotherEvent) {
            throw new DuplicateResourceException(
                    "You have already published an event. Each organizer can publish only one event.");
        }

        // 1. Resolve staffId of the logged-in organizer
        Long staffId = resolveStaffId(cleanEmail);
        if (staffId == null) {
            throw new AccessDeniedException(
                    "Your account is not linked to a staff record. You are not authorized to publish events.");
        }

        // 2. Permission check — must be assigned to this specific event
        boolean isAssigned = assignmentRepository.existsByStaffIdAndEventId(staffId, eventId);
        if (!isAssigned) {
            throw new AccessDeniedException(
                    "You are not assigned to this event. Only the assigned organizer can publish it.");
        }

        // 3. Load the existing event
        Event event = eventRepository.findById(eventId)
                .orElseThrow(() -> new ResourceNotFoundException("Event not found with ID: " + eventId));

        // 4. Permission check — organizer cannot edit another organizer's event
        if (event.getOrganizerEmail() != null && !event.getOrganizerEmail().trim().isEmpty()
                && !event.getOrganizerEmail().equalsIgnoreCase(cleanEmail)) {
            throw new AccessDeniedException("You cannot edit another organizer's event.");
        }

        // 5. Fill in organizer-provided details (only update non-null/non-blank values)
        Long organizerId = resolveOrganizerId(cleanEmail);

        // Organizing Staff Name must come from assigned event / in-charge staff information and cannot be modified by request
        String organizerName = null;
        List<StaffEventAssignment> assignments = assignmentRepository.findByEventId(eventId);
        if (!assignments.isEmpty() && assignments.get(0).getStaff() != null
                && assignments.get(0).getStaff().getName() != null
                && !assignments.get(0).getStaff().getName().trim().isEmpty()) {
            organizerName = assignments.get(0).getStaff().getName().trim();
        }
        if (organizerName == null) {
            Organizer organizer = organizerRepository.findByEmailIgnoreCase(cleanEmail).orElse(null);
            if (organizer != null) {
                if (organizer.getStaff() != null && organizer.getStaff().getName() != null
                        && !organizer.getStaff().getName().trim().isEmpty()) {
                    organizerName = organizer.getStaff().getName().trim();
                } else if (organizer.getName() != null && !organizer.getName().trim().isEmpty()) {
                    organizerName = organizer.getName().trim();
                }
            }
        }
        if (organizerName == null) {
            organizerName = staffRepository.findByEmailIgnoreCase(cleanEmail)
                    .map(com.example.backend.entity.Staff::getName)
                    .orElse(event.getOrganizerName() != null ? event.getOrganizerName() : "Organizer");
        }

        // Note: Event Type (category) is strictly maintained from the Admin configuration.
        // The organizer is NOT allowed to alter event.getCategory().

        if (request.getName() != null && !request.getName().trim().isEmpty()) {
            event.setName(request.getName().trim());
        }
        if (request.getDescription() != null && !request.getDescription().trim().isEmpty()) {
            event.setDescription(request.getDescription().trim());
        }
        if (request.getVenue() != null && !request.getVenue().trim().isEmpty()) {
            event.setVenue(request.getVenue().trim());
        }
        if (request.getCompetitionName() != null && !request.getCompetitionName().trim().isEmpty()) {
            event.setCompetitionName(request.getCompetitionName().trim());
        }
        if (request.getTime() != null && !request.getTime().trim().isEmpty()) {
            event.setTime(request.getTime().trim());
        }
        if (request.getRules() != null) {
            event.setRules(request.getRules().trim());
        }
        if (request.getContactInfo() != null) {
            event.setContactInfo(request.getContactInfo().trim());
        }
        if (request.getRegistrationFee() != null) {
            event.setRegistrationFee(request.getRegistrationFee());
        }
        if (request.getMaxParticipants() != null) {
            event.setMaxParticipants(request.getMaxParticipants());
        }
        event.setCreatedByOrganizerId(organizerId);
        event.setOrganizerName(organizerName);
        event.setOrganizerEmail(cleanEmail);
        event.setStatus("PUBLISHED");

        eventRepository.save(event);

        return new ApiResponse("Event \"" + event.getName() + "\" published successfully.", true);
    }

    // ── getMyEvents ────────────────────────────────────────────────────────────

    @Override
    public List<EventDto> getMyEvents(String organizerEmail) {
        String cleanEmail = organizerEmail != null ? organizerEmail.trim().toLowerCase() : "";
        Long organizerId = resolveOrganizerId(cleanEmail);

        List<Event> allEvents = eventRepository.findAll();
        return allEvents.stream()
                .filter(e -> (organizerId != null && organizerId.equals(e.getCreatedByOrganizerId())) ||
                        (e.getOrganizerEmail() != null && e.getOrganizerEmail().equalsIgnoreCase(cleanEmail)))
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    // ── getAssignedEvents ─────────────────────────────────────────────────────

    @Override
    public List<EventDto> getAssignedEvents(String organizerEmail) {
        String cleanEmail = organizerEmail != null ? organizerEmail.trim().toLowerCase() : "";
        Long staffId = resolveStaffId(cleanEmail);

        if (staffId == null) {
            return java.util.Collections.emptyList();
        }

        List<StaffEventAssignment> assignments = assignmentRepository.findByStaffId(staffId);

        return assignments.stream()
                .map(a -> mapToDto(a.getEvent()))
                .collect(Collectors.toList());
    }

    // ── mapToDto ───────────────────────────────────────────────────────────────

    private EventDto mapToDto(Event event) {
        List<StaffEventAssignment> assignments = assignmentRepository.findByEventId(event.getId());
        List<com.example.backend.dto.StaffDto> staffDtos = assignments.stream()
                .map(a -> com.example.backend.dto.StaffDto.builder()
                        .id(a.getStaff().getId())
                        .name(a.getStaff().getName())
                        .email(a.getStaff().getEmail())
                        .phone(a.getStaff().getPhone())
                        .department(a.getStaff().getDepartment())
                        .createdAt(a.getStaff().getCreatedAt())
                        .build())
                .collect(Collectors.toList());

        String organizingStaff = event.getOrganizerName();
        if ((organizingStaff == null || organizingStaff.trim().isEmpty()) && !staffDtos.isEmpty()) {
            organizingStaff = staffDtos.stream()
                    .map(com.example.backend.dto.StaffDto::getName)
                    .collect(Collectors.joining(", "));
        }

        return EventDto.builder()
                .id(event.getId())
                .name(event.getName())
                .description(event.getDescription())
                .venue(event.getVenue())
                .eventDate(event.getEventDate())
                .registrationFee(event.getRegistrationFee())
                .category(event.getCategory())
                .maxParticipants(event.getMaxParticipants())
                .competitionName(event.getCompetitionName())
                .time(event.getTime())
                .rules(event.getRules())
                .contactInfo(event.getContactInfo())
                .createdByOrganizerId(event.getCreatedByOrganizerId())
                .organizerName(event.getOrganizerName())
                .organizingStaffName(organizingStaff)
                .organizerEmail(event.getOrganizerEmail())
                .status(event.getStatus())
                .assignedStaff(staffDtos)
                .createdAt(event.getCreatedAt())
                .build();
    }

    // ── getAssignedParticipants ───────────────────────────────────────────────

    private List<Event> getOrganizerEvents(String cleanEmail) {
        if (cleanEmail == null || cleanEmail.trim().isEmpty()) {
            return java.util.Collections.emptyList();
        }
        java.util.Map<Long, Event> eventMap = new java.util.LinkedHashMap<>();

        // 1. Staff assignments
        Long staffId = resolveStaffId(cleanEmail);
        if (staffId != null) {
            List<StaffEventAssignment> assignments = assignmentRepository.findByStaffId(staffId);
            for (StaffEventAssignment a : assignments) {
                if (a.getEvent() != null) {
                    eventMap.put(a.getEvent().getId(), a.getEvent());
                }
            }
        }

        // 2. Creator or organizer email
        Long organizerId = resolveOrganizerId(cleanEmail);
        List<Event> allEvents = eventRepository.findAll();
        for (Event e : allEvents) {
            boolean isOwner = (organizerId != null && organizerId.equals(e.getCreatedByOrganizerId()))
                    || (e.getOrganizerEmail() != null && e.getOrganizerEmail().equalsIgnoreCase(cleanEmail));
            if (isOwner) {
                eventMap.put(e.getId(), e);
            }
        }

        return new java.util.ArrayList<>(eventMap.values());
    }

    private boolean isOrganizerAssignedToEvent(String cleanEmail, Event event) {
        if (cleanEmail == null || event == null) return false;
        Long staffId = resolveStaffId(cleanEmail);
        if (staffId != null && assignmentRepository.existsByStaffIdAndEventId(staffId, event.getId())) {
            return true;
        }
        Long organizerId = resolveOrganizerId(cleanEmail);
        if (organizerId != null && organizerId.equals(event.getCreatedByOrganizerId())) {
            return true;
        }
        if (event.getOrganizerEmail() != null && event.getOrganizerEmail().equalsIgnoreCase(cleanEmail)) {
            return true;
        }
        return false;
    }

    private boolean studentMatchesEvent(StudentRegistration reg, Event event) {
        if (reg == null || reg.getCompetition() == null || reg.getCompetition().trim().isEmpty() || event == null) {
            return false;
        }
        String studentComp = reg.getCompetition().trim().toLowerCase();
        if (event.getName() != null && !event.getName().trim().isEmpty()) {
            if (studentComp.contains(event.getName().trim().toLowerCase())) {
                return true;
            }
        }
        if (event.getCompetitionName() != null && !event.getCompetitionName().trim().isEmpty()) {
            if (studentComp.contains(event.getCompetitionName().trim().toLowerCase())) {
                return true;
            }
        }
        return false;
    }

    @Override
    public List<StudentRegistrationDto> getAssignedParticipants(String organizerEmail, String search, String eventName) {
        if (studentRegistrationRepository == null) {
            return java.util.Collections.emptyList();
        }

        String cleanEmail = organizerEmail != null ? organizerEmail.trim().toLowerCase() : "";
        List<Event> myEvents = getOrganizerEvents(cleanEmail);

        if (myEvents.isEmpty()) {
            return java.util.Collections.emptyList();
        }

        String querySearch = (search != null && !search.trim().isEmpty()) ? search.trim() : null;
        String queryEvent = (eventName != null && !eventName.trim().isEmpty() && !eventName.equalsIgnoreCase("ALL")) ? eventName.trim() : null;

        List<Event> targetEvents;
        if (queryEvent != null) {
            targetEvents = myEvents.stream()
                    .filter(e -> (e.getName() != null && e.getName().equalsIgnoreCase(queryEvent))
                            || (e.getCompetitionName() != null && e.getCompetitionName().equalsIgnoreCase(queryEvent)))
                    .collect(Collectors.toList());

            if (targetEvents.isEmpty()) {
                return java.util.Collections.emptyList();
            }
        } else {
            targetEvents = myEvents;
        }

        List<StudentRegistration> registrations = studentRegistrationRepository.searchRegistrations(querySearch, null);
        List<StudentRegistrationDto> result = new java.util.ArrayList<>();

        for (StudentRegistration reg : registrations) {
            for (Event ev : targetEvents) {
                if (studentMatchesEvent(reg, ev)) {
                    Double markVal = null;
                    String attendanceVal = "Absent";
                    if (studentMarkRepository != null) {
                        StudentMark sm = studentMarkRepository.findByStudentRegistrationIdAndEventId(reg.getId(), ev.getId()).orElse(null);
                        if (sm != null) {
                            markVal = sm.getMark();
                            attendanceVal = (sm.getAttendanceStatus() != null && !sm.getAttendanceStatus().trim().isEmpty())
                                    ? sm.getAttendanceStatus()
                                    : "Absent";
                        }
                    }

                    StudentRegistrationDto dto = StudentRegistrationDto.builder()
                            .id(reg.getId())
                            .studentName(reg.getStudentName())
                            .rollNumber(reg.getRollNumber())
                            .email(reg.getEmail())
                            .phone(reg.getPhone())
                            .year(reg.getYear())
                            .college(reg.getCollege())
                            .department(reg.getDepartment())
                            .competition(ev.getName())
                            .teamName(reg.getTeamName())
                            .foodType(reg.getFoodType())
                            .registrationFee(reg.getRegistrationFee())
                            .collegeRegistrationId(reg.getCollegeRegistrationId())
                            .registeredAt(reg.getRegisteredAt())
                            .paymentStatus(reg.getPaymentStatus())
                            .razorpayOrderId(reg.getRazorpayOrderId())
                            .razorpayPaymentId(reg.getRazorpayPaymentId())
                            .lotName(reg.getLotName())
                            .eventId(ev.getId())
                            .eventName(ev.getName())
                            .mark(markVal)
                            .attendanceStatus(attendanceVal)
                            .build();

                    result.add(dto);
                }
            }
        }

        return result;
    }

    @Override
    @Transactional
    public StudentRegistrationDto saveStudentMark(String organizerEmail, EnterMarkRequestDto request) {
        String cleanEmail = organizerEmail != null ? organizerEmail.trim().toLowerCase() : "";
        if (cleanEmail.isEmpty()) {
            throw new AccessDeniedException("Authentication required to enter marks.");
        }

        if (request == null) {
            throw new IllegalArgumentException("Mark request cannot be null.");
        }

        if (request.getStudentRegistrationId() == null) {
            throw new IllegalArgumentException("Student registration ID is required.");
        }

        if (request.getMark() == null) {
            throw new IllegalArgumentException("Mark is required.");
        }

        if (request.getMark() < 0 || request.getMark() > 100) {
            throw new IllegalArgumentException("Mark must be between 0 and 100.");
        }

        if (studentRegistrationRepository == null || eventRepository == null || studentMarkRepository == null) {
            throw new IllegalStateException("Required repositories not configured.");
        }

        // 1. Retrieve student registration
        StudentRegistration registration = studentRegistrationRepository.findById(request.getStudentRegistrationId())
                .orElseThrow(() -> new ResourceNotFoundException("Student registration not found with ID: " + request.getStudentRegistrationId()));

        // 2. Retrieve event
        Event event = null;
        if (request.getEventId() != null) {
            event = eventRepository.findById(request.getEventId()).orElse(null);
        }
        if (event == null && request.getEventName() != null && !request.getEventName().trim().isEmpty()) {
            event = eventRepository.findByNameIgnoreCase(request.getEventName().trim()).orElse(null);
        }
        if (event == null) {
            throw new ResourceNotFoundException("Event not found for mark entry.");
        }

        // 3. Verify student participates in this event
        if (!studentMatchesEvent(registration, event)) {
            throw new IllegalArgumentException("Student is not registered for event: " + event.getName());
        }

        // 4. Permission check — only the organizer assigned to / in-charge of this event can enter/update marks
        if (!isOrganizerAssignedToEvent(cleanEmail, event)) {
            throw new AccessDeniedException("You are not authorized to enter or update marks for event: "
                    + event.getName() + ". Only the assigned organizer in-charge of this event can enter marks.");
        }

        // 5. Backend validation: mark can be entered/updated ONLY when attendance is Present
        StudentMark markRecord = studentMarkRepository
                .findByStudentRegistrationIdAndEventId(registration.getId(), event.getId())
                .orElse(null);

        String currentAttendance = (markRecord != null && markRecord.getAttendanceStatus() != null)
                ? markRecord.getAttendanceStatus()
                : "Absent";
        if (!"Present".equalsIgnoreCase(currentAttendance)) {
            throw new IllegalStateException("Cannot enter or update mark for student whose attendance is not marked as 'Present'.");
        }

        markRecord.setMark(request.getMark());
        markRecord.setEnteredByOrganizerEmail(cleanEmail);
        studentMarkRepository.save(markRecord);

        // Synchronize mark to all peers sharing the same LOT in this competition
        String lot = registration.getLotName();
        if (lot != null && !lot.trim().isEmpty()) {
            final Event finalEv = event;
            List<StudentRegistration> allStudents = studentRegistrationRepository.findAll();
            for (StudentRegistration peer : allStudents) {
                if (!peer.getId().equals(registration.getId())
                        && studentMatchesEvent(peer, finalEv)
                        && lot.trim().equalsIgnoreCase(peer.getLotName() != null ? peer.getLotName().trim() : "")) {
                    StudentMark peerMark = studentMarkRepository
                            .findByStudentRegistrationIdAndEventId(peer.getId(), finalEv.getId())
                            .orElse(null);
                    if (peerMark == null) {
                        peerMark = StudentMark.builder()
                                .studentRegistration(peer)
                                .event(finalEv)
                                .attendanceStatus("Absent")
                                .mark(request.getMark())
                                .enteredByOrganizerEmail(cleanEmail)
                                .build();
                    } else {
                        peerMark.setMark(request.getMark());
                        peerMark.setEnteredByOrganizerEmail(cleanEmail);
                    }
                    studentMarkRepository.save(peerMark);
                }
            }
        }

        // 6. Return updated DTO
        return StudentRegistrationDto.builder()
                .id(registration.getId())
                .studentName(registration.getStudentName())
                .rollNumber(registration.getRollNumber())
                .email(registration.getEmail())
                .phone(registration.getPhone())
                .year(registration.getYear())
                .college(registration.getCollege())
                .department(registration.getDepartment())
                .competition(event.getName())
                .teamName(registration.getTeamName())
                .foodType(registration.getFoodType())
                .registrationFee(registration.getRegistrationFee())
                .collegeRegistrationId(registration.getCollegeRegistrationId())
                .registeredAt(registration.getRegisteredAt())
                .paymentStatus(registration.getPaymentStatus())
                .razorpayOrderId(registration.getRazorpayOrderId())
                .razorpayPaymentId(registration.getRazorpayPaymentId())
                .lotName(registration.getLotName())
                .eventId(event.getId())
                .eventName(event.getName())
                .mark(markRecord.getMark())
                .attendanceStatus(markRecord.getAttendanceStatus())
                .build();
    }

    @Override
    @Transactional
    public StudentRegistrationDto updateAttendance(String organizerEmail, com.example.backend.dto.UpdateAttendanceRequestDto request) {
        String cleanEmail = organizerEmail != null ? organizerEmail.trim().toLowerCase() : "";
        if (cleanEmail.isEmpty()) {
            throw new AccessDeniedException("Authentication required to update attendance.");
        }

        if (request == null) {
            throw new IllegalArgumentException("Attendance request cannot be null.");
        }

        if (request.getStudentRegistrationId() == null) {
            throw new IllegalArgumentException("Student registration ID is required.");
        }

        String rawStatus = request.getAttendanceStatus();
        if (rawStatus == null || rawStatus.trim().isEmpty()) {
            throw new IllegalArgumentException("Attendance status is required.");
        }

        String normalizedStatus;
        if ("Present".equalsIgnoreCase(rawStatus.trim())) {
            normalizedStatus = "Present";
        } else if ("Absent".equalsIgnoreCase(rawStatus.trim())) {
            normalizedStatus = "Absent";
        } else {
            throw new IllegalArgumentException("Invalid attendance status. Allowed values are 'Present' or 'Absent'.");
        }

        if (studentRegistrationRepository == null || eventRepository == null || studentMarkRepository == null) {
            throw new IllegalStateException("Required repositories not configured.");
        }

        // 1. Retrieve student registration
        StudentRegistration registration = studentRegistrationRepository.findById(request.getStudentRegistrationId())
                .orElseThrow(() -> new ResourceNotFoundException("Student registration not found with ID: " + request.getStudentRegistrationId()));

        // 2. Retrieve event
        Event event = null;
        if (request.getEventId() != null) {
            event = eventRepository.findById(request.getEventId()).orElse(null);
        }
        if (event == null && request.getEventName() != null && !request.getEventName().trim().isEmpty()) {
            event = eventRepository.findByNameIgnoreCase(request.getEventName().trim()).orElse(null);
        }
        if (event == null) {
            throw new ResourceNotFoundException("Event not found for attendance update.");
        }

        // 3. Verify student participates in this event
        if (!studentMatchesEvent(registration, event)) {
            throw new IllegalArgumentException("Student is not registered for event: " + event.getName());
        }

        // 4. Permission check — only the organizer assigned to / in-charge of this event can update attendance
        if (!isOrganizerAssignedToEvent(cleanEmail, event)) {
            throw new AccessDeniedException("You are not authorized to update attendance for event: "
                    + event.getName() + ". Only the assigned organizer in-charge of this event can update attendance.");
        }

        // 5. Persist attendance in student_marks table
        StudentMark markRecord = studentMarkRepository
                .findByStudentRegistrationIdAndEventId(registration.getId(), event.getId())
                .orElse(null);

        if (markRecord == null) {
            markRecord = StudentMark.builder()
                    .studentRegistration(registration)
                    .event(event)
                    .attendanceStatus(normalizedStatus)
                    .mark(null)
                    .enteredByOrganizerEmail(cleanEmail)
                    .build();
        } else {
            markRecord.setAttendanceStatus(normalizedStatus);
            markRecord.setEnteredByOrganizerEmail(cleanEmail);
        }

        studentMarkRepository.save(markRecord);

        // 6. Return updated DTO
        return StudentRegistrationDto.builder()
                .id(registration.getId())
                .studentName(registration.getStudentName())
                .rollNumber(registration.getRollNumber())
                .email(registration.getEmail())
                .phone(registration.getPhone())
                .year(registration.getYear())
                .college(registration.getCollege())
                .department(registration.getDepartment())
                .competition(event.getName())
                .teamName(registration.getTeamName())
                .foodType(registration.getFoodType())
                .registrationFee(registration.getRegistrationFee())
                .collegeRegistrationId(registration.getCollegeRegistrationId())
                .registeredAt(registration.getRegisteredAt())
                .paymentStatus(registration.getPaymentStatus())
                .razorpayOrderId(registration.getRazorpayOrderId())
                .razorpayPaymentId(registration.getRazorpayPaymentId())
                .lotName(registration.getLotName())
                .eventId(event.getId())
                .eventName(event.getName())
                .mark(markRecord.getMark())
                .attendanceStatus(markRecord.getAttendanceStatus())
                .build();
    }

    private StudentRegistrationDto mapRegistrationToDto(StudentRegistration reg) {
        return StudentRegistrationDto.builder()
                .id(reg.getId())
                .studentName(reg.getStudentName())
                .rollNumber(reg.getRollNumber())
                .email(reg.getEmail())
                .phone(reg.getPhone())
                .year(reg.getYear())
                .college(reg.getCollege())
                .department(reg.getDepartment())
                .competition(reg.getCompetition())
                .teamName(reg.getTeamName())
                .foodType(reg.getFoodType())
                .registrationFee(reg.getRegistrationFee())
                .collegeRegistrationId(reg.getCollegeRegistrationId())
                .registeredAt(reg.getRegisteredAt())
                .paymentStatus(reg.getPaymentStatus())
                .razorpayOrderId(reg.getRazorpayOrderId())
                .razorpayPaymentId(reg.getRazorpayPaymentId())
                .lotName(reg.getLotName())
                .build();
    }

    /**
     * Helper for natural alphanumeric sorting of LOT names (e.g. Lot 1, Lot 2, Lot 10).
     */
    public static int compareLotNames(String s1, String s2) {
        if (s1 == null && s2 == null) return 0;
        if (s1 == null) return 1;
        if (s2 == null) return -1;

        String str1 = s1.trim();
        String str2 = s2.trim();

        // Match patterns like "Lot 1", "Lot 02", "Team 3", etc.
        Pattern p = Pattern.compile("^(.*?)(?:\\s*#?\\s*)(\\d+)(.*?)$", Pattern.CASE_INSENSITIVE);
        Matcher m1 = p.matcher(str1);
        Matcher m2 = p.matcher(str2);

        if (m1.matches() && m2.matches()) {
            String prefix1 = m1.group(1).trim().toLowerCase();
            String prefix2 = m2.group(1).trim().toLowerCase();
            int prefixCmp = prefix1.compareTo(prefix2);
            if (prefixCmp != 0) {
                return prefixCmp;
            }
            try {
                long num1 = Long.parseLong(m1.group(2));
                long num2 = Long.parseLong(m2.group(2));
                int numCmp = Long.compare(num1, num2);
                if (numCmp != 0) {
                    return numCmp;
                }
                String suffix1 = m1.group(3).trim().toLowerCase();
                String suffix2 = m2.group(3).trim().toLowerCase();
                return suffix1.compareTo(suffix2);
            } catch (NumberFormatException ignored) {
            }
        }
        return str1.compareToIgnoreCase(str2);
    }

    @Override
    @Transactional
    public CompetitionLotGroupDto saveLotMark(String organizerEmail, EnterLotMarkRequestDto request) {
        String cleanEmail = organizerEmail != null ? organizerEmail.trim().toLowerCase() : "";
        if (cleanEmail.isEmpty()) {
            throw new AccessDeniedException("Authentication required to enter marks.");
        }

        if (request == null) {
            throw new IllegalArgumentException("Lot mark request cannot be null.");
        }

        if (request.getLotName() == null || request.getLotName().trim().isEmpty()) {
            throw new IllegalArgumentException("LOT name is required.");
        }

        if (request.getMark() == null) {
            throw new IllegalArgumentException("Mark is required.");
        }

        if (request.getMark() < 0 || request.getMark() > 100) {
            throw new IllegalArgumentException("Mark must be between 0 and 100.");
        }

        if (studentRegistrationRepository == null || eventRepository == null || studentMarkRepository == null) {
            throw new IllegalStateException("Required repositories not configured.");
        }

        String targetLotName = request.getLotName().trim();

        // 1. Resolve event
        Event event = null;
        if (request.getEventId() != null) {
            event = eventRepository.findById(request.getEventId()).orElse(null);
        }
        if (event == null && request.getEventName() != null && !request.getEventName().trim().isEmpty()) {
            event = eventRepository.findByNameIgnoreCase(request.getEventName().trim()).orElse(null);
        }
        if (event == null) {
            throw new ResourceNotFoundException("Event/Competition not found for mark entry.");
        }

        // 2. Permission check — only the organizer assigned to / in-charge of this event can enter/update marks
        if (!isOrganizerAssignedToEvent(cleanEmail, event)) {
            throw new AccessDeniedException("You are not authorized to enter or update marks for event: "
                    + event.getName() + ". Only the assigned organizer in-charge of this event can enter marks.");
        }

        // 3. Find all students belonging to this event with targetLotName
        List<StudentRegistration> allStudents = studentRegistrationRepository.findAll();
        final Event finalEvent = event;
        List<StudentRegistration> lotMembers = allStudents.stream()
                .filter(s -> studentMatchesEvent(s, finalEvent))
                .filter(s -> s.getLotName() != null && s.getLotName().trim().equalsIgnoreCase(targetLotName))
                .collect(Collectors.toList());

        if (lotMembers.isEmpty()) {
            throw new IllegalArgumentException("LOT \"" + targetLotName
                    + "\" does not belong to the selected competition \"" + event.getName()
                    + "\". Only LOTs belonging to the selected competition can be marked.");
        }

        // 4. Update mark for all members of this LOT in this event
        List<StudentRegistrationDto> memberDtos = new ArrayList<>();
        int presentCount = 0;
        int absentCount = 0;
        String collegeName = null;
        String collegeRegId = null;

        for (StudentRegistration reg : lotMembers) {
            if (collegeName == null && reg.getCollege() != null) {
                collegeName = reg.getCollege();
            }
            if (collegeRegId == null && reg.getCollegeRegistrationId() != null) {
                collegeRegId = reg.getCollegeRegistrationId();
            }

            StudentMark markRecord = studentMarkRepository
                    .findByStudentRegistrationIdAndEventId(reg.getId(), finalEvent.getId())
                    .orElse(null);

            String attendanceStatus = "Absent";
            if (markRecord == null) {
                markRecord = StudentMark.builder()
                        .studentRegistration(reg)
                        .event(finalEvent)
                        .attendanceStatus("Absent")
                        .mark(request.getMark())
                        .enteredByOrganizerEmail(cleanEmail)
                        .build();
            } else {
                markRecord.setMark(request.getMark());
                markRecord.setEnteredByOrganizerEmail(cleanEmail);
                if (markRecord.getAttendanceStatus() != null && !markRecord.getAttendanceStatus().trim().isEmpty()) {
                    attendanceStatus = markRecord.getAttendanceStatus();
                }
            }
            studentMarkRepository.save(markRecord);

            if ("Present".equalsIgnoreCase(attendanceStatus)) {
                presentCount++;
            } else {
                absentCount++;
            }

            memberDtos.add(StudentRegistrationDto.builder()
                    .id(reg.getId())
                    .studentName(reg.getStudentName())
                    .rollNumber(reg.getRollNumber())
                    .email(reg.getEmail())
                    .phone(reg.getPhone())
                    .year(reg.getYear())
                    .college(reg.getCollege())
                    .department(reg.getDepartment())
                    .competition(finalEvent.getName())
                    .teamName(reg.getTeamName())
                    .foodType(reg.getFoodType())
                    .registrationFee(reg.getRegistrationFee())
                    .collegeRegistrationId(reg.getCollegeRegistrationId())
                    .registeredAt(reg.getRegisteredAt())
                    .paymentStatus(reg.getPaymentStatus())
                    .razorpayOrderId(reg.getRazorpayOrderId())
                    .razorpayPaymentId(reg.getRazorpayPaymentId())
                    .lotName(reg.getLotName())
                    .eventId(finalEvent.getId())
                    .eventName(finalEvent.getName())
                    .mark(request.getMark())
                    .attendanceStatus(attendanceStatus)
                    .build());
        }

        return CompetitionLotGroupDto.builder()
                .lotName(targetLotName)
                .eventId(finalEvent.getId())
                .eventName(finalEvent.getName())
                .collegeName(collegeName)
                .collegeRegistrationId(collegeRegId)
                .mark(request.getMark())
                .totalMembers(lotMembers.size())
                .presentCount(presentCount)
                .absentCount(absentCount)
                .members(memberDtos)
                .build();
    }

    @Override
    public List<CompetitionLotGroupDto> getCompetitionLotGroups(String organizerEmail, Long eventId, String eventName) {
        if (studentRegistrationRepository == null) {
            return Collections.emptyList();
        }

        String cleanEmail = organizerEmail != null ? organizerEmail.trim().toLowerCase() : "";
        List<Event> myEvents = getOrganizerEvents(cleanEmail);
        if (myEvents.isEmpty()) {
            return Collections.emptyList();
        }

        // 1. Determine target event
        Event targetEvent = null;
        if (eventId != null) {
            targetEvent = myEvents.stream().filter(e -> e.getId().equals(eventId)).findFirst().orElse(null);
            if (targetEvent == null) {
                Event found = eventRepository.findById(eventId).orElse(null);
                if (found != null && isOrganizerAssignedToEvent(cleanEmail, found)) {
                    targetEvent = found;
                }
            }
        } else if (eventName != null && !eventName.trim().isEmpty() && !eventName.equalsIgnoreCase("ALL")) {
            String q = eventName.trim();
            targetEvent = myEvents.stream()
                    .filter(e -> (e.getName() != null && e.getName().equalsIgnoreCase(q))
                            || (e.getCompetitionName() != null && e.getCompetitionName().equalsIgnoreCase(q)))
                    .findFirst()
                    .orElse(null);
        } else {
            targetEvent = myEvents.get(0);
        }

        if (targetEvent == null) {
            return Collections.emptyList();
        }

        final Event finalEvent = targetEvent;

        // 2. Fetch all student registrations matching target event
        List<StudentRegistration> allStudents = studentRegistrationRepository.findAll();
        List<StudentRegistration> eventStudents = allStudents.stream()
                .filter(s -> studentMatchesEvent(s, finalEvent))
                .collect(Collectors.toList());

        if (eventStudents.isEmpty()) {
            return Collections.emptyList();
        }

        // 3. Group by lotName (case-insensitive normalized)
        Map<String, List<StudentRegistration>> lotMap = new LinkedHashMap<>();
        for (StudentRegistration s : eventStudents) {
            String lot = (s.getLotName() != null && !s.getLotName().trim().isEmpty())
                    ? s.getLotName().trim()
                    : "Unassigned LOT";
            lotMap.computeIfAbsent(lot, k -> new ArrayList<>()).add(s);
        }

        // 4. Build CompetitionLotGroupDto for each lot
        List<CompetitionLotGroupDto> groups = new ArrayList<>();

        for (Map.Entry<String, List<StudentRegistration>> entry : lotMap.entrySet()) {
            String lotName = entry.getKey();
            List<StudentRegistration> members = entry.getValue();

            int presentCount = 0;
            int absentCount = 0;
            Double commonMark = null;
            String collegeName = null;
            String collegeRegId = null;
            List<StudentRegistrationDto> memberDtos = new ArrayList<>();

            for (StudentRegistration reg : members) {
                if (collegeName == null && reg.getCollege() != null) {
                    collegeName = reg.getCollege();
                }
                if (collegeRegId == null && reg.getCollegeRegistrationId() != null) {
                    collegeRegId = reg.getCollegeRegistrationId();
                }

                Double markVal = null;
                String attendanceVal = "Absent";
                if (studentMarkRepository != null) {
                    StudentMark sm = studentMarkRepository
                            .findByStudentRegistrationIdAndEventId(reg.getId(), finalEvent.getId())
                            .orElse(null);
                    if (sm != null) {
                        markVal = sm.getMark();
                        if (sm.getAttendanceStatus() != null && !sm.getAttendanceStatus().trim().isEmpty()) {
                            attendanceVal = sm.getAttendanceStatus();
                        }
                    }
                }

                if (commonMark == null && markVal != null) {
                    commonMark = markVal;
                }

                if ("Present".equalsIgnoreCase(attendanceVal)) {
                    presentCount++;
                } else {
                    absentCount++;
                }

                memberDtos.add(StudentRegistrationDto.builder()
                        .id(reg.getId())
                        .studentName(reg.getStudentName())
                        .rollNumber(reg.getRollNumber())
                        .email(reg.getEmail())
                        .phone(reg.getPhone())
                        .year(reg.getYear())
                        .college(reg.getCollege())
                        .department(reg.getDepartment())
                        .competition(finalEvent.getName())
                        .teamName(reg.getTeamName())
                        .foodType(reg.getFoodType())
                        .registrationFee(reg.getRegistrationFee())
                        .collegeRegistrationId(reg.getCollegeRegistrationId())
                        .registeredAt(reg.getRegisteredAt())
                        .paymentStatus(reg.getPaymentStatus())
                        .razorpayOrderId(reg.getRazorpayOrderId())
                        .razorpayPaymentId(reg.getRazorpayPaymentId())
                        .lotName(reg.getLotName())
                        .eventId(finalEvent.getId())
                        .eventName(finalEvent.getName())
                        .mark(markVal)
                        .attendanceStatus(attendanceVal)
                        .build());
            }

            // Ensure member DTOs show the common mark if one was set
            if (commonMark != null) {
                for (StudentRegistrationDto mDto : memberDtos) {
                    mDto.setMark(commonMark);
                }
            }

            groups.add(CompetitionLotGroupDto.builder()
                    .lotName(lotName)
                    .eventId(finalEvent.getId())
                    .eventName(finalEvent.getName())
                    .collegeName(collegeName)
                    .collegeRegistrationId(collegeRegId)
                    .mark(commonMark)
                    .totalMembers(members.size())
                    .presentCount(presentCount)
                    .absentCount(absentCount)
                    .members(memberDtos)
                    .build());
        }

        // 5. Calculate ranks based on LOT mark (Results / Winners calculation)
        List<CompetitionLotGroupDto> lotsWithMarks = groups.stream()
                .filter(g -> g.getMark() != null)
                .sorted((a, b) -> Double.compare(b.getMark(), a.getMark()))
                .collect(Collectors.toList());

        int currentRank = 1;
        for (int i = 0; i < lotsWithMarks.size(); i++) {
            if (i > 0 && Double.compare(lotsWithMarks.get(i).getMark(), lotsWithMarks.get(i - 1).getMark()) != 0) {
                currentRank = i + 1;
            }
            lotsWithMarks.get(i).setRank(currentRank);
        }

        // 6. Sort groups into LOT ORDER naturally
        groups.sort((g1, g2) -> compareLotNames(g1.getLotName(), g2.getLotName()));

        return groups;
    }
}

package com.example.backend.service.impl;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.EventDto;
import com.example.backend.dto.StaffDto;
import com.example.backend.dto.StudentRegistrationDto;
import com.example.backend.entity.Event;
import com.example.backend.entity.Organizer;
import com.example.backend.entity.StaffEventAssignment;
import com.example.backend.entity.StudentRegistration;
import com.example.backend.exception.DuplicateResourceException;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.EventRepository;
import com.example.backend.repository.OrganizerRepository;
import com.example.backend.repository.StaffEventAssignmentRepository;
import com.example.backend.repository.StudentRegistrationRepository;
import com.example.backend.service.EmailService;
import com.example.backend.service.EventService;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class EventServiceImpl implements EventService {

    private final EventRepository eventRepository;
    private final StaffEventAssignmentRepository assignmentRepository;
    private final OrganizerRepository organizerRepository;
    private final StudentRegistrationRepository registrationRepository;
    private final EmailService emailService;
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.example.backend.repository.StudentMarkRepository studentMarkRepository;

    public EventServiceImpl(EventRepository eventRepository,
            StaffEventAssignmentRepository assignmentRepository,
            OrganizerRepository organizerRepository,
            EmailService emailService) {
        this(eventRepository, assignmentRepository, organizerRepository, null, emailService);
    }

    @org.springframework.beans.factory.annotation.Autowired
    public EventServiceImpl(EventRepository eventRepository,
            StaffEventAssignmentRepository assignmentRepository,
            OrganizerRepository organizerRepository,
            StudentRegistrationRepository registrationRepository,
            EmailService emailService) {
        this.eventRepository = eventRepository;
        this.assignmentRepository = assignmentRepository;
        this.organizerRepository = organizerRepository;
        this.registrationRepository = registrationRepository;
        this.emailService = emailService;
    }

    @Override
    public List<EventDto> getAllEvents() {
        return eventRepository.findAll(Sort.by(Sort.Direction.ASC, "name"))
                .stream()
                .map(this::mapToDtoWithStaff)
                .collect(Collectors.toList());
    }

    @Override
    public List<EventDto> getPublishedEvents() {
        return eventRepository.findAll(Sort.by(Sort.Direction.ASC, "name"))
                .stream()
                .filter(this::isEventPublished)
                .map(this::mapToDtoWithStaff)
                .collect(Collectors.toList());
    }

    private boolean isEventPublished(Event event) {
        if (event == null)
            return false;
        if ("INACTIVE".equalsIgnoreCase(event.getStatus()))
            return false;
        boolean hasOrganizer = (event.getOrganizerEmail() != null && !event.getOrganizerEmail().trim().isEmpty())
                || (event.getCreatedByOrganizerId() != null);
        boolean isStatusPublished = "PUBLISHED".equalsIgnoreCase(event.getStatus());
        return hasOrganizer || isStatusPublished;
    }

    @Override
    public EventDto getEventById(Long id) {
        Event event = eventRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Event not found with ID: " + id));
        return mapToDtoWithStaff(event);
    }

    @Override
    @Transactional
    public EventDto createEvent(EventDto dto) {
        if (dto.getName() == null || dto.getName().trim().isEmpty()) {
            throw new IllegalArgumentException("Event Name is required.");
        }

        String cleanName = dto.getName().trim();
        if (eventRepository.existsByName(cleanName)) {
            throw new DuplicateResourceException("An event with this name already exists.");
        }

        if (dto.getCategory() == null || dto.getCategory().trim().isEmpty()) {
            throw new IllegalArgumentException("Event Type is required.");
        }
        String category = dto.getCategory().trim();

        String venue = (dto.getVenue() != null && !dto.getVenue().trim().isEmpty()) ? dto.getVenue().trim() : "TBA";
        String time = (dto.getTime() != null && !dto.getTime().trim().isEmpty()) ? dto.getTime().trim() : "TBA";

        Event event = Event.builder()
                .name(cleanName)
                .description(dto.getDescription() != null ? dto.getDescription().trim() : "")
                .venue(venue)
                .time(time)
                .registrationFee(0.0)
                .category(category)
                .maxParticipants(dto.getMaxParticipants())
                .status("PENDING")
                .build();

        Event saved = eventRepository.save(event);
        return mapToDtoWithStaff(saved);
    }

    @Override
    @Transactional
    public ApiResponse deleteEvent(Long id) {
        Event event = eventRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Event not found with ID: " + id));

        String eventName = event.getName();

        // 1. Find all assignments for this event and notify assigned organizers before
        // deleting
        List<StaffEventAssignment> assignments = assignmentRepository.findByEventId(id);
        java.util.Set<String> notifiedEmails = new java.util.HashSet<>();

        for (StaffEventAssignment assignment : assignments) {
            String emailToSend = null;
            String nameToSend = assignment.getStaff() != null ? assignment.getStaff().getName() : "Organizer";

            if (assignment.getStaff() != null) {
                java.util.Optional<Organizer> orgOpt = organizerRepository.findByStaffId(assignment.getStaff().getId());
                if (orgOpt.isPresent()) {
                    emailToSend = orgOpt.get().getEmail();
                    if (orgOpt.get().getName() != null && !orgOpt.get().getName().trim().isEmpty()) {
                        nameToSend = orgOpt.get().getName();
                    }
                } else if (assignment.getStaff().getEmail() != null
                        && !assignment.getStaff().getEmail().trim().isEmpty()) {
                    emailToSend = assignment.getStaff().getEmail().trim();
                }
            }

            if (emailToSend != null && notifiedEmails.add(emailToSend.toLowerCase())) {
                emailService.sendEventDeletionEmail(
                        emailToSend,
                        nameToSend,
                        eventName);
            }
        }

        // Also notify organizer if recorded directly on the event and not yet notified
        if (event.getOrganizerEmail() != null && !event.getOrganizerEmail().trim().isEmpty()) {
            String orgEmail = event.getOrganizerEmail().trim();
            if (notifiedEmails.add(orgEmail.toLowerCase())) {
                String orgName = (event.getOrganizerName() != null && !event.getOrganizerName().trim().isEmpty())
                        ? event.getOrganizerName()
                        : "Organizer";
                emailService.sendEventDeletionEmail(
                        orgEmail,
                        orgName,
                        eventName);
            }
        }

        // 2. Delete all assignments first to avoid FK constraint violation
        assignmentRepository.deleteAll(assignments);

        // Delete any student marks associated with this event to avoid FK constraint violation
        if (studentMarkRepository != null) {
            List<com.example.backend.entity.StudentMark> marks = studentMarkRepository.findByEventId(id);
            if (marks != null && !marks.isEmpty()) {
                studentMarkRepository.deleteAll(marks);
            }
        }

        // 3. Delete the event
        eventRepository.delete(event);

        return new ApiResponse("Event \"" + eventName + "\" deleted successfully.", true);
    }

    @Override
    public byte[] exportEventsToExcel() {
        List<EventDto> events = getAllEvents();

        try (org.apache.poi.ss.usermodel.Workbook workbook = new org.apache.poi.xssf.usermodel.XSSFWorkbook();
                java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream()) {

            org.apache.poi.ss.usermodel.Sheet sheet = workbook.createSheet("Events");

            org.apache.poi.ss.usermodel.Row headerRow = sheet.createRow(0);
            String[] headers = { "ID", "Name", "Max Students / College", "Time", "Venue", "Rules" };

            for (int i = 0; i < headers.length; i++) {
                org.apache.poi.ss.usermodel.Cell cell = headerRow.createCell(i);
                cell.setCellValue(headers[i]);
            }

            int rowIdx = 1;
            for (EventDto event : events) {
                org.apache.poi.ss.usermodel.Row row = sheet.createRow(rowIdx++);
                row.createCell(0).setCellValue(event.getId());
                row.createCell(1).setCellValue(event.getName() != null ? event.getName() : "");
                row.createCell(2).setCellValue(event.getMaxParticipants() != null ? event.getMaxParticipants() : 0);
                row.createCell(3).setCellValue(event.getTime() != null ? event.getTime() : "");
                row.createCell(4).setCellValue(event.getVenue() != null ? event.getVenue() : "");
                row.createCell(5).setCellValue(event.getRules() != null ? event.getRules() : "");
            }

            workbook.write(out);
            return out.toByteArray();
        } catch (java.io.IOException e) {
            throw new RuntimeException("Failed to export events to Excel", e);
        }
    }

    @Override
    public List<StudentRegistrationDto> getRegistrationsForEvent(Long id) {
        Event event = eventRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Event not found with ID: " + id));

        List<StudentRegistration> list = new ArrayList<>(
                registrationRepository.findByCompetitionIgnoreCase(event.getName()));
        if (event.getCompetitionName() != null && !event.getCompetitionName().trim().isEmpty()
                && !event.getCompetitionName().equalsIgnoreCase(event.getName())) {
            List<StudentRegistration> extra = registrationRepository
                    .findByCompetitionIgnoreCase(event.getCompetitionName());
            for (StudentRegistration r : extra) {
                if (list.stream().noneMatch(existing -> existing.getId().equals(r.getId()))) {
                    list.add(r);
                }
            }
        }

        return list.stream().map(reg -> StudentRegistrationDto.builder()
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
                .build()).collect(Collectors.toList());
    }

    private EventDto mapToDtoWithStaff(Event event) {
        List<StaffEventAssignment> assignments = assignmentRepository.findByEventId(event.getId());
        List<StaffDto> staffDtos = assignments.stream()
                .map(a -> StaffDto.builder()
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
            organizingStaff = staffDtos.stream().map(StaffDto::getName).collect(Collectors.joining(", "));
        }

        long registeredCount = 0;
        if (registrationRepository != null) {
            if (event.getName() != null && !event.getName().trim().isEmpty()) {
                registeredCount += registrationRepository.countByCompetitionIgnoreCase(event.getName().trim());
            }
            if (event.getCompetitionName() != null && !event.getCompetitionName().trim().isEmpty()
                    && !event.getCompetitionName().equalsIgnoreCase(event.getName())) {
                registeredCount += registrationRepository.countByCompetitionIgnoreCase(event.getCompetitionName().trim());
            }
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
                .registeredCount((int) registeredCount)
                .createdAt(event.getCreatedAt())
                .build();
    }
}

package com.example.backend.service.impl;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.AssignStaffRequest;
import com.example.backend.dto.StaffAssignmentDto;
import com.example.backend.entity.Event;
import com.example.backend.entity.Staff;
import com.example.backend.entity.StaffEventAssignment;
import com.example.backend.exception.DuplicateResourceException;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.EventRepository;
import com.example.backend.repository.StaffEventAssignmentRepository;
import com.example.backend.repository.StaffRepository;
import com.example.backend.service.EmailService;
import com.example.backend.service.StaffAssignmentService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class StaffAssignmentServiceImpl implements StaffAssignmentService {

    private static final Logger log = LoggerFactory.getLogger(StaffAssignmentServiceImpl.class);

    private final StaffRepository staffRepository;
    private final EventRepository eventRepository;
    private final StaffEventAssignmentRepository assignmentRepository;
    private final EmailService emailService;

    public StaffAssignmentServiceImpl(StaffRepository staffRepository,
                                     EventRepository eventRepository,
                                     StaffEventAssignmentRepository assignmentRepository,
                                     EmailService emailService) {
        this.staffRepository = staffRepository;
        this.eventRepository = eventRepository;
        this.assignmentRepository = assignmentRepository;
        this.emailService = emailService;
    }

    @Override
    @Transactional
    public StaffAssignmentDto assignStaff(AssignStaffRequest request) {
        Staff staff = staffRepository.findById(request.getStaffId())
                .orElseThrow(() -> new ResourceNotFoundException("Staff member not found with ID: " + request.getStaffId()));

        Event event = eventRepository.findById(request.getEventId())
                .orElseThrow(() -> new ResourceNotFoundException("Event not found with ID: " + request.getEventId()));

        // Check if already assigned
        if (assignmentRepository.existsByStaffIdAndEventId(staff.getId(), event.getId())) {
            throw new DuplicateResourceException("This staff member is already assigned to " + event.getName() + ".");
        }

        StaffEventAssignment assignment = StaffEventAssignment.builder()
                .staff(staff)
                .event(event)
                .role(request.getRole() != null ? request.getRole().trim() : "Event Coordinator")
                .build();

        StaffEventAssignment saved = assignmentRepository.save(assignment);

        // Mark staff as assigned so they can register as Organizer
        if (!staff.isAssigned()) {
            staff.setAssigned(true);
            staffRepository.save(staff);
        }

        // Send email notification to the staff member's registered email address
        boolean emailSent = emailService.sendStaffAssignmentEmail(
                staff.getEmail(),
                staff.getName(),
                event.getName(),
                event.getVenue(),
                event.getEventDate(),
                event.getDescription()
        );

        log.info("Assigned {} to event {}. Notification email sent: {}", staff.getName(), event.getName(), emailSent);

        StaffAssignmentDto dto = mapToDto(saved);
        dto.setEmailSent(emailSent);
        return dto;
    }

    @Override
    public List<StaffAssignmentDto> getAllAssignments() {
        return assignmentRepository.findAll(Sort.by(Sort.Direction.DESC, "assignedAt"))
                .stream()
                .distinct()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    @Override
    public List<StaffAssignmentDto> getAssignmentsByEventId(Long eventId) {
        return assignmentRepository.findByEventId(eventId)
                .stream()
                .distinct()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public ApiResponse removeAssignment(Long assignmentId) {
        StaffEventAssignment assignment = assignmentRepository.findById(assignmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Assignment not found with ID: " + assignmentId));

        assignmentRepository.delete(assignment);
        return new ApiResponse("Staff assignment removed successfully", true);
    }

    private StaffAssignmentDto mapToDto(StaffEventAssignment assignment) {
        return StaffAssignmentDto.builder()
                .id(assignment.getId())
                .staffId(assignment.getStaff().getId())
                .staffName(assignment.getStaff().getName())
                .staffEmail(assignment.getStaff().getEmail())
                .staffPhone(assignment.getStaff().getPhone())
                .eventId(assignment.getEvent().getId())
                .eventName(assignment.getEvent().getName())
                .eventVenue(assignment.getEvent().getVenue())
                .eventTime(assignment.getEvent().getTime())
                .eventDate(assignment.getEvent().getEventDate())
                .role(assignment.getRole())
                .assignedAt(assignment.getAssignedAt())
                .emailSent(true)
                .build();
    }
}

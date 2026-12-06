package com.example.backend.service.impl;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.StaffDto;
import com.example.backend.dto.StaffRequest;
import com.example.backend.entity.Staff;
import com.example.backend.entity.StaffEventAssignment;
import com.example.backend.exception.DuplicateResourceException;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.OrganizerRepository;
import com.example.backend.repository.StaffEventAssignmentRepository;
import com.example.backend.repository.StaffRepository;
import com.example.backend.service.StaffService;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class StaffServiceImpl implements StaffService {

    private final StaffRepository staffRepository;
    private final StaffEventAssignmentRepository assignmentRepository;
    private final OrganizerRepository organizerRepository;

    public StaffServiceImpl(StaffRepository staffRepository,
                            StaffEventAssignmentRepository assignmentRepository,
                            OrganizerRepository organizerRepository) {
        this.staffRepository = staffRepository;
        this.assignmentRepository = assignmentRepository;
        this.organizerRepository = organizerRepository;
    }

    @Override
    @Transactional
    public StaffDto addStaff(StaffRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();
        String normalizedPhone = request.getPhone().trim();

        // 1. Check unique email
        if (staffRepository.existsByEmail(normalizedEmail)) {
            throw new DuplicateResourceException("Email already exists.");
        }

        // 2. Validate phone number format (exactly 10 digits)
        if (!normalizedPhone.matches("^[0-9]{10}$")) {
            throw new IllegalArgumentException("Enter a valid 10-digit phone number.");
        }

        // 3. Check unique phone number
        if (staffRepository.existsByPhone(normalizedPhone)) {
            throw new DuplicateResourceException("Phone number already exists.");
        }

        Staff staff = Staff.builder()
                .name(request.getName().trim())
                .email(normalizedEmail)
                .phone(normalizedPhone)
                .department(request.getDepartment() != null ? request.getDepartment().trim() : "Faculty Coordinator")
                .build();

        Staff savedStaff = staffRepository.save(staff);
        return mapToDto(savedStaff);
    }

    @Override
    public List<StaffDto> getAllStaff() {
        return staffRepository.findAll(Sort.by(Sort.Direction.ASC, "name"))
                .stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    @Override
    public StaffDto getStaffById(Long id) {
        Staff staff = staffRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Staff member not found with ID: " + id));
        return mapToDto(staff);
    }

    @Override
    @Transactional
    public ApiResponse deleteStaff(Long id) {
        Staff staff = staffRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Staff member not found with ID: " + id));

        // DELETE RULE:
        // If a staff member has an actual record in staff_event_assignments:
        // -> prevent deletion and show a clear message that the staff member is assigned to an event.
        List<StaffEventAssignment> assignments = assignmentRepository.findByStaffId(id);
        if (assignments != null && !assignments.isEmpty()) {
            int count = assignments.size();
            throw new DuplicateResourceException("This staff member is assigned to " + count + " event(s) and cannot be deleted.");
        }

        // If unassigned, clean up any associated organizer login account to satisfy foreign key constraints
        if (organizerRepository != null) {
            organizerRepository.findByStaffId(id).ifPresent(organizerRepository::delete);
            if (staff.getEmail() != null) {
                organizerRepository.findByEmailIgnoreCase(staff.getEmail()).ifPresent(organizerRepository::delete);
            }
        }

        staffRepository.delete(staff);
        return new ApiResponse("Staff member deleted successfully", true);
    }

    private StaffDto mapToDto(Staff staff) {
        return StaffDto.builder()
                .id(staff.getId())
                .name(staff.getName())
                .email(staff.getEmail())
                .phone(staff.getPhone())
                .department(staff.getDepartment())
                .createdAt(staff.getCreatedAt())
                .build();
    }
}

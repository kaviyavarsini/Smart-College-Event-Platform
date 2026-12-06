package com.example.backend.service.impl;

import com.example.backend.dto.DashboardStatsDto;
import com.example.backend.dto.StaffAssignmentDto;
import com.example.backend.dto.StudentRegistrationDto;
import com.example.backend.entity.StaffEventAssignment;
import com.example.backend.entity.StudentRegistration;
import com.example.backend.repository.EventRepository;
import com.example.backend.repository.StaffEventAssignmentRepository;
import com.example.backend.repository.StudentRegistrationRepository;
import com.example.backend.service.DashboardService;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class DashboardServiceImpl implements DashboardService {

    private final EventRepository eventRepository;
    private final StudentRegistrationRepository registrationRepository;
    private final StaffEventAssignmentRepository assignmentRepository;

    public DashboardServiceImpl(EventRepository eventRepository,
                                StudentRegistrationRepository registrationRepository,
                                StaffEventAssignmentRepository assignmentRepository) {
        this.eventRepository = eventRepository;
        this.registrationRepository = registrationRepository;
        this.assignmentRepository = assignmentRepository;
    }

    @Override
    public DashboardStatsDto getDashboardStats() {
        long totalEvents = eventRepository.count();
        long totalStudents = registrationRepository.countDistinctStudents();
        long totalColleges = registrationRepository.countDistinctColleges();
        Double totalRevenue = (double) (totalStudents * 200L);
        long vegCount = registrationRepository.countDistinctVegStudents();
        long nonVegCount = registrationRepository.countDistinctNonVegStudents();

        // Top 5 recent registrations
        List<StudentRegistration> recentRegs = registrationRepository.findAll(
                PageRequest.of(0, 5, Sort.by(Sort.Direction.DESC, "registeredAt"))
        ).getContent();

        List<StudentRegistrationDto> recentRegDtos = recentRegs.stream()
                .map(r -> StudentRegistrationDto.builder()
                        .id(r.getId())
                        .studentName(r.getStudentName())
                        .rollNumber(r.getRollNumber())
                        .email(r.getEmail())
                        .phone(r.getPhone())
                        .year(r.getYear())
                        .college(r.getCollege())
                        .department(r.getDepartment())
                        .competition(r.getCompetition())
                        .teamName(r.getTeamName())
                        .foodType(r.getFoodType())
                        .registrationFee(r.getRegistrationFee())
                        .collegeRegistrationId(r.getCollegeRegistrationId())
                        .registeredAt(r.getRegisteredAt())
                        .paymentStatus(r.getPaymentStatus())
                        .razorpayOrderId(r.getRazorpayOrderId())
                        .razorpayPaymentId(r.getRazorpayPaymentId())
                        .lotName(r.getLotName())
                        .build())
                .collect(Collectors.toList());

        // Top 5 recent staff assignments
        List<StaffEventAssignment> recentAssignments = assignmentRepository.findAll(
                PageRequest.of(0, 5, Sort.by(Sort.Direction.DESC, "assignedAt"))
        ).getContent();

        List<StaffAssignmentDto> recentAssignmentDtos = recentAssignments.stream()
                .map(a -> StaffAssignmentDto.builder()
                        .id(a.getId())
                        .staffId(a.getStaff() != null ? a.getStaff().getId() : null)
                        .staffName(a.getStaff() != null ? a.getStaff().getName() : "N/A")
                        .staffEmail(a.getStaff() != null ? a.getStaff().getEmail() : "N/A")
                        .staffPhone(a.getStaff() != null ? a.getStaff().getPhone() : "")
                        .eventId(a.getEvent() != null ? a.getEvent().getId() : null)
                        .eventName(a.getEvent() != null ? a.getEvent().getName() : "N/A")
                        .eventVenue(a.getEvent() != null ? a.getEvent().getVenue() : "TBA")
                        .eventDate(a.getEvent() != null ? a.getEvent().getEventDate() : null)
                        .role(a.getRole())
                        .assignedAt(a.getAssignedAt())
                        .emailSent(true)
                        .build())
                .collect(Collectors.toList());

        return DashboardStatsDto.builder()
                .totalEvents(totalEvents)
                .totalStudents(totalStudents)
                .totalColleges(totalColleges)
                .totalRevenue(totalRevenue != null ? totalRevenue : 0.0)
                .vegCount(vegCount)
                .nonVegCount(nonVegCount)
                .recentRegistrations(recentRegDtos)
                .recentAssignments(recentAssignmentDtos)
                .build();
    }
}

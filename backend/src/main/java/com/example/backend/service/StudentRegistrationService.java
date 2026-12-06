package com.example.backend.service;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.StudentRegistrationDto;

import java.util.List;

public interface StudentRegistrationService {
    List<StudentRegistrationDto> getAllRegistrations(String search, String eventName);
    StudentRegistrationDto getRegistrationById(Long id);
    byte[] exportRegistrationsToExcel(String search, String eventName);
    StudentRegistrationDto createRegistration(StudentRegistrationDto dto);
    List<StudentRegistrationDto> createBatchRegistrations(List<StudentRegistrationDto> dtos);
    List<StudentRegistrationDto> updateEventAssignments(List<StudentRegistrationDto> dtos);
    List<StudentRegistrationDto> getRegistrationsByCollegeRegistrationId(String collegeRegistrationId);
    ApiResponse checkEmailAvailability(String email, String collegeRegistrationId);
    ApiResponse checkCollegeAvailability(String college, String collegeRegistrationId);
    List<String> getAllCollegeRegistrationIds();
    List<StudentRegistrationDto> getLatestCollegeRegistration();
    ApiResponse updateLeaderEmail(String collegeRegistrationId, String oldEmail, String newEmail);
    ApiResponse updateStudentEmail(String collegeRegistrationId, String oldEmail, String newEmail);
}


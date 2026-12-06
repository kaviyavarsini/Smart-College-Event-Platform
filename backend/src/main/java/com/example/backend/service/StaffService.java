package com.example.backend.service;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.StaffDto;
import com.example.backend.dto.StaffRequest;

import java.util.List;

public interface StaffService {
    StaffDto addStaff(StaffRequest request);
    List<StaffDto> getAllStaff();
    StaffDto getStaffById(Long id);
    ApiResponse deleteStaff(Long id);
}

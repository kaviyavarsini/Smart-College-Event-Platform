package com.example.backend.controller;

import com.example.backend.dto.StudentRegistrationDto;
import com.example.backend.service.StudentRegistrationService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/registrations")
public class StudentRegistrationController {

    private final StudentRegistrationService registrationService;
    private com.example.backend.service.AttendanceService attendanceService;

    public StudentRegistrationController(StudentRegistrationService registrationService) {
        this.registrationService = registrationService;
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setAttendanceService(com.example.backend.service.AttendanceService attendanceService) {
        this.attendanceService = attendanceService;
    }

    @GetMapping
    public ResponseEntity<List<StudentRegistrationDto>> getRegistrations(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String eventName) {
        List<StudentRegistrationDto> list = registrationService.getAllRegistrations(search, eventName);
        return ResponseEntity.ok(list);
    }

    @GetMapping("/{id}")
    public ResponseEntity<StudentRegistrationDto> getRegistrationById(@PathVariable Long id) {
        StudentRegistrationDto dto = registrationService.getRegistrationById(id);
        return ResponseEntity.ok(dto);
    }

    @GetMapping("/export")
    public ResponseEntity<byte[]> exportRegistrations(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String eventName) {
        byte[] excelData = registrationService.exportRegistrationsToExcel(search, eventName);

        return ResponseEntity.ok()
                .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=registrations.xlsx")
                .header(org.springframework.http.HttpHeaders.CONTENT_TYPE, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
                .body(excelData);
    }

    /**
     * Admin endpoint to email distinct QR code pass for a specific participant's registration.
     */
    @PostMapping("/{id}/send-qr")
    public ResponseEntity<java.util.Map<String, Object>> sendQrCodeForRegistration(@PathVariable Long id) {
        if (attendanceService == null) {
            return ResponseEntity.status(503).body(java.util.Map.of("success", false, "message", "AttendanceService unavailable"));
        }
        int count = attendanceService.sendQrCodeEmailForRegistration(id);
        return ResponseEntity.ok(java.util.Map.of(
                "success", true,
                "message", "Successfully sent QR pass for registration ID " + id,
                "sentCount", count
        ));
    }

    /**
     * Admin endpoint to email distinct QR code passes for all participants in a college delegation.
     */
    @PostMapping("/delegation/{collegeRegistrationId}/send-qr")
    public ResponseEntity<java.util.Map<String, Object>> sendQrCodesForDelegation(@PathVariable String collegeRegistrationId) {
        if (attendanceService == null) {
            return ResponseEntity.status(503).body(java.util.Map.of("success", false, "message", "AttendanceService unavailable"));
        }
        int count = attendanceService.sendQrCodeEmailsForCollege(collegeRegistrationId);
        return ResponseEntity.ok(java.util.Map.of(
                "success", true,
                "message", "Successfully sent " + count + " distinct competition QR passes for college delegation " + collegeRegistrationId,
                "sentCount", count
        ));
    }
}

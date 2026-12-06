package com.example.backend.controller;

import com.example.backend.service.AttendanceService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/public/attendance")
public class PublicAttendanceController {

    private final AttendanceService attendanceService;

    public PublicAttendanceController(AttendanceService attendanceService) {
        this.attendanceService = attendanceService;
    }

    /**
     * Public endpoint to render or download a participant's QR code image.
     */
    @GetMapping(value = "/qr/{token}", produces = MediaType.IMAGE_PNG_VALUE)
    public ResponseEntity<byte[]> getQrCodeImage(
            @PathVariable String token,
            @RequestParam(defaultValue = "350") int size) {
        byte[] imageBytes = attendanceService.getQrCodeImageByToken(token, size);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"qr-" + token + ".png\"")
                .contentType(MediaType.IMAGE_PNG)
                .body(imageBytes);
    }

    /**
     * Sends distinct QR code passes for each competition to all participants of a college delegation.
     */
    @PostMapping("/send-qr/delegation/{collegeRegistrationId}")
    public ResponseEntity<java.util.Map<String, Object>> sendQrCodesForDelegation(
            @PathVariable String collegeRegistrationId) {
        int count = attendanceService.sendQrCodeEmailsForCollege(collegeRegistrationId);
        return ResponseEntity.ok(java.util.Map.of(
                "success", true,
                "message", "Successfully dispatched " + count + " distinct competition QR passes via email.",
                "sentCount", count
        ));
    }

    /**
     * Sends distinct QR code pass for a specific student registration record.
     */
    @PostMapping("/send-qr/registration/{registrationId}")
    public ResponseEntity<java.util.Map<String, Object>> sendQrCodeForRegistration(
            @PathVariable Long registrationId) {
        int count = attendanceService.sendQrCodeEmailForRegistration(registrationId);
        return ResponseEntity.ok(java.util.Map.of(
                "success", true,
                "message", "Successfully dispatched QR pass for registration ID " + registrationId + ".",
                "sentCount", count
        ));
    }

    /**
     * Sends distinct QR code passes for all competitions registered under a student's email.
     */
    @PostMapping("/send-qr/student")
    public ResponseEntity<java.util.Map<String, Object>> sendQrCodesForStudent(
            @RequestParam String email) {
        int count = attendanceService.sendQrCodeEmailsForStudent(email);
        return ResponseEntity.ok(java.util.Map.of(
                "success", true,
                "message", "Successfully dispatched " + count + " distinct competition QR passes to " + email + ".",
                "sentCount", count
        ));
    }
}

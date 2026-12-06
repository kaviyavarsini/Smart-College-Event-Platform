package com.example.backend.service;

import com.example.backend.entity.Event;
import com.example.backend.entity.StudentRegistration;
import com.example.backend.service.impl.CertificateServiceImpl;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.io.IOException;

import static org.junit.jupiter.api.Assertions.*;

class CertificateServiceTest {

    private CertificateService certificateService;

    @BeforeEach
    void setUp() {
        certificateService = new CertificateServiceImpl();
    }

    @Test
    @DisplayName("Should generate valid non-empty PDF participation certificate with student & event details")
    void shouldGenerateValidParticipationCertificatePdf() throws IOException {
        StudentRegistration student = StudentRegistration.builder()
                .id(42L)
                .studentName("Kaviya Varsini")
                .college("Ayya Nadar Janaki Ammal College")
                .department("Computer Science")
                .collegeRegistrationId("CR-2026-9999")
                .email("kaviya@test.com")
                .build();

        Event event = Event.builder()
                .id(10L)
                .name("CodeSprint National Hackathon")
                .eventDate("October 15, 2026")
                .venue("UG Computer Science Lab")
                .build();

        byte[] pdfBytes = certificateService.generateParticipationCertificatePdf(
                student, event, "October 15, 2026"
        );

        assertNotNull(pdfBytes, "PDF bytes should not be null");
        assertTrue(pdfBytes.length > 1000, "PDF bytes should be non-trivial (size: " + pdfBytes.length + ")");

        // Verify PDF structure with Apache PDFBox Loader & PDFTextStripper
        try (PDDocument doc = Loader.loadPDF(pdfBytes)) {
            assertEquals(1, doc.getNumberOfPages(), "Certificate should be exactly 1 page");
            PDFTextStripper stripper = new PDFTextStripper();
            String text = stripper.getText(doc);

            assertTrue(text.contains("CERTIFICATE OF PARTICIPATION"), "PDF must contain Certificate title");
            assertTrue(text.contains("KAVIYA VARSINI"), "PDF must contain student name");
            assertTrue(text.contains("CodeSprint National Hackathon"), "PDF must contain competition name");
            assertTrue(text.contains("Ayya Nadar Janaki Ammal College"), "PDF must contain college name");
            assertTrue(text.contains("TECHNOVA 2K26"), "PDF must contain symposium title");
            assertTrue(text.contains("October 15, 2026"), "PDF must contain event date");
            assertTrue(text.contains("ATTENDANCE CONFIRMED"), "PDF must contain attendance confirmation");
        }
    }

    @Test
    @DisplayName("Should generate unique certificate verification ID")
    void shouldGenerateUniqueCertificateId() {
        StudentRegistration student = StudentRegistration.builder()
                .id(15L)
                .collegeRegistrationId("CR-2026-12345")
                .build();

        Event event = Event.builder()
                .id(3L)
                .build();

        String certId = certificateService.generateCertificateId(student, event);
        assertEquals("TN26-PART-2026-12345-EV3", certId);
    }
}

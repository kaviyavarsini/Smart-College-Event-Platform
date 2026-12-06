package com.example.backend.service.impl;

import com.example.backend.dto.IntercollegiateEventDto;
import com.example.backend.entity.Event;
import com.example.backend.entity.StudentRegistration;
import com.example.backend.service.CertificateService;
import com.example.backend.service.IntercollegiateEventService;
import lombok.extern.slf4j.Slf4j;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDFont;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.format.DateTimeFormatter;

@Slf4j
@Service
public class CertificateServiceImpl implements CertificateService {

    private static final float PAGE_WIDTH = 842.0f;
    private static final float PAGE_HEIGHT = 595.0f;
    private static final String DEFAULT_SYMPOSIUM_NAME = "TECHNOVA 2K26";
    private static final String DEFAULT_SYMPOSIUM_SUBTITLE = "National Level Inter-Collegiate Technical Symposium";

    private final IntercollegiateEventService intercollegiateEventService;

    public CertificateServiceImpl() {
        this.intercollegiateEventService = null;
    }

    @Autowired
    public CertificateServiceImpl(IntercollegiateEventService intercollegiateEventService) {
        this.intercollegiateEventService = intercollegiateEventService;
    }

    private IntercollegiateEventDto getActiveEventSettings() {
        if (intercollegiateEventService != null) {
            try {
                return intercollegiateEventService.getEventSettings();
            } catch (Exception e) {
                log.warn("[CERTIFICATE] Failed to fetch dynamic event settings, using default: {}", e.getMessage());
            }
        }
        return null;
    }

    @Override
    public String generateCertificateId(StudentRegistration student, Event event) {
        long regId = student != null && student.getId() != null ? student.getId() : 0L;
        long eventId = event != null && event.getId() != null ? event.getId() : 0L;
        String regCode = student != null && student.getCollegeRegistrationId() != null
                ? student.getCollegeRegistrationId().replace("CR-", "")
                : String.valueOf(regId);
        return String.format("TN26-PART-%s-EV%d", regCode, eventId);
    }

    @Override
    public byte[] generateParticipationCertificatePdf(StudentRegistration student, Event event, String eventDate) {
        try (PDDocument document = new PDDocument()) {
            // Landscape A4 Page
            PDPage page = new PDPage(new PDRectangle(PAGE_WIDTH, PAGE_HEIGHT));
            document.addPage(page);

            PDType1Font fontBold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
            PDType1Font fontRegular = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            PDType1Font fontItalic = new PDType1Font(Standard14Fonts.FontName.HELVETICA_OBLIQUE);
            PDType1Font fontTimesBold = new PDType1Font(Standard14Fonts.FontName.TIMES_BOLD);
            PDType1Font fontTimesItalic = new PDType1Font(Standard14Fonts.FontName.TIMES_ITALIC);

            String studentName = sanitize(student != null ? student.getStudentName() : "Valued Participant");
            String collegeName = sanitize(student != null && student.getCollege() != null ? student.getCollege() : "Participating Institution");
            String department = sanitize(student != null && student.getDepartment() != null ? student.getDepartment() : "");
            String eventName = sanitize(event != null ? event.getName() : "Technical Event");
            String certId = generateCertificateId(student, event);

            IntercollegiateEventDto activeSettings = getActiveEventSettings();
            String symposiumTitle = sanitize(activeSettings != null && activeSettings.getEventName() != null && !activeSettings.getEventName().isBlank()
                    ? activeSettings.getEventName().trim()
                    : DEFAULT_SYMPOSIUM_NAME);
            String symposiumSubtitle = sanitize(activeSettings != null && activeSettings.getDescription() != null && !activeSettings.getDescription().isBlank()
                    ? activeSettings.getDescription().trim()
                    : DEFAULT_SYMPOSIUM_SUBTITLE);

            String formattedDate = eventDate != null && !eventDate.trim().isEmpty()
                    ? sanitize(eventDate)
                    : (event != null && event.getEventDate() != null && !event.getEventDate().trim().isEmpty()
                        ? sanitize(event.getEventDate().trim())
                        : "October 15, 2026");

            try (PDPageContentStream cs = new PDPageContentStream(document, page)) {
                // 1. Draw Luxurious Borders & Corner Accents
                drawCertificateBackground(cs);

                // 2. College & Institution Header
                float y = 535.0f;
                drawCenteredText(cs, fontBold, 15, "AYYA NADAR JANAKI AMMAL COLLEGE (AUTONOMOUS)", y, 15, 35, 75);
                y -= 16;
                drawCenteredText(cs, fontRegular, 8.5f, "Re-accredited (4th Cycle) with 'A+' Grade by NAAC | College of Excellence by UGC", y, 75, 85, 99);
                y -= 13;
                drawCenteredText(cs, fontRegular, 8.5f, "Sivakasi, Tamil Nadu - 626124, India", y, 75, 85, 99);

                // Gold Accent Line
                y -= 12;
                cs.setStrokingColor(197 / 255f, 155 / 255f, 39 / 255f);
                cs.setLineWidth(1.5f);
                cs.moveTo(220, y);
                cs.lineTo(622, y);
                cs.stroke();

                // 3. Symposium Title
                y -= 26;
                drawCenteredText(cs, fontBold, 22, symposiumTitle, y, 29, 78, 216);
                y -= 14;
                drawCenteredText(cs, fontItalic, 10, symposiumSubtitle, y, 100, 116, 139);

                // 4. Main Certificate Title
                y -= 32;
                drawCenteredText(cs, fontTimesBold, 24, "CERTIFICATE OF PARTICIPATION", y, 180, 83, 9);

                // Thin gold underline for certificate title
                y -= 6;
                cs.setStrokingColor(217 / 255f, 119 / 255f, 6 / 255f);
                cs.setLineWidth(1.0f);
                cs.moveTo(270, y);
                cs.lineTo(572, y);
                cs.stroke();

                // 5. Presentation Statement
                y -= 24;
                drawCenteredText(cs, fontTimesItalic, 12, "This certificate is proudly presented to", y, 75, 85, 99);

                // 6. Student Name (Hero Element)
                y -= 26;
                String displayStudentName = studentName.toUpperCase();
                drawCenteredText(cs, fontBold, 20, displayStudentName, y, 15, 23, 42);

                // Student name decorative underline
                float nameWidth = getStringWidth(fontBold, 20, displayStudentName);
                float nameUnderlineStart = (PAGE_WIDTH - nameWidth) / 2.0f;
                y -= 5;
                cs.setStrokingColor(197 / 255f, 155 / 255f, 39 / 255f);
                cs.setLineWidth(1.5f);
                cs.moveTo(nameUnderlineStart - 10, y);
                cs.lineTo(nameUnderlineStart + nameWidth + 10, y);
                cs.stroke();

                // 7. Institution & Department
                y -= 22;
                String instLine = department.isEmpty()
                        ? "of " + collegeName
                        : "of " + department + ", " + collegeName;
                drawCenteredText(cs, fontRegular, 11.5f, instLine, y, 51, 65, 85);

                // 8. Participation Details & Competition
                y -= 19;
                drawCenteredText(cs, fontRegular, 11.5f, "for their active and commendable participation in the competition", y, 51, 65, 85);

                y -= 22;
                drawCenteredText(cs, fontBold, 16, "\"" + eventName + "\"", y, 29, 78, 216);

                y -= 18;
                String eventVenueLine = String.format("held during %s on %s at ANJAC, Sivakasi.", symposiumTitle, formattedDate);
                drawCenteredText(cs, fontRegular, 10.5f, eventVenueLine, y, 75, 85, 99);

                y -= 15;
                drawCenteredText(cs, fontItalic, 9.5f, "Their enthusiasm, sportsmanship, and technical spirit are highly appreciated.", y, 100, 116, 139);

                // 9. Signatures and Verified Seal Section
                float sigY = 105.0f;

                // Left: Faculty Coordinator
                cs.setStrokingColor(75 / 255f, 85 / 255f, 99 / 255f);
                cs.setLineWidth(1.0f);
                cs.moveTo(110, sigY + 28);
                cs.lineTo(260, sigY + 28);
                cs.stroke();

                drawCenteredTextWithin(cs, fontBold, 11, "Staff Coordinator", 110, 260, sigY + 14, 30, 41, 59);
                drawCenteredTextWithin(cs, fontRegular, 8.5f, symposiumTitle + " Organizing Committee", 110, 260, sigY + 2, 100, 116, 139);
                drawCenteredTextWithin(cs, fontRegular, 8.0f, "Ayya Nadar Janaki Ammal College", 110, 260, sigY - 10, 100, 116, 139);

                // Center: Verified Attendance Seal Box
                float sealLeft = 345.0f;
                float sealRight = 497.0f;
                float sealTop = sigY + 34;
                float sealBottom = sigY - 14;

                cs.setStrokingColor(197 / 255f, 155 / 255f, 39 / 255f);
                cs.setLineWidth(1.2f);
                cs.addRect(sealLeft, sealBottom, sealRight - sealLeft, sealTop - sealBottom);
                cs.stroke();

                drawCenteredTextWithin(cs, fontBold, 8.5f, "OFFICIAL VERIFIED", sealLeft, sealRight, sigY + 20, 180, 83, 9);
                drawCenteredTextWithin(cs, fontBold, 9.5f, "ATTENDANCE CONFIRMED", sealLeft, sealRight, sigY + 9, 29, 78, 216);
                drawCenteredTextWithin(cs, fontRegular, 7.5f, "Smart College Event Platform", sealLeft, sealRight, sigY - 1, 75, 85, 99);
                drawCenteredTextWithin(cs, fontRegular, 7.0f, "Secured & Digitally Issued", sealLeft, sealRight, sigY - 10, 100, 116, 139);

                // Right: Principal & Convener
                cs.setStrokingColor(75 / 255f, 85 / 255f, 99 / 255f);
                cs.setLineWidth(1.0f);
                cs.moveTo(582, sigY + 28);
                cs.lineTo(732, sigY + 28);
                cs.stroke();

                drawCenteredTextWithin(cs, fontBold, 11, "Dr. Principal & Convener", 582, 732, sigY + 14, 30, 41, 59);
                drawCenteredTextWithin(cs, fontRegular, 8.5f, "Head of the Institution", 582, 732, sigY + 2, 100, 116, 139);
                drawCenteredTextWithin(cs, fontRegular, 8.0f, "Ayya Nadar Janaki Ammal College", 582, 732, sigY - 10, 100, 116, 139);

                // 10. Bottom Footer Verification Bar
                float footY = 46.0f;
                String certFooter = String.format("Certificate ID: %s  |  ANJAC %s Participation Record  |  Verified Attendance", certId, symposiumTitle);
                drawCenteredText(cs, fontRegular, 7.5f, certFooter, footY, 148, 163, 184);
            }

            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            document.save(baos);
            byte[] bytes = baos.toByteArray();
            log.info("[CERTIFICATE] Generated participation certificate PDF for student '{}' in event '{}' (size: {} bytes, ID: {})",
                    studentName, eventName, bytes.length, certId);
            return bytes;
        } catch (IOException e) {
            log.error("[CERTIFICATE] Failed to generate participation certificate PDF: {}", e.getMessage(), e);
            throw new RuntimeException("Error generating certificate PDF: " + e.getMessage(), e);
        }
    }

    /**
     * Draws double borders and corner frame elements.
     */
    private void drawCertificateBackground(PDPageContentStream cs) throws IOException {
        // Outer Elegant Gold Border
        cs.setStrokingColor(197 / 255f, 155 / 255f, 39 / 255f);
        cs.setLineWidth(4.0f);
        cs.addRect(24, 24, PAGE_WIDTH - 48, PAGE_HEIGHT - 48);
        cs.stroke();

        // Inner Navy Border
        cs.setStrokingColor(30 / 255f, 58 / 255f, 138 / 255f);
        cs.setLineWidth(1.5f);
        cs.addRect(32, 32, PAGE_WIDTH - 64, PAGE_HEIGHT - 64);
        cs.stroke();

        // Thin Hairline Border
        cs.setStrokingColor(226 / 255f, 232 / 255f, 240 / 255f);
        cs.setLineWidth(0.5f);
        cs.addRect(36, 36, PAGE_WIDTH - 72, PAGE_HEIGHT - 72);
        cs.stroke();

        // Four Corner Decorative Corner Accents
        drawCornerAccent(cs, 36, PAGE_HEIGHT - 36, true, true);
        drawCornerAccent(cs, PAGE_WIDTH - 36, PAGE_HEIGHT - 36, false, true);
        drawCornerAccent(cs, 36, 36, true, false);
        drawCornerAccent(cs, PAGE_WIDTH - 36, 36, false, false);
    }

    private void drawCornerAccent(PDPageContentStream cs, float x, float y, boolean left, boolean top) throws IOException {
        float size = 18.0f;
        float dx = left ? size : -size;
        float dy = top ? -size : size;

        cs.setStrokingColor(197 / 255f, 155 / 255f, 39 / 255f);
        cs.setLineWidth(2.0f);

        cs.moveTo(x, y + dy);
        cs.lineTo(x, y);
        cs.lineTo(x + dx, y);
        cs.stroke();
    }

    private void drawCenteredText(PDPageContentStream cs, PDFont font, float fontSize, String text,
                                  float y, int r, int g, int b) throws IOException {
        if (text == null || text.trim().isEmpty()) return;
        float textWidth = getStringWidth(font, fontSize, text);
        float x = (PAGE_WIDTH - textWidth) / 2.0f;

        cs.setNonStrokingColor(r / 255f, g / 255f, b / 255f);
        cs.beginText();
        cs.setFont(font, fontSize);
        cs.newLineAtOffset(x, y);
        cs.showText(text);
        cs.endText();
    }

    private void drawCenteredTextWithin(PDPageContentStream cs, PDFont font, float fontSize, String text,
                                        float startX, float endX, float y, int r, int g, int b) throws IOException {
        if (text == null || text.trim().isEmpty()) return;
        float textWidth = getStringWidth(font, fontSize, text);
        float x = startX + ((endX - startX) - textWidth) / 2.0f;

        cs.setNonStrokingColor(r / 255f, g / 255f, b / 255f);
        cs.beginText();
        cs.setFont(font, fontSize);
        cs.newLineAtOffset(x, y);
        cs.showText(text);
        cs.endText();
    }

    private float getStringWidth(PDFont font, float fontSize, String text) throws IOException {
        if (text == null || text.isEmpty()) return 0.0f;
        return font.getStringWidth(text) / 1000.0f * fontSize;
    }

    /**
     * Sanitizes strings for Standard 14 Helvetica font encoding.
     */
    private String sanitize(String input) {
        if (input == null) return "";
        return input.replaceAll("[^\\x20-\\x7E]", " ").trim();
    }
}

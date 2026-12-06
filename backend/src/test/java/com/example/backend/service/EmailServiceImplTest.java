package com.example.backend.service;

import com.example.backend.dto.IntercollegiateEventDto;
import com.example.backend.service.impl.EmailServiceImpl;
import jakarta.mail.BodyPart;
import jakarta.mail.Multipart;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.Test;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class EmailServiceImplTest {

    private String extractHtmlBody(Object content) throws Exception {
        if (content instanceof String s) {
            return s;
        }
        if (content instanceof Multipart multipart) {
            for (int i = 0; i < multipart.getCount(); i++) {
                BodyPart part = multipart.getBodyPart(i);
                String html = extractHtmlBody(part.getContent());
                if (html != null && html.contains("<html")) {
                    return html;
                }
            }
        }
        return null;
    }

    @Test
    void registrationConfirmationEmail_usesDynamicEventNameFromIntercollegiateEventService() throws Exception {
        List<MimeMessage> sentMessages = new ArrayList<>();
        JavaMailSenderImpl mailSender = new JavaMailSenderImpl() {
            @Override
            public void send(MimeMessage mimeMessage) throws MailException {
                sentMessages.add(mimeMessage);
            }
        };

        IntercollegiateEventService eventService = new IntercollegiateEventService() {
            @Override
            public IntercollegiateEventDto getEventSettings() {
                return IntercollegiateEventDto.builder()
                        .id(1L)
                        .eventName("STRATA 2k26")
                        .description("National Level Technical Symposium")
                        .build();
            }

            @Override
            public IntercollegiateEventDto updateEventSettings(IntercollegiateEventDto dto) {
                return dto;
            }
        };

        EmailServiceImpl emailService = new EmailServiceImpl(mailSender, eventService);
        ReflectionTestUtils.setField(emailService, "senderEmail", "eventmanagement2k26@gmail.com");

        List<EmailService.EventDetails> events = List.of(
                new EmailService.EventDetails(
                        "Code Debugging",
                        "CS Lab 1",
                        "10:00 AM",
                        "TOKEN-123",
                        null
                )
        );

        boolean result = emailService.sendRegistrationConfirmationEmail(
                "student@college.edu",
                "Arun Kumar",
                "LOT-05",
                events
        );

        assertTrue(result, "Email sending should succeed");
        assertEquals(1, sentMessages.size(), "Exactly one email should be sent");

        MimeMessage sent = sentMessages.get(0);
        InternetAddress from = (InternetAddress) sent.getFrom()[0];
        assertTrue(from.getPersonal().contains("STRATA 2k26"), "From display name should contain dynamic event name");
        assertTrue(sent.getSubject().contains("STRATA 2k26"), "Subject should contain dynamic event name");
        assertFalse(sent.getSubject().contains("TECHNOVA 2K26"), "Subject must not contain outdated event name");

        String html = extractHtmlBody(sent.getContent());
        assertNotNull(html, "HTML body should be present");
        assertTrue(html.contains("<title>STRATA 2k26 Registration Confirmation</title>"));
        assertTrue(html.contains("Welcome to STRATA 2k26"));
        assertTrue(html.contains("Your registration for <strong style=\"color:#38bdf8;\">STRATA 2k26</strong>"));
        assertTrue(html.contains("© 2026 STRATA 2k26"));
        assertTrue(html.contains("Arun Kumar"));
        assertTrue(html.contains("LOT-05"));
        assertTrue(html.contains("Code Debugging"));
        assertFalse(html.contains("TECHNOVA 2K26"), "HTML body must not contain hardcoded TECHNOVA 2K26");
    }

    @Test
    void registrationConfirmationEmail_updatesAutomaticallyWhenAdminChangesEventName() throws Exception {
        List<MimeMessage> sentMessages = new ArrayList<>();
        JavaMailSenderImpl mailSender = new JavaMailSenderImpl() {
            @Override
            public void send(MimeMessage mimeMessage) throws MailException {
                sentMessages.add(mimeMessage);
            }
        };

        final String[] currentEventName = {"TEST EVENT 2027"};
        IntercollegiateEventService eventService = new IntercollegiateEventService() {
            @Override
            public IntercollegiateEventDto getEventSettings() {
                return IntercollegiateEventDto.builder()
                        .id(1L)
                        .eventName(currentEventName[0])
                        .description("Annual Technical Symposium")
                        .build();
            }

            @Override
            public IntercollegiateEventDto updateEventSettings(IntercollegiateEventDto dto) {
                currentEventName[0] = dto.getEventName();
                return dto;
            }
        };

        EmailServiceImpl emailService = new EmailServiceImpl(mailSender, eventService);
        ReflectionTestUtils.setField(emailService, "senderEmail", "eventmanagement2k26@gmail.com");

        List<EmailService.EventDetails> events = List.of(
                new EmailService.EventDetails("Web Design", "Lab 2", "11:00 AM", "TOK-1", null)
        );

        assertTrue(emailService.sendRegistrationConfirmationEmail("a@college.edu", "Student A", "LOT-01", events));
        String htmlTest = extractHtmlBody(sentMessages.get(0).getContent());
        assertTrue(sentMessages.get(0).getSubject().contains("TEST EVENT 2027"));
        assertTrue(htmlTest.contains("TEST EVENT 2027"));

        // Restore original name STRATA 2k26
        eventService.updateEventSettings(IntercollegiateEventDto.builder().eventName("STRATA 2k26").build());
        assertTrue(emailService.sendRegistrationConfirmationEmail("b@college.edu", "Student B", "LOT-02", events));
        String htmlRestored = extractHtmlBody(sentMessages.get(1).getContent());
        assertTrue(sentMessages.get(1).getSubject().contains("STRATA 2k26"));
        assertTrue(htmlRestored.contains("STRATA 2k26"));
        assertFalse(htmlRestored.contains("TEST EVENT 2027"));
    }
}

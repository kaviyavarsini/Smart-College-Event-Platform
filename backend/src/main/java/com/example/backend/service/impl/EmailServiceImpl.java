package com.example.backend.service.impl;

import com.example.backend.dto.IntercollegiateEventDto;
import com.example.backend.service.EmailService;
import com.example.backend.service.IntercollegiateEventService;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class EmailServiceImpl implements EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailServiceImpl.class);
    private static final String DEFAULT_EVENT_NAME = "TECHNOVA 2K26";
    private static final String DEFAULT_EVENT_DESCRIPTION = "National Level Technical Symposium";

    private final JavaMailSender mailSender;
    private final IntercollegiateEventService intercollegiateEventService;

    @Value("${spring.mail.username:eventmanagement2k26@gmail.com}")
    private String senderEmail;

    public EmailServiceImpl(JavaMailSender mailSender) {
        this(mailSender, null);
    }

    @Autowired
    public EmailServiceImpl(JavaMailSender mailSender, IntercollegiateEventService intercollegiateEventService) {
        this.mailSender = mailSender;
        this.intercollegiateEventService = intercollegiateEventService;
    }

    private IntercollegiateEventDto getActiveEventSettings() {
        if (intercollegiateEventService != null) {
            try {
                return intercollegiateEventService.getEventSettings();
            } catch (Exception e) {
                log.warn("Failed to fetch active intercollegiate event settings, using defaults: {}", e.getMessage());
            }
        }
        return null;
    }

    private String getActiveEventName(IntercollegiateEventDto settings) {
        if (settings != null && settings.getEventName() != null && !settings.getEventName().isBlank()) {
            return settings.getEventName().trim();
        }
        return DEFAULT_EVENT_NAME;
    }

    private String getActiveEventDescription(IntercollegiateEventDto settings) {
        if (settings != null && settings.getDescription() != null && !settings.getDescription().isBlank()) {
            return settings.getDescription().trim();
        }
        return DEFAULT_EVENT_DESCRIPTION;
    }

    @Override
    public boolean sendOtpEmail(String toEmail, String otp) {
        log.info("Preparing Password Reset OTP email for: {}", toEmail);
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

            helper.setFrom(senderEmail, "Smart College Event Platform");
            helper.setTo(toEmail);
            helper.setSubject("Password Reset OTP - Smart College Event Platform");

            String htmlContent = """
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <style>
                        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #0f172a; color: #f8fafc; margin: 0; padding: 20px; }
                        .container { max-width: 550px; margin: 0 auto; background: #1e293b; border-radius: 12px; padding: 30px; border: 1px solid #334155; }
                        .header { text-align: center; margin-bottom: 25px; }
                        .title { color: #818cf8; font-size: 22px; font-weight: 700; margin: 0; }
                        .subtitle { color: #94a3b8; font-size: 14px; margin-top: 5px; }
                        .otp-box { background: #0f172a; border: 2px dashed #6366f1; border-radius: 10px; padding: 20px; text-align: center; margin: 25px 0; }
                        .otp-code { font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #38bdf8; font-family: monospace; }
                        .expiry-text { color: #f43f5e; font-size: 13px; margin-top: 10px; }
                        .footer { text-align: center; color: #64748b; font-size: 12px; margin-top: 25px; border-top: 1px solid #334155; padding-top: 15px; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header">
                            <h1 class="title">Smart College Event Platform</h1>
                            <p class="subtitle">Password Reset Verification Request</p>
                        </div>
                        <p>Hello,</p>
                        <p>You have requested a one-time password (OTP) to reset your account password. Please use the verification code below:</p>
                        <div class="otp-box">
                            <div class="otp-code">%s</div>
                            <div class="expiry-text">⚠️ This OTP is valid for 5 minutes only.</div>
                        </div>
                        <p style="color: #94a3b8; font-size: 13px;">If you did not request a password reset, please ignore this email or contact the system administrator immediately.</p>
                        <div class="footer">
                            &copy; 2026 Smart College Event Platform. All rights reserved.
                        </div>
                    </div>
                </body>
                </html>
                """.formatted(otp);

            helper.setText(htmlContent, true);
            mailSender.send(message);
            log.info("Password Reset OTP email successfully sent to {}", toEmail);
            return true;
        } catch (Exception e) {
            log.error("Failed to send Password Reset OTP email to {}: {}. OTP Code is: {}", toEmail, e.getMessage(), otp);
            return false;
        }
    }

    @Override
    public boolean sendLoginOtpEmail(String toEmail, String otp) {
        log.info("Preparing Login OTP email for: {}", toEmail);
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

            helper.setFrom(senderEmail, "Smart College Event Platform");
            helper.setTo(toEmail);
            helper.setSubject("Login OTP Verification - Smart College Event Platform");

            String htmlContent = """
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <style>
                        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #0f172a; color: #f8fafc; margin: 0; padding: 20px; }
                        .container { max-width: 550px; margin: 0 auto; background: #1e293b; border-radius: 12px; padding: 30px; border: 1px solid #334155; }
                        .header { text-align: center; margin-bottom: 25px; }
                        .title { color: #818cf8; font-size: 22px; font-weight: 700; margin: 0; }
                        .subtitle { color: #10b981; font-size: 14px; margin-top: 5px; font-weight: 600; }
                        .otp-box { background: #0f172a; border: 2px dashed #10b981; border-radius: 10px; padding: 20px; text-align: center; margin: 25px 0; }
                        .otp-code { font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #34d399; font-family: monospace; }
                        .expiry-text { color: #f43f5e; font-size: 13px; margin-top: 10px; }
                        .footer { text-align: center; color: #64748b; font-size: 12px; margin-top: 25px; border-top: 1px solid #334155; padding-top: 15px; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header">
                            <h1 class="title">Smart College Event Platform</h1>
                            <p class="subtitle">Login OTP Verification</p>
                        </div>
                        <p>Hello,</p>
                        <p>A login attempt was made to your account. Please use the one-time password (OTP) below to confirm your login:</p>
                        <div class="otp-box">
                            <div class="otp-code">%s</div>
                            <div class="expiry-text">⚠️ This OTP is valid for 5 minutes only.</div>
                        </div>
                        <p style="color: #94a3b8; font-size: 13px;">If you did not attempt to log in, please ignore this email and ensure your account password is secure.</p>
                        <div class="footer">
                            &copy; 2026 Smart College Event Platform. All rights reserved.
                        </div>
                    </div>
                </body>
                </html>
                """.formatted(otp);

            helper.setText(htmlContent, true);
            mailSender.send(message);
            log.info("Login OTP email successfully sent to {}", toEmail);
            return true;
        } catch (Exception e) {
            log.error("Failed to send Login OTP email to {}: {}. OTP Code is: {}", toEmail, e.getMessage(), otp);
            return false;
        }
    }

    @Override
    public boolean sendStaffAssignmentEmail(String toEmail, String staffName, String eventName, String venue, String eventDate, String description) {
        log.info("Preparing Staff Assignment email for: {} ({})", staffName, toEmail);
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

            helper.setFrom(senderEmail, "Smart College Event Platform");
            helper.setTo(toEmail);
            helper.setSubject("Event Organizer Assignment: " + eventName);

            String safeVenue = venue != null ? venue : "Main Campus Venue";
            String safeDate = eventDate != null ? eventDate : "TBA";
            String safeDesc = description != null ? description : "Intercollegiate Event Management";

            String htmlContent = """
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <style>
                        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #0f172a; color: #f8fafc; margin: 0; padding: 20px; }
                        .container { max-width: 600px; margin: 0 auto; background: #1e293b; border-radius: 12px; padding: 30px; border: 1px solid #334155; }
                        .header { text-align: center; margin-bottom: 25px; }
                        .title { color: #818cf8; font-size: 22px; font-weight: 700; margin: 0; }
                        .badge { display: inline-block; background: rgba(16, 185, 129, 0.2); color: #34d399; border: 1px solid #059669; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 600; margin-top: 10px; }
                        .details-card { background: #0f172a; border-radius: 10px; padding: 20px; margin: 20px 0; border-left: 4px solid #6366f1; }
                        .detail-row { display: flex; justify-content: space-between; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 1px solid #1e293b; font-size: 14px; }
                        .detail-label { color: #94a3b8; font-weight: 500; }
                        .detail-value { color: #f8fafc; font-weight: 600; }
                        .footer { text-align: center; color: #64748b; font-size: 12px; margin-top: 25px; border-top: 1px solid #334155; padding-top: 15px; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header">
                            <h1 class="title">Smart College Event Platform</h1>
                            <div class="badge">Official Staff Assignment</div>
                        </div>
                        <p>Dear <strong>%s</strong>,</p>
                        <p>You have been assigned as an organizer / staff coordinator for the upcoming event:</p>
                        
                        <div class="details-card">
                            <div style="font-size: 18px; font-weight: 700; color: #38bdf8; margin-bottom: 15px;">%s</div>
                            <div class="detail-row">
                                <span class="detail-label">📍 Venue:</span>
                                <span class="detail-value">%s</span>
                            </div>
                            <div class="detail-row">
                                <span class="detail-label">📅 Date & Time:</span>
                                <span class="detail-value">%s</span>
                            </div>
                            <div style="margin-top: 10px; color: #cbd5e1; font-size: 13px; line-height: 1.5;">
                                <strong>Description:</strong> %s
                            </div>
                        </div>

                        <p style="color: #94a3b8; font-size: 13px;">Please coordinate with the admin committee and prepare the event arrangements accordingly.</p>
                        
                        <div class="footer">
                            &copy; 2026 Smart College Event Platform &bull; Administration Desk
                        </div>
                    </div>
                </body>
                </html>
                """.formatted(staffName, eventName, safeVenue, safeDate, safeDesc);

            helper.setText(htmlContent, true);
            mailSender.send(message);
            log.info("Staff Assignment email successfully sent to {}", toEmail);
            return true;
        } catch (Exception e) {
            log.error("Failed to send Staff Assignment email to {}: {}", toEmail, e.getMessage());
            return false;
        }
    }

    @Override
    public boolean sendEventDeletionEmail(String toEmail, String organizerName, String eventName) {
        log.info("Preparing Event Deletion email for organizer: {} ({})", organizerName, toEmail);
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

            helper.setFrom(senderEmail, "Smart College Event Platform");
            helper.setTo(toEmail);
            helper.setSubject("Event Deleted: " + eventName);

            String htmlContent = """
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <style>
                        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #0f172a; color: #f8fafc; margin: 0; padding: 20px; }
                        .container { max-width: 580px; margin: 0 auto; background: #1e293b; border-radius: 12px; padding: 30px; border: 1px solid #334155; }
                        .header { text-align: center; margin-bottom: 25px; }
                        .title { color: #818cf8; font-size: 22px; font-weight: 700; margin: 0; }
                        .badge { display: inline-block; background: rgba(239, 68, 68, 0.2); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.4); padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 600; margin-top: 10px; }
                        .alert-card { background: #0f172a; border-radius: 10px; padding: 20px; margin: 20px 0; border-left: 4px solid #ef4444; }
                        .event-name { font-size: 17px; font-weight: 700; color: #f87171; margin-bottom: 10px; }
                        .message-text { color: #cbd5e1; font-size: 14px; line-height: 1.6; }
                        .footer { text-align: center; color: #64748b; font-size: 12px; margin-top: 25px; border-top: 1px solid #334155; padding-top: 15px; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header">
                            <h1 class="title">Smart College Event Platform</h1>
                            <div class="badge">Event Deletion Notice</div>
                        </div>
                        <p>Dear <strong>%s</strong>,</p>
                        <div class="alert-card">
                            <div class="event-name">🗑️ %s</div>
                            <div class="message-text">
                                Your assigned event <strong>'%s'</strong> has been deleted by the Admin.
                                <br><br>
                                If you believe this was done in error, please contact your system administrator.
                            </div>
                        </div>
                        <p style="color: #94a3b8; font-size: 13px;">
                            Please disregard any previous assignment emails related to this event.
                        </p>
                        <div class="footer">
                            &copy; 2026 Smart College Event Platform &bull; Administration Desk
                        </div>
                    </div>
                </body>
                </html>
                """.formatted(organizerName, eventName, eventName);

            helper.setText(htmlContent, true);
            mailSender.send(message);
            log.info("Event Deletion email successfully sent to {}", toEmail);
            return true;
        } catch (Exception e) {
            log.error("Failed to send Event Deletion email to {}: {}", toEmail, e.getMessage());
            return false;
        }
    }

    @Override
    public boolean sendRegistrationConfirmationEmail(String toEmail, String studentName,
                                                     String lotName, List<EmailService.EventDetails> events) {
        log.info("[EMAIL-FLOW] EmailService.sendRegistrationConfirmationEmail called for: {} ({})", studentName, toEmail);
        try {
            IntercollegiateEventDto eventSettings = getActiveEventSettings();
            String activeEventName = getActiveEventName(eventSettings);
            String activeEventDescription = getActiveEventDescription(eventSettings);
            String safeEventName = escapeHtml(activeEventName);
            String safeEventDescription = escapeHtml(activeEventDescription);

            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

            helper.setFrom(senderEmail, activeEventName + " – ANJAC College");
            helper.setTo(toEmail);
            String emailSubject = activeEventName + " – Registration Confirmed | " + studentName;
            if (events != null && events.size() == 1 && events.get(0).eventName() != null && !events.get(0).eventName().isBlank()) {
                emailSubject = activeEventName + " – " + events.get(0).eventName() + " Pass Confirmed | " + studentName;
            }
            helper.setSubject(emailSubject);

            // Build event rows HTML & QR Passes section
            StringBuilder eventRows = new StringBuilder();
            StringBuilder qrPassesSection = new StringBuilder();
            List<org.springframework.core.io.ByteArrayResource> qrResources = new java.util.ArrayList<>();
            List<String> qrContentIds = new java.util.ArrayList<>();

            if (events != null && !events.isEmpty()) {
                int qrIndex = 0;
                for (EmailService.EventDetails ev : events) {
                    String evName = (ev.eventName() != null && !ev.eventName().isBlank()) ? ev.eventName() : "–";
                    String evVenue = (ev.venue() != null && !ev.venue().isBlank()) ? ev.venue() : "To Be Announced";
                    String evTime = (ev.time() != null && !ev.time().isBlank()) ? ev.time() : "To Be Announced";
                    eventRows.append(String.format("""
                        <tr>
                            <td style="padding:10px 14px;border-bottom:1px solid #1e3a5f;color:#e2e8f0;font-weight:600;">%s</td>
                            <td style="padding:10px 14px;border-bottom:1px solid #1e3a5f;color:#93c5fd;">%s</td>
                            <td style="padding:10px 14px;border-bottom:1px solid #1e3a5f;color:#6ee7b7;">%s</td>
                        </tr>
                        """, evName, evVenue, evTime));

                    if (ev.qrImageBytes() != null && ev.qrImageBytes().length > 0 && ev.token() != null) {
                        String cid = "qr_pass_" + qrIndex;
                        qrContentIds.add(cid);
                        qrResources.add(new org.springframework.core.io.ByteArrayResource(ev.qrImageBytes()));

                        qrPassesSection.append(String.format("""
                            <div style="background:linear-gradient(135deg,#0a1628,#0f2744);border:1px solid #2563eb;border-radius:12px;padding:18px;margin-bottom:16px;text-align:center;">
                                <div style="display:inline-block;padding:3px 10px;background:#1e3a8a;border-radius:12px;color:#93c5fd;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;">
                                    Official Event Pass
                                </div>
                                <h3 style="margin:4px 0 2px;color:#ffffff;font-size:17px;font-weight:700;">%s</h3>
                                <p style="margin:0 0 12px;color:#94a3b8;font-size:12px;">📍 %s &bull; 🕐 %s</p>
                                <div style="background:#ffffff;display:inline-block;padding:8px;border-radius:12px;box-shadow:0 4px 15px rgba(0,0,0,0.4);">
                                    <img src="cid:%s" alt="QR Attendance Pass" width="160" height="160" style="display:block;border:none;" />
                                </div>
                                <div style="margin-top:10px;">
                                    <span style="font-family:monospace;font-size:11px;background:#030712;color:#38bdf8;padding:4px 10px;border-radius:6px;border:1px solid #1e3a5f;letter-spacing:1px;">
                                        TOKEN: %s
                                    </span>
                                </div>
                                <p style="margin:8px 0 0;color:#64748b;font-size:11px;">
                                    Scan with Organizer Camera at event entry for instant attendance
                                </p>
                            </div>
                            """, evName, evVenue, evTime, cid, ev.token()));
                        qrIndex++;
                    }
                }
            } else {
                eventRows.append("""
                    <tr>
                        <td colspan="3" style="padding:10px 14px;color:#94a3b8;text-align:center;">
                            Event assignments will be updated shortly.
                        </td>
                    </tr>
                    """);
            }

            String qrSectionHtml = "";
            if (qrPassesSection.length() > 0) {
                qrSectionHtml = """
                    <div style="margin-top:24px;">
                        <p style="color:#e2e8f0;font-size:14px;font-weight:700;margin:0 0 8px;text-transform:uppercase;letter-spacing:1px;">
                            🎟️ Event Attendance QR Passes
                        </p>
                        <p style="color:#94a3b8;font-size:13px;margin:0 0 16px;">
                            Please present each QR code below at its respective competition entrance for automated attendance verification:
                        </p>
                        """ + qrPassesSection.toString() + "</div>";
            }

            String safeLot = (lotName != null && !lotName.isBlank()) ? lotName : "To Be Assigned";

            String template = """
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>{{EVENT_NAME}} Registration Confirmation</title>
                </head>
                <body style="margin:0;padding:0;background-color:#030712;font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;">
                    <div style="max-width:640px;margin:0 auto;padding:20px;">

                        <!-- College Header Banner -->
                        <div style="background:linear-gradient(135deg,#0f172a 0%,#1e3a5f 50%,#0f172a 100%);
                                    border-radius:16px 16px 0 0;padding:30px 30px 20px;text-align:center;
                                    border:1px solid #1e40af;border-bottom:none;">
                            <p style="margin:0 0 4px;color:#93c5fd;font-size:13px;letter-spacing:2px;text-transform:uppercase;">
                                Department of Computer Science
                            </p>
                            <h1 style="margin:0;color:#f8fafc;font-size:26px;font-weight:800;letter-spacing:1px;">
                                ANJAC COLLEGE, SIVAKASI
                            </h1>
                            <div style="margin:16px auto 0;width:60px;height:3px;
                                        background:linear-gradient(90deg,#3b82f6,#06b6d4,#3b82f6);
                                        border-radius:2px;"></div>
                            <p style="margin:12px 0 0;color:#38bdf8;font-size:22px;font-weight:700;
                                      letter-spacing:3px;text-transform:uppercase;">
                                {{EVENT_NAME}}
                            </p>
                            <p style="margin:4px 0 0;color:#94a3b8;font-size:13px;">
                                {{EVENT_DESCRIPTION}}
                            </p>
                        </div>

                        <!-- Main Content -->
                        <div style="background:#0f172a;border:1px solid #1e40af;border-top:none;
                                    border-bottom:none;padding:28px 30px;">

                            <!-- Welcome Badge -->
                            <div style="background:rgba(16,185,129,0.1);border:1px solid #059669;
                                        border-radius:8px;padding:14px 18px;margin-bottom:22px;
                                        display:flex;align-items:center;gap:10px;">
                                <span style="font-size:22px;">🎉</span>
                                <div>
                                    <p style="margin:0;color:#34d399;font-size:15px;font-weight:700;">
                                        Registration Successfully Confirmed!
                                    </p>
                                    <p style="margin:4px 0 0;color:#94a3b8;font-size:13px;">
                                        Welcome to {{EVENT_NAME}} — we're excited to have you!
                                    </p>
                                </div>
                            </div>

                            <p style="color:#cbd5e1;font-size:15px;margin:0 0 6px;">Dear <strong style="color:#f1f5f9;">{{STUDENT_NAME}}</strong>,</p>
                            <p style="color:#94a3b8;font-size:14px;line-height:1.7;margin:0 0 24px;">
                                Your registration for <strong style="color:#38bdf8;">{{EVENT_NAME}}</strong>,
                                the {{EVENT_DESCRIPTION}} organized by the
                                <strong style="color:#93c5fd;">Department of Computer Science, ANJAC College, Sivakasi</strong>,
                                has been confirmed following the successful completion of your payment.
                            </p>

                            <!-- Lot Assignment Card -->
                            <div style="background:linear-gradient(135deg,#1e1b4b,#172554);
                                        border:1px solid #4338ca;border-radius:12px;padding:18px 22px;
                                        margin-bottom:24px;text-align:center;">
                                <p style="margin:0 0 6px;color:#a5b4fc;font-size:12px;letter-spacing:2px;
                                          text-transform:uppercase;font-weight:600;">Your Assigned Lot</p>
                                <p style="margin:0;color:#818cf8;font-size:28px;font-weight:800;
                                          letter-spacing:2px;">{{LOT_NAME}}</p>
                                <p style="margin:6px 0 0;color:#64748b;font-size:12px;">
                                    Please note your lot number for on-campus navigation
                                </p>
                            </div>

                            <!-- Events Table -->
                            <p style="color:#e2e8f0;font-size:14px;font-weight:700;margin:0 0 10px;
                                      text-transform:uppercase;letter-spacing:1px;">
                                📋 Your Registered Events
                            </p>
                            <div style="border-radius:10px;overflow:hidden;border:1px solid #1e3a5f;">
                                <table width="100%" cellpadding="0" cellspacing="0"
                                       style="border-collapse:collapse;font-size:13px;">
                                    <thead>
                                        <tr style="background:linear-gradient(90deg,#1e3a5f,#1e40af);">
                                            <th style="padding:11px 14px;text-align:left;color:#bfdbfe;
                                                       font-weight:700;letter-spacing:0.5px;">Event Name</th>
                                            <th style="padding:11px 14px;text-align:left;color:#bfdbfe;
                                                       font-weight:700;letter-spacing:0.5px;">📍 Venue</th>
                                            <th style="padding:11px 14px;text-align:left;color:#bfdbfe;
                                                       font-weight:700;letter-spacing:0.5px;">🕐 Time</th>
                                        </tr>
                                    </thead>
                                    <tbody style="background:#0a1628;">
                                        {{EVENT_ROWS}}
                                    </tbody>
                                </table>
                            </div>

                            <!-- QR Passes Section -->
                            {{QR_PASSES_SECTION}}

                            <!-- Place & Date Info -->
                            <div style="margin-top:22px;background:#0a1628;border-radius:10px;
                                        padding:16px 20px;border-left:4px solid #3b82f6;">
                                <p style="margin:0 0 8px;color:#93c5fd;font-size:13px;font-weight:700;
                                          text-transform:uppercase;letter-spacing:1px;">📍 Venue Details</p>
                                <p style="margin:0;color:#cbd5e1;font-size:14px;line-height:1.6;">
                                    <strong>ANJAC College (Ayya Nadar Janaki Ammal College)</strong><br>
                                    Sivakasi – 626 124, Tamil Nadu, India
                                </p>
                            </div>

                        </div>

                        <!-- Footer -->
                        <div style="background:linear-gradient(135deg,#0f172a,#1e3a5f 50%,#0f172a);
                                    border-radius:0 0 16px 16px;border:1px solid #1e40af;border-top:none;
                                    padding:20px 30px;text-align:center;">
                            <p style="margin:0 0 8px;color:#64748b;font-size:12px;">
                                This is an automatically generated confirmation email. Please do not reply.
                            </p>
                            <p style="margin:0;color:#475569;font-size:11px;">
                                © 2026 {{EVENT_NAME}} &bull; Department of Computer Science &bull; ANJAC College, Sivakasi
                            </p>
                        </div>

                    </div>
                </body>
                </html>
                """;

            String htmlContent = template
                    .replace("{{EVENT_NAME}}", safeEventName)
                    .replace("{{EVENT_DESCRIPTION}}", safeEventDescription)
                    .replace("{{STUDENT_NAME}}", (studentName != null && !studentName.isBlank()) ? studentName : "Participant")
                    .replace("{{LOT_NAME}}", safeLot)
                    .replace("{{EVENT_ROWS}}", eventRows.toString())
                    .replace("{{QR_PASSES_SECTION}}", qrSectionHtml);

            helper.setText(htmlContent, true);

            // Attach inline QR images
            for (int i = 0; i < qrContentIds.size(); i++) {
                helper.addInline(qrContentIds.get(i), qrResources.get(i), "image/png");
            }

            mailSender.send(message);
            log.info("[EMAIL-FLOW] JavaMailSender successfully sent confirmation email with {} QR pass(es) to {} ({})",
                    qrContentIds.size(), studentName, toEmail);
            return true;
        } catch (Exception e) {
            log.error("[EMAIL-FLOW] JavaMailSender failed to send confirmation email to {} ({}): {}", studentName, toEmail, e.getMessage(), e);
            return false;
        }
    }

    @Override
    public boolean sendWinnerCongratulationsEmail(String toEmail, String studentName,
                                                  String competitionName, String prizeTitle,
                                                  Integer rank, String lotName, String collegeName) {
        log.info("[WINNER-EMAIL] Sending winner congratulations email to {} ({}) for competition '{}' - Prize: '{}'",
                studentName, toEmail, competitionName, prizeTitle);
        try {
            IntercollegiateEventDto eventSettings = getActiveEventSettings();
            String activeEventName = getActiveEventName(eventSettings);
            String activeEventDescription = getActiveEventDescription(eventSettings);
            String safeEventName = escapeHtml(activeEventName);
            String safeEventDescription = escapeHtml(activeEventDescription);

            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

            helper.setFrom(senderEmail, activeEventName + " – ANJAC College");
            helper.setTo(toEmail);

            String safePrize = (prizeTitle != null && !prizeTitle.isBlank()) ? prizeTitle : (rank != null ? "Rank " + rank : "Winner");
            String safeComp = (competitionName != null && !competitionName.isBlank()) ? competitionName : "Competition";
            String safeLot = (lotName != null && !lotName.isBlank()) ? lotName : "Your LOT";
            String safeCollege = (collegeName != null && !collegeName.isBlank()) ? collegeName : "Your Institution";
            String safeStudent = (studentName != null && !studentName.isBlank()) ? studentName : "Winner";

            String subject = "🎉 Congratulations! Winner of " + safePrize + " in " + safeComp + " | " + activeEventName;
            helper.setSubject(subject);

            String badgeColor = rank != null && rank == 1 ? "linear-gradient(135deg, #d97706, #f59e0b)"
                    : rank != null && rank == 2 ? "linear-gradient(135deg, #475569, #94a3b8)"
                    : rank != null && rank == 3 ? "linear-gradient(135deg, #9a3412, #ea580c)"
                    : "linear-gradient(135deg, #4338ca, #6366f1)";

            String medalEmoji = rank != null && rank == 1 ? "🏆" : rank != null && rank == 2 ? "🥈" : rank != null && rank == 3 ? "🥉" : "🎖️";

            String html = String.format("""
                <!DOCTYPE html>
                <html lang="en">
                <head>
                    <meta charset="UTF-8" />
                    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                    <title>%s - Official Winner Announcement</title>
                </head>
                <body style="margin:0;padding:0;background-color:#070d18;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f8fafc;">
                    <div style="max-width:620px;margin:32px auto;background:#0d1b2e;border:1px solid #1e3a5f;border-radius:20px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,0.65);">

                        <!-- Hero Header -->
                        <div style="background:%s;padding:36px 30px;text-align:center;position:relative;">
                            <div style="font-size:48px;line-height:1;margin-bottom:8px;">%s</div>
                            <div style="display:inline-block;padding:4px 14px;background:rgba(0,0,0,0.3);border-radius:20px;color:#ffffff;font-size:12px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;margin-bottom:10px;">
                                Official Winner Announcement
                            </div>
                            <h1 style="margin:0;color:#ffffff;font-size:26px;font-weight:900;letter-spacing:-0.5px;text-shadow:0 2px 8px rgba(0,0,0,0.4);">
                                %s
                            </h1>
                            <p style="margin:8px 0 0;color:rgba(255,255,255,0.92);font-size:15px;font-weight:600;">
                                %s &bull; %s
                            </p>
                        </div>

                        <!-- Content Body -->
                        <div style="padding:32px 30px;">
                            <p style="color:#e2e8f0;font-size:16px;line-height:1.6;margin:0 0 16px;">
                                Dear <strong style="color:#ffffff;">%s</strong>,
                            </p>
                            <p style="color:#94a3b8;font-size:14px;line-height:1.7;margin:0 0 24px;">
                                On behalf of the Organizing Committee and College Management of <strong>Ayya Nadar Janaki Ammal College (Autonomous)</strong>, we are ecstatic to officially declare that your team under <strong style="color:#38bdf8;">%s</strong> has won the <strong style="color:#fde047;">%s</strong> in <strong style="color:#ffffff;">%s</strong>!
                            </p>

                            <!-- Winner Highlight Box -->
                            <div style="background:#091424;border:1px solid #2563eb;border-radius:14px;padding:22px;margin-bottom:26px;">
                                <table style="width:100%%;border-collapse:collapse;font-size:14px;">
                                    <tr>
                                        <td style="padding:7px 0;color:#64748b;font-weight:600;width:38%%;">Competition:</td>
                                        <td style="padding:7px 0;color:#f8fafc;font-weight:800;">%s</td>
                                    </tr>
                                    <tr>
                                        <td style="padding:7px 0;color:#64748b;font-weight:600;">Award / Prize:</td>
                                        <td style="padding:7px 0;color:#fde047;font-weight:800;font-size:15px;">%s (%s)</td>
                                    </tr>
                                    <tr>
                                        <td style="padding:7px 0;color:#64748b;font-weight:600;">Winning Team LOT:</td>
                                        <td style="padding:7px 0;color:#38bdf8;font-weight:700;">%s</td>
                                    </tr>
                                    <tr>
                                        <td style="padding:7px 0;color:#64748b;font-weight:600;">Institution / College:</td>
                                        <td style="padding:7px 0;color:#cbd5e1;font-weight:600;">%s</td>
                                    </tr>
                                </table>
                            </div>

                            <p style="color:#94a3b8;font-size:13px;line-height:1.7;margin:0 0 24px;">
                                Your collective dedication, creative prowess, and team synergy were exemplary. All members of your LOT share this distinction, and official certificates along with merit accolades will be presented during the Valedictory Ceremony.
                            </p>

                            <div style="border-top:1px solid #1e3a5f;padding-top:20px;margin-top:24px;display:flex;justify-content:space-between;align-items:flex-start;">
                                <div>
                                    <p style="margin:0;color:#f8fafc;font-weight:700;font-size:13px;">Convener & Principal</p>
                                    <p style="margin:2px 0 0;color:#64748b;font-size:12px;">%s Organizing Committee</p>
                                    <p style="margin:2px 0 0;color:#64748b;font-size:12px;">Ayya Nadar Janaki Ammal College (Autonomous), Sivakasi</p>
                                </div>
                            </div>
                        </div>

                        <!-- Footer -->
                        <div style="background:#07101e;padding:16px 30px;border-top:1px solid #1e3a5f;text-align:center;">
                            <p style="margin:0;color:#475569;font-size:11px;">
                                This is an automated official announcement from the Smart College Event Platform &bull; %s
                            </p>
                        </div>
                    </div>
                </body>
                </html>
                """, safeEventName, badgeColor, medalEmoji, safePrize, safeEventName, safeEventDescription,
                     safeStudent, safeLot, safePrize, safeComp,
                     safeComp, safePrize, medalEmoji, safeLot, safeCollege, safeEventName, safeEventName);

            helper.setText(html, true);

            mailSender.send(message);
            log.info("[WINNER-EMAIL] Successfully sent winner congratulation email to {} ({}) for '{}'",
                    studentName, toEmail, competitionName);
            return true;
        } catch (Exception e) {
            log.error("[WINNER-EMAIL] Failed to send winner congratulation email to {} ({}): {}",
                    studentName, toEmail, e.getMessage(), e);
            return false;
        }
    }

    @Override
    public boolean sendParticipationCertificateEmail(String toEmail, String studentName,
                                                     String competitionName, String eventDate,
                                                     String collegeName, byte[] certificatePdfBytes,
                                                     String certificateFileName) {
        log.info("[CERTIFICATE-EMAIL] Preparing Participation Certificate email for: {} ({}) in '{}'",
                studentName, toEmail, competitionName);
        try {
            IntercollegiateEventDto eventSettings = getActiveEventSettings();
            String activeEventName = getActiveEventName(eventSettings);
            String safeEventName = escapeHtml(activeEventName);

            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

            helper.setFrom(senderEmail, activeEventName + " - ANJAC");
            helper.setTo(toEmail);
            helper.setSubject("Participation Certificate: " + competitionName + " - " + activeEventName);

            String safeStudent = escapeHtml(studentName != null ? studentName : "Participant");
            String safeComp = escapeHtml(competitionName != null ? competitionName : "Technical Event");
            String safeCollege = escapeHtml(collegeName != null ? collegeName : "Your Institution");
            String safeDate = escapeHtml(eventDate != null ? eventDate : "Academic Year 2026");

            String html = String.format("""
                <!DOCTYPE html>
                <html lang="en">
                <head>
                    <meta charset="UTF-8" />
                    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                    <title>%s - Certificate of Participation</title>
                </head>
                <body style="margin:0;padding:0;background-color:#070d18;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f8fafc;">
                    <div style="max-width:620px;margin:32px auto;background:#0d1b2e;border:1px solid #1e3a5f;border-radius:20px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,0.65);">

                        <!-- Hero Header -->
                        <div style="background:linear-gradient(135deg, #1e3a8a, #0284c7);padding:36px 30px;text-align:center;position:relative;">
                            <div style="font-size:46px;line-height:1;margin-bottom:8px;">📜</div>
                            <div style="display:inline-block;padding:4px 14px;background:rgba(0,0,0,0.3);border-radius:20px;color:#ffffff;font-size:12px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;margin-bottom:10px;">
                                Verified Attendance &bull; Official Document
                            </div>
                            <h1 style="margin:0;color:#ffffff;font-size:25px;font-weight:900;letter-spacing:-0.5px;text-shadow:0 2px 8px rgba(0,0,0,0.4);">
                                Certificate of Participation
                            </h1>
                            <p style="margin:8px 0 0;color:rgba(255,255,255,0.92);font-size:14px;font-weight:600;">
                                %s &bull; Ayya Nadar Janaki Ammal College (Autonomous)
                            </p>
                        </div>

                        <!-- Content Body -->
                        <div style="padding:32px 30px;">
                            <p style="color:#e2e8f0;font-size:16px;line-height:1.6;margin:0 0 16px;">
                                Dear <strong style="color:#ffffff;">%s</strong>,
                            </p>
                            <p style="color:#94a3b8;font-size:14px;line-height:1.7;margin:0 0 22px;">
                                Congratulations on successfully attending and participating in <strong>%s</strong>! With confirmed attendance at your competition venue, we are pleased to award your official <strong>Certificate of Participation</strong>.
                            </p>

                            <!-- Certificate Details Box -->
                            <div style="background:#091424;border:1px solid #2563eb;border-radius:14px;padding:20px;margin-bottom:24px;">
                                <table style="width:100%%;border-collapse:collapse;font-size:14px;">
                                    <tr>
                                        <td style="padding:7px 0;color:#64748b;font-weight:600;width:38%%;">Participant Name:</td>
                                        <td style="padding:7px 0;color:#f8fafc;font-weight:800;">%s</td>
                                    </tr>
                                    <tr>
                                        <td style="padding:7px 0;color:#64748b;font-weight:600;">Competition / Event:</td>
                                        <td style="padding:7px 0;color:#38bdf8;font-weight:800;font-size:15px;">%s</td>
                                    </tr>
                                    <tr>
                                        <td style="padding:7px 0;color:#64748b;font-weight:600;">Institution / College:</td>
                                        <td style="padding:7px 0;color:#cbd5e1;font-weight:600;">%s</td>
                                    </tr>
                                    <tr>
                                        <td style="padding:7px 0;color:#64748b;font-weight:600;">Event Date:</td>
                                        <td style="padding:7px 0;color:#fde047;font-weight:600;">%s</td>
                                    </tr>
                                    <tr>
                                        <td style="padding:7px 0;color:#64748b;font-weight:600;">Attendance Status:</td>
                                        <td style="padding:7px 0;color:#10b981;font-weight:800;">✔ Confirmed & Verified</td>
                                    </tr>
                                </table>
                            </div>

                            <div style="background:rgba(56, 189, 248, 0.1);border:1px dashed #38bdf8;border-radius:10px;padding:14px 18px;margin-bottom:24px;text-align:center;">
                                <span style="color:#38bdf8;font-weight:700;font-size:14px;">📎 Your official Participation Certificate PDF is attached to this email.</span>
                                <p style="color:#94a3b8;font-size:12px;margin:4px 0 0;">You can download, print, or attach it to your academic portfolio and LinkedIn profile.</p>
                            </div>

                            <p style="color:#94a3b8;font-size:13px;line-height:1.7;margin:0 0 24px;">
                                We applaud your competitive spirit, dedication, and technical talent. We hope %s was an enriching experience, and we look forward to your participation in our future symposiums!
                            </p>

                            <div style="border-top:1px solid #1e3a5f;padding-top:20px;margin-top:24px;">
                                <p style="margin:0;color:#f8fafc;font-weight:700;font-size:13px;">Convener & Principal</p>
                                <p style="margin:2px 0 0;color:#64748b;font-size:12px;">%s Organizing Committee</p>
                                <p style="margin:2px 0 0;color:#64748b;font-size:12px;">Ayya Nadar Janaki Ammal College (Autonomous), Sivakasi</p>
                            </div>
                        </div>

                        <!-- Footer -->
                        <div style="background:#07101e;padding:16px 30px;border-top:1px solid #1e3a5f;text-align:center;">
                            <p style="margin:0;color:#475569;font-size:11px;">
                                This is an automated official email from the Smart College Event Platform &bull; %s
                            </p>
                        </div>
                    </div>
                </body>
                </html>
                """, safeEventName, safeEventName, safeStudent, safeEventName, safeStudent, safeComp, safeCollege, safeDate, safeEventName, safeEventName, safeEventName);

            helper.setText(html, true);

            // Attach PDF certificate
            if (certificatePdfBytes != null && certificatePdfBytes.length > 0) {
                String attachmentName = (certificateFileName != null && !certificateFileName.trim().isEmpty())
                        ? certificateFileName.trim()
                        : "TECHNOVA_Participation_Certificate.pdf";
                helper.addAttachment(attachmentName, new ByteArrayResource(certificatePdfBytes), "application/pdf");
            }

            mailSender.send(message);
            log.info("[CERTIFICATE-EMAIL] Successfully sent participation certificate email with PDF to {} ({}) for '{}'",
                    studentName, toEmail, competitionName);
            return true;
        } catch (Exception e) {
            log.error("[CERTIFICATE-EMAIL] Failed to send certificate email to {} ({}): {}",
                    studentName, toEmail, e.getMessage(), e);
            return false;
        }
    }

    private String escapeHtml(String input) {
        if (input == null) return "";
        return input.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }
}

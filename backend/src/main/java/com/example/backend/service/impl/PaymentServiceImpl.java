package com.example.backend.service.impl;

import com.example.backend.dto.PaymentOrderRequest;
import com.example.backend.dto.PaymentOrderResponse;
import com.example.backend.dto.PaymentVerificationRequest;
import com.example.backend.dto.PaymentVerificationResponse;
import com.example.backend.entity.Event;
import com.example.backend.entity.StudentRegistration;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.EventRepository;
import com.example.backend.repository.StudentRegistrationRepository;
import com.example.backend.service.EmailService;
import com.example.backend.service.PaymentService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Collections;
import java.util.HexFormat;
import java.util.List;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class PaymentServiceImpl implements PaymentService {

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(PaymentServiceImpl.class);

    private static final long RATE_PER_STUDENT = 200L; // Fixed ₹200 per student for TECHNOVA 2K26
    private static final Pattern ORDER_ID_PATTERN = Pattern.compile("\"id\"\\s*:\\s*\"([^\"]+)\"");

    @Value("${razorpay.key.id:rzp_test_TPZYBP0wz2RUJM}")
    private String razorpayKeyId;

    @Value("${razorpay.key.secret:UGHCbPZJEASHXgMt4zG6FjUF}")
    private String razorpayKeySecret;

    private final StudentRegistrationRepository registrationRepository;
    private final com.example.backend.service.LotService lotService;
    private final EmailService emailService;
    private final EventRepository eventRepository;
    private Executor emailExecutor;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.example.backend.service.AttendanceService attendanceService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.example.backend.service.QrCodeService qrCodeService;

    @org.springframework.beans.factory.annotation.Autowired
    public PaymentServiceImpl(StudentRegistrationRepository registrationRepository,
                              com.example.backend.service.LotService lotService,
                              EmailService emailService,
                              EventRepository eventRepository,
                              @org.springframework.beans.factory.annotation.Autowired(required = false) Executor emailExecutor) {
        this.registrationRepository = registrationRepository;
        this.lotService = lotService;
        this.emailService = emailService;
        this.eventRepository = eventRepository;
        this.emailExecutor = (emailExecutor != null) ? emailExecutor : Executors.newVirtualThreadPerTaskExecutor();
    }

    public void setAttendanceService(com.example.backend.service.AttendanceService attendanceService) {
        this.attendanceService = attendanceService;
    }

    public void setQrCodeService(com.example.backend.service.QrCodeService qrCodeService) {
        this.qrCodeService = qrCodeService;
    }

    /** 4-arg constructor kept for unit-test compatibility (synchronous execution via Runnable::run). */
    public PaymentServiceImpl(StudentRegistrationRepository registrationRepository,
                              com.example.backend.service.LotService lotService,
                              EmailService emailService,
                              EventRepository eventRepository) {
        this(registrationRepository, lotService, emailService, eventRepository, (Executor) Runnable::run);
    }

    /** 2-arg constructor kept for unit-test compatibility (emailService = null, eventRepository = null). */
    public PaymentServiceImpl(StudentRegistrationRepository registrationRepository,
                              com.example.backend.service.LotService lotService) {
        this(registrationRepository, lotService, null, null);
    }

    public PaymentServiceImpl(StudentRegistrationRepository registrationRepository) {
        this(registrationRepository, null, null, null);
    }

    public void setEmailExecutor(Executor emailExecutor) {
        this.emailExecutor = emailExecutor;
    }

    @Override
    public PaymentOrderResponse createOrder(PaymentOrderRequest request) {
        if (request.getCollegeRegistrationId() == null || request.getCollegeRegistrationId().trim().isEmpty()) {
            throw new IllegalArgumentException("College Registration ID is required to create a payment order.");
        }

        String collegeRegId = request.getCollegeRegistrationId().trim();

        // Determine number of participating students
        List<StudentRegistration> registrations = registrationRepository.findByCollegeRegistrationId(collegeRegId);
        long studentCount = 0;

        if (registrations != null && !registrations.isEmpty()) {
            studentCount = registrations.size();
        }

        if (request.getStudentCount() != null && request.getStudentCount() > 0) {
            studentCount = request.getStudentCount();
        }

        if (studentCount <= 0) {
            studentCount = 1;
        }

        // Total fee = participating students × ₹200
        long totalAmountInRupees = studentCount * RATE_PER_STUDENT;
        long amountInPaise = totalAmountInRupees * 100L; // Razorpay expects amount in paise

        try {
            String credentials = razorpayKeyId.trim() + ":" + razorpayKeySecret.trim();
            String basicAuth = Base64.getEncoder().encodeToString(credentials.getBytes(StandardCharsets.UTF_8));

            String receipt = "rcpt_" + collegeRegId.replace("-", "_");
            if (receipt.length() > 40) {
                receipt = receipt.substring(0, 40);
            }

            String requestJson = String.format(
                    "{\"amount\":%d,\"currency\":\"INR\",\"receipt\":\"%s\",\"notes\":{\"collegeRegistrationId\":\"%s\",\"studentCount\":\"%d\"}}",
                    amountInPaise,
                    receipt,
                    collegeRegId,
                    studentCount
            );

            HttpClient client = HttpClient.newHttpClient();
            HttpRequest httpRequest = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.razorpay.com/v1/orders"))
                    .header("Authorization", "Basic " + basicAuth)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(requestJson))
                    .build();

            HttpResponse<String> httpResponse = client.send(httpRequest, HttpResponse.BodyHandlers.ofString());

            if (httpResponse.statusCode() >= 200 && httpResponse.statusCode() < 300) {
                Matcher matcher = ORDER_ID_PATTERN.matcher(httpResponse.body());
                if (!matcher.find()) {
                    throw new RuntimeException("Order ID not found in Razorpay response: " + httpResponse.body());
                }
                String orderId = matcher.group(1);

                return PaymentOrderResponse.builder()
                        .orderId(orderId)
                        .amount(amountInPaise)
                        .currency("INR")
                        .keyId(razorpayKeyId.trim())
                        .collegeRegistrationId(collegeRegId)
                        .totalAmount(totalAmountInRupees)
                        .build();
            } else {
                throw new RuntimeException("Failed to create Razorpay test order. Gateway status: " + httpResponse.statusCode() + " body: " + httpResponse.body());
            }

        } catch (Exception e) {
            throw new RuntimeException("Razorpay order creation failed: " + e.getMessage(), e);
        }
    }

    @Override
    @Transactional
    public PaymentVerificationResponse verifyPayment(PaymentVerificationRequest request) {
        if (request.getCollegeRegistrationId() == null || request.getCollegeRegistrationId().trim().isEmpty()) {
            throw new IllegalArgumentException("College Registration ID is required.");
        }
        if (request.getRazorpayOrderId() == null || request.getRazorpayOrderId().trim().isEmpty()) {
            throw new IllegalArgumentException("Razorpay Order ID is required.");
        }
        if (request.getRazorpayPaymentId() == null || request.getRazorpayPaymentId().trim().isEmpty()) {
            throw new IllegalArgumentException("Razorpay Payment ID is required.");
        }
        if (request.getRazorpaySignature() == null || request.getRazorpaySignature().trim().isEmpty()) {
            throw new IllegalArgumentException("Razorpay Signature is required.");
        }

        String collegeRegId = request.getCollegeRegistrationId().trim();
        String orderId = request.getRazorpayOrderId().trim();
        String paymentId = request.getRazorpayPaymentId().trim();
        String signature = request.getRazorpaySignature().trim();

        // 1. Verify Razorpay Signature using secret key: HMAC_SHA256(order_id + "|" + payment_id, secret)
        try {
            String data = orderId + "|" + paymentId;
            Mac mac = Mac.getInstance("HmacSHA256");
            SecretKeySpec secretKeySpec = new SecretKeySpec(razorpayKeySecret.trim().getBytes(StandardCharsets.UTF_8), "HmacSHA256");
            mac.init(secretKeySpec);
            byte[] hash = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            String generatedSignature = HexFormat.of().formatHex(hash);

            boolean isSignatureValid = MessageDigest.isEqual(
                    generatedSignature.getBytes(StandardCharsets.UTF_8),
                    signature.getBytes(StandardCharsets.UTF_8)
            );

            if (!isSignatureValid) {
                // Ensure backend does not return failure if payment has already been successfully verified
                List<StudentRegistration> existingRegistrations = registrationRepository.findByCollegeRegistrationId(collegeRegId);
                if (existingRegistrations != null && existingRegistrations.stream().anyMatch(r -> "PAID".equalsIgnoreCase(r.getPaymentStatus()))) {
                    String existingLot = existingRegistrations.stream()
                            .map(StudentRegistration::getLotName)
                            .filter(l -> l != null && !l.trim().isEmpty())
                            .findFirst()
                            .orElse(null);
                    log.info("[EMAIL-FLOW] Payment verification received invalid signature but college '{}' is already verified as PAID. Returning success.", collegeRegId);
                    return PaymentVerificationResponse.builder()
                            .success(true)
                            .message("Payment already verified. Registration is marked as PAID.")
                            .collegeRegistrationId(collegeRegId)
                            .orderId(orderId)
                            .paymentId(paymentId)
                            .paymentStatus("PAID")
                            .lotName(existingLot)
                            .build();
                }

                return PaymentVerificationResponse.builder()
                        .success(false)
                        .message("Payment verification failed: Signature mismatch.")
                        .collegeRegistrationId(collegeRegId)
                        .orderId(orderId)
                        .paymentId(paymentId)
                        .paymentStatus("FAILED")
                        .build();
            }

            // 2. Mark college registration as PAID in database
            List<StudentRegistration> registrations = registrationRepository.findByCollegeRegistrationId(collegeRegId);
            if (registrations == null || registrations.isEmpty()) {
                throw new ResourceNotFoundException("No registrations found for College Registration ID: " + collegeRegId);
            }

            // If already verified and marked as PAID, return success without duplicate emails or re-assignment
            boolean alreadyPaid = registrations.stream().anyMatch(r -> "PAID".equalsIgnoreCase(r.getPaymentStatus()));
            if (alreadyPaid) {
                String existingLot = registrations.stream()
                        .map(StudentRegistration::getLotName)
                        .filter(l -> l != null && !l.trim().isEmpty())
                        .findFirst()
                        .orElse(null);
                log.info("[EMAIL-FLOW] College registration '{}' is already verified and marked as PAID. Returning existing verified status.", collegeRegId);
                return PaymentVerificationResponse.builder()
                        .success(true)
                        .message("Payment successfully verified. Registration is marked as PAID.")
                        .collegeRegistrationId(collegeRegId)
                        .orderId(orderId)
                        .paymentId(paymentId)
                        .paymentStatus("PAID")
                        .lotName(existingLot)
                        .build();
            }

            for (StudentRegistration reg : registrations) {
                reg.setPaymentStatus("PAID");
                reg.setRazorpayOrderId(orderId);
                reg.setRazorpayPaymentId(paymentId);
            }

            // 3. Assign Lot Name from database if not already assigned
            String assignedLot = null;
            String message = "Payment successfully verified. Registration is marked as PAID.";
            if (lotService != null) {
                assignedLot = lotService.assignLotForCollege(collegeRegId, registrations);
                if (assignedLot != null && !assignedLot.trim().isEmpty()) {
                    message = "Payment successfully verified. Lot '" + assignedLot + "' assigned to your college delegation.";
                } else {
                    message = "Payment successfully verified. However, no lots are currently available. No duplicate lot was assigned.";
                }
            }

            registrationRepository.saveAll(registrations);
            log.info("[EMAIL-FLOW] Payment verification completed and saved in DB for collegeRegId={}.", collegeRegId);

            // 4. Generate unique QR attendance tokens for each participant and registered event
            if (attendanceService != null) {
                try {
                    attendanceService.generateTokensForRegistrations(registrations);
                    log.info("[EMAIL-FLOW] Successfully generated QR attendance tokens for {} registrations in collegeRegId={}",
                            registrations.size(), collegeRegId);
                } catch (Exception ex) {
                    log.warn("[EMAIL-FLOW] Warning generating attendance tokens during payment: {}", ex.getMessage());
                }
            }

            // Trigger confirmation emails asynchronously so HTTP response is returned promptly without timeout
            final String finalAssignedLot = assignedLot;
            final List<StudentRegistration> registrationsSnapshot = new ArrayList<>(registrations);
            if (emailExecutor != null) {
                emailExecutor.execute(() -> {
                    try {
                        dispatchConfirmationEmails(collegeRegId, finalAssignedLot, registrationsSnapshot);
                    } catch (Exception ex) {
                        log.error("[EMAIL-FLOW] Unexpected error during async confirmation email dispatch for collegeRegId={}: {}", collegeRegId, ex.getMessage(), ex);
                    }
                });
            } else {
                try {
                    dispatchConfirmationEmails(collegeRegId, finalAssignedLot, registrationsSnapshot);
                } catch (Exception ex) {
                    log.error("[EMAIL-FLOW] Unexpected error during confirmation email dispatch for collegeRegId={}: {}", collegeRegId, ex.getMessage(), ex);
                }
            }

            // Build response
            PaymentVerificationResponse verificationResponse = PaymentVerificationResponse.builder()
                    .success(true)
                    .message(message)
                    .collegeRegistrationId(collegeRegId)
                    .orderId(orderId)
                    .paymentId(paymentId)
                    .paymentStatus("PAID")
                    .lotName(assignedLot)
                    .build();

            return verificationResponse;

        } catch (Exception e) {
            throw new RuntimeException("Error during payment signature verification: " + e.getMessage(), e);
        }
    }

    /**
     * Sends TECHNOVA 2K26 confirmation emails to all registered students for a
     * college delegation after a successful payment.
     */
    private void dispatchConfirmationEmails(String collegeRegId, String assignedLot,
                                             List<StudentRegistration> registrations) {
        if (emailService == null) {
            log.warn("[EMAIL-FLOW] EmailService is NULL — confirmation emails will NOT be sent. " +
                     "Check Spring bean wiring for PaymentServiceImpl.");
            return;
        }
        log.info("[EMAIL-FLOW] Payment verification succeeded. Starting email dispatch for collegeRegId={}. " +
                 "Total students to email: {}. Assigned lot: {}",
                 collegeRegId, registrations.size(), assignedLot);

        for (StudentRegistration reg : registrations) {
            String toEmail = reg.getEmail();
            String studentName = reg.getStudentName();
            if (toEmail == null || toEmail.trim().isEmpty()) {
                log.warn("[EMAIL-FLOW] Skipping confirmation email for student='{}' because email is empty.", studentName);
                continue;
            }
            log.info("[EMAIL-FLOW] Processing confirmation email for student='{}', email='{}'",
                     studentName, toEmail);
            try {
                List<EmailService.EventDetails> eventDetailsList = buildEventDetails(reg, reg.getCompetition());
                log.info("[EMAIL-FLOW] Resolved {} event(s) for student='{}': {}",
                         eventDetailsList.size(), studentName,
                         eventDetailsList.stream()
                             .map(ev -> String.format("[%s | Venue: %s | Time: %s | Token: %s]",
                                     ev.eventName(), ev.venue(), ev.time(), ev.token()))
                             .toList());
                if (eventDetailsList.isEmpty()) {
                    log.info("[EMAIL-FLOW] Calling sendRegistrationConfirmationEmail (no specific events) for student='{}', email='{}', lot='{}'",
                             studentName, toEmail, assignedLot);
                    emailService.sendRegistrationConfirmationEmail(
                            toEmail, studentName, assignedLot, Collections.emptyList());
                } else {
                    for (EmailService.EventDetails singleEvent : eventDetailsList) {
                        log.info("[EMAIL-FLOW] Calling sendRegistrationConfirmationEmail for student='{}', email='{}', competition='{}', lot='{}'",
                                 studentName, toEmail, singleEvent.eventName(), assignedLot);
                        boolean sent = emailService.sendRegistrationConfirmationEmail(
                                toEmail, studentName, assignedLot, List.of(singleEvent));
                        if (sent) {
                            log.info("[EMAIL-FLOW] ✅ Confirmation email successfully sent to '{}' ({}) for competition '{}'",
                                     studentName, toEmail, singleEvent.eventName());
                        } else {
                            log.warn("[EMAIL-FLOW] ⚠️ sendRegistrationConfirmationEmail returned false for '{}' ({}) competition '{}'",
                                     studentName, toEmail, singleEvent.eventName());
                        }
                    }
                }
            } catch (Exception ex) {
                log.error("[EMAIL-FLOW] ❌ Exception while sending confirmation email to '{}' ({}): {}",
                          studentName, toEmail, ex.getMessage(), ex);
            }
        }
        log.info("[EMAIL-FLOW] Finished dispatching confirmation emails for collegeRegId={}", collegeRegId);
    }

    @Override
    public PaymentVerificationResponse getPaymentStatus(String collegeRegistrationId) {
        if (collegeRegistrationId == null || collegeRegistrationId.trim().isEmpty()) {
            throw new IllegalArgumentException("College Registration ID is required.");
        }

        List<StudentRegistration> registrations = registrationRepository.findByCollegeRegistrationId(collegeRegistrationId.trim());
        if (registrations == null || registrations.isEmpty()) {
            return PaymentVerificationResponse.builder()
                    .success(false)
                    .message("No registration found.")
                    .collegeRegistrationId(collegeRegistrationId)
                    .paymentStatus("UNREGISTERED")
                    .build();
        }

        boolean isPaid = registrations.stream().anyMatch(r -> "PAID".equalsIgnoreCase(r.getPaymentStatus()));
        String paymentId = registrations.stream()
                .filter(r -> r.getRazorpayPaymentId() != null)
                .map(StudentRegistration::getRazorpayPaymentId)
                .findFirst()
                .orElse(null);
        String orderId = registrations.stream()
                .filter(r -> r.getRazorpayOrderId() != null)
                .map(StudentRegistration::getRazorpayOrderId)
                .findFirst()
                .orElse(null);
        String lotName = registrations.stream()
                .filter(r -> r.getLotName() != null && !r.getLotName().trim().isEmpty())
                .map(StudentRegistration::getLotName)
                .findFirst()
                .orElse(null);

        return PaymentVerificationResponse.builder()
                .success(isPaid)
                .message(isPaid ? "Registration is PAID." : "Payment pending.")
                .collegeRegistrationId(collegeRegistrationId)
                .paymentId(paymentId)
                .orderId(orderId)
                .lotName(lotName)
                .paymentStatus(isPaid ? "PAID" : "PENDING")
                .build();
    }

    /**
     * Resolves a comma-separated competition string (e.g. "Coding,Debugging") into
     * a list of EventDetails by querying the events table for venue and time,
     * generating unique QR code passes for each event and student.
     */
    private List<EmailService.EventDetails> buildEventDetails(StudentRegistration reg, String competitionField) {
        List<EmailService.EventDetails> details = new ArrayList<>();
        if (competitionField == null || competitionField.trim().isEmpty()
                || "Unassigned".equalsIgnoreCase(competitionField.trim())) {
            return details;
        }
        String[] names = competitionField.split(",");
        for (String raw : names) {
            String name = raw.trim();
            if (name.isEmpty()) continue;
            String venue = "ANJAC College, Sivakasi";
            String time = "To Be Announced";
            Event matchedEvent = null;

            if (eventRepository != null) {
                Event ev = eventRepository.findByNameIgnoreCase(name).orElse(null);
                if (ev == null) {
                    ev = eventRepository.findAll().stream()
                            .filter(e -> (e.getName() != null && e.getName().equalsIgnoreCase(name))
                                    || (e.getCompetitionName() != null && e.getCompetitionName().equalsIgnoreCase(name)))
                            .findFirst().orElse(null);
                }
                if (ev != null) {
                    matchedEvent = ev;
                    if (ev.getVenue() != null && !ev.getVenue().isBlank()) {
                        venue = ev.getVenue();
                    }
                    // Prefer the `time` field; fall back to `eventDate` for legacy events
                    String evTime = ev.getTime();
                    if (evTime == null || evTime.isBlank()) {
                        evTime = ev.getEventDate();
                    }
                    if (evTime != null && !evTime.isBlank()) {
                        time = evTime;
                    }
                }
            }

            // Generate unique random token and QR code pass for this participant and event
            String token = null;
            byte[] qrBytes = null;
            if (reg != null && matchedEvent != null && attendanceService != null && qrCodeService != null) {
                try {
                    com.example.backend.entity.Attendance att = attendanceService.getOrCreateAttendance(reg, matchedEvent);
                    if (att != null) {
                        token = att.getToken();
                        qrBytes = qrCodeService.generateQrCodeImage(token, 260, 260);
                    }
                } catch (Exception ex) {
                    log.warn("[EMAIL-FLOW] Failed generating QR pass for student='{}', event='{}': {}",
                            reg.getStudentName(), name, ex.getMessage());
                }
            }

            details.add(new EmailService.EventDetails(name, venue, time, token, qrBytes));
        }
        return details;
    }

    private List<EmailService.EventDetails> buildEventDetails(String competitionField) {
        return buildEventDetails(null, competitionField);
    }
}

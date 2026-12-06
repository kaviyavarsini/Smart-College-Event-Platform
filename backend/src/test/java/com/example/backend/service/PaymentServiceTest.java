package com.example.backend.service;

import com.example.backend.dto.PaymentOrderRequest;
import com.example.backend.dto.PaymentOrderResponse;
import com.example.backend.dto.PaymentVerificationRequest;
import com.example.backend.dto.PaymentVerificationResponse;
import com.example.backend.entity.StudentRegistration;
import com.example.backend.repository.StudentRegistrationRepository;
import com.example.backend.service.impl.PaymentServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import java.util.List;

import com.example.backend.entity.Event;
import com.example.backend.repository.EventRepository;
import org.mockito.ArgumentCaptor;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PaymentServiceTest {

    @Mock
    private StudentRegistrationRepository registrationRepository;

    @Mock
    private LotService lotService;

    @Mock
    private EmailService emailService;

    @Mock
    private EventRepository eventRepository;

    private PaymentServiceImpl paymentService;

    private final String testKeyId = "rzp_test_TPZYBP0wz2RUJM";
    private final String testKeySecret = "UGHCbPZJEASHXgMt4zG6FjUF";

    @BeforeEach
    void setUp() {
        paymentService = new PaymentServiceImpl(registrationRepository, lotService);
        ReflectionTestUtils.setField(paymentService, "razorpayKeyId", testKeyId);
        ReflectionTestUtils.setField(paymentService, "razorpayKeySecret", testKeySecret);
    }

    @Test
    void testCreateOrderSuccess() {
        String collegeRegId = "CR-TEST-12345";
        StudentRegistration student1 = StudentRegistration.builder()
                .id(1L)
                .collegeRegistrationId(collegeRegId)
                .studentName("Student 1")
                .competition("Coding")
                .build();
        StudentRegistration student2 = StudentRegistration.builder()
                .id(2L)
                .collegeRegistrationId(collegeRegId)
                .studentName("Student 2")
                .competition("Web Design")
                .build();

        when(registrationRepository.findByCollegeRegistrationId(collegeRegId))
                .thenReturn(List.of(student1, student2));

        PaymentOrderRequest request = new PaymentOrderRequest(collegeRegId, 2);
        PaymentOrderResponse response = paymentService.createOrder(request);

        assertNotNull(response);
        assertNotNull(response.getOrderId());
        assertEquals(40000L, response.getAmount()); // 2 * 200 = 400 INR = 40000 paise
        assertEquals(400L, response.getTotalAmount());
        assertEquals("INR", response.getCurrency());
        assertEquals(testKeyId, response.getKeyId());
        assertEquals(collegeRegId, response.getCollegeRegistrationId());
    }

    @Test
    void testVerifyPaymentValidSignature() throws Exception {
        String collegeRegId = "CR-TEST-12345";
        String orderId = "order_test_98765";
        String paymentId = "pay_test_54321";

        // Generate expected valid signature with HMAC-SHA256
        String data = orderId + "|" + paymentId;
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(testKeySecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        byte[] hash = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        String validSignature = HexFormat.of().formatHex(hash);

        StudentRegistration student = StudentRegistration.builder()
                .id(1L)
                .collegeRegistrationId(collegeRegId)
                .studentName("Leader Student")
                .build();

        when(registrationRepository.findByCollegeRegistrationId(collegeRegId))
                .thenReturn(List.of(student));
        when(lotService.assignLotForCollege(eq(collegeRegId), anyList()))
                .thenReturn("Tech Titans");

        PaymentVerificationRequest request = new PaymentVerificationRequest(
                collegeRegId, orderId, paymentId, validSignature);

        PaymentVerificationResponse response = paymentService.verifyPayment(request);

        assertTrue(response.isSuccess());
        assertEquals("PAID", response.getPaymentStatus());
        assertEquals(paymentId, response.getPaymentId());
        assertEquals(orderId, response.getOrderId());
        assertEquals("Tech Titans", response.getLotName());
        assertTrue(response.getMessage().contains("Tech Titans"));

        verify(registrationRepository, times(1)).saveAll(anyList());
        assertEquals("PAID", student.getPaymentStatus());
        assertEquals(orderId, student.getRazorpayOrderId());
        assertEquals(paymentId, student.getRazorpayPaymentId());
    }

    @Test
    void testVerifyPaymentAllLotsExhausted() throws Exception {
        String collegeRegId = "CR-TEST-99999";
        String orderId = "order_test_99999";
        String paymentId = "pay_test_99999";

        String data = orderId + "|" + paymentId;
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(testKeySecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        byte[] hash = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        String validSignature = HexFormat.of().formatHex(hash);

        StudentRegistration student = StudentRegistration.builder()
                .id(1L)
                .collegeRegistrationId(collegeRegId)
                .studentName("Student Without Lot")
                .build();

        when(registrationRepository.findByCollegeRegistrationId(collegeRegId))
                .thenReturn(List.of(student));
        when(lotService.assignLotForCollege(eq(collegeRegId), anyList()))
                .thenReturn(null); // lots exhausted

        PaymentVerificationRequest request = new PaymentVerificationRequest(
                collegeRegId, orderId, paymentId, validSignature);

        PaymentVerificationResponse response = paymentService.verifyPayment(request);

        assertTrue(response.isSuccess());
        assertEquals("PAID", response.getPaymentStatus());
        assertNull(response.getLotName());
        assertTrue(response.getMessage().contains("no lots are currently available"));
        verify(registrationRepository, times(1)).saveAll(anyList());
    }

    @Test
    void testVerifyPaymentInvalidSignature() {
        String collegeRegId = "CR-TEST-12345";
        PaymentVerificationRequest request = new PaymentVerificationRequest(
                collegeRegId, "order_1", "pay_1", "invalid_signature");

        PaymentVerificationResponse response = paymentService.verifyPayment(request);

        assertFalse(response.isSuccess());
        assertEquals("FAILED", response.getPaymentStatus());
        verify(registrationRepository, never()).saveAll(anyList());
    }

    @Test
    void testVerifyPaymentSendsConfirmationEmailToAllStudents() throws Exception {
        PaymentServiceImpl paymentServiceWithEmail = new PaymentServiceImpl(
                registrationRepository, lotService, emailService, eventRepository);
        ReflectionTestUtils.setField(paymentServiceWithEmail, "razorpayKeyId", testKeyId);
        ReflectionTestUtils.setField(paymentServiceWithEmail, "razorpayKeySecret", testKeySecret);

        String collegeRegId = "CR-TEST-EMAIL-01";
        String orderId = "order_email_123";
        String paymentId = "pay_email_456";

        String data = orderId + "|" + paymentId;
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(testKeySecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        byte[] hash = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        String validSignature = HexFormat.of().formatHex(hash);

        StudentRegistration student1 = StudentRegistration.builder()
                .id(101L)
                .collegeRegistrationId(collegeRegId)
                .studentName("Kamaladevi")
                .email("kamaladevi@example.com")
                .competition("CodeSprint")
                .build();

        StudentRegistration student2 = StudentRegistration.builder()
                .id(102L)
                .collegeRegistrationId(collegeRegId)
                .studentName("Rajendran")
                .email("rajendran@example.com")
                .competition("WebCraft")
                .build();

        when(registrationRepository.findByCollegeRegistrationId(collegeRegId))
                .thenReturn(List.of(student1, student2));
        when(lotService.assignLotForCollege(eq(collegeRegId), anyList()))
                .thenReturn("TECHNOVA LOT 01");

        Event codeSprint = Event.builder()
                .name("CodeSprint")
                .venue("Lab 3 - MCA Block")
                .time("10:00 AM")
                .build();

        Event webCraft = Event.builder()
                .name("WebCraft")
                .venue("Seminar Hall II")
                .time("02:00 PM")
                .build();

        when(eventRepository.findByNameIgnoreCase("CodeSprint")).thenReturn(java.util.Optional.of(codeSprint));
        when(eventRepository.findByNameIgnoreCase("WebCraft")).thenReturn(java.util.Optional.of(webCraft));

        PaymentVerificationRequest request = new PaymentVerificationRequest(
                collegeRegId, orderId, paymentId, validSignature);

        PaymentVerificationResponse response = paymentServiceWithEmail.verifyPayment(request);

        assertTrue(response.isSuccess());
        assertEquals("PAID", response.getPaymentStatus());
        assertEquals("TECHNOVA LOT 01", response.getLotName());

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<EmailService.EventDetails>> eventDetailsCaptor = ArgumentCaptor.forClass(List.class);

        // Verify student 1 received confirmation email
        verify(emailService, times(1)).sendRegistrationConfirmationEmail(
                eq("kamaladevi@example.com"),
                eq("Kamaladevi"),
                eq("TECHNOVA LOT 01"),
                eventDetailsCaptor.capture()
        );
        List<EmailService.EventDetails> student1Events = eventDetailsCaptor.getValue();
        assertEquals(1, student1Events.size());
        assertEquals("CodeSprint", student1Events.get(0).eventName());
        assertEquals("Lab 3 - MCA Block", student1Events.get(0).venue());
        assertEquals("10:00 AM", student1Events.get(0).time());

        // Verify student 2 received confirmation email
        verify(emailService, times(1)).sendRegistrationConfirmationEmail(
                eq("rajendran@example.com"),
                eq("Rajendran"),
                eq("TECHNOVA LOT 01"),
                eventDetailsCaptor.capture()
        );
        List<EmailService.EventDetails> student2Events = eventDetailsCaptor.getValue();
        assertEquals(1, student2Events.size());
        assertEquals("WebCraft", student2Events.get(0).eventName());
        assertEquals("Seminar Hall II", student2Events.get(0).venue());
        assertEquals("02:00 PM", student2Events.get(0).time());
    }
}

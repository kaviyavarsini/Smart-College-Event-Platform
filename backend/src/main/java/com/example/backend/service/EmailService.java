package com.example.backend.service;

import java.util.List;

public interface EmailService {
    /** Sends a Password Reset OTP email. Subject: "Password Reset OTP". Valid for 5 minutes. */
    boolean sendOtpEmail(String toEmail, String otp);
    /** Sends a Login OTP email. Subject: "Login OTP Verification". Valid for 5 minutes. */
    boolean sendLoginOtpEmail(String toEmail, String otp);
    boolean sendStaffAssignmentEmail(String toEmail, String staffName, String eventName, String venue, String eventDate, String description);
    boolean sendEventDeletionEmail(String toEmail, String organizerName, String eventName);

    /**
     * Sends a TECHNOVA 2K26 registration confirmation email to an individual student
     * after successful Razorpay payment and lot assignment, including individual event QR attendance passes.
     *
     * @param toEmail     student's email address
     * @param studentName student's full name
     * @param lotName     the assigned lot name for the college delegation
     * @param events      list of event details (name, venue, time, token, qrImageBytes) for this student
     */
    boolean sendRegistrationConfirmationEmail(String toEmail, String studentName,
                                              String lotName, List<EventDetails> events);

    /**
     * Sends an official Winner Congratulations email to a student in a winning LOT.
     * Sent ONLY after Admin publishes the official winners announcement.
     *
     * @param toEmail         student's email address
     * @param studentName     student's full name
     * @param competitionName name of the competition/event
     * @param prizeTitle      title of the award (e.g. "1st Prize", "2nd Prize")
     * @param rank            rank achieved (1, 2, 3...)
     * @param lotName         winning LOT name
     * @param collegeName     student's college name
     */
    boolean sendWinnerCongratulationsEmail(String toEmail, String studentName,
                                           String competitionName, String prizeTitle,
                                           Integer rank, String lotName, String collegeName);

    /**
     * Sends an official Participation Certificate email with the generated PDF attached.
     * Sent to students with confirmed attendance after the Admin publishes the winner announcement.
     *
     * @param toEmail              student's email address
     * @param studentName          student's full name
     * @param competitionName      name of the competition
     * @param eventDate            date of the event
     * @param collegeName          student's college name
     * @param certificatePdfBytes  raw bytes of the generated PDF certificate
     * @param certificateFileName  file name for the attachment
     */
    boolean sendParticipationCertificateEmail(String toEmail, String studentName,
                                              String competitionName, String eventDate,
                                              String collegeName, byte[] certificatePdfBytes,
                                              String certificateFileName);

    /** Immutable value object carrying per-event display data and QR pass for the confirmation email. */
    record EventDetails(String eventName, String venue, String time, String token, byte[] qrImageBytes) {
        public EventDetails(String eventName, String venue, String time) {
            this(eventName, venue, time, null, null);
        }
    }
}

package com.example.backend.service;

import com.example.backend.entity.Event;
import com.example.backend.entity.StudentRegistration;

public interface CertificateService {

    /**
     * Generates an official, beautifully styled Certificate of Participation PDF in memory
     * for a participant with confirmed attendance in the specified event.
     *
     * @param student   the student registration record
     * @param event     the competition / event
     * @param eventDate human-readable event date (e.g. "October 15, 2026")
     * @return raw PDF bytes
     */
    byte[] generateParticipationCertificatePdf(StudentRegistration student, Event event, String eventDate);

    /**
     * Generates a unique, official verification certificate ID.
     */
    String generateCertificateId(StudentRegistration student, Event event);
}

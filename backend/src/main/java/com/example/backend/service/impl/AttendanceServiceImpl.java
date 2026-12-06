package com.example.backend.service.impl;

import com.example.backend.dto.AttendanceRecordDto;
import com.example.backend.dto.AttendanceScanRequestDto;
import com.example.backend.dto.AttendanceScanResponseDto;
import com.example.backend.dto.AttendanceSummaryDto;
import com.example.backend.entity.*;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.*;
import com.example.backend.service.AttendanceService;
import com.example.backend.service.EmailService;
import com.example.backend.service.QrCodeService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class AttendanceServiceImpl implements AttendanceService {

    private static final Logger log = LoggerFactory.getLogger(AttendanceServiceImpl.class);
    private static final DateTimeFormatter DISPLAY_FORMATTER = DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a");
    private static final DateTimeFormatter ISO_FORMATTER = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    private final AttendanceRepository attendanceRepository;
    private final StudentRegistrationRepository registrationRepository;
    private final EventRepository eventRepository;
    private final OrganizerRepository organizerRepository;
    private final StaffRepository staffRepository;
    private final StaffEventAssignmentRepository assignmentRepository;
    private final StudentMarkRepository studentMarkRepository;
    private final QrCodeService qrCodeService;
    private final AdminRepository adminRepository;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private EmailService emailService;

    public void setEmailService(EmailService emailService) {
        this.emailService = emailService;
    }

    @org.springframework.beans.factory.annotation.Autowired
    public AttendanceServiceImpl(AttendanceRepository attendanceRepository,
                                 StudentRegistrationRepository registrationRepository,
                                 EventRepository eventRepository,
                                 OrganizerRepository organizerRepository,
                                 StaffRepository staffRepository,
                                 StaffEventAssignmentRepository assignmentRepository,
                                 StudentMarkRepository studentMarkRepository,
                                 QrCodeService qrCodeService,
                                 AdminRepository adminRepository) {
        this.attendanceRepository = attendanceRepository;
        this.registrationRepository = registrationRepository;
        this.eventRepository = eventRepository;
        this.organizerRepository = organizerRepository;
        this.staffRepository = staffRepository;
        this.assignmentRepository = assignmentRepository;
        this.studentMarkRepository = studentMarkRepository;
        this.qrCodeService = qrCodeService;
        this.adminRepository = adminRepository;
    }

    public AttendanceServiceImpl(AttendanceRepository attendanceRepository,
                                 StudentRegistrationRepository registrationRepository,
                                 EventRepository eventRepository,
                                 OrganizerRepository organizerRepository,
                                 StaffRepository staffRepository,
                                 StaffEventAssignmentRepository assignmentRepository,
                                 StudentMarkRepository studentMarkRepository,
                                 QrCodeService qrCodeService) {
        this(attendanceRepository, registrationRepository, eventRepository, organizerRepository,
                staffRepository, assignmentRepository, studentMarkRepository, qrCodeService, null);
    }

    // ── Helper methods for organizer authorization & event matching ────────────

    private Long resolveStaffId(String cleanEmail) {
        Organizer organizer = organizerRepository.findByEmailIgnoreCase(cleanEmail).orElse(null);
        if (organizer != null && organizer.getStaff() != null) {
            return organizer.getStaff().getId();
        }
        return staffRepository.findByEmailIgnoreCase(cleanEmail)
                .map(Staff::getId)
                .orElse(null);
    }

    private Long resolveOrganizerId(String cleanEmail) {
        return organizerRepository.findByEmailIgnoreCase(cleanEmail)
                .map(Organizer::getId)
                .orElse(null);
    }

    public boolean isOrganizerAssignedToEvent(String cleanEmail, Event event) {
        if (cleanEmail == null || event == null) return false;
        // 1. Check direct organizer email match first (0 DB queries)
        if (event.getOrganizerEmail() != null && event.getOrganizerEmail().trim().equalsIgnoreCase(cleanEmail.trim())) {
            return true;
        }
        // 2. Admins have global permission across all events
        if (adminRepository != null && adminRepository.existsByEmailIgnoreCase(cleanEmail)) {
            return true;
        }
        // 3. Organizer ID match
        Long organizerId = resolveOrganizerId(cleanEmail);
        if (organizerId != null && organizerId.equals(event.getCreatedByOrganizerId())) {
            return true;
        }
        // 4. Staff assignment
        Long staffId = resolveStaffId(cleanEmail);
        if (staffId != null && assignmentRepository.existsByStaffIdAndEventId(staffId, event.getId())) {
            return true;
        }
        return false;
    }

    private String cleanToken(String rawToken) {
        if (rawToken == null) return "";
        String token = rawToken.trim();

        // Strip leading label prefixes like "TOKEN:" or "TOKEN :" or "PASS:"
        if (token.toUpperCase().startsWith("TOKEN:")) {
            token = token.substring(6).trim();
        } else if (token.toUpperCase().startsWith("TOKEN :")) {
            token = token.substring(7).trim();
        } else if (token.toUpperCase().startsWith("PASS:")) {
            token = token.substring(5).trim();
        }

        // Handle JSON payloads like {"token": "..."}
        if (token.startsWith("{") && token.endsWith("}") && token.contains("\"token\"")) {
            int idx = token.indexOf("\"token\"");
            int colon = token.indexOf(":", idx);
            if (colon != -1) {
                int firstQuote = token.indexOf("\"", colon);
                if (firstQuote != -1) {
                    int secondQuote = token.indexOf("\"", firstQuote + 1);
                    if (secondQuote != -1) {
                        token = token.substring(firstQuote + 1, secondQuote);
                    }
                }
            }
        }
        // Handle URLs like http://localhost:8081/api/public/attendance/qr/ATT-XXXX
        if (token.contains("/qr/")) {
            token = token.substring(token.lastIndexOf("/qr/") + 4);
        } else if (token.startsWith("http://") || token.startsWith("https://")) {
            if (token.contains("token=")) {
                token = token.substring(token.indexOf("token=") + 6);
            } else {
                int lastSlash = token.lastIndexOf('/');
                if (lastSlash != -1 && lastSlash < token.length() - 1) {
                    token = token.substring(lastSlash + 1);
                }
            }
        }
        if (token.contains("?")) {
            token = token.substring(0, token.indexOf('?'));
        }
        if (token.contains("&")) {
            token = token.substring(0, token.indexOf('&'));
        }
        return token.replaceAll("[\"']", "").trim();
    }

    private boolean studentMatchesEvent(StudentRegistration reg, Event event) {
        if (reg == null || event == null) {
            return false;
        }
        if (reg.getCompetition() == null || reg.getCompetition().trim().isEmpty()) {
            return false;
        }
        String studentComp = reg.getCompetition().trim().toLowerCase();
        String evName = event.getName() != null ? event.getName().trim().toLowerCase() : "";
        String compName = event.getCompetitionName() != null ? event.getCompetitionName().trim().toLowerCase() : "";

        // Support comma, semicolon, or newline separated competitions
        String[] parts = studentComp.split("[,;\\n]");
        for (String p : parts) {
            String part = p.trim().replaceAll("[^a-zA-Z0-9 ]", "").toLowerCase();
            String cleanEvName = evName.replaceAll("[^a-zA-Z0-9 ]", "").toLowerCase();
            String cleanCompName = compName.replaceAll("[^a-zA-Z0-9 ]", "").toLowerCase();

            if (part.isEmpty() || "unassigned".equals(part)) continue;
            if (!cleanEvName.isEmpty() && (part.equals(cleanEvName) || cleanEvName.contains(part) || part.contains(cleanEvName))) {
                return true;
            }
            if (!cleanCompName.isEmpty() && (part.equals(cleanCompName) || cleanCompName.contains(part) || part.contains(cleanCompName))) {
                return true;
            }
        }
        return false;
    }

    private List<Event> getOrganizerEvents(String cleanEmail) {
        if (cleanEmail == null || cleanEmail.trim().isEmpty()) {
            return Collections.emptyList();
        }

        // Admins can manage all events
        if (adminRepository != null && adminRepository.existsByEmailIgnoreCase(cleanEmail)) {
            return eventRepository.findAll();
        }

        Map<Long, Event> eventMap = new LinkedHashMap<>();

        // Staff assignments
        Long staffId = resolveStaffId(cleanEmail);
        if (staffId != null) {
            List<StaffEventAssignment> assignments = assignmentRepository.findByStaffId(staffId);
            for (StaffEventAssignment a : assignments) {
                if (a.getEvent() != null) {
                    eventMap.put(a.getEvent().getId(), a.getEvent());
                }
            }
        }

        // Creator or organizer email
        Long organizerId = resolveOrganizerId(cleanEmail);
        List<Event> allEvents = eventRepository.findAll();
        for (Event e : allEvents) {
            boolean isOwner = (organizerId != null && organizerId.equals(e.getCreatedByOrganizerId()))
                    || (e.getOrganizerEmail() != null && e.getOrganizerEmail().trim().equalsIgnoreCase(cleanEmail.trim()));
            if (isOwner) {
                eventMap.put(e.getId(), e);
            }
        }

        return new ArrayList<>(eventMap.values());
    }

    // ── Token creation & retrieval ─────────────────────────────────────────────

    @Override
    @Transactional
    public Attendance getOrCreateAttendance(StudentRegistration registration, Event event) {
        if (registration == null || event == null) {
            throw new IllegalArgumentException("Registration and Event must not be null.");
        }

        Optional<Attendance> existing = attendanceRepository
                .findByStudentRegistrationIdAndEventId(registration.getId(), event.getId());
        if (existing.isPresent()) {
            return existing.get();
        }

        String secureToken = qrCodeService.generateSecureToken();
        Attendance attendance = Attendance.builder()
                .token(secureToken)
                .studentRegistration(registration)
                .event(event)
                .attendanceStatus("PENDING")
                .build();

        return attendanceRepository.save(attendance);
    }

    @Override
    @Transactional
    public List<Attendance> generateTokensForRegistrations(List<StudentRegistration> registrations) {
        if (registrations == null || registrations.isEmpty()) {
            return Collections.emptyList();
        }

        List<Event> allEvents = eventRepository.findAll();
        List<Attendance> attendances = new ArrayList<>();

        for (StudentRegistration reg : registrations) {
            for (Event ev : allEvents) {
                if (studentMatchesEvent(reg, ev)) {
                    attendances.add(getOrCreateAttendance(reg, ev));
                }
            }
        }

        return attendances;
    }

    @Override
    public List<Attendance> getAttendancesForStudent(Long studentRegistrationId) {
        if (studentRegistrationId == null) {
            return Collections.emptyList();
        }
        return attendanceRepository.findByStudentRegistrationId(studentRegistrationId);
    }

    // ── QR Code scan & mark attendance ────────────────────────────────────────

    @Override
    @Transactional
    public AttendanceScanResponseDto scanAndMarkAttendance(String organizerEmail, AttendanceScanRequestDto request) {
        String cleanEmail = organizerEmail != null ? organizerEmail.trim().toLowerCase() : "";
        if (cleanEmail.isEmpty()) {
            throw new AccessDeniedException("Authentication required to mark attendance.");
        }

        String rawToken = request != null ? request.getToken() : null;
        String token = cleanToken(rawToken);

        if (token.isEmpty()) {
            throw new IllegalArgumentException("Invalid QR code: Scanned QR token is required.");
        }

        // 1. Backend verification: QR token is valid
        Attendance attendance = attendanceRepository.findByToken(token)
                .or(() -> attendanceRepository.findByTokenIgnoreCase(token))
                .orElse(null);

        // Fallback: If not found by direct token, check if user entered/scanned a roll number or email
        if (attendance == null) {
            StudentRegistration participantFallback = registrationRepository.findFirstByRollNumberIgnoreCase(token)
                    .or(() -> registrationRepository.findFirstByEmailIgnoreCase(token))
                    .orElse(null);

            if (participantFallback != null) {
                // Determine event for this participant
                List<Event> myEvents = getOrganizerEvents(cleanEmail);
                Event matchedEvent = null;
                if (request.getEventId() != null) {
                    matchedEvent = eventRepository.findById(request.getEventId()).orElse(null);
                }
                if (matchedEvent == null && !myEvents.isEmpty()) {
                    for (Event ev : myEvents) {
                        if (studentMatchesEvent(participantFallback, ev)) {
                            matchedEvent = ev;
                            break;
                        }
                    }
                    if (matchedEvent == null) {
                        matchedEvent = myEvents.get(0);
                    }
                }
                if (matchedEvent != null) {
                    attendance = getOrCreateAttendance(participantFallback, matchedEvent);
                }
            }
        }

        if (attendance == null) {
            throw new IllegalArgumentException("Invalid QR code: No registered participant found for token '" + token + "'.");
        }

        // 2. Backend verification: Participant exists
        StudentRegistration participant = attendance.getStudentRegistration();
        if (participant == null) {
            throw new ResourceNotFoundException("Participant record not found for this QR token.");
        }

        // 3. Backend verification: Event exists and participant belongs to event
        Event event = attendance.getEvent();
        if (event == null) {
            throw new ResourceNotFoundException("Event not found for this QR token.");
        }

        // Event matching when scanner is set to a specific event
        if (request.getEventId() != null && !request.getEventId().equals(event.getId())) {
            Event requestedEvent = eventRepository.findById(request.getEventId()).orElse(null);
            String requestedName = requestedEvent != null ? requestedEvent.getName() : "Event #" + request.getEventId();
            throw new IllegalArgumentException("This QR pass is for event '" + event.getName()
                    + "', but the scanner is set to '" + requestedName + "'. Attendance not marked.");
        }

        boolean isLinked = (attendance.getStudentRegistration() != null
                && attendance.getStudentRegistration().getId().equals(participant.getId())
                && attendance.getEvent() != null
                && attendance.getEvent().getId().equals(event.getId()))
                || studentMatchesEvent(participant, event);
        if (!isLinked) {
            throw new IllegalArgumentException("Student '" + participant.getStudentName()
                    + "' is not registered for event '" + event.getName() + "'.");
        }

        // 4. Backend verification: Participant belongs to the logged-in organizer
        if (!isOrganizerAssignedToEvent(cleanEmail, event)) {
            throw new AccessDeniedException("Access Denied: You are not authorized to mark attendance for event '"
                    + event.getName() + "'. This event is assigned to another organizer.");
        }

        // 5. Backend verification: Attendance has not already been marked
        if ("PRESENT".equalsIgnoreCase(attendance.getAttendanceStatus())) {
            String priorTime = (attendance.getAttendanceTime() != null)
                    ? attendance.getAttendanceTime().format(DISPLAY_FORMATTER)
                    : "earlier session";
            throw new IllegalStateException("Attendance already marked for participant '"
                    + participant.getStudentName() + "' (" + participant.getRollNumber() + ") in '" + event.getName() + "' at " + priorTime + ".");
        }

        // 6. Save attendance
        LocalDateTime now = LocalDateTime.now();
        Organizer organizer = organizerRepository.findByEmailIgnoreCase(cleanEmail).orElse(null);

        attendance.setAttendanceStatus("PRESENT");
        attendance.setAttendanceTime(now);
        attendance.setMarkedByOrganizerEmail(cleanEmail);
        if (organizer != null) {
            attendance.setOrganizer(organizer);
        }
        attendanceRepository.save(attendance);

        // 7. Synchronize with StudentMark record so existing mark entry & reports stay consistent
        StudentMark markRecord = studentMarkRepository
                .findByStudentRegistrationIdAndEventId(participant.getId(), event.getId())
                .orElse(null);

        if (markRecord == null) {
            markRecord = StudentMark.builder()
                    .studentRegistration(participant)
                    .event(event)
                    .attendanceStatus("Present")
                    .enteredByOrganizerEmail(cleanEmail)
                    .build();
        } else {
            markRecord.setAttendanceStatus("Present");
            markRecord.setEnteredByOrganizerEmail(cleanEmail);
        }
        studentMarkRepository.save(markRecord);

        log.info("✅ QR Attendance successfully marked for student='{}' (Roll: {}), event='{}', organizer='{}'",
                participant.getStudentName(), participant.getRollNumber(), event.getName(), cleanEmail);

        return AttendanceScanResponseDto.builder()
                .success(true)
                .message("Attendance successfully marked for " + participant.getStudentName() + "!")
                .attendanceId(attendance.getId())
                .token(attendance.getToken())
                .studentRegistrationId(participant.getId())
                .studentName(participant.getStudentName())
                .rollNumber(participant.getRollNumber())
                .email(participant.getEmail())
                .college(participant.getCollege())
                .department(participant.getDepartment())
                .lotName(participant.getLotName())
                .eventId(event.getId())
                .eventName(event.getName())
                .competitionName(event.getCompetitionName())
                .attendanceStatus("PRESENT")
                .attendanceTime(now)
                .scanTime(now.format(ISO_FORMATTER))
                .markedByOrganizerEmail(cleanEmail)
                .organizerName(organizer != null ? organizer.getName() : cleanEmail)
                .build();
    }

    // ── Organizer Attendance List & Summary ───────────────────────────────────

    @Override
    @Transactional
    public AttendanceSummaryDto getOrganizerAttendanceList(String organizerEmail, Long eventId, String search, String statusFilter) {
        String cleanEmail = organizerEmail != null ? organizerEmail.trim().toLowerCase() : "";
        if (cleanEmail.isEmpty()) {
            throw new AccessDeniedException("Authentication required to view attendance list.");
        }

        List<Event> myEvents = getOrganizerEvents(cleanEmail);
        if (myEvents.isEmpty()) {
            return AttendanceSummaryDto.builder()
                    .totalRegistered(0)
                    .totalPresent(0)
                    .totalPending(0)
                    .records(Collections.emptyList())
                    .build();
        }

        List<Event> targetEvents;
        if (eventId != null) {
            Event selected = myEvents.stream()
                    .filter(e -> e.getId().equals(eventId))
                    .findFirst()
                    .orElseThrow(() -> new AccessDeniedException("You are not authorized for event ID: " + eventId));
            targetEvents = List.of(selected);
        } else {
            targetEvents = myEvents;
        }

        // Ensure all registered students for these events have an Attendance record
        List<StudentRegistration> allRegistrations = registrationRepository.findAll();
        for (StudentRegistration reg : allRegistrations) {
            for (Event ev : targetEvents) {
                if (studentMatchesEvent(reg, ev)) {
                    getOrCreateAttendance(reg, ev);
                }
            }
        }

        Set<Long> targetEventIds = targetEvents.stream().map(Event::getId).collect(Collectors.toSet());
        List<Attendance> attendances = attendanceRepository.findByEventIdIn(targetEventIds);

        // Calculate totals across targeted events
        long totalRegistered = attendances.size();
        long totalPresent = attendances.stream()
                .filter(a -> "PRESENT".equalsIgnoreCase(a.getAttendanceStatus()))
                .count();
        long totalPending = totalRegistered - totalPresent;

        // Apply search filter (name, roll, college, email)
        String query = search != null ? search.trim().toLowerCase() : "";
        String statusQ = statusFilter != null ? statusFilter.trim().toUpperCase() : "ALL";

        List<AttendanceRecordDto> records = new ArrayList<>();
        for (Attendance a : attendances) {
            StudentRegistration reg = a.getStudentRegistration();
            Event ev = a.getEvent();
            if (reg == null || ev == null) continue;

            // Search filter
            if (!query.isEmpty()) {
                boolean matches = (reg.getStudentName() != null && reg.getStudentName().toLowerCase().contains(query))
                        || (reg.getRollNumber() != null && reg.getRollNumber().toLowerCase().contains(query))
                        || (reg.getCollege() != null && reg.getCollege().toLowerCase().contains(query))
                        || (reg.getEmail() != null && reg.getEmail().toLowerCase().contains(query))
                        || (ev.getName() != null && ev.getName().toLowerCase().contains(query));
                if (!matches) continue;
            }

            // Status filter
            String currentStatus = a.getAttendanceStatus() != null ? a.getAttendanceStatus().toUpperCase() : "PENDING";
            if (!"ALL".equals(statusQ) && !currentStatus.equals(statusQ)) {
                continue;
            }

            // Retrieve mark if entered
            Double mark = null;
            StudentMark sm = studentMarkRepository
                    .findByStudentRegistrationIdAndEventId(reg.getId(), ev.getId())
                    .orElse(null);
            if (sm != null) {
                mark = sm.getMark();
            }

            String formattedTime = a.getAttendanceTime() != null ? a.getAttendanceTime().format(DISPLAY_FORMATTER) : "–";

            records.add(AttendanceRecordDto.builder()
                    .id(a.getId())
                    .token(a.getToken())
                    .studentRegistrationId(reg.getId())
                    .studentName(reg.getStudentName())
                    .rollNumber(reg.getRollNumber())
                    .email(reg.getEmail())
                    .college(reg.getCollege())
                    .department(reg.getDepartment())
                    .lotName(reg.getLotName())
                    .eventId(ev.getId())
                    .eventName(ev.getName())
                    .attendanceStatus(currentStatus)
                    .attendanceTime(a.getAttendanceTime())
                    .formattedAttendanceTime(formattedTime)
                    .markedByOrganizerEmail(a.getMarkedByOrganizerEmail())
                    .mark(mark)
                    .build());
        }

        // Sort: PRESENT first, then by name
        records.sort((r1, r2) -> {
            boolean p1 = "PRESENT".equalsIgnoreCase(r1.getAttendanceStatus());
            boolean p2 = "PRESENT".equalsIgnoreCase(r2.getAttendanceStatus());
            if (p1 != p2) return p1 ? -1 : 1;
            return String.valueOf(r1.getStudentName()).compareToIgnoreCase(String.valueOf(r2.getStudentName()));
        });

        return AttendanceSummaryDto.builder()
                .totalRegistered(totalRegistered)
                .totalPresent(totalPresent)
                .totalPending(totalPending)
                .records(records)
                .build();
    }

    @Override
    public byte[] getQrCodeImageByToken(String token, int size) {
        if (token == null || token.trim().isEmpty()) {
            throw new IllegalArgumentException("Token cannot be empty.");
        }
        Attendance attendance = attendanceRepository.findByToken(token.trim())
                .or(() -> attendanceRepository.findByTokenIgnoreCase(token.trim()))
                .orElseThrow(() -> new ResourceNotFoundException("Attendance record not found for token: " + token));

        int dimension = size > 0 ? size : 300;
        return qrCodeService.generateQrCodeImage(attendance.getToken(), dimension, dimension);
    }

    @Override
    @Transactional
    public int sendQrCodeEmailForRegistration(Long registrationId) {
        if (registrationId == null) {
            throw new IllegalArgumentException("Registration ID is required.");
        }
        StudentRegistration reg = registrationRepository.findById(registrationId)
                .orElseThrow(() -> new ResourceNotFoundException("Student registration not found with ID: " + registrationId));
        return sendQrCodesForRegistrationList(List.of(reg));
    }

    @Override
    @Transactional
    public int sendQrCodeEmailsForCollege(String collegeRegistrationId) {
        if (collegeRegistrationId == null || collegeRegistrationId.trim().isEmpty()) {
            throw new IllegalArgumentException("College Registration ID is required.");
        }
        List<StudentRegistration> registrations = registrationRepository.findByCollegeRegistrationId(collegeRegistrationId.trim());
        if (registrations.isEmpty()) {
            throw new ResourceNotFoundException("No student registrations found for College Registration ID: " + collegeRegistrationId);
        }
        return sendQrCodesForRegistrationList(registrations);
    }

    @Override
    @Transactional
    public int sendQrCodeEmailsForStudent(String email) {
        if (email == null || email.trim().isEmpty()) {
            throw new IllegalArgumentException("Email is required.");
        }
        List<StudentRegistration> registrations = registrationRepository.findByEmailIgnoreCase(email.trim());
        if (registrations.isEmpty()) {
            throw new ResourceNotFoundException("No student registrations found for email: " + email);
        }
        return sendQrCodesForRegistrationList(registrations);
    }

    private int sendQrCodesForRegistrationList(List<StudentRegistration> registrations) {
        if (registrations == null || registrations.isEmpty() || emailService == null) {
            log.warn("Cannot send QR codes: registrations empty or EmailService not wired.");
            return 0;
        }

        // Ensure QR tokens are generated for each registration and event
        generateTokensForRegistrations(registrations);

        List<Event> allEvents = eventRepository.findAll();
        int sentCount = 0;

        for (StudentRegistration reg : registrations) {
            String toEmail = reg.getEmail();
            String studentName = reg.getStudentName();
            if (toEmail == null || toEmail.trim().isEmpty()) {
                continue;
            }

            String assignedLot = (reg.getLotName() != null && !reg.getLotName().trim().isEmpty())
                    ? reg.getLotName().trim()
                    : "Assigned at Campus";

            String compField = reg.getCompetition();
            if (compField == null || compField.trim().isEmpty() || "Unassigned".equalsIgnoreCase(compField.trim())) {
                continue;
            }

            String[] compNames = compField.split(",");
            for (String raw : compNames) {
                String cName = raw.trim();
                if (cName.isEmpty() || "Unassigned".equalsIgnoreCase(cName)) continue;

                Event matchedEvent = allEvents.stream()
                        .filter(e -> (e.getName() != null && e.getName().equalsIgnoreCase(cName))
                                || (e.getCompetitionName() != null && e.getCompetitionName().equalsIgnoreCase(cName)))
                        .findFirst()
                        .orElse(null);

                if (matchedEvent == null) {
                    matchedEvent = allEvents.stream()
                            .filter(e -> (e.getName() != null && (e.getName().toLowerCase().contains(cName.toLowerCase()) || cName.toLowerCase().contains(e.getName().toLowerCase())))
                                    || (e.getCompetitionName() != null && (e.getCompetitionName().toLowerCase().contains(cName.toLowerCase()) || cName.toLowerCase().contains(e.getCompetitionName().toLowerCase()))))
                            .findFirst()
                            .orElse(null);
                }

                if (matchedEvent != null) {
                    Attendance att = getOrCreateAttendance(reg, matchedEvent);
                    String token = att.getToken();
                    byte[] qrBytes = qrCodeService.generateQrCodeImage(token, 260, 260);
                    String venue = (matchedEvent.getVenue() != null && !matchedEvent.getVenue().isBlank())
                            ? matchedEvent.getVenue()
                            : "ANJAC College Campus";
                    String time = (matchedEvent.getTime() != null && !matchedEvent.getTime().isBlank())
                            ? matchedEvent.getTime()
                            : (matchedEvent.getEventDate() != null ? matchedEvent.getEventDate() : "10:00 AM");

                    EmailService.EventDetails singlePass = new EmailService.EventDetails(
                            matchedEvent.getName(), venue, time, token, qrBytes);

                    boolean sent = emailService.sendRegistrationConfirmationEmail(
                            toEmail, studentName, assignedLot, List.of(singlePass));
                    if (sent) {
                        sentCount++;
                        log.info("✅ Sent distinct QR pass for student='{}' ({}), competition='{}', token='{}'",
                                studentName, toEmail, matchedEvent.getName(), token);
                    }
                }
            }
        }
        return sentCount;
    }
}

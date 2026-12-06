package com.example.backend.service.impl;

import com.example.backend.dto.CompetitionLotGroupDto;
import com.example.backend.dto.PublishWinnersRequestDto;
import com.example.backend.dto.StudentRegistrationDto;
import com.example.backend.dto.WinnerDto;
import com.example.backend.dto.WinnerItemRequestDto;
import com.example.backend.entity.Attendance;
import com.example.backend.entity.Event;
import com.example.backend.entity.StudentMark;
import com.example.backend.entity.StudentRegistration;
import com.example.backend.entity.WinnerAnnouncement;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.AttendanceRepository;
import com.example.backend.repository.EventRepository;
import com.example.backend.repository.StudentMarkRepository;
import com.example.backend.repository.StudentRegistrationRepository;
import com.example.backend.repository.WinnerAnnouncementRepository;
import com.example.backend.service.CertificateService;
import com.example.backend.service.EmailService;
import com.example.backend.service.WinnerAnnouncementService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.CompletableFuture;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Slf4j
@Service
public class WinnerAnnouncementServiceImpl implements WinnerAnnouncementService {

    private final WinnerAnnouncementRepository winnerRepository;
    private final EventRepository eventRepository;
    private final StudentRegistrationRepository studentRegistrationRepository;
    private final StudentMarkRepository studentMarkRepository;
    private final AttendanceRepository attendanceRepository;
    private final EmailService emailService;
    private final CertificateService certificateService;

    public WinnerAnnouncementServiceImpl(
            WinnerAnnouncementRepository winnerRepository,
            EventRepository eventRepository,
            StudentRegistrationRepository studentRegistrationRepository,
            StudentMarkRepository studentMarkRepository,
            AttendanceRepository attendanceRepository,
            EmailService emailService,
            CertificateService certificateService) {
        this.winnerRepository = winnerRepository;
        this.eventRepository = eventRepository;
        this.studentRegistrationRepository = studentRegistrationRepository;
        this.studentMarkRepository = studentMarkRepository;
        this.attendanceRepository = attendanceRepository;
        this.emailService = emailService;
        this.certificateService = certificateService;
    }

    private boolean studentMatchesEvent(StudentRegistration reg, Event event) {
        if (reg == null || reg.getCompetition() == null || reg.getCompetition().trim().isEmpty() || event == null) {
            return false;
        }
        String studentComp = reg.getCompetition().trim().toLowerCase();
        if (event.getName() != null && !event.getName().trim().isEmpty()) {
            if (studentComp.contains(event.getName().trim().toLowerCase())) {
                return true;
            }
        }
        if (event.getCompetitionName() != null && !event.getCompetitionName().trim().isEmpty()) {
            if (studentComp.contains(event.getCompetitionName().trim().toLowerCase())) {
                return true;
            }
        }
        return false;
    }

    private int compareLotNames(String s1, String s2) {
        if (s1 == null && s2 == null) return 0;
        if (s1 == null) return 1;
        if (s2 == null) return -1;

        String str1 = s1.trim();
        String str2 = s2.trim();

        Pattern p = Pattern.compile("^(.*?)(?:\\s*#?\\s*)(\\d+)(.*?)$", Pattern.CASE_INSENSITIVE);
        Matcher m1 = p.matcher(str1);
        Matcher m2 = p.matcher(str2);

        if (m1.matches() && m2.matches()) {
            String prefix1 = m1.group(1).trim().toLowerCase();
            String prefix2 = m2.group(1).trim().toLowerCase();
            int prefixCmp = prefix1.compareTo(prefix2);
            if (prefixCmp != 0) return prefixCmp;
            try {
                long num1 = Long.parseLong(m1.group(2));
                long num2 = Long.parseLong(m2.group(2));
                int numCmp = Long.compare(num1, num2);
                if (numCmp != 0) return numCmp;
                String suffix1 = m1.group(3).trim().toLowerCase();
                String suffix2 = m2.group(3).trim().toLowerCase();
                return suffix1.compareTo(suffix2);
            } catch (NumberFormatException ignored) {
            }
        }
        return str1.compareToIgnoreCase(str2);
    }

    private String resolvePrizeTitle(int rank) {
        return switch (rank) {
            case 1 -> "1st Prize (Winner)";
            case 2 -> "2nd Prize (Runner-up)";
            case 3 -> "3rd Prize";
            default -> rank + "th Prize";
        };
    }

    @Override
    public List<CompetitionLotGroupDto> getCompleteMarksOverview(Long eventId) {
        if (eventRepository == null || studentRegistrationRepository == null) {
            return Collections.emptyList();
        }

        List<Event> targetEvents;
        if (eventId != null) {
            Event ev = eventRepository.findById(eventId).orElse(null);
            if (ev == null) return Collections.emptyList();
            targetEvents = List.of(ev);
        } else {
            targetEvents = eventRepository.findAll();
        }

        List<StudentRegistration> allStudents = studentRegistrationRepository.findAll();
        List<CompetitionLotGroupDto> allGroups = new ArrayList<>();

        for (Event event : targetEvents) {
            List<StudentRegistration> eventStudents = allStudents.stream()
                    .filter(s -> studentMatchesEvent(s, event))
                    .collect(Collectors.toList());

            if (eventStudents.isEmpty()) continue;

            Map<String, List<StudentRegistration>> lotMap = new LinkedHashMap<>();
            for (StudentRegistration s : eventStudents) {
                String lot = (s.getLotName() != null && !s.getLotName().trim().isEmpty())
                        ? s.getLotName().trim()
                        : "Unassigned LOT";
                lotMap.computeIfAbsent(lot, k -> new ArrayList<>()).add(s);
            }

            List<CompetitionLotGroupDto> eventLotGroups = new ArrayList<>();

            for (Map.Entry<String, List<StudentRegistration>> entry : lotMap.entrySet()) {
                String lotName = entry.getKey();
                List<StudentRegistration> members = entry.getValue();

                int presentCount = 0;
                int absentCount = 0;
                Double commonMark = null;
                String collegeName = null;
                String collegeRegId = null;
                List<StudentRegistrationDto> memberDtos = new ArrayList<>();

                for (StudentRegistration reg : members) {
                    if (collegeName == null && reg.getCollege() != null) {
                        collegeName = reg.getCollege();
                    }
                    if (collegeRegId == null && reg.getCollegeRegistrationId() != null) {
                        collegeRegId = reg.getCollegeRegistrationId();
                    }

                    Double markVal = null;
                    String attendanceVal = "Absent";
                    if (studentMarkRepository != null) {
                        StudentMark sm = studentMarkRepository
                                .findByStudentRegistrationIdAndEventId(reg.getId(), event.getId())
                                .orElse(null);
                        if (sm != null) {
                            markVal = sm.getMark();
                            if (sm.getAttendanceStatus() != null && !sm.getAttendanceStatus().trim().isEmpty()) {
                                attendanceVal = sm.getAttendanceStatus();
                            }
                        }
                    }

                    if (commonMark == null && markVal != null) {
                        commonMark = markVal;
                    }

                    if ("Present".equalsIgnoreCase(attendanceVal)) {
                        presentCount++;
                    } else {
                        absentCount++;
                    }

                    memberDtos.add(StudentRegistrationDto.builder()
                            .id(reg.getId())
                            .studentName(reg.getStudentName())
                            .rollNumber(reg.getRollNumber())
                            .email(reg.getEmail())
                            .phone(reg.getPhone())
                            .year(reg.getYear())
                            .college(reg.getCollege())
                            .department(reg.getDepartment())
                            .competition(event.getName())
                            .teamName(reg.getTeamName())
                            .lotName(reg.getLotName())
                            .collegeRegistrationId(reg.getCollegeRegistrationId())
                            .eventId(event.getId())
                            .eventName(event.getName())
                            .mark(markVal)
                            .attendanceStatus(attendanceVal)
                            .build());
                }

                if (commonMark != null) {
                    for (StudentRegistrationDto mDto : memberDtos) {
                        mDto.setMark(commonMark);
                    }
                }

                eventLotGroups.add(CompetitionLotGroupDto.builder()
                        .lotName(lotName)
                        .eventId(event.getId())
                        .eventName(event.getName())
                        .collegeName(collegeName)
                        .collegeRegistrationId(collegeRegId)
                        .mark(commonMark)
                        .totalMembers(members.size())
                        .presentCount(presentCount)
                        .absentCount(absentCount)
                        .members(memberDtos)
                        .build());
            }

            // Calculate ranks
            List<CompetitionLotGroupDto> lotsWithMarks = eventLotGroups.stream()
                    .filter(g -> g.getMark() != null)
                    .sorted((a, b) -> Double.compare(b.getMark(), a.getMark()))
                    .collect(Collectors.toList());

            int currentRank = 1;
            for (int i = 0; i < lotsWithMarks.size(); i++) {
                if (i > 0 && Double.compare(lotsWithMarks.get(i).getMark(), lotsWithMarks.get(i - 1).getMark()) != 0) {
                    currentRank = i + 1;
                }
                lotsWithMarks.get(i).setRank(currentRank);
            }

            eventLotGroups.sort((g1, g2) -> compareLotNames(g1.getLotName(), g2.getLotName()));
            allGroups.addAll(eventLotGroups);
        }

        return allGroups;
    }

    @Override
    public List<WinnerDto> getPublishedWinners(Long eventId) {
        List<WinnerAnnouncement> announcements;
        if (eventId != null) {
            announcements = winnerRepository.findByEventIdOrderByRankAsc(eventId);
        } else {
            announcements = winnerRepository.findAllByOrderByEventIdAscRankAsc();
        }
        return mapToWinnerDtos(announcements);
    }

    @Override
    public List<WinnerDto> getAllOfficialPublishedWinners() {
        List<WinnerAnnouncement> announcements = winnerRepository.findByStatusOrderByEventIdAscRankAsc("PUBLISHED");
        return mapToWinnerDtos(announcements);
    }

    private List<WinnerDto> mapToWinnerDtos(List<WinnerAnnouncement> announcements) {
        if (announcements.isEmpty()) return Collections.emptyList();

        List<StudentRegistration> allStudents = studentRegistrationRepository.findAll();
        List<WinnerDto> dtos = new ArrayList<>();

        for (WinnerAnnouncement wa : announcements) {
            Event ev = wa.getEvent();
            List<StudentRegistrationDto> memberDtos = allStudents.stream()
                    .filter(s -> studentMatchesEvent(s, ev))
                    .filter(s -> s.getLotName() != null && s.getLotName().trim().equalsIgnoreCase(wa.getLotName().trim()))
                    .map(reg -> {
                        String att = "Absent";
                        if (studentMarkRepository != null) {
                            StudentMark sm = studentMarkRepository.findByStudentRegistrationIdAndEventId(reg.getId(), ev.getId()).orElse(null);
                            if (sm != null && sm.getAttendanceStatus() != null) {
                                att = sm.getAttendanceStatus();
                            }
                        }
                        return StudentRegistrationDto.builder()
                                .id(reg.getId())
                                .studentName(reg.getStudentName())
                                .rollNumber(reg.getRollNumber())
                                .email(reg.getEmail())
                                .phone(reg.getPhone())
                                .year(reg.getYear())
                                .college(reg.getCollege())
                                .department(reg.getDepartment())
                                .competition(ev.getName())
                                .lotName(reg.getLotName())
                                .collegeRegistrationId(reg.getCollegeRegistrationId())
                                .eventId(ev.getId())
                                .eventName(ev.getName())
                                .mark(wa.getMark())
                                .attendanceStatus(att)
                                .build();
                    })
                    .collect(Collectors.toList());

            dtos.add(WinnerDto.builder()
                    .id(wa.getId())
                    .eventId(ev.getId())
                    .eventName(ev.getName())
                    .eventCategory(ev.getCategory())
                    .eventVenue(ev.getVenue())
                    .eventTime(ev.getTime())
                    .lotName(wa.getLotName())
                    .collegeName(wa.getCollegeName())
                    .collegeRegistrationId(wa.getCollegeRegistrationId())
                    .mark(wa.getMark())
                    .rank(wa.getRank())
                    .prizeTitle(wa.getPrizeTitle())
                    .totalMembers(memberDtos.size())
                    .publishedByAdminEmail(wa.getPublishedByAdminEmail())
                    .status(wa.getStatus())
                    .publishedAt(wa.getPublishedAt())
                    .members(memberDtos)
                    .build());
        }

        return dtos;
    }

    @Override
    @Transactional
    public List<WinnerDto> publishWinners(String adminEmail, PublishWinnersRequestDto request) {
        if (request == null || request.getEventId() == null) {
            throw new IllegalArgumentException("Event ID is required to publish winners.");
        }

        Event event = eventRepository.findById(request.getEventId())
                .orElseThrow(() -> new ResourceNotFoundException("Event not found with ID: " + request.getEventId()));

        String cleanAdminEmail = (adminEmail != null && !adminEmail.trim().isEmpty())
                ? adminEmail.trim().toLowerCase()
                : "admin@college.edu";

        // 1. Fetch complete marks overview for this event
        List<CompetitionLotGroupDto> overview = getCompleteMarksOverview(event.getId());

        // 2. Filter to LOTs with valid marks
        List<CompetitionLotGroupDto> lotsWithMarks = overview.stream()
                .filter(g -> g.getMark() != null && g.getMark() >= 0)
                .sorted((a, b) -> Double.compare(b.getMark(), a.getMark()))
                .collect(Collectors.toList());

        if (lotsWithMarks.isEmpty()) {
            throw new IllegalStateException("Cannot publish winners for \"" + event.getName()
                    + "\" because organizers have not entered any LOT marks yet.");
        }

        // 3. Determine selected winning LOTs
        List<WinnerAnnouncement> winnersToSave = new ArrayList<>();

        if (request.getCustomWinners() != null && !request.getCustomWinners().isEmpty()) {
            // Admin provided explicit custom winner mapping
            for (WinnerItemRequestDto item : request.getCustomWinners()) {
                CompetitionLotGroupDto matchedLot = lotsWithMarks.stream()
                        .filter(g -> g.getLotName().equalsIgnoreCase(item.getLotName().trim()))
                        .findFirst()
                        .orElse(null);

                if (matchedLot != null) {
                    int rank = (item.getRank() != null && item.getRank() > 0) ? item.getRank() : 1;
                    String prize = (item.getPrizeTitle() != null && !item.getPrizeTitle().trim().isEmpty())
                            ? item.getPrizeTitle().trim()
                            : resolvePrizeTitle(rank);

                    winnersToSave.add(WinnerAnnouncement.builder()
                            .event(event)
                            .lotName(matchedLot.getLotName())
                            .collegeName(matchedLot.getCollegeName())
                            .collegeRegistrationId(matchedLot.getCollegeRegistrationId())
                            .mark(matchedLot.getMark())
                            .rank(rank)
                            .prizeTitle(prize)
                            .totalMembers(matchedLot.getTotalMembers())
                            .publishedByAdminEmail(cleanAdminEmail)
                            .status("PUBLISHED")
                            .publishedAt(LocalDateTime.now())
                            .build());
                }
            }
        } else {
            // Use topCount: Top 1, Top 3, Top 5, or custom N
            int count = (request.getTopCount() != null && request.getTopCount() > 0)
                    ? request.getTopCount()
                    : 3; // Default to Top 3

            int limit = Math.min(count, lotsWithMarks.size());
            int rankCounter = 1;

            for (int i = 0; i < limit; i++) {
                CompetitionLotGroupDto lot = lotsWithMarks.get(i);
                if (i > 0 && Double.compare(lot.getMark(), lotsWithMarks.get(i - 1).getMark()) != 0) {
                    rankCounter = i + 1;
                }
                String prize = resolvePrizeTitle(rankCounter);

                winnersToSave.add(WinnerAnnouncement.builder()
                        .event(event)
                        .lotName(lot.getLotName())
                        .collegeName(lot.getCollegeName())
                        .collegeRegistrationId(lot.getCollegeRegistrationId())
                        .mark(lot.getMark())
                        .rank(rankCounter)
                        .prizeTitle(prize)
                        .totalMembers(lot.getTotalMembers())
                        .publishedByAdminEmail(cleanAdminEmail)
                        .status("PUBLISHED")
                        .publishedAt(LocalDateTime.now())
                        .build());
            }
        }

        if (winnersToSave.isEmpty()) {
            throw new IllegalStateException("No valid LOT winners could be selected for publication.");
        }

        // 4. Clear any previous published winners for this event to keep results official and clean
        winnerRepository.deleteByEventId(event.getId());

        // 5. Persist the official winners
        List<WinnerAnnouncement> savedWinners = winnerRepository.saveAll(winnersToSave);

        // 6 & 7. Asynchronously generate certificates & dispatch emails in the background so the HTTP response returns immediately without timing out!
        asyncDispatchWinnerEmailsAndCertificates(savedWinners, event, cleanAdminEmail);

        return mapToWinnerDtos(savedWinners);
    }

    private void asyncDispatchWinnerEmailsAndCertificates(List<WinnerAnnouncement> savedWinners, Event event, String cleanAdminEmail) {
        CompletableFuture.runAsync(() -> {
            try {
                // (a) Automatically dispatch congratulation emails to EVERY student in the winning LOTs!
                List<StudentRegistration> allStudents = studentRegistrationRepository.findAll();

                int emailCount = 0;
                for (WinnerAnnouncement wa : savedWinners) {
                    List<StudentRegistration> winningStudents = allStudents.stream()
                            .filter(s -> studentMatchesEvent(s, event))
                            .filter(s -> s.getLotName() != null && s.getLotName().trim().equalsIgnoreCase(wa.getLotName().trim()))
                            .collect(Collectors.toList());

                    for (StudentRegistration student : winningStudents) {
                        if (student.getEmail() != null && !student.getEmail().trim().isEmpty()) {
                            try {
                                boolean sent = emailService.sendWinnerCongratulationsEmail(
                                        student.getEmail().trim(),
                                        student.getStudentName(),
                                        event.getName(),
                                        wa.getPrizeTitle(),
                                        wa.getRank(),
                                        wa.getLotName(),
                                        student.getCollege()
                                );
                                if (sent) emailCount++;
                            } catch (Exception ex) {
                                log.error("[WINNER-EMAIL] Error dispatching email to student {}: {}", student.getEmail(), ex.getMessage());
                            }
                        }
                    }
                }

                log.info("🎉 Official Winners Announcement published for event '{}' by admin '{}'. Total winning LOTs: {}, winner emails dispatched: {}",
                        event.getName(), cleanAdminEmail, savedWinners.size(), emailCount);

                // (b) Automatically generate and send Participation Certificates to ALL confirmed attendees of this event!
                Map<Long, StudentRegistration> attendedStudentsMap = new LinkedHashMap<>();

                // Students with confirmed Attendance records (status = PRESENT)
                if (attendanceRepository != null) {
                    List<Attendance> confirmedAttendances = attendanceRepository.findByEventIdAndAttendanceStatusIgnoreCase(event.getId(), "PRESENT");
                    for (Attendance att : confirmedAttendances) {
                        if (att.getStudentRegistration() != null) {
                            attendedStudentsMap.put(att.getStudentRegistration().getId(), att.getStudentRegistration());
                        }
                    }
                }

                // Students with confirmed StudentMark records (status = Present)
                if (studentMarkRepository != null) {
                    List<StudentMark> confirmedMarks = studentMarkRepository.findByEventId(event.getId()).stream()
                            .filter(sm -> "Present".equalsIgnoreCase(sm.getAttendanceStatus()))
                            .collect(Collectors.toList());
                    for (StudentMark sm : confirmedMarks) {
                        if (sm.getStudentRegistration() != null) {
                            attendedStudentsMap.put(sm.getStudentRegistration().getId(), sm.getStudentRegistration());
                        }
                    }
                }

                // Winning students also receive their participation certificate
                for (WinnerAnnouncement wa : savedWinners) {
                    List<StudentRegistration> winningStudents = allStudents.stream()
                            .filter(s -> studentMatchesEvent(s, event))
                            .filter(s -> s.getLotName() != null && s.getLotName().trim().equalsIgnoreCase(wa.getLotName().trim()))
                            .collect(Collectors.toList());
                    for (StudentRegistration ws : winningStudents) {
                        attendedStudentsMap.put(ws.getId(), ws);
                    }
                }

                int certEmailCount = 0;
                String eventDateStr = (event.getEventDate() != null && !event.getEventDate().trim().isEmpty())
                        ? event.getEventDate().trim()
                        : "October 15, 2026";

                if (certificateService != null) {
                    for (StudentRegistration student : attendedStudentsMap.values()) {
                        if (student.getEmail() != null && !student.getEmail().trim().isEmpty()) {
                            try {
                                byte[] pdfBytes = certificateService.generateParticipationCertificatePdf(student, event, eventDateStr);
                                String safeFileName = String.format("Participation_Certificate_%s_%s.pdf",
                                        event.getName().replaceAll("[^a-zA-Z0-9]", "_"),
                                        student.getStudentName().replaceAll("[^a-zA-Z0-9]", "_"));

                                boolean sent = emailService.sendParticipationCertificateEmail(
                                        student.getEmail().trim(),
                                        student.getStudentName(),
                                        event.getName(),
                                        eventDateStr,
                                        student.getCollege(),
                                        pdfBytes,
                                        safeFileName
                                );
                                if (sent) certEmailCount++;
                            } catch (Exception ex) {
                                log.error("[CERTIFICATE-EMAIL] Error dispatching certificate to student {}: {}",
                                        student.getEmail(), ex.getMessage());
                            }
                        }
                    }
                }

                log.info("📜 Dispatched {} Participation Certificate PDFs to confirmed attendees for event '{}'.",
                        certEmailCount, event.getName());
            } catch (Exception e) {
                log.error("[WINNER-ASYNC-DISPATCH] Unexpected error while dispatching winner emails/certificates: {}", e.getMessage(), e);
            }
        });
    }
}

package com.example.backend.service.impl;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.StudentRegistrationDto;
import com.example.backend.entity.Event;
import com.example.backend.entity.StudentMark;
import com.example.backend.entity.StudentRegistration;
import com.example.backend.exception.DuplicateEmailException;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.EventRepository;
import com.example.backend.repository.StudentMarkRepository;
import com.example.backend.repository.StudentRegistrationRepository;
import com.example.backend.service.StudentRegistrationService;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.time.LocalTime;
import java.time.Duration;
import java.time.format.DateTimeFormatter;

@Service
public class StudentRegistrationServiceImpl implements StudentRegistrationService {

    private static final Pattern EMAIL_PATTERN =
            Pattern.compile("^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$", Pattern.CASE_INSENSITIVE);
    private static final Pattern COLLEGE_OR_DEPT_NAME_PATTERN =
            Pattern.compile("^(?=.*\\p{L})[\\p{L}\\p{M}\\s&'.-]+$");
    private static final Pattern PERSON_NAME_PATTERN =
            Pattern.compile("^(?=.*\\p{L})[\\p{L}\\p{M}\\s'.-]+$");

    private final StudentRegistrationRepository registrationRepository;
    private final EventRepository eventRepository;
    private final StudentMarkRepository studentMarkRepository;

    private void validateEmail(String email, String roleOrLabel) {
        if (email == null || email.trim().isEmpty()) {
            throw new IllegalArgumentException(roleOrLabel + " Email is required.");
        }
        if (!EMAIL_PATTERN.matcher(email.trim()).matches()) {
            throw new IllegalArgumentException("Please enter a valid email address.");
        }
    }

    private void validateCollegeName(String collegeName) {
        if (collegeName == null || !COLLEGE_OR_DEPT_NAME_PATTERN.matcher(collegeName.trim()).matches()) {
            throw new IllegalArgumentException("Please enter a valid college name.");
        }
    }

    private void validateDepartmentName(String departmentName) {
        if (departmentName != null && !departmentName.trim().isEmpty()
                && !COLLEGE_OR_DEPT_NAME_PATTERN.matcher(departmentName.trim()).matches()) {
            throw new IllegalArgumentException("Please enter a valid department name.");
        }
    }

    private void validateLeaderName(String leaderName) {
        if (leaderName == null || !PERSON_NAME_PATTERN.matcher(leaderName.trim()).matches()) {
            throw new IllegalArgumentException("Please enter a valid leader name.");
        }
    }

    private void validateStudentName(String studentName) {
        if (studentName == null || !PERSON_NAME_PATTERN.matcher(studentName.trim()).matches()) {
            throw new IllegalArgumentException("Please enter a valid student name.");
        }
    }

    public StudentRegistrationServiceImpl(StudentRegistrationRepository registrationRepository) {
        this(registrationRepository, null, null);
    }

    public StudentRegistrationServiceImpl(StudentRegistrationRepository registrationRepository,
                                          EventRepository eventRepository) {
        this(registrationRepository, eventRepository, null);
    }

    @org.springframework.beans.factory.annotation.Autowired
    public StudentRegistrationServiceImpl(StudentRegistrationRepository registrationRepository,
                                          EventRepository eventRepository,
                                          StudentMarkRepository studentMarkRepository) {
        this.registrationRepository = registrationRepository;
        this.eventRepository = eventRepository;
        this.studentMarkRepository = studentMarkRepository;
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

    @Override
    public List<StudentRegistrationDto> getAllRegistrations(String search, String eventName) {
        String querySearch = (search != null && !search.trim().isEmpty()) ? search.trim() : null;
        String queryEvent = (eventName != null && !eventName.trim().isEmpty() && !eventName.equalsIgnoreCase("ALL")) ? eventName.trim() : null;

        List<StudentRegistration> registrations = registrationRepository.searchRegistrations(querySearch, queryEvent);

        if (eventRepository == null) {
            return registrations.stream()
                    .map(this::mapToDto)
                    .collect(Collectors.toList());
        }

        List<Event> allEvents = eventRepository.findAll();
        List<Event> targetEvents;
        if (queryEvent != null) {
            targetEvents = allEvents.stream()
                    .filter(e -> (e.getName() != null && e.getName().equalsIgnoreCase(queryEvent))
                            || (e.getCompetitionName() != null && e.getCompetitionName().equalsIgnoreCase(queryEvent)))
                    .collect(Collectors.toList());
            if (targetEvents.isEmpty()) {
                targetEvents = allEvents;
            }
        } else {
            targetEvents = allEvents;
        }

        List<StudentRegistrationDto> result = new ArrayList<>();

        for (StudentRegistration reg : registrations) {
            boolean matchedAny = false;
            for (Event ev : targetEvents) {
                if (studentMatchesEvent(reg, ev)) {
                    matchedAny = true;
                    Double markVal = null;
                    String attendanceVal = "Absent";
                    if (studentMarkRepository != null && ev.getId() != null) {
                        StudentMark sm = studentMarkRepository.findByStudentRegistrationIdAndEventId(reg.getId(), ev.getId()).orElse(null);
                        if (sm != null) {
                            markVal = sm.getMark();
                            attendanceVal = (sm.getAttendanceStatus() != null && !sm.getAttendanceStatus().trim().isEmpty())
                                    ? sm.getAttendanceStatus()
                                    : "Absent";
                        }
                    }

                    StudentRegistrationDto dto = StudentRegistrationDto.builder()
                            .id(reg.getId())
                            .studentName(reg.getStudentName())
                            .rollNumber(reg.getRollNumber())
                            .email(reg.getEmail())
                            .phone(reg.getPhone())
                            .year(reg.getYear())
                            .college(reg.getCollege())
                            .department(reg.getDepartment())
                            .competition(ev.getName())
                            .teamName(reg.getTeamName())
                            .foodType(reg.getFoodType())
                            .registrationFee(reg.getRegistrationFee())
                            .collegeRegistrationId(reg.getCollegeRegistrationId())
                            .registeredAt(reg.getRegisteredAt())
                            .paymentStatus(reg.getPaymentStatus())
                            .razorpayOrderId(reg.getRazorpayOrderId())
                            .razorpayPaymentId(reg.getRazorpayPaymentId())
                            .lotName(reg.getLotName())
                            .eventId(ev.getId())
                            .eventName(ev.getName())
                            .mark(markVal)
                            .attendanceStatus(attendanceVal)
                            .build();

                    result.add(dto);
                }
            }

            if (!matchedAny) {
                Double markVal = null;
                if (studentMarkRepository != null && reg.getId() != null) {
                    List<StudentMark> marks = studentMarkRepository.findByStudentRegistrationId(reg.getId());
                    if (!marks.isEmpty()) {
                        markVal = marks.get(0).getMark();
                    }
                }

                StudentRegistrationDto dto = StudentRegistrationDto.builder()
                        .id(reg.getId())
                        .studentName(reg.getStudentName())
                        .rollNumber(reg.getRollNumber())
                        .email(reg.getEmail())
                        .phone(reg.getPhone())
                        .year(reg.getYear())
                        .college(reg.getCollege())
                        .department(reg.getDepartment())
                        .competition(reg.getCompetition())
                        .teamName(reg.getTeamName())
                        .foodType(reg.getFoodType())
                        .registrationFee(reg.getRegistrationFee())
                        .collegeRegistrationId(reg.getCollegeRegistrationId())
                        .registeredAt(reg.getRegisteredAt())
                        .paymentStatus(reg.getPaymentStatus())
                        .razorpayOrderId(reg.getRazorpayOrderId())
                        .razorpayPaymentId(reg.getRazorpayPaymentId())
                        .lotName(reg.getLotName())
                        .eventName(reg.getCompetition())
                        .mark(markVal)
                        .build();

                result.add(dto);
            }
        }

        return result;
    }

    @Override
    public StudentRegistrationDto getRegistrationById(Long id) {
        StudentRegistration registration = registrationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Registration not found with ID: " + id));
        return mapToDto(registration);
    }

    @Override
    public byte[] exportRegistrationsToExcel(String search, String eventName) {
        List<StudentRegistrationDto> dtos = getAllRegistrations(search, eventName);

        try (org.apache.poi.ss.usermodel.Workbook workbook = new org.apache.poi.xssf.usermodel.XSSFWorkbook();
             java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream()) {
            
            org.apache.poi.ss.usermodel.Sheet sheet = workbook.createSheet("Registrations");

            org.apache.poi.ss.usermodel.Row headerRow = sheet.createRow(0);
            String[] headers = {"ID", "Student Name", "Roll Number", "Email", "Phone", "Year", "College", "Department", "Lot Name", "Event/Competition", "Team Name", "Food Type", "Fee (Rs)", "Mark"};
            
            for (int i = 0; i < headers.length; i++) {
                org.apache.poi.ss.usermodel.Cell cell = headerRow.createCell(i);
                cell.setCellValue(headers[i]);
            }

            int rowIdx = 1;
            for (StudentRegistrationDto reg : dtos) {
                org.apache.poi.ss.usermodel.Row row = sheet.createRow(rowIdx++);
                row.createCell(0).setCellValue(reg.getId() != null ? reg.getId() : 0);
                row.createCell(1).setCellValue(reg.getStudentName() != null ? reg.getStudentName() : "");
                row.createCell(2).setCellValue(reg.getRollNumber() != null ? reg.getRollNumber() : "");
                row.createCell(3).setCellValue(reg.getEmail() != null ? reg.getEmail() : "");
                row.createCell(4).setCellValue(reg.getPhone() != null ? reg.getPhone() : "");
                row.createCell(5).setCellValue(reg.getYear() != null ? reg.getYear() : "");
                row.createCell(6).setCellValue(reg.getCollege() != null ? reg.getCollege() : "");
                row.createCell(7).setCellValue(reg.getDepartment() != null ? reg.getDepartment() : "");
                row.createCell(8).setCellValue(reg.getLotName() != null ? reg.getLotName() : "");
                row.createCell(9).setCellValue(reg.getEventName() != null ? reg.getEventName() : (reg.getCompetition() != null ? reg.getCompetition() : ""));
                row.createCell(10).setCellValue(reg.getTeamName() != null ? reg.getTeamName() : "");
                row.createCell(11).setCellValue(reg.getFoodType() != null ? reg.getFoodType() : "");
                row.createCell(12).setCellValue(reg.getRegistrationFee() != null ? reg.getRegistrationFee() : 0.0);
                row.createCell(13).setCellValue(reg.getMark() != null ? String.valueOf(reg.getMark()) : "-");
            }

            workbook.write(out);
            return out.toByteArray();
        } catch (java.io.IOException e) {
            throw new RuntimeException("Failed to export registrations to Excel", e);
        }
    }

    @Override
    public ApiResponse checkEmailAvailability(String email, String collegeRegistrationId) {
        if (email == null || email.trim().isEmpty()) {
            return new ApiResponse("Email is required.", false);
        }
        String cleanEmail = email.trim();
        if (!EMAIL_PATTERN.matcher(cleanEmail).matches()) {
            return new ApiResponse("Please enter a valid email address.", false);
        }

        boolean exists;
        if (collegeRegistrationId != null && !collegeRegistrationId.trim().isEmpty()) {
            exists = registrationRepository.existsByEmailIgnoreCaseAndCollegeRegistrationIdNot(cleanEmail, collegeRegistrationId.trim());
        } else {
            exists = registrationRepository.existsByEmailIgnoreCase(cleanEmail);
        }

        if (exists) {
            return new ApiResponse("Email '" + cleanEmail + "' is already registered in the system. Please use a different email address.", false);
        }

        return new ApiResponse("Email is available.", true);
    }

    @Override
    public ApiResponse checkCollegeAvailability(String college, String collegeRegistrationId) {
        if (college == null || !COLLEGE_OR_DEPT_NAME_PATTERN.matcher(college.trim()).matches()) {
            return new ApiResponse("Please enter a valid college name.", false);
        }
        String cleanCollege = college.trim();
        boolean exists;
        if (collegeRegistrationId != null && !collegeRegistrationId.trim().isEmpty()) {
            exists = registrationRepository.existsByCollegeIgnoreCaseAndCollegeRegistrationIdNot(cleanCollege, collegeRegistrationId.trim());
        } else {
            exists = registrationRepository.existsByCollegeIgnoreCase(cleanCollege);
        }

        if (exists) {
            return new ApiResponse("This college is already registered.", false);
        }

        return new ApiResponse("College is available.", true);
    }

    @Override
    @org.springframework.transaction.annotation.Transactional
    public StudentRegistrationDto createRegistration(StudentRegistrationDto dto) {
        if (dto.getStudentName() == null || dto.getStudentName().trim().isEmpty()) {
            throw new IllegalArgumentException("Student Name is required.");
        }
        if ("Leader".equalsIgnoreCase(dto.getRollNumber())) {
            validateLeaderName(dto.getStudentName());
        } else {
            validateStudentName(dto.getStudentName());
        }
        validateCollegeName(dto.getCollege());
        validateDepartmentName(dto.getDepartment());
        if (dto.getCompetition() == null || dto.getCompetition().trim().isEmpty()) {
            throw new IllegalArgumentException("Competition Name is required.");
        }

        String collegeName = dto.getCollege().trim();
        validateEmail(dto.getEmail(), "Student / Leader");
        String email = dto.getEmail().trim();

        boolean collegeExists;
        if (dto.getCollegeRegistrationId() != null && !dto.getCollegeRegistrationId().trim().isEmpty()) {
            collegeExists = registrationRepository.existsByCollegeIgnoreCaseAndCollegeRegistrationIdNot(collegeName, dto.getCollegeRegistrationId().trim());
        } else {
            collegeExists = registrationRepository.existsByCollegeIgnoreCase(collegeName);
        }
        if (collegeExists) {
            // Allow if this is an existing student from the same college registering for another competition
            boolean isSameStudentCollege = false;
            try {
                List<StudentRegistration> existingSameEmail = registrationRepository.findByEmailIgnoreCase(email);
                isSameStudentCollege = existingSameEmail != null && existingSameEmail.stream()
                        .anyMatch(r -> r.getCollege() != null && r.getCollege().equalsIgnoreCase(collegeName));
            } catch (Exception ignored) {}
            if (!isSameStudentCollege) {
                throw new IllegalArgumentException("This college is already registered.");
            }
        }

        List<String> competitions = Arrays.stream(dto.getCompetition().split("[,;]"))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .distinct()
                .collect(Collectors.toList());
        if (competitions.isEmpty()) {
            competitions = List.of("Unassigned");
        }

        // Each registration record represents an individual competition.
        // Validate that this student is not already registered for the exact same competition.
        for (String comp : competitions) {
            boolean alreadyRegisteredForComp;
            if (dto.getCollegeRegistrationId() != null && !dto.getCollegeRegistrationId().trim().isEmpty()) {
                alreadyRegisteredForComp = registrationRepository.existsByEmailIgnoreCaseAndCompetitionIgnoreCaseAndCollegeRegistrationIdNot(
                        email, comp, dto.getCollegeRegistrationId().trim())
                        || registrationRepository.existsByEmailIgnoreCaseAndCompetitionIgnoreCase(email, comp);
            } else {
                alreadyRegisteredForComp = registrationRepository.existsByEmailIgnoreCaseAndCompetitionIgnoreCase(email, comp);
            }
            if (alreadyRegisteredForComp) {
                throw new DuplicateEmailException("Email '" + email + "' is already registered for competition '" + comp + "'. Each registration must be for a different competition.");
            }
        }

        // Check max participants limit for each event
        for (String comp : competitions) {
            if (eventRepository != null && !"Unassigned".equalsIgnoreCase(comp)) {
                Event event = eventRepository.findByNameIgnoreCase(comp).orElse(null);
                if (event != null && event.getMaxParticipants() != null && event.getMaxParticipants() > 0) {
                    long currentCount = 0;
                    if (dto.getCollegeRegistrationId() != null && !dto.getCollegeRegistrationId().trim().isEmpty()) {
                        currentCount = registrationRepository.countByCollegeRegistrationIdAndCompetitionIgnoreCase(dto.getCollegeRegistrationId().trim(), event.getName());
                    } else {
                        currentCount = registrationRepository.countByCollegeIgnoreCaseAndCompetitionIgnoreCase(dto.getCollege().trim(), event.getName());
                    }
                    if (currentCount >= event.getMaxParticipants()) {
                        throw new IllegalArgumentException("Event '" + event.getName() + "' allows a maximum of " + event.getMaxParticipants() + " student(s) per college. Your college has already reached this limit.");
                    }
                }
            }
        }

        List<StudentRegistration> savedList = new ArrayList<>();
        Double feePerComp = (dto.getRegistrationFee() != null && dto.getRegistrationFee() > 0)
                ? dto.getRegistrationFee()
                : 200.0;

        for (String comp : competitions) {
            StudentRegistration registration = StudentRegistration.builder()
                    .studentName(dto.getStudentName().trim())
                    .rollNumber(dto.getRollNumber() != null ? dto.getRollNumber().trim() : "")
                    .email(email)
                    .phone(dto.getPhone() != null && !dto.getPhone().trim().isEmpty() ? dto.getPhone().trim() : "N/A")
                    .year(dto.getYear() != null && !dto.getYear().trim().isEmpty() ? dto.getYear().trim() : "I")
                    .college(dto.getCollege().trim())
                    .department(dto.getDepartment() != null && !dto.getDepartment().trim().isEmpty() ? dto.getDepartment().trim() : "General")
                    .competition(comp)
                    .teamName(dto.getTeamName() != null ? dto.getTeamName().trim() : "")
                    .foodType(dto.getFoodType() != null && !dto.getFoodType().trim().isEmpty() ? dto.getFoodType().trim() : "VEG")
                    .registrationFee(feePerComp)
                    .collegeRegistrationId(dto.getCollegeRegistrationId())
                    .build();

            StudentRegistration saved = registrationRepository.save(registration);
            savedList.add(saved);
        }

        return mapToDto(savedList.get(0));
    }

    @Override
    @org.springframework.transaction.annotation.Transactional
    public List<StudentRegistrationDto> createBatchRegistrations(List<StudentRegistrationDto> dtos) {
        if (dtos == null || dtos.isEmpty()) {
            throw new IllegalArgumentException("Student registrations list cannot be empty.");
        }

        String collegeRegId = dtos.get(0).getCollegeRegistrationId();

        // Validate College Name uniqueness
        if (dtos.get(0).getCollege() != null && !dtos.get(0).getCollege().trim().isEmpty()) {
            String batchCollege = dtos.get(0).getCollege().trim();
            boolean collegeExists;
            if (collegeRegId != null && !collegeRegId.trim().isEmpty()) {
                collegeExists = registrationRepository.existsByCollegeIgnoreCaseAndCollegeRegistrationIdNot(batchCollege, collegeRegId.trim());
            } else {
                collegeExists = registrationRepository.existsByCollegeIgnoreCase(batchCollege);
            }
            if (collegeExists) {
                throw new IllegalArgumentException("This college is already registered.");
            }
        }

        // 1. Validate in-batch uniqueness and Gmail format
        Set<String> batchEmails = new HashSet<>();
        for (int i = 0; i < dtos.size(); i++) {
            StudentRegistrationDto dto = dtos.get(i);
            if (dto.getStudentName() == null || dto.getStudentName().trim().isEmpty()) {
                throw new IllegalArgumentException("Student Name is required for Student #" + (i + 1) + ".");
            }
            if ("Leader".equalsIgnoreCase(dto.getRollNumber())) {
                validateLeaderName(dto.getStudentName());
            } else {
                validateStudentName(dto.getStudentName());
            }
            if (dto.getCollege() != null && !dto.getCollege().trim().isEmpty()) {
                validateCollegeName(dto.getCollege());
            }
            validateDepartmentName(dto.getDepartment());
            if (dto.getEmail() == null || dto.getEmail().trim().isEmpty()) {
                throw new IllegalArgumentException("Student Email is required for Student #" + (i + 1) + ".");
            }

            String cleanEmail = dto.getEmail().trim().toLowerCase();
            validateEmail(cleanEmail, "Student #" + (i + 1));

            if (!batchEmails.add(cleanEmail)) {
                throw new DuplicateEmailException("Duplicate email '" + dto.getEmail().trim() + "' entered multiple times in the registration form. Each student must have a unique email address.");
            }

            // Check database for existing email in another college registration
            if (collegeRegId != null && !collegeRegId.trim().isEmpty()) {
                if (registrationRepository.existsByEmailIgnoreCaseAndCollegeRegistrationIdNot(cleanEmail, collegeRegId.trim())) {
                    throw new DuplicateEmailException("Email '" + dto.getEmail().trim() + "' is already registered under another college delegation. Please use a unique email address.");
                }
            } else {
                if (registrationRepository.existsByEmailIgnoreCase(cleanEmail)) {
                    throw new DuplicateEmailException("Email '" + dto.getEmail().trim() + "' is already registered in the system. Please use a unique email address.");
                }
            }
        }

        List<StudentRegistration> existingForCollege = (collegeRegId != null && !collegeRegId.trim().isEmpty())
                ? new ArrayList<>(registrationRepository.findByCollegeRegistrationId(collegeRegId.trim()))
                : new ArrayList<>();

        List<StudentRegistration> savedEntities = new ArrayList<>();

        for (int i = 0; i < dtos.size(); i++) {
            StudentRegistrationDto dto = dtos.get(i);
            String studentEmail = dto.getEmail().trim();
            String studentName = dto.getStudentName().trim();
            String college = (dto.getCollege() != null && !dto.getCollege().trim().isEmpty()) ? dto.getCollege().trim() : "General Delegation";
            String department = (dto.getDepartment() != null && !dto.getDepartment().trim().isEmpty()) ? dto.getDepartment().trim() : "General";
            String phone = (dto.getPhone() != null && !dto.getPhone().trim().isEmpty()) ? dto.getPhone().trim() : "N/A";
            String rollNumber = (dto.getRollNumber() != null && !dto.getRollNumber().trim().isEmpty()) ? dto.getRollNumber().trim() : ("S" + (i + 1));
            String year = (dto.getYear() != null && !dto.getYear().trim().isEmpty()) ? dto.getYear().trim() : "I";
            String competition = (dto.getCompetition() != null && !dto.getCompetition().trim().isEmpty()) ? dto.getCompetition().trim() : "Unassigned";
            String teamName = dto.getTeamName() != null ? dto.getTeamName().trim() : "";
            String foodType = (dto.getFoodType() != null && !dto.getFoodType().trim().isEmpty()) ? dto.getFoodType().trim() : "VEG";
            Double fee = dto.getRegistrationFee() != null ? dto.getRegistrationFee() : 200.0;

            // Check if student already exists in DB to prevent duplicate insertion
            StudentRegistration reg = null;
            if (dto.getId() != null) {
                reg = registrationRepository.findById(dto.getId()).orElse(null);
            }
            if (reg == null && !existingForCollege.isEmpty()) {
                reg = existingForCollege.stream()
                        .filter(e -> e.getEmail().equalsIgnoreCase(studentEmail))
                        .findFirst()
                        .orElse(null);
                if (reg == null && i < existingForCollege.size()) {
                    reg = existingForCollege.get(i);
                }
            }

            if (reg == null) {
                reg = new StudentRegistration();
            }

            reg.setStudentName(studentName);
            reg.setRollNumber(rollNumber);
            reg.setEmail(studentEmail);
            reg.setPhone(phone);
            reg.setYear(year);
            reg.setCollege(college);
            reg.setDepartment(department);
            reg.setCompetition(competition);
            reg.setTeamName(teamName);
            reg.setFoodType(foodType);
            reg.setRegistrationFee(fee);
            reg.setCollegeRegistrationId(collegeRegId);

            savedEntities.add(registrationRepository.save(reg));
        }

        return savedEntities.stream().map(this::mapToDto).collect(Collectors.toList());
    }

    @Override
    @org.springframework.transaction.annotation.Transactional
    public List<StudentRegistrationDto> updateEventAssignments(List<StudentRegistrationDto> dtos) {
        if (dtos == null || dtos.isEmpty()) {
            return List.of();
        }

        // 1. Group all requested events per student to validate cross-event time conflicts and duplicates
        Map<String, Set<String>> studentEventsMap = new java.util.HashMap<>();
        Map<String, Set<String>> eventStudentsMap = new java.util.HashMap<>();

        for (StudentRegistrationDto dto : dtos) {
            String studentKey = (dto.getId() != null)
                    ? String.valueOf(dto.getId())
                    : (dto.getEmail() != null ? dto.getEmail().trim().toLowerCase() : "");

            String compStr = (dto.getCompetition() != null && !dto.getCompetition().trim().isEmpty())
                    ? dto.getCompetition().trim()
                    : "Unassigned";

            if (!"Unassigned".equalsIgnoreCase(compStr) && !studentKey.isEmpty()) {
                String[] split = compStr.split(",");
                for (String cName : split) {
                    String cleanName = cName.trim();
                    if (cleanName.isEmpty() || "Unassigned".equalsIgnoreCase(cleanName)) continue;

                    // Prevent same student selected twice for same event
                    eventStudentsMap.computeIfAbsent(cleanName.toLowerCase(), k -> new HashSet<>());
                    if (!eventStudentsMap.get(cleanName.toLowerCase()).add(studentKey)) {
                        throw new IllegalArgumentException("The same student cannot be selected more than once for event '" + cleanName + "'.");
                    }

                    studentEventsMap.computeIfAbsent(studentKey, k -> new HashSet<>()).add(cleanName);
                }
            }
        }

        // 2. Validate time conflict: A student cannot participate in two events at the same time
        if (eventRepository != null) {
            for (Map.Entry<String, Set<String>> entry : studentEventsMap.entrySet()) {
                Set<String> comps = entry.getValue();
                if (comps.size() > 1) {
                    List<Event> assignedEvents = new ArrayList<>();
                    for (String cName : comps) {
                        eventRepository.findByNameIgnoreCase(cName).ifPresent(assignedEvents::add);
                    }

                    for (int i = 0; i < assignedEvents.size(); i++) {
                        for (int j = i + 1; j < assignedEvents.size(); j++) {
                            Event e1 = assignedEvents.get(i);
                            Event e2 = assignedEvents.get(j);
                            String time1 = (e1.getTime() != null && !e1.getTime().trim().isEmpty()) ? e1.getTime() : e1.getEventDate();
                            String time2 = (e2.getTime() != null && !e2.getTime().trim().isEmpty()) ? e2.getTime() : e2.getEventDate();
                            if (areTimesConflicting(time1, time2)) {
                                throw new IllegalArgumentException("Student cannot participate in both '" + e1.getName() + "' (" + time1 + ") and '" + e2.getName() + "' (" + time2 + ") — the gap between event times must be at least 2 hours.");
                            }
                        }
                    }
                }
            }
        }

        // 3. Apply updates to entities
        List<StudentRegistration> updatedEntities = new ArrayList<>();
        for (StudentRegistrationDto dto : dtos) {
            StudentRegistration reg;
            if (dto.getId() != null) {
                reg = registrationRepository.findById(dto.getId())
                        .orElseThrow(() -> new ResourceNotFoundException("Student registration not found with ID: " + dto.getId()));
            } else if (dto.getCollegeRegistrationId() != null && dto.getEmail() != null) {
                List<StudentRegistration> existing = registrationRepository.findByCollegeRegistrationId(dto.getCollegeRegistrationId());
                reg = existing.stream()
                        .filter(e -> e.getEmail().equalsIgnoreCase(dto.getEmail().trim()))
                        .findFirst()
                        .orElseThrow(() -> new ResourceNotFoundException("Student registration not found for email: " + dto.getEmail()));
            } else {
                throw new IllegalArgumentException("Student ID or CollegeRegistrationId with Email is required for updating assignment.");
            }

            String newCompetition = (dto.getCompetition() != null && !dto.getCompetition().trim().isEmpty())
                    ? dto.getCompetition().trim()
                    : "Unassigned";

            // If updating competitions, validate max participants limit for any newly added events
            if (eventRepository != null && !"Unassigned".equalsIgnoreCase(newCompetition)) {
                String[] compNames = newCompetition.split(",");
                for (String cName : compNames) {
                    String cleanName = cName.trim();
                    if (cleanName.isEmpty() || "Unassigned".equalsIgnoreCase(cleanName)) continue;

                    Event event = eventRepository.findByNameIgnoreCase(cleanName).orElse(null);
                    if (event != null && event.getMaxParticipants() != null && event.getMaxParticipants() > 0) {
                        long currentCount = 0;
                        if (reg.getCollegeRegistrationId() != null && !reg.getCollegeRegistrationId().trim().isEmpty()) {
                            currentCount = registrationRepository.countByCollegeRegistrationIdAndCompetitionIgnoreCase(reg.getCollegeRegistrationId().trim(), event.getName());
                        } else if (reg.getCollege() != null && !reg.getCollege().trim().isEmpty()) {
                            currentCount = registrationRepository.countByCollegeIgnoreCaseAndCompetitionIgnoreCase(reg.getCollege().trim(), event.getName());
                        }
                        // Allow if this student already had this event
                        boolean alreadyHad = reg.getCompetition() != null &&
                                java.util.Arrays.stream(reg.getCompetition().split(","))
                                        .map(String::trim)
                                        .anyMatch(s -> s.equalsIgnoreCase(cleanName));
                        if (!alreadyHad && currentCount >= event.getMaxParticipants()) {
                            throw new IllegalArgumentException("Event '" + event.getName() + "' allows a maximum of " + event.getMaxParticipants() + " student(s) per college. Your college has already assigned " + currentCount + " student(s).");
                        }
                    }
                }
            }

            List<String> compList = Arrays.stream(newCompetition.split(","))
                    .map(String::trim)
                    .filter(s -> !s.isEmpty() && !"Unassigned".equalsIgnoreCase(s))
                    .distinct()
                    .collect(Collectors.toList());

            if (compList.isEmpty()) {
                reg.setCompetition("Unassigned");
                if (dto.getRegistrationFee() != null) {
                    reg.setRegistrationFee(dto.getRegistrationFee());
                }
                updatedEntities.add(registrationRepository.save(reg));
            } else {
                reg.setCompetition(compList.get(0));
                if (dto.getRegistrationFee() != null) {
                    reg.setRegistrationFee(dto.getRegistrationFee());
                }
                updatedEntities.add(registrationRepository.save(reg));

                // If multiple competitions, create/find a separate registration record for each additional competition
                List<StudentRegistration> existingForStudent = new ArrayList<>();
                try {
                    if (reg.getCollegeRegistrationId() != null && !reg.getCollegeRegistrationId().trim().isEmpty()) {
                        existingForStudent = registrationRepository.findByCollegeRegistrationId(reg.getCollegeRegistrationId());
                    } else if (reg.getEmail() != null) {
                        existingForStudent = registrationRepository.findByEmailIgnoreCase(reg.getEmail());
                    }
                } catch (Exception ignored) {}

                for (int k = 1; k < compList.size(); k++) {
                    String addComp = compList.get(k);
                    StudentRegistration extraReg = existingForStudent != null ? existingForStudent.stream()
                            .filter(r -> r.getEmail() != null && r.getEmail().equalsIgnoreCase(reg.getEmail())
                                    && r.getCompetition() != null && r.getCompetition().equalsIgnoreCase(addComp))
                            .findFirst().orElse(null) : null;

                    if (extraReg == null) {
                        extraReg = StudentRegistration.builder()
                                .studentName(reg.getStudentName())
                                .rollNumber(reg.getRollNumber())
                                .email(reg.getEmail())
                                .phone(reg.getPhone())
                                .year(reg.getYear())
                                .college(reg.getCollege())
                                .department(reg.getDepartment())
                                .collegeRegistrationId(reg.getCollegeRegistrationId())
                                .competition(addComp)
                                .teamName(reg.getTeamName())
                                .foodType(reg.getFoodType())
                                .registrationFee(dto.getRegistrationFee() != null ? dto.getRegistrationFee() : reg.getRegistrationFee())
                                .paymentStatus(reg.getPaymentStatus())
                                .lotName(reg.getLotName())
                                .razorpayOrderId(reg.getRazorpayOrderId())
                                .razorpayPaymentId(reg.getRazorpayPaymentId())
                                .build();
                        extraReg = registrationRepository.save(extraReg);
                    }
                    updatedEntities.add(extraReg);
                }
            }
        }

        return updatedEntities.stream().map(this::mapToDto).collect(Collectors.toList());
    }

    private String extractNormalizedTime(String raw) {
        if (raw == null || raw.trim().isEmpty()) {
            return "";
        }
        String s = raw.trim();
        if (s.contains("-")) {
            String[] parts = s.split("-");
            s = parts[parts.length - 1].trim();
        }
        return s.replaceAll("\\s+", "").toUpperCase();
    }

    private Integer parseTimeToMinutes(String rawTime) {
        if (rawTime == null || rawTime.trim().isEmpty()) {
            return null;
        }
        String s = rawTime.trim();
        if (s.contains("-")) {
            String[] parts = s.split("-");
            s = parts[parts.length - 1].trim();
        }
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("(\\d{1,2}):(\\d{2})\\s*(AM|PM)", java.util.regex.Pattern.CASE_INSENSITIVE).matcher(s);
        if (m.find()) {
            int hour = Integer.parseInt(m.group(1));
            int minute = Integer.parseInt(m.group(2));
            String ampm = m.group(3).toUpperCase();
            if ("PM".equals(ampm) && hour < 12) {
                hour += 12;
            } else if ("AM".equals(ampm) && hour == 12) {
                hour = 0;
            }
            return hour * 60 + minute;
        }
        return null;
    }

    private boolean areTimesConflicting(String time1, String time2) {
        Integer m1 = parseTimeToMinutes(time1);
        Integer m2 = parseTimeToMinutes(time2);
        if (m1 == null || m2 == null) {
            return false;
        }
        long diffMinutes = Math.abs(m1 - m2);
        // Conflict if the time gap is strictly less than 2 hours (120 minutes).
        // Gap >= 2 hours (>= 120 minutes) is ALLOWED. Exactly 2 hours (120 minutes) is ALLOWED.
        return diffMinutes < 120;
    }


    @Override
    public List<StudentRegistrationDto> getRegistrationsByCollegeRegistrationId(String collegeRegistrationId) {
        if (collegeRegistrationId == null || collegeRegistrationId.trim().isEmpty()) {
            return List.of();
        }
        return registrationRepository.findByCollegeRegistrationId(collegeRegistrationId.trim()).stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    @Override
    public List<String> getAllCollegeRegistrationIds() {
        return registrationRepository.findDistinctCollegeRegistrationIds();
    }

    @Override
    public List<StudentRegistrationDto> getLatestCollegeRegistration() {
        List<String> ids = getAllCollegeRegistrationIds();
        if (ids != null && !ids.isEmpty()) {
            return getRegistrationsByCollegeRegistrationId(ids.get(0));
        }
        return List.of();
    }

    @Override
    @org.springframework.transaction.annotation.Transactional
    public ApiResponse updateStudentEmail(String collegeRegistrationId, String oldEmail, String newEmail) {
        if (collegeRegistrationId == null || collegeRegistrationId.trim().isEmpty()) {
            return new ApiResponse("College Registration ID is required.", false);
        }
        if (newEmail == null || newEmail.trim().isEmpty()) {
            return new ApiResponse("New email address is required.", false);
        }
        String cleanNew = newEmail.trim().toLowerCase();
        if (!cleanNew.matches("^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,6}$")) {
            return new ApiResponse("Please provide a valid email address.", false);
        }

        // Check if new email is already used by another college delegation
        if (registrationRepository.existsByEmailIgnoreCaseAndCollegeRegistrationIdNot(cleanNew, collegeRegistrationId.trim())) {
            return new ApiResponse("Email '" + cleanNew + "' is already registered by another college delegation.", false);
        }

        List<StudentRegistration> regs = registrationRepository.findByCollegeRegistrationId(collegeRegistrationId.trim());
        if (regs == null || regs.isEmpty()) {
            return new ApiResponse("No registrations found for ID: " + collegeRegistrationId, false);
        }

        String cleanOld = (oldEmail != null) ? oldEmail.trim().toLowerCase() : "";
        boolean updated = false;

        for (StudentRegistration reg : regs) {
            boolean matchesOld = (cleanOld.length() > 0 && cleanOld.equalsIgnoreCase(reg.getEmail())) ||
                    ("Leader".equalsIgnoreCase(cleanOld) && "Leader".equalsIgnoreCase(reg.getRollNumber()));
            if (matchesOld) {
                reg.setEmail(cleanNew);
                updated = true;
            }
        }

        if (!updated) {
            // Fallback: If oldEmail is blank or matches leader
            if ("Leader".equalsIgnoreCase(cleanOld) || cleanOld.isEmpty()) {
                for (StudentRegistration reg : regs) {
                    if ("Leader".equalsIgnoreCase(reg.getRollNumber())) {
                        reg.setEmail(cleanNew);
                        updated = true;
                        break;
                    }
                }
            }
        }

        if (!updated && !regs.isEmpty() && cleanOld.isEmpty()) {
            regs.get(0).setEmail(cleanNew);
            updated = true;
        }

        if (!updated) {
            return new ApiResponse("No participant record found matching email: " + oldEmail, false);
        }

        registrationRepository.saveAll(regs);
        return new ApiResponse("Registered email updated successfully to " + cleanNew, true);
    }

    @Override
    @org.springframework.transaction.annotation.Transactional
    public ApiResponse updateLeaderEmail(String collegeRegistrationId, String oldEmail, String newEmail) {
        return updateStudentEmail(collegeRegistrationId, oldEmail, newEmail);
    }

    private StudentRegistrationDto mapToDto(StudentRegistration reg) {
        Double markVal = null;
        Long eventId = null;
        String eventName = reg.getCompetition();
        if (studentMarkRepository != null && reg.getId() != null) {
            List<StudentMark> marks = studentMarkRepository.findByStudentRegistrationId(reg.getId());
            if (!marks.isEmpty()) {
                markVal = marks.get(0).getMark();
                if (marks.get(0).getEvent() != null) {
                    eventId = marks.get(0).getEvent().getId();
                    eventName = marks.get(0).getEvent().getName();
                }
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
                .competition(reg.getCompetition())
                .teamName(reg.getTeamName())
                .foodType(reg.getFoodType())
                .registrationFee(reg.getRegistrationFee())
                .collegeRegistrationId(reg.getCollegeRegistrationId())
                .registeredAt(reg.getRegisteredAt())
                .paymentStatus(reg.getPaymentStatus())
                .razorpayOrderId(reg.getRazorpayOrderId())
                .razorpayPaymentId(reg.getRazorpayPaymentId())
                .lotName(reg.getLotName())
                .eventId(eventId)
                .eventName(eventName)
                .mark(markVal)
                .build();
    }
}

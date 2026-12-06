package com.example.backend.config;

import com.example.backend.entity.*;
import com.example.backend.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.List;

@Configuration
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final AdminRepository adminRepository;
    private final StaffRepository staffRepository;
    private final EventRepository eventRepository;
    private final StaffEventAssignmentRepository assignmentRepository;
    private final OrganizerRepository organizerRepository;
    private final PasswordEncoder passwordEncoder;

    public DataInitializer(AdminRepository adminRepository,
            StaffRepository staffRepository,
            EventRepository eventRepository,
            StaffEventAssignmentRepository assignmentRepository,
            OrganizerRepository organizerRepository,
            PasswordEncoder passwordEncoder) {
        this.adminRepository = adminRepository;
        this.staffRepository = staffRepository;
        this.eventRepository = eventRepository;
        this.assignmentRepository = assignmentRepository;
        this.organizerRepository = organizerRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private jakarta.persistence.EntityManager entityManager;

    @Override
    @org.springframework.transaction.annotation.Transactional
    public void run(String... args) {
        ensureMarkColumnNullable();
        seedAdmin();
        seedEvents();
        seedStaff();
        seedAssignments();
        seedOrganizers();
    }

    private void ensureMarkColumnNullable() {
        if (entityManager != null) {
            try {
                entityManager.createNativeQuery("ALTER TABLE student_marks MODIFY COLUMN mark DOUBLE NULL").executeUpdate();
            } catch (Exception ignored) {}
        }
    }

    private void seedAdmin() {
        String admin1Email = "kamala.2kk7@gmail.com";
        String admin2Email = "kaviyafcc07@gmail.com";
        String adminPassword = passwordEncoder.encode("event07082026");

        adminRepository.findByEmail(admin1Email).ifPresentOrElse(
                admin -> {
                    // Update password if it's the old default (12345678)
                    if (passwordEncoder.matches("12345678", admin.getPassword())) {
                        admin.setPassword(adminPassword);
                        adminRepository.save(admin);
                        log.info("Updated password for admin: {}", admin1Email);
                    }
                },
                () -> {
                    Admin admin = Admin.builder()
                            .name("Kamaladevi (Admin)")
                            .email(admin1Email)
                            .password(adminPassword)
                            .build();
                    adminRepository.save(admin);
                    log.info("Initialized default admin account: {}", admin1Email);
                });

        if (!adminRepository.existsByEmail(admin2Email)) {
            Admin admin2 = Admin.builder()
                    .name("Kaviya (Admin)")
                    .email(admin2Email)
                    .password(adminPassword)
                    .build();
            adminRepository.save(admin2);
            log.info("Initialized second admin account: {}", admin2Email);
        }
    }

    private void seedEvents() {
        if (eventRepository.count() == 0) {
            List<Event> events = List.of(
                    Event.builder()
                            .name("CodeSprint - National Hackathon")
                            .description("24-hour fast-paced algorithm, web, and app development challenge.")
                            .venue("CS Lab Complex - Hall 1")
                            .eventDate("March 15, 2026 - 09:00 AM")
                            .registrationFee(250.0)
                            .category("Technical")
                            .maxParticipants(120)
                            .build(),
                    Event.builder()
                            .name("WebCraft - Modern UI/UX & Web")
                            .description("Live responsive design and frontend prototype building competition.")
                            .venue("IT Center - Lab 3")
                            .eventDate("March 15, 2026 - 11:30 AM")
                            .registrationFee(200.0)
                            .category("Technical")
                            .maxParticipants(80)
                            .build(),
                    Event.builder()
                            .name("RoboWars - Clash of Bots")
                            .description("Heavyweight combat robot warfare in customized arena.")
                            .venue("Main Indoor Auditorium")
                            .eventDate("March 16, 2026 - 10:00 AM")
                            .registrationFee(400.0)
                            .category("Technical")
                            .maxParticipants(50)
                            .build(),
                    Event.builder()
                            .name("Paper Presentation - NextGen Tech")
                            .description("Research paper presentation on AI, ML, Cloud & Cyber Security.")
                            .venue("Mechanical Seminar Hall A")
                            .eventDate("March 16, 2026 - 02:00 PM")
                            .registrationFee(150.0)
                            .category("Technical")
                            .maxParticipants(100)
                            .build(),
                    Event.builder()
                            .name("Tech Odyssey - Intercollegiate Quiz")
                            .description("Multi-round technical and science trivia contest.")
                            .venue("Central Conference Hall 2")
                            .eventDate("March 17, 2026 - 10:30 AM")
                            .registrationFee(100.0)
                            .category("Non-Technical")
                            .maxParticipants(150)
                            .build(),
                    Event.builder()
                            .name("Cyber Arena - Esports Championship")
                            .description("Competitive multiplayer tournament for Valorant and BGMI teams.")
                            .venue("Multimedia Gaming Arena")
                            .eventDate("March 17, 2026 - 01:30 PM")
                            .registrationFee(300.0)
                            .category("Non-Technical")
                            .maxParticipants(100)
                            .build());
            eventRepository.saveAll(events);
            log.info("Initialized default events: {} created", events.size());
        }
    }

    private void seedStaff() {
        if (staffRepository.count() == 0) {
            staffRepository.save(Staff.builder()
                    .name("Dr. Rajesh Kumar")
                    .email("rajesh.kumar@college.edu")
                    .phone("9876543210")
                    .department("Computer Science & Engineering")
                    .build());
            staffRepository.save(Staff.builder()
                    .name("Prof. Anita Sharma")
                    .email("anita.sharma@college.edu")
                    .phone("9876543211")
                    .department("Information Technology")
                    .build());
            staffRepository.save(Staff.builder()
                    .name("Dr. S. Venkatesh")
                    .email("venkatesh.s@college.edu")
                    .phone("9876543212")
                    .department("Electronics & Communication")
                    .build());
            staffRepository.save(Staff.builder()
                    .name("Prof. Meera Nair")
                    .email("meera.nair@college.edu")
                    .phone("9876543213")
                    .department("Artificial Intelligence & DS")
                    .build());
        }
    }

    private void seedAssignments() {
        staffRepository.findByEmailIgnoreCase("rajesh.kumar@college.edu").ifPresent(staff -> {
            eventRepository.findByNameIgnoreCase("CodeSprint - National Hackathon").ifPresent(event -> {
                if (!assignmentRepository.existsByStaffIdAndEventId(staff.getId(), event.getId())) {
                    assignmentRepository.save(StaffEventAssignment.builder()
                            .staff(staff)
                            .event(event)
                            .role("Chief Coordinator")
                            .build());
                }
            });
        });

        staffRepository.findByEmailIgnoreCase("anita.sharma@college.edu").ifPresent(staff -> {
            eventRepository.findByNameIgnoreCase("WebCraft - Modern UI/UX & Web").ifPresent(event -> {
                if (!assignmentRepository.existsByStaffIdAndEventId(staff.getId(), event.getId())) {
                    assignmentRepository.save(StaffEventAssignment.builder()
                            .staff(staff)
                            .event(event)
                            .role("Event Lead")
                            .build());
                }
            });
        });
    }

    private void seedOrganizers() {
        String defaultPassword = passwordEncoder.encode("event07082026");

        seedOrganizerForStaff("rajesh.kumar@college.edu", defaultPassword);
        seedOrganizerForStaff("anita.sharma@college.edu", defaultPassword);
    }

    private void seedOrganizerForStaff(String email, String defaultPassword) {
        staffRepository.findByEmailIgnoreCase(email).ifPresent(staff -> {
            organizerRepository.findByEmailIgnoreCase(email).ifPresentOrElse(
                    org -> {
                        if (org.getStaff() == null) {
                            org.setStaff(staff);
                            organizerRepository.save(org);
                        }
                    },
                    () -> {
                        Organizer org = Organizer.builder()
                                .name(staff.getName())
                                .email(staff.getEmail())
                                .password(defaultPassword)
                                .staff(staff)
                                .role("ROLE_ORGANIZER")
                                .build();
                        organizerRepository.save(org);
                        log.info("Initialized organizer account for: {}", staff.getEmail());
                    }
            );
        });
    }
}

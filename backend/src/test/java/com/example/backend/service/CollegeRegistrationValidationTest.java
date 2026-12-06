package com.example.backend.service;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.StudentRegistrationDto;
import com.example.backend.entity.StudentRegistration;
import com.example.backend.repository.StudentRegistrationRepository;
import com.example.backend.service.impl.StudentRegistrationServiceImpl;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Proxy;

import static org.junit.jupiter.api.Assertions.*;

class CollegeRegistrationValidationTest {

    private StudentRegistrationRepository createStubRepository() {
        return (StudentRegistrationRepository) Proxy.newProxyInstance(
                StudentRegistrationRepository.class.getClassLoader(),
                new Class<?>[]{StudentRegistrationRepository.class},
                (proxy, method, args) -> switch (method.getName()) {
                    case "save" -> {
                        StudentRegistration reg = (StudentRegistration) args[0];
                        reg.setId(1L);
                        yield reg;
                    }
                    default -> method.getReturnType() == boolean.class ? false : null;
                }
        );
    }

    @Test
    void acceptsValidCollegeDepartmentAndLeaderNames() {
        StudentRegistrationServiceImpl service = new StudentRegistrationServiceImpl(createStubRepository());

        String[] validColleges = {
                "St. Xavier's College",
                "S.R.M. Institute of Science & Technology",
                "Ayya Nadar Janaki Ammal College - Sivakasi"
        };
        for (String college : validColleges) {
            ApiResponse check = service.checkCollegeAvailability(college, null);
            assertTrue(check.isSuccess(), "Expected valid college name: " + college);
        }

        StudentRegistrationDto dto = StudentRegistrationDto.builder()
                .studentName("Mary-Jane O'Connor")
                .rollNumber("Leader")
                .college("St. Xavier's College")
                .department("B.Sc. Computer Science & Applications")
                .competition("Hackathon")
                .email("leader@anjac.edu.in")
                .build();

        StudentRegistrationDto saved = service.createRegistration(dto);
        assertEquals("Mary-Jane O'Connor", saved.getStudentName());
        assertEquals("St. Xavier's College", saved.getCollege());
        assertEquals("B.Sc. Computer Science & Applications", saved.getDepartment());
    }

    @Test
    void rejectsNumericAndInvalidCollegeDepartmentAndLeaderNames() {
        StudentRegistrationServiceImpl service = new StudentRegistrationServiceImpl(createStubRepository());

        for (String badCollege : new String[]{"1234", "College 123", "   ", "---"}) {
            ApiResponse check = service.checkCollegeAvailability(badCollege, null);
            assertFalse(check.isSuccess(), "Expected invalid college name: " + badCollege);
            assertEquals("Please enter a valid college name.", check.getMessage());

            StudentRegistrationDto dto = StudentRegistrationDto.builder()
                    .studentName("Arun Kumar")
                    .rollNumber("Leader")
                    .college(badCollege)
                    .department("Computer Science")
                    .competition("Hackathon")
                    .email("leader@anjac.edu.in")
                    .build();
            IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () -> service.createRegistration(dto));
            assertEquals("Please enter a valid college name.", ex.getMessage());
        }

        for (String badDept : new String[]{"1234", "CS 101", "..."}) {
            StudentRegistrationDto dto = StudentRegistrationDto.builder()
                    .studentName("Arun Kumar")
                    .rollNumber("Leader")
                    .college("ANJAC College")
                    .department(badDept)
                    .competition("Hackathon")
                    .email("leader@anjac.edu.in")
                    .build();
            IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () -> service.createRegistration(dto));
            assertEquals("Please enter a valid department name.", ex.getMessage());
        }

        for (String badLeader : new String[]{"1234", "Arun 123", "123abc"}) {
            StudentRegistrationDto dto = StudentRegistrationDto.builder()
                    .studentName(badLeader)
                    .rollNumber("Leader")
                    .college("ANJAC College")
                    .department("Computer Science")
                    .competition("Hackathon")
                    .email("leader@anjac.edu.in")
                    .build();
            IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () -> service.createRegistration(dto));
            assertEquals("Please enter a valid leader name.", ex.getMessage());
        }
    }

    @Test
    void acceptsValidStudentNamesAndRejectsNumericOrAlphanumericStudentNames() {
        StudentRegistrationServiceImpl service = new StudentRegistrationServiceImpl(createStubRepository());

        String[] validStudentNames = {
                "K. Arun",
                "S. R. Kumar",
                "Priyadharshini Venkatesh",
                "Mary-Jane O'Connor",
                "José García",
                "அருண் குமார்"
        };
        for (int i = 0; i < validStudentNames.length; i++) {
            StudentRegistrationDto dto = StudentRegistrationDto.builder()
                    .studentName(validStudentNames[i])
                    .college("ANJAC College")
                    .department("Computer Science")
                    .competition("Hackathon")
                    .email("student" + i + "@anjaconline.org")
                    .build();
            StudentRegistrationDto saved = service.createRegistration(dto);
            assertEquals(validStudentNames[i], saved.getStudentName());
        }

        for (String badStudent : new String[]{"12345", "123abc", "abc123", "   ", "..."}) {
            StudentRegistrationDto dto = StudentRegistrationDto.builder()
                    .studentName(badStudent)
                    .college("ANJAC College")
                    .department("Computer Science")
                    .competition("Hackathon")
                    .email("student@anjaconline.org")
                    .build();
            IllegalArgumentException ex = assertThrows(
                    IllegalArgumentException.class,
                    () -> service.createRegistration(dto),
                    "Should reject invalid student name: " + badStudent
            );
            if (!badStudent.trim().isEmpty()) {
                assertEquals("Please enter a valid student name.", ex.getMessage());
            }
        }
    }
}

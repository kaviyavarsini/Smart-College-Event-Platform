package com.example.backend.service;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.StudentRegistrationDto;
import com.example.backend.entity.StudentRegistration;
import com.example.backend.repository.StudentRegistrationRepository;
import com.example.backend.service.impl.StudentRegistrationServiceImpl;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Proxy;

import static org.junit.jupiter.api.Assertions.*;

class EmailValidationTest {

    private StudentRegistrationRepository createStubRepository() {
        return (StudentRegistrationRepository) Proxy.newProxyInstance(
                StudentRegistrationRepository.class.getClassLoader(),
                new Class<?>[]{StudentRegistrationRepository.class},
                (proxy, method, args) -> switch (method.getName()) {
                    case "existsByEmailIgnoreCase",
                         "existsByEmailIgnoreCaseAndCollegeRegistrationIdNot",
                         "existsByCollegeIgnoreCase",
                         "existsByCollegeIgnoreCaseAndCollegeRegistrationIdNot" -> false;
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
    void acceptsAllValidEmailDomainsAndProviders() {
        StudentRegistrationServiceImpl service = new StudentRegistrationServiceImpl(createStubRepository());

        String[] validEmails = {
                "24ucs006@anjaconline.org",
                "student@gmail.com",
                "student@anjac.edu.in",
                "student@outlook.com",
                "student@yahoo.com",
                "user@company.com"
        };

        for (String email : validEmails) {
            ApiResponse check = service.checkEmailAvailability(email, null);
            assertTrue(check.isSuccess(), "Expected checkEmailAvailability to accept: " + email);

            StudentRegistrationDto dto = StudentRegistrationDto.builder()
                    .studentName("Leader Name")
                    .college("ANJAC")
                    .competition("Hackathon")
                    .email(email)
                    .build();
            StudentRegistrationDto saved = service.createRegistration(dto);
            assertEquals(email, saved.getEmail(), "Saved email should match input: " + email);
        }
    }

    @Test
    void rejectsClearlyInvalidEmailFormatsWithStandardMessage() {
        StudentRegistrationServiceImpl service = new StudentRegistrationServiceImpl(createStubRepository());

        String[] invalidEmails = {
                "invalidemail@",
                "student@",
                "@gmail.com",
                "studentgmail.com",
                "student @gmail.com"
        };

        for (String email : invalidEmails) {
            ApiResponse check = service.checkEmailAvailability(email, null);
            assertFalse(check.isSuccess(), "Expected checkEmailAvailability to reject: " + email);
            assertEquals("Please enter a valid email address.", check.getMessage());

            StudentRegistrationDto dto = StudentRegistrationDto.builder()
                    .studentName("Leader Name")
                    .college("ANJAC")
                    .competition("Hackathon")
                    .email(email)
                    .build();
            IllegalArgumentException ex = assertThrows(
                    IllegalArgumentException.class,
                    () -> service.createRegistration(dto),
                    "Expected createRegistration to reject: " + email
            );
            assertEquals("Please enter a valid email address.", ex.getMessage());
        }
    }
}

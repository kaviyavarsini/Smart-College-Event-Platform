package com.example.backend.controller;

import com.example.backend.dto.EventDto;
import com.example.backend.dto.StudentRegistrationDto;
import com.example.backend.service.EventService;
import com.example.backend.service.StudentRegistrationService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class PublicControllerTest {

    private MockMvc mockMvc;

    @Mock
    private EventService eventService;

    @Mock
    private StudentRegistrationService registrationService;

    @InjectMocks
    private PublicController publicController;

    private ObjectMapper objectMapper;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(publicController).build();
        objectMapper = new ObjectMapper();
    }

    // Public QR Access: Fetch available event list with no login
    @Test
    void testGetPublicEvents_NoAuth_Success() throws Exception {
        EventDto event1 = EventDto.builder()
                .id(1L)
                .name("Coding Clash")
                .venue("Lab A")
                .category("Technical")
                .build();

        when(eventService.getPublishedEvents()).thenReturn(List.of(event1));

        mockMvc.perform(get("/api/public/events"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Coding Clash"))
                .andExpect(jsonPath("$[0].venue").value("Lab A"));
    }

    @Test
    void testCheckEmail_Valid_Success() throws Exception {
        when(registrationService.checkEmailAvailability("test@gmail.com", null))
                .thenReturn(new com.example.backend.dto.ApiResponse("Email is available.", true));

        mockMvc.perform(get("/api/public/check-email").param("email", "test@gmail.com"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));
    }


    // Public College Registration: Submit student registration with no user login
    @Test
    void testRegisterCollege_NoAuth_Success() throws Exception {
        StudentRegistrationDto inputDto = StudentRegistrationDto.builder()
                .studentName("Priya")
                .rollNumber("22CS102")
                .email("priya@engg.edu")
                .phone("9876543210")
                .college("Anna University")
                .department("CSE")
                .competition("Coding Clash")
                .year("III")
                .foodType("Veg")
                .registrationFee(200.0)
                .build();

        StudentRegistrationDto savedDto = StudentRegistrationDto.builder()
                .id(10L)
                .studentName("Priya")
                .rollNumber("22CS102")
                .email("priya@engg.edu")
                .college("Anna University")
                .competition("Coding Clash")
                .build();

        when(registrationService.createRegistration(any(StudentRegistrationDto.class))).thenReturn(savedDto);

        mockMvc.perform(post("/api/public/registrations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(inputDto)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(10))
                .andExpect(jsonPath("$.studentName").value("Priya"))
                .andExpect(jsonPath("$.competition").value("Coding Clash"));
    }
}

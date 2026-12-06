package com.example.backend.controller;

import com.example.backend.dto.StudentRegistrationDto;
import com.example.backend.service.OrganizerEventService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.Authentication;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class OrganizerParticipantControllerTest {

    private MockMvc mockMvc;

    @Mock
    private OrganizerEventService organizerEventService;

    @InjectMocks
    private OrganizerParticipantController organizerParticipantController;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(organizerParticipantController).build();
    }

    @Test
    void testGetAssignedParticipants_ReturnsOk() throws Exception {
        StudentRegistrationDto student = StudentRegistrationDto.builder()
                .id(1L)
                .studentName("Aarav Sharma")
                .college("PSG College of Technology")
                .competition("CodeSprint - National Hackathon")
                .rollNumber("21CS101")
                .foodType("VEG")
                .registrationFee(250.0)
                .build();

        when(organizerEventService.getAssignedParticipants(any(), any(), any()))
                .thenReturn(List.of(student));

        mockMvc.perform(get("/api/organizer/participants"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray())
                .andExpect(jsonPath("$[0].studentName").value("Aarav Sharma"))
                .andExpect(jsonPath("$[0].competition").value("CodeSprint - National Hackathon"));
    }

    @Test
    void testGetAssignedParticipants_WithFilters_ReturnsFilteredList() throws Exception {
        StudentRegistrationDto student = StudentRegistrationDto.builder()
                .id(2L)
                .studentName("Priya Venkatesh")
                .college("Loyola Institute of Tech")
                .competition("WebCraft - Modern UI/UX & Web")
                .rollNumber("22IT204")
                .foodType("NON_VEG")
                .registrationFee(200.0)
                .build();

        when(organizerEventService.getAssignedParticipants(any(), eq("Priya"), eq("WebCraft - Modern UI/UX & Web")))
                .thenReturn(List.of(student));

        mockMvc.perform(get("/api/organizer/participants")
                .param("search", "Priya")
                .param("eventName", "WebCraft - Modern UI/UX & Web"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].studentName").value("Priya Venkatesh"))
                .andExpect(jsonPath("$[0].competition").value("WebCraft - Modern UI/UX & Web"));
    }

    @Test
    void testEnterMark_ReturnsOkWithUpdatedMark() throws Exception {
        StudentRegistrationDto updated = StudentRegistrationDto.builder()
                .id(1L)
                .studentName("Aarav Sharma")
                .competition("CodeSprint - National Hackathon")
                .eventName("CodeSprint - National Hackathon")
                .eventId(10L)
                .mark(88.5)
                .build();

        when(organizerEventService.saveStudentMark(any(), any()))
                .thenReturn(updated);

        String jsonPayload = """
                {
                    "studentRegistrationId": 1,
                    "eventId": 10,
                    "eventName": "CodeSprint - National Hackathon",
                    "mark": 88.5
                }
                """;

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/organizer/participants/mark")
                .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                .content(jsonPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.studentName").value("Aarav Sharma"))
                .andExpect(jsonPath("$.mark").value(88.5))
                .andExpect(jsonPath("$.eventName").value("CodeSprint - National Hackathon"));
    }

    @Test
    void testUpdateAttendance_ReturnsOkWithUpdatedAttendance() throws Exception {
        StudentRegistrationDto updated = StudentRegistrationDto.builder()
                .id(1L)
                .studentName("Aarav Sharma")
                .competition("CodeSprint - National Hackathon")
                .eventName("CodeSprint - National Hackathon")
                .eventId(10L)
                .attendanceStatus("Present")
                .build();

        when(organizerEventService.updateAttendance(any(), any()))
                .thenReturn(updated);

        String jsonPayload = """
                {
                    "studentRegistrationId": 1,
                    "eventId": 10,
                    "eventName": "CodeSprint - National Hackathon",
                    "attendanceStatus": "Present"
                }
                """;

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/organizer/participants/attendance")
                .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                .content(jsonPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.studentName").value("Aarav Sharma"))
                .andExpect(jsonPath("$.attendanceStatus").value("Present"))
                .andExpect(jsonPath("$.eventName").value("CodeSprint - National Hackathon"));
    }
}

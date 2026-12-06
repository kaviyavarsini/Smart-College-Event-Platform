package com.example.backend.controller;

import com.example.backend.service.OrganizerEventService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class OrganizerEventControllerTest {

    private MockMvc mockMvc;

    @Mock
    private OrganizerEventService organizerEventService;

    @InjectMocks
    private OrganizerEventController organizerEventController;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(organizerEventController).build();
    }

    // Requirement 7: Organizer CANNOT delete events. Backend must return 403.
    @Test
    void testOrganizerDeleteEvent_Returns403Forbidden() throws Exception {
        mockMvc.perform(delete("/api/organizer/events/100"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("Organizers are not allowed to delete events. Contact the Admin."));
    }

    @Test
    void testOrganizerGetAssignedParticipants_ReturnsOk() throws Exception {
        com.example.backend.dto.StudentRegistrationDto reg = com.example.backend.dto.StudentRegistrationDto.builder()
                .id(1L)
                .studentName("Aarav Sharma")
                .college("PSG College of Technology")
                .competition("CodeSprint - National Hackathon")
                .rollNumber("21CS101")
                .build();

        org.mockito.Mockito.when(organizerEventService.getAssignedParticipants(org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any()))
                .thenReturn(java.util.List.of(reg));

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get("/api/organizer/events/participants"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].studentName").value("Aarav Sharma"))
                .andExpect(jsonPath("$[0].competition").value("CodeSprint - National Hackathon"));
    }
}

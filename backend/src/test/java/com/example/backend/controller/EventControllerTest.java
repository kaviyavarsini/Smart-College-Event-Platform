package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.EventDto;
import com.example.backend.service.EventService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;

import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class EventControllerTest {

    private MockMvc mockMvc;

    @Mock
    private EventService eventService;

    @InjectMocks
    private EventController eventController;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(eventController).build();
    }

    @Test
    void testGetAllEvents_ReturnsOk() throws Exception {
        EventDto event = EventDto.builder()
                .id(1L)
                .name("Hackathon 2026")
                .category("Technical")
                .venue("Main Lab")
                .build();

        when(eventService.getAllEvents()).thenReturn(List.of(event));

        mockMvc.perform(get("/api/admin/events"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Hackathon 2026"))
                .andExpect(jsonPath("$[0].category").value("Technical"));
    }

    @Test
    void testDeleteEvent_ReturnsOkWithSuccessResponse() throws Exception {
        when(eventService.deleteEvent(eq(42L)))
                .thenReturn(new ApiResponse("Event \"Hackathon 2026\" deleted successfully.", true));

        mockMvc.perform(delete("/api/admin/events/42"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.message").value("Event \"Hackathon 2026\" deleted successfully."));
    }
}

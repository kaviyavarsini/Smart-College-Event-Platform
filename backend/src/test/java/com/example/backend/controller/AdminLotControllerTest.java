package com.example.backend.controller;

import com.example.backend.dto.LotDto;
import com.example.backend.dto.LotSummaryDto;
import com.example.backend.service.LotService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ExtendWith(MockitoExtension.class)
class AdminLotControllerTest {

    private MockMvc mockMvc;

    @Mock
    private LotService lotService;

    @InjectMocks
    private AdminLotController adminLotController;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(adminLotController).build();
    }

    @Test
    void testGetAllLots_ReturnsList() throws Exception {
        LotDto lot = LotDto.builder()
                .id(1L)
                .name("Alpha Warriors")
                .status("AVAILABLE")
                .build();

        when(lotService.getAllLots()).thenReturn(List.of(lot));

        mockMvc.perform(get("/api/admin/lots"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray())
                .andExpect(jsonPath("$[0].name").value("Alpha Warriors"))
                .andExpect(jsonPath("$[0].status").value("AVAILABLE"));
    }

    @Test
    void testGetSummary_ReturnsCounts() throws Exception {
        LotSummaryDto summary = LotSummaryDto.builder()
                .total(10)
                .assigned(3)
                .available(7)
                .build();

        when(lotService.getLotSummary()).thenReturn(summary);

        mockMvc.perform(get("/api/admin/lots/summary"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(10))
                .andExpect(jsonPath("$.assigned").value(3))
                .andExpect(jsonPath("$.available").value(7));
    }

    @Test
    void testImportLots_Success() throws Exception {
        MockMultipartFile file = new MockMultipartFile(
                "file", "test.xlsx", MediaType.MULTIPART_FORM_DATA_VALUE, "dummy content".getBytes());

        LotDto importedLot = LotDto.builder()
                .id(1L)
                .name("Bravo Legends")
                .status("AVAILABLE")
                .build();

        LotSummaryDto summary = LotSummaryDto.builder()
                .total(1)
                .assigned(0)
                .available(1)
                .build();

        when(lotService.importLotNamesFromExcel(any())).thenReturn(List.of(importedLot));
        when(lotService.getLotSummary()).thenReturn(summary);

        mockMvc.perform(multipart("/api/admin/lots/import").file(file))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.importedCount").value(1))
                .andExpect(jsonPath("$.importedLots[0].name").value("Bravo Legends"))
                .andExpect(jsonPath("$.summary.total").value(1))
                .andExpect(jsonPath("$.message").value("1 lot(s) imported successfully."));
    }

    @Test
    void testDeleteLot_Success() throws Exception {
        doNothing().when(lotService).deleteLot(eq(5L));

        mockMvc.perform(delete("/api/admin/lots/5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Lot deleted successfully."));

        verify(lotService).deleteLot(5L);
    }

    @Test
    void testDeleteAllLots_Success() throws Exception {
        doNothing().when(lotService).deleteAllLots();

        mockMvc.perform(delete("/api/admin/lots"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("All lot names deleted successfully."))
                .andExpect(jsonPath("$.success").value(true));

        verify(lotService).deleteAllLots();
    }
}

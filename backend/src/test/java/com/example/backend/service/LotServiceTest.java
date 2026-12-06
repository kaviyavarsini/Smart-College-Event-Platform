package com.example.backend.service;

import com.example.backend.entity.Lot;
import com.example.backend.entity.StudentRegistration;
import com.example.backend.repository.LotRepository;
import com.example.backend.repository.StudentRegistrationRepository;
import com.example.backend.service.impl.LotServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class LotServiceTest {

    @Mock
    private LotRepository lotRepository;

    @Mock
    private StudentRegistrationRepository registrationRepository;

    private LotServiceImpl lotService;

    @BeforeEach
    void setUp() {
        lotService = new LotServiceImpl(lotRepository, registrationRepository);
    }

    // ── getPredefinedLotNames ─────────────────────────────────────────────

    @Test
    void testGetPredefinedLotNamesReturnsDatabaseLots() {
        Lot lot1 = Lot.builder().id(1L).name("Tech Titans").build();
        Lot lot2 = Lot.builder().id(2L).name("AI Innovators").build();
        when(lotRepository.findAllByOrderByIdAsc()).thenReturn(List.of(lot1, lot2));

        List<String> names = lotService.getPredefinedLotNames();

        assertEquals(2, names.size());
        assertEquals("Tech Titans", names.get(0));
        assertEquals("AI Innovators", names.get(1));
    }

    // ── assignLotForCollege ───────────────────────────────────────────────

    @Test
    void testAssignLotForNewCollegePicksFirstAvailableLot() {
        // College has no existing lot in lots table and no legacy lotName
        when(lotRepository.findByAssignedCollegeRegistrationId("CR-001")).thenReturn(List.of());

        Lot availableLot = Lot.builder().id(1L).name("Tech Titans").build();
        when(lotRepository.count()).thenReturn(2L);
        when(lotRepository.findFirstByAssignedCollegeRegistrationIdIsNullOrderByIdAsc())
                .thenReturn(Optional.of(availableLot));
        when(lotRepository.save(any(Lot.class))).thenAnswer(i -> i.getArgument(0));

        StudentRegistration leader = StudentRegistration.builder()
                .id(1L).studentName("Leader").collegeRegistrationId("CR-001").build();
        StudentRegistration student2 = StudentRegistration.builder()
                .id(2L).studentName("Student Two").collegeRegistrationId("CR-001").build();

        String assigned = lotService.assignLotForCollege("CR-001", List.of(leader, student2));

        assertEquals("Tech Titans", assigned);
        assertEquals("Tech Titans", leader.getLotName());
        assertEquals("Tech Titans", student2.getLotName());
        verify(lotRepository).save(availableLot);
    }

    @Test
    void testAssignLotRetainsExistingLotForSameCollege() {
        // College already has a lot assigned in the lots table
        Lot existingLot = Lot.builder().id(1L).name("Cyber Minds")
                .assignedCollegeRegistrationId("CR-003").build();
        when(lotRepository.findByAssignedCollegeRegistrationId("CR-003"))
                .thenReturn(List.of(existingLot));

        StudentRegistration student = StudentRegistration.builder()
                .id(4L).studentName("Student Four").collegeRegistrationId("CR-003").build();

        String assigned = lotService.assignLotForCollege("CR-003", List.of(student));

        assertEquals("Cyber Minds", assigned);
        assertEquals("Cyber Minds", student.getLotName());
        // Should NOT call findFirst (no need to pick a new lot)
        verify(lotRepository, never()).findFirstByAssignedCollegeRegistrationIdIsNullOrderByIdAsc();
    }

    @Test
    void testAssignLotWhenNoLotsImportedReturnsNull() {
        when(lotRepository.findByAssignedCollegeRegistrationId("CR-021")).thenReturn(List.of());
        when(lotRepository.count()).thenReturn(0L);

        StudentRegistration student = StudentRegistration.builder()
                .id(21L).studentName("21st College Student").collegeRegistrationId("CR-021").build();

        String assigned = lotService.assignLotForCollege("CR-021", List.of(student));

        assertNull(assigned, "Should return null when no lots have been imported");
        assertNull(student.getLotName(), "Should not assign a lot name");
    }

    @Test
    void testAssignLotWhenAllLotsExhaustedReturnsNull() {
        when(lotRepository.findByAssignedCollegeRegistrationId("CR-022")).thenReturn(List.of());
        when(lotRepository.count()).thenReturn(3L);
        when(lotRepository.findFirstByAssignedCollegeRegistrationIdIsNullOrderByIdAsc())
                .thenReturn(Optional.empty());

        StudentRegistration student = StudentRegistration.builder()
                .id(22L).studentName("22nd College Student").collegeRegistrationId("CR-022").build();

        String assigned = lotService.assignLotForCollege("CR-022", List.of(student));

        assertNull(assigned, "Should return null when all lots are assigned");
        assertNull(student.getLotName(), "Should not assign a duplicate lot");
    }

    // ── importLotNamesFromExcel ──────────────────────────────────────────

    @Test
    void testImportLotNamesFromExcel_ParsesAndSavesNewLots() throws Exception {
        org.apache.poi.xssf.usermodel.XSSFWorkbook wb = new org.apache.poi.xssf.usermodel.XSSFWorkbook();
        org.apache.poi.xssf.usermodel.XSSFSheet sheet = wb.createSheet("Lots");
        org.apache.poi.ss.usermodel.Row header = sheet.createRow(0);
        header.createCell(0).setCellValue("Lot Name");
        org.apache.poi.ss.usermodel.Row row1 = sheet.createRow(1);
        row1.createCell(0).setCellValue("Alpha Knights");
        org.apache.poi.ss.usermodel.Row row2 = sheet.createRow(2);
        row2.createCell(0).setCellValue("Beta Sparks");

        java.io.ByteArrayOutputStream baos = new java.io.ByteArrayOutputStream();
        wb.write(baos);
        wb.close();

        org.springframework.mock.web.MockMultipartFile file = new org.springframework.mock.web.MockMultipartFile(
                "file", "lots.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", baos.toByteArray());

        when(lotRepository.existsByNameIgnoreCase("Alpha Knights")).thenReturn(false);
        when(lotRepository.existsByNameIgnoreCase("Beta Sparks")).thenReturn(false);
        when(lotRepository.save(any(Lot.class))).thenAnswer(i -> {
            Lot l = i.getArgument(0);
            return Lot.builder().id(10L).name(l.getName()).build();
        });

        List<com.example.backend.dto.LotDto> imported = lotService.importLotNamesFromExcel(file);

        assertEquals(2, imported.size());
        assertEquals("Alpha Knights", imported.get(0).getName());
        assertEquals("Beta Sparks", imported.get(1).getName());
        assertEquals("AVAILABLE", imported.get(0).getStatus());
        verify(lotRepository, times(2)).save(any(Lot.class));
    }

    @Test
    void testImportLotNamesFromExcel_SkipsDuplicates() throws Exception {
        org.apache.poi.xssf.usermodel.XSSFWorkbook wb = new org.apache.poi.xssf.usermodel.XSSFWorkbook();
        org.apache.poi.xssf.usermodel.XSSFSheet sheet = wb.createSheet("Lots");
        org.apache.poi.ss.usermodel.Row row1 = sheet.createRow(0);
        row1.createCell(0).setCellValue("Alpha Knights");
        org.apache.poi.ss.usermodel.Row row2 = sheet.createRow(1);
        row2.createCell(0).setCellValue("Existing Lot");

        java.io.ByteArrayOutputStream baos = new java.io.ByteArrayOutputStream();
        wb.write(baos);
        wb.close();

        org.springframework.mock.web.MockMultipartFile file = new org.springframework.mock.web.MockMultipartFile(
                "file", "lots.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", baos.toByteArray());

        when(lotRepository.existsByNameIgnoreCase("Alpha Knights")).thenReturn(false);
        when(lotRepository.existsByNameIgnoreCase("Existing Lot")).thenReturn(true);
        when(lotRepository.save(any(Lot.class))).thenAnswer(i -> {
            Lot l = i.getArgument(0);
            return Lot.builder().id(11L).name(l.getName()).build();
        });

        List<com.example.backend.dto.LotDto> imported = lotService.importLotNamesFromExcel(file);

        assertEquals(1, imported.size());
        assertEquals("Alpha Knights", imported.get(0).getName());
        verify(lotRepository, times(1)).save(any(Lot.class));
    }

    @Test
    void testImportLotNamesFromExcel_EmptyFileThrowsException() {
        org.springframework.mock.web.MockMultipartFile emptyFile = new org.springframework.mock.web.MockMultipartFile(
                "file", "empty.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", new byte[0]);

        assertThrows(IllegalArgumentException.class, () -> lotService.importLotNamesFromExcel(emptyFile));
    }

    // ── getLotSummary ───────────────────────────────────────────────────

    @Test
    void testGetLotSummary_CalculatesCorrectCounts() {
        Lot lot1 = Lot.builder().id(1L).name("Lot A").build();
        Lot lot2 = Lot.builder().id(2L).name("Lot B").assignedCollegeRegistrationId("CR-001").build();
        Lot lot3 = Lot.builder().id(3L).name("Lot C").build();

        when(lotRepository.findAll()).thenReturn(List.of(lot1, lot2, lot3));

        com.example.backend.dto.LotSummaryDto summary = lotService.getLotSummary();

        assertEquals(3, summary.getTotal());
        assertEquals(1, summary.getAssigned());
        assertEquals(2, summary.getAvailable());
    }

    // ── deleteLot ───────────────────────────────────────────────────────

    @Test
    void testDeleteLot_DeletesUnassignedLot() {
        Lot unassigned = Lot.builder().id(5L).name("Unassigned Lot").build();
        when(lotRepository.findById(5L)).thenReturn(Optional.of(unassigned));

        lotService.deleteLot(5L);

        verify(lotRepository).delete(unassigned);
    }

    @Test
    void testDeleteLot_ThrowsWhenLotAssigned() {
        Lot assigned = Lot.builder().id(6L).name("Assigned Lot").assignedCollegeRegistrationId("CR-123").build();
        when(lotRepository.findById(6L)).thenReturn(Optional.of(assigned));

        assertThrows(IllegalStateException.class, () -> lotService.deleteLot(6L));
        verify(lotRepository, never()).delete(any(Lot.class));
    }

    // ── deleteAllLots ────────────────────────────────────────────────────

    @Test
    void testDeleteAllLots_DeletesWhenNoLotsAssigned() {
        Lot lot1 = Lot.builder().id(1L).name("Lot A").build();
        Lot lot2 = Lot.builder().id(2L).name("Lot B").build();
        when(lotRepository.findAll()).thenReturn(List.of(lot1, lot2));

        lotService.deleteAllLots();

        verify(lotRepository).deleteAll();
    }

    @Test
    void testDeleteAllLots_ThrowsWhenAnyLotAssigned() {
        Lot lot1 = Lot.builder().id(1L).name("Lot A").build();
        Lot lot2 = Lot.builder().id(2L).name("Lot B").assignedCollegeRegistrationId("CR-001").build();
        when(lotRepository.findAll()).thenReturn(List.of(lot1, lot2));

        IllegalStateException ex = assertThrows(IllegalStateException.class, () -> lotService.deleteAllLots());
        assertTrue(ex.getMessage().contains("Cannot delete all lots"));
        verify(lotRepository, never()).deleteAll();
    }

    @Test
    void testDeleteAllLots_WhenEmpty_DoesNothing() {
        when(lotRepository.findAll()).thenReturn(List.of());

        lotService.deleteAllLots();

        verify(lotRepository, never()).deleteAll();
    }
}

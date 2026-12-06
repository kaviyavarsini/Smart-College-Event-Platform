package com.example.backend.service.impl;

import com.example.backend.dto.LotDto;
import com.example.backend.dto.LotSummaryDto;
import com.example.backend.entity.Lot;
import com.example.backend.entity.StudentRegistration;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.LotRepository;
import com.example.backend.repository.StudentRegistrationRepository;
import com.example.backend.service.LotService;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.ss.usermodel.WorkbookFactory;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class LotServiceImpl implements LotService {

    private static final Logger log = LoggerFactory.getLogger(LotServiceImpl.class);

    private final LotRepository lotRepository;
    private final StudentRegistrationRepository registrationRepository;

    public LotServiceImpl(LotRepository lotRepository,
                          StudentRegistrationRepository registrationRepository) {
        this.lotRepository = lotRepository;
        this.registrationRepository = registrationRepository;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Admin-facing operations
    // ─────────────────────────────────────────────────────────────────────────

    @Override
    @Transactional
    public List<LotDto> importLotNamesFromExcel(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Uploaded file is empty or missing.");
        }

        List<String> parsedNames = parseNamesFromExcel(file);
        if (parsedNames.isEmpty()) {
            throw new IllegalArgumentException(
                    "No valid lot names found in the uploaded Excel file. " +
                    "Ensure names are in column A or B, one per row.");
        }

        List<LotDto> imported = new ArrayList<>();
        int skipped = 0;

        for (String name : parsedNames) {
            if (lotRepository.existsByNameIgnoreCase(name)) {
                skipped++;
                log.info("Skipping duplicate lot name: {}", name);
                continue;
            }
            Lot lot = lotRepository.save(Lot.builder().name(name).build());
            imported.add(toDto(lot));
        }

        log.info("Imported {} new lot(s), skipped {} duplicate(s).", imported.size(), skipped);
        return imported;
    }

    @Override
    public List<LotDto> getAllLots() {
        return lotRepository.findAllByOrderByIdAsc()
                .stream()
                .map(this::toDto)
                .collect(Collectors.toList());
    }

    @Override
    public LotSummaryDto getLotSummary() {
        List<Lot> all = lotRepository.findAll();
        long total = all.size();
        long assigned = all.stream()
                .filter(l -> l.getAssignedCollegeRegistrationId() != null
                        && !l.getAssignedCollegeRegistrationId().trim().isEmpty())
                .count();
        return LotSummaryDto.builder()
                .total(total)
                .assigned(assigned)
                .available(total - assigned)
                .build();
    }

    @Override
    @Transactional
    public void deleteLot(Long id) {
        Lot lot = lotRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Lot not found with id: " + id));
        if (lot.getAssignedCollegeRegistrationId() != null
                && !lot.getAssignedCollegeRegistrationId().trim().isEmpty()) {
            throw new IllegalStateException(
                    "Cannot delete lot '" + lot.getName() + "' because it is already assigned to college: "
                    + lot.getAssignedCollegeRegistrationId());
        }
        lotRepository.delete(lot);
    }

    @Override
    @Transactional
    public void deleteAllLots() {
        List<Lot> all = lotRepository.findAll();
        if (all.isEmpty()) {
            return;
        }

        long assignedCount = all.stream()
                .filter(l -> l.getAssignedCollegeRegistrationId() != null
                        && !l.getAssignedCollegeRegistrationId().trim().isEmpty())
                .count();

        if (assignedCount > 0) {
            throw new IllegalStateException(
                    "Cannot delete all lots: " + assignedCount + " lot(s) are currently assigned to college delegations. "
                    + "Lot names can only be deleted when no lots are assigned.");
        }

        lotRepository.deleteAll();
        log.info("Admin deleted all {} unassigned lot records from database.", all.size());
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Internal / payment-flow operations
    // ─────────────────────────────────────────────────────────────────────────

    @Override
    public List<String> getPredefinedLotNames() {
        return lotRepository.findAllByOrderByIdAsc()
                .stream()
                .map(Lot::getName)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public synchronized String assignLotForCollege(String collegeRegistrationId,
                                                    List<StudentRegistration> registrations) {
        if (registrations == null || registrations.isEmpty()) {
            return null;
        }

        String cleanCollegeRegId = (collegeRegistrationId != null)
                ? collegeRegistrationId.trim() : "";

        // 1. Check if this college delegation already has a lot in the lots table
        if (!cleanCollegeRegId.isEmpty()) {
            List<Lot> alreadyAssigned = lotRepository.findByAssignedCollegeRegistrationId(cleanCollegeRegId);
            if (!alreadyAssigned.isEmpty()) {
                String existingLot = alreadyAssigned.get(0).getName();
                log.info("College '{}' already has lot '{}' assigned.", cleanCollegeRegId, existingLot);
                // Ensure all students carry the lot name (catch-up for any new students added)
                applyLotToRegistrations(existingLot, registrations);
                return existingLot;
            }
        }

        // 2. Also check via StudentRegistration.lotName (fallback for legacy data)
        String legacyLot = registrations.stream()
                .map(StudentRegistration::getLotName)
                .filter(l -> l != null && !l.trim().isEmpty())
                .findFirst()
                .orElse(null);

        if (legacyLot != null) {
            log.info("College '{}' already has legacy lot '{}'. Marking in lots table.", cleanCollegeRegId, legacyLot);
            // Try to link the legacy lot to the lots table for consistency
            if (!cleanCollegeRegId.isEmpty()) {
                lotRepository.findAllByOrderByIdAsc().stream()
                        .filter(l -> l.getName().equalsIgnoreCase(legacyLot)
                                && l.getAssignedCollegeRegistrationId() == null)
                        .findFirst()
                        .ifPresent(l -> {
                            l.setAssignedCollegeRegistrationId(cleanCollegeRegId);
                            lotRepository.save(l);
                        });
            }
            applyLotToRegistrations(legacyLot, registrations);
            return legacyLot;
        }

        // 3. No lot assigned yet — pick the next available one
        if (lotRepository.count() == 0) {
            log.error("Cannot assign lot: No lots have been imported by the Admin yet.");
            return null;
        }

        Lot nextLot = lotRepository.findFirstByAssignedCollegeRegistrationIdIsNullOrderByIdAsc()
                .orElse(null);

        if (nextLot == null) {
            log.warn("All imported lots are already assigned. No further assignment possible.");
            return null;
        }

        // 4. Claim the lot for this college
        if (!cleanCollegeRegId.isEmpty()) {
            nextLot.setAssignedCollegeRegistrationId(cleanCollegeRegId);
            lotRepository.save(nextLot);
        }

        String selectedLot = nextLot.getName();
        log.info("Assigned lot '{}' to college '{}'.", selectedLot, cleanCollegeRegId);

        // 5. Write lot name onto every student registration row
        applyLotToRegistrations(selectedLot, registrations);

        return selectedLot;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Helpers
    // ─────────────────────────────────────────────────────────────────────────

    private void applyLotToRegistrations(String lotName, List<StudentRegistration> regs) {
        for (StudentRegistration reg : regs) {
            reg.setLotName(lotName);
        }
    }

    private LotDto toDto(Lot lot) {
        boolean assigned = lot.getAssignedCollegeRegistrationId() != null
                && !lot.getAssignedCollegeRegistrationId().trim().isEmpty();
        return LotDto.builder()
                .id(lot.getId())
                .name(lot.getName())
                .assignedCollegeRegistrationId(lot.getAssignedCollegeRegistrationId())
                .status(assigned ? "ASSIGNED" : "AVAILABLE")
                .createdAt(lot.getCreatedAt())
                .build();
    }

    private List<String> parseNamesFromExcel(MultipartFile file) {
        List<String> names = new ArrayList<>();
        try (Workbook workbook = WorkbookFactory.create(file.getInputStream())) {
            Sheet sheet = workbook.getSheetAt(0);
            if (sheet == null) return names;

            for (int r = sheet.getFirstRowNum(); r <= sheet.getLastRowNum(); r++) {
                Row row = sheet.getRow(r);
                if (row == null) continue;

                // Try column B (index 1) first, then column A (index 0)
                Cell cell = row.getCell(1);
                if (cell == null || cell.getCellType() == CellType.BLANK) {
                    cell = row.getCell(0);
                }
                if (cell == null) continue;

                String value = getCellValueAsString(cell).trim();
                if (value.isEmpty()) continue;

                // Skip common header row labels
                String lower = value.toLowerCase();
                if (lower.equals("lot name") || lower.equals("lot no")
                        || lower.equals("lotname") || lower.equals("name")) continue;

                if (!names.contains(value)) {
                    names.add(value);
                }
            }
        } catch (Exception e) {
            log.error("Error parsing Excel file: {}", e.getMessage(), e);
            throw new RuntimeException("Failed to parse Excel file: " + e.getMessage(), e);
        }
        return names;
    }

    private String getCellValueAsString(Cell cell) {
        if (cell == null) return "";
        return switch (cell.getCellType()) {
            case STRING -> cell.getStringCellValue();
            case NUMERIC -> String.valueOf((long) cell.getNumericCellValue());
            case BOOLEAN -> String.valueOf(cell.getBooleanCellValue());
            case FORMULA -> {
                try {
                    yield cell.getStringCellValue();
                } catch (Exception ex) {
                    yield String.valueOf(cell.getNumericCellValue());
                }
            }
            default -> "";
        };
    }
}

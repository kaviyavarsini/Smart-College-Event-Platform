package com.example.backend.controller;

import com.example.backend.dto.LotDto;
import com.example.backend.dto.LotSummaryDto;
import com.example.backend.service.LotService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

/**
 * Admin-only REST controller for managing lot names.
 * All endpoints under /api/admin/lots are secured by ROLE_ADMIN (see SecurityConfig).
 */
@RestController
@RequestMapping("/api/admin/lots")
public class AdminLotController {

    private final LotService lotService;

    public AdminLotController(LotService lotService) {
        this.lotService = lotService;
    }

    /**
     * POST /api/admin/lots/import
     * Accepts a multipart Excel file, parses lot names, and saves them to the DB.
     * Duplicate names are silently skipped.
     */
    @PostMapping("/import")
    public ResponseEntity<Map<String, Object>> importLots(
            @RequestParam("file") MultipartFile file) {
        List<LotDto> imported = lotService.importLotNamesFromExcel(file);
        LotSummaryDto summary = lotService.getLotSummary();
        return ResponseEntity.ok(Map.of(
                "importedCount", imported.size(),
                "importedLots", imported,
                "summary", summary,
                "message", imported.isEmpty()
                        ? "No new lots were imported (all names already exist in the database)."
                        : imported.size() + " lot(s) imported successfully."
        ));
    }

    /**
     * GET /api/admin/lots
     * Returns all lots (available + assigned) ordered by insertion id.
     */
    @GetMapping
    public ResponseEntity<List<LotDto>> getAllLots() {
        return ResponseEntity.ok(lotService.getAllLots());
    }

    /**
     * GET /api/admin/lots/summary
     * Returns total / assigned / available counts.
     */
    @GetMapping("/summary")
    public ResponseEntity<LotSummaryDto> getSummary() {
        return ResponseEntity.ok(lotService.getLotSummary());
    }

    /**
     * DELETE /api/admin/lots/{id}
     * Deletes an unassigned lot. Returns 409 if the lot is already assigned.
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, String>> deleteLot(@PathVariable Long id) {
        lotService.deleteLot(id);
        return ResponseEntity.ok(Map.of("message", "Lot deleted successfully."));
    }

    /**
     * DELETE /api/admin/lots
     * Deletes all lot names from the database if none are assigned.
     * Returns 409 Conflict if assigned lots exist.
     */
    @DeleteMapping
    public ResponseEntity<Map<String, Object>> deleteAllLots() {
        lotService.deleteAllLots();
        return ResponseEntity.ok(Map.of(
                "message", "All lot names deleted successfully.",
                "success", true
        ));
    }
}

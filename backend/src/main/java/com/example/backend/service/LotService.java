package com.example.backend.service;

import com.example.backend.dto.LotDto;
import com.example.backend.dto.LotSummaryDto;
import com.example.backend.entity.StudentRegistration;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface LotService {

    /**
     * Parses an Admin-uploaded Excel file and stores each lot name in the
     * database, skipping duplicates. Returns the list of newly imported lots.
     */
    List<LotDto> importLotNamesFromExcel(MultipartFile file);

    /**
     * Returns all lots (available + assigned) ordered by insertion id.
     */
    List<LotDto> getAllLots();

    /**
     * Returns a summary of total / assigned / available counts.
     */
    LotSummaryDto getLotSummary();

    /**
     * Deletes an unassigned lot by id.
     * Throws IllegalStateException if the lot is already assigned.
     */
    void deleteLot(Long id);

    /**
     * Deletes all lots from the database if and only if no lots are currently assigned.
     * Throws IllegalStateException if any lot is assigned to a college delegation.
     */
    void deleteAllLots();

    /**
     * Returns all lot names currently stored in the database (for internal use
     * by the payment/lot-assignment logic).
     */
    List<String> getPredefinedLotNames();

    /**
     * Assigns one available lot from the database to the given college delegation.
     * - If the college already has a lot assigned, returns it without reassigning.
     * - All students in the delegation receive the same lot name.
     * - If no lots are available, returns null.
     *
     * @param collegeRegistrationId the delegation's unique registration ID
     * @param registrations all StudentRegistration rows for this college
     * @return the assigned lot name, or null if no lots are available
     */
    String assignLotForCollege(String collegeRegistrationId,
                                List<StudentRegistration> registrations);
}

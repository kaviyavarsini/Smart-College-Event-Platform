package com.example.backend.service;

import com.example.backend.dto.CompetitionLotGroupDto;
import com.example.backend.dto.PublishWinnersRequestDto;
import com.example.backend.dto.WinnerDto;

import java.util.List;

public interface WinnerAnnouncementService {

    /**
     * Admin views the complete marks list entered by organizers for an event,
     * grouped by LOT with all members and attendance statuses.
     */
    List<CompetitionLotGroupDto> getCompleteMarksOverview(Long eventId);

    /**
     * Returns officially published winners for a specific competition,
     * including full team member rosters and prize titles.
     */
    List<WinnerDto> getPublishedWinners(Long eventId);

    /**
     * Returns all officially published winners across all competitions.
     * Publicly visible to students.
     */
    List<WinnerDto> getAllOfficialPublishedWinners();

    /**
     * Admin publishes the official winners announcement for an event.
     * Assigns 1st Prize, 2nd Prize, 3rd Prize, etc., saves results as official,
     * and automatically dispatches congratulation emails to every student in the winning LOTs.
     */
    List<WinnerDto> publishWinners(String adminEmail, PublishWinnersRequestDto request);
}

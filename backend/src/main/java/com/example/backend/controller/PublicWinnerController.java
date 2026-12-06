package com.example.backend.controller;

import com.example.backend.dto.WinnerDto;
import com.example.backend.service.WinnerAnnouncementService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/public/winners")
public class PublicWinnerController {

    private final WinnerAnnouncementService winnerService;

    public PublicWinnerController(WinnerAnnouncementService winnerService) {
        this.winnerService = winnerService;
    }

    /**
     * Public / Student endpoint: View official published winners.
     * Can filter by eventId or return all published winners across competitions.
     */
    @GetMapping
    public ResponseEntity<List<WinnerDto>> getPublishedWinners(
            @RequestParam(required = false) Long eventId) {
        List<WinnerDto> winners;
        if (eventId != null) {
            winners = winnerService.getPublishedWinners(eventId);
        } else {
            winners = winnerService.getAllOfficialPublishedWinners();
        }
        return ResponseEntity.ok(winners);
    }
}

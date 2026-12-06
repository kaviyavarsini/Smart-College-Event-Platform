package com.example.backend.controller;

import com.example.backend.dto.IntercollegiateEventDto;
import com.example.backend.service.IntercollegiateEventService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/intercollegiate-event")
public class AdminIntercollegiateEventController {

    private final IntercollegiateEventService intercollegiateEventService;

    public AdminIntercollegiateEventController(IntercollegiateEventService intercollegiateEventService) {
        this.intercollegiateEventService = intercollegiateEventService;
    }

    @GetMapping
    public ResponseEntity<IntercollegiateEventDto> getEventSettings() {
        return ResponseEntity.ok(intercollegiateEventService.getEventSettings());
    }

    @PutMapping
    public ResponseEntity<IntercollegiateEventDto> updateEventSettings(@RequestBody IntercollegiateEventDto dto) {
        return ResponseEntity.ok(intercollegiateEventService.updateEventSettings(dto));
    }
}

package com.example.backend.service;

import com.example.backend.dto.IntercollegiateEventDto;

public interface IntercollegiateEventService {
    IntercollegiateEventDto getEventSettings();
    IntercollegiateEventDto updateEventSettings(IntercollegiateEventDto dto);
}

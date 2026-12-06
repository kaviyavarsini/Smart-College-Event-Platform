package com.example.backend.service;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.EventDto;

import java.util.List;

public interface EventService {
    List<EventDto> getAllEvents();
    List<EventDto> getPublishedEvents();
    EventDto getEventById(Long id);
    EventDto createEvent(EventDto eventDto);
    ApiResponse deleteEvent(Long id);
    byte[] exportEventsToExcel();
    List<com.example.backend.dto.StudentRegistrationDto> getRegistrationsForEvent(Long id);
}

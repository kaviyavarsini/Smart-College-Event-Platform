package com.example.backend.service.impl;

import com.example.backend.dto.IntercollegiateEventDto;
import com.example.backend.entity.IntercollegiateEvent;
import com.example.backend.repository.IntercollegiateEventRepository;
import com.example.backend.service.IntercollegiateEventService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class IntercollegiateEventServiceImpl implements IntercollegiateEventService {

    private final IntercollegiateEventRepository eventRepository;

    public IntercollegiateEventServiceImpl(IntercollegiateEventRepository eventRepository) {
        this.eventRepository = eventRepository;
    }

    @Override
    @Transactional
    public IntercollegiateEventDto getEventSettings() {
        List<IntercollegiateEvent> list = eventRepository.findAll();
        if (!list.isEmpty()) {
            return mapToDto(list.get(0));
        }

        // Seed initial default record if database table is empty
        IntercollegiateEvent initial = IntercollegiateEvent.builder()
                .eventName("TECHNOVA 2K26")
                .eventDate("2026-11-15")
                .eventTime("09:30 AM – 04:30 PM (IST)")
                .reportingTime("08:30 AM")
                .venue("Main Auditorium & Computer Science Block")
                .location("Ayya Nadar Janaki Ammal College (Autonomous), Sivakasi – 626 124")
                .description("National Level Intercollegiate Technical Symposium")
                .build();
        IntercollegiateEvent saved = eventRepository.save(initial);
        return mapToDto(saved);
    }

    @Override
    @Transactional
    public IntercollegiateEventDto updateEventSettings(IntercollegiateEventDto dto) {
        List<IntercollegiateEvent> list = eventRepository.findAll();
        IntercollegiateEvent event;
        if (!list.isEmpty()) {
            event = list.get(0);
        } else {
            event = new IntercollegiateEvent();
        }

        if (dto.getEventName() != null && !dto.getEventName().trim().isEmpty()) {
            event.setEventName(dto.getEventName().trim());
        }
        if (dto.getEventDate() != null && !dto.getEventDate().trim().isEmpty()) {
            event.setEventDate(dto.getEventDate().trim());
        }
        if (dto.getEventTime() != null && !dto.getEventTime().trim().isEmpty()) {
            event.setEventTime(dto.getEventTime().trim());
        }
        if (dto.getReportingTime() != null && !dto.getReportingTime().trim().isEmpty()) {
            event.setReportingTime(dto.getReportingTime().trim());
        }
        if (dto.getVenue() != null && !dto.getVenue().trim().isEmpty()) {
            event.setVenue(dto.getVenue().trim());
        }
        if (dto.getLocation() != null && !dto.getLocation().trim().isEmpty()) {
            event.setLocation(dto.getLocation().trim());
        }
        if (dto.getDescription() != null) {
            event.setDescription(dto.getDescription().trim());
        }

        IntercollegiateEvent saved = eventRepository.save(event);
        return mapToDto(saved);
    }

    private IntercollegiateEventDto mapToDto(IntercollegiateEvent event) {
        return IntercollegiateEventDto.builder()
                .id(event.getId())
                .eventName(event.getEventName())
                .eventDate(event.getEventDate())
                .eventTime(event.getEventTime())
                .reportingTime(event.getReportingTime())
                .venue(event.getVenue())
                .location(event.getLocation())
                .description(event.getDescription())
                .build();
    }
}

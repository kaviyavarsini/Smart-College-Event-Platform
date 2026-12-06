package com.example.backend.repository;

import com.example.backend.entity.Event;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface EventRepository extends JpaRepository<Event, Long> {
    boolean existsByName(String name);

    Optional<Event> findByName(String name);

    Optional<Event> findByNameIgnoreCase(String name);

    List<Event> findByCreatedByOrganizerId(Long createdByOrganizerId);
}

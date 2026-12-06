package com.example.backend.repository;

import com.example.backend.entity.IntercollegiateEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface IntercollegiateEventRepository extends JpaRepository<IntercollegiateEvent, Long> {
}

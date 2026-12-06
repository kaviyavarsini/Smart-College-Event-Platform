package com.example.backend.repository;

import com.example.backend.entity.StaffEventAssignment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface StaffEventAssignmentRepository extends JpaRepository<StaffEventAssignment, Long> {
    boolean existsByStaffIdAndEventId(Long staffId, Long eventId);

    List<StaffEventAssignment> findByEventId(Long eventId);

    List<StaffEventAssignment> findByStaffId(Long staffId);
}

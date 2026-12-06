package com.example.backend.repository;

import com.example.backend.entity.Lot;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface LotRepository extends JpaRepository<Lot, Long> {

    boolean existsByNameIgnoreCase(String name);

    /** Returns all lots that have not yet been claimed by a college. */
    List<Lot> findByAssignedCollegeRegistrationIdIsNull();

    /** Returns all lots claimed by a specific college delegation. */
    List<Lot> findByAssignedCollegeRegistrationId(String assignedCollegeRegistrationId);

    /**
     * Fetches the next available lot in insertion order.
     * Used to atomically pick and claim the next unassigned lot.
     */
    Optional<Lot> findFirstByAssignedCollegeRegistrationIdIsNullOrderByIdAsc();

    /** Ordered list of all lots for the admin table. */
    List<Lot> findAllByOrderByIdAsc();
}

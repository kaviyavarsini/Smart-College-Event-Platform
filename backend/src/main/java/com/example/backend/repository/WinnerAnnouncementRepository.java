package com.example.backend.repository;

import com.example.backend.entity.WinnerAnnouncement;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface WinnerAnnouncementRepository extends JpaRepository<WinnerAnnouncement, Long> {

    List<WinnerAnnouncement> findByEventIdOrderByRankAsc(Long eventId);

    List<WinnerAnnouncement> findByStatusOrderByEventIdAscRankAsc(String status);

    List<WinnerAnnouncement> findAllByOrderByEventIdAscRankAsc();

    Optional<WinnerAnnouncement> findByEventIdAndLotNameIgnoreCase(Long eventId, String lotName);

    void deleteByEventId(Long eventId);
}

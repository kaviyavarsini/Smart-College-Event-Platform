package com.example.backend.repository;

import com.example.backend.entity.Attendance;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface AttendanceRepository extends JpaRepository<Attendance, Long> {

    Optional<Attendance> findByToken(String token);

    Optional<Attendance> findByTokenIgnoreCase(String token);

    Optional<Attendance> findByStudentRegistrationIdAndEventId(Long studentRegistrationId, Long eventId);

    List<Attendance> findByStudentRegistrationId(Long studentRegistrationId);

    List<Attendance> findByEventId(Long eventId);

    List<Attendance> findByEventIdAndAttendanceStatusIgnoreCase(Long eventId, String attendanceStatus);

    List<Attendance> findByEventIdIn(Collection<Long> eventIds);

    long countByEventId(Long eventId);

    long countByEventIdAndAttendanceStatus(Long eventId, String attendanceStatus);

    long countByEventIdIn(Collection<Long> eventIds);

    long countByEventIdInAndAttendanceStatus(Collection<Long> eventIds, String attendanceStatus);
}

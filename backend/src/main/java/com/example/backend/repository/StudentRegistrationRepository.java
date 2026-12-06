package com.example.backend.repository;

import com.example.backend.entity.StudentRegistration;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface StudentRegistrationRepository extends JpaRepository<StudentRegistration, Long> {

       @Query("SELECT COUNT(DISTINCT r.college) FROM StudentRegistration r")
       long countDistinctColleges();

       @Query("SELECT COUNT(DISTINCT LOWER(TRIM(r.email))) FROM StudentRegistration r WHERE r.email IS NOT NULL AND TRIM(r.email) != ''")
       long countDistinctStudents();

       @Query("SELECT COUNT(DISTINCT LOWER(TRIM(r.email))) FROM StudentRegistration r WHERE UPPER(r.foodType) = 'VEG' AND r.email IS NOT NULL AND TRIM(r.email) != ''")
       long countDistinctVegStudents();

       @Query("SELECT COUNT(DISTINCT LOWER(TRIM(r.email))) FROM StudentRegistration r WHERE (UPPER(r.foodType) = 'NON_VEG' OR UPPER(r.foodType) = 'NON-VEG') AND r.email IS NOT NULL AND TRIM(r.email) != ''")
       long countDistinctNonVegStudents();

       @Query("SELECT COALESCE(SUM(r.registrationFee), 0.0) FROM StudentRegistration r")
       Double sumTotalRevenue();

       long countByFoodTypeIgnoreCase(String foodType);

       /**
        * General search with optional keyword + optional event name filter.
        * eventName matches against the competition field (free-text name).
        */
       @Query("SELECT r FROM StudentRegistration r WHERE " +
                     "(:keyword IS NULL OR :keyword = '' OR " +
                     "LOWER(r.studentName) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
                     "LOWER(r.rollNumber) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
                     "LOWER(r.college) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
                     "LOWER(r.department) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
                     "LOWER(r.competition) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
                     "LOWER(r.teamName) LIKE LOWER(CONCAT('%', :keyword, '%'))) AND " +
                     "(:eventName IS NULL OR :eventName = '' OR LOWER(r.competition) LIKE LOWER(CONCAT('%', :eventName, '%'))) "
                     +
                     "ORDER BY r.registeredAt DESC")
       List<StudentRegistration> searchRegistrations(@Param("keyword") String keyword,
                     @Param("eventName") String eventName);

       List<StudentRegistration> findByCollegeRegistrationId(String collegeRegistrationId);

       @Query("SELECT COUNT(r) FROM StudentRegistration r WHERE LOWER(r.competition) LIKE LOWER(CONCAT('%', :competition, '%'))")
       long countByCompetitionIgnoreCase(@Param("competition") String competition);

       @Query("SELECT r FROM StudentRegistration r WHERE LOWER(r.competition) LIKE LOWER(CONCAT('%', :competition, '%'))")
       List<StudentRegistration> findByCompetitionIgnoreCase(@Param("competition") String competition);

       @Query("SELECT COUNT(r) FROM StudentRegistration r WHERE r.collegeRegistrationId = :collegeRegistrationId AND LOWER(r.competition) LIKE LOWER(CONCAT('%', :competition, '%'))")
       long countByCollegeRegistrationIdAndCompetitionIgnoreCase(
                     @Param("collegeRegistrationId") String collegeRegistrationId,
                     @Param("competition") String competition);

       @Query("SELECT COUNT(r) FROM StudentRegistration r WHERE LOWER(r.college) = LOWER(:college) AND LOWER(r.competition) LIKE LOWER(CONCAT('%', :competition, '%'))")
       long countByCollegeIgnoreCaseAndCompetitionIgnoreCase(@Param("college") String college,
                     @Param("competition") String competition);

       boolean existsByCollegeIgnoreCase(String college);

       boolean existsByCollegeIgnoreCaseAndCollegeRegistrationIdNot(String college, String collegeRegistrationId);

       boolean existsByEmailIgnoreCase(String email);

       boolean existsByEmailIgnoreCaseAndCollegeRegistrationIdNot(String email, String collegeRegistrationId);

       boolean existsByEmailIgnoreCaseAndCompetitionIgnoreCase(String email, String competition);

       boolean existsByEmailIgnoreCaseAndCompetitionIgnoreCaseAndCollegeRegistrationIdNot(String email, String competition, String collegeRegistrationId);

       List<StudentRegistration> findByEmailIgnoreCase(String email);

       java.util.Optional<StudentRegistration> findFirstByEmailIgnoreCase(String email);

       java.util.Optional<StudentRegistration> findFirstByRollNumberIgnoreCase(String rollNumber);

       @Query("SELECT DISTINCT r.lotName FROM StudentRegistration r WHERE r.lotName IS NOT NULL AND TRIM(r.lotName) != ''")
       List<String> findDistinctAssignedLotNames();

       @Query("SELECT DISTINCT r.lotName FROM StudentRegistration r WHERE r.collegeRegistrationId = :collegeRegistrationId AND r.lotName IS NOT NULL AND TRIM(r.lotName) != ''")
       List<String> findAssignedLotNamesByCollegeRegistrationId(@Param("collegeRegistrationId") String collegeRegistrationId);

       List<StudentRegistration> findByLotNameIgnoreCase(String lotName);

       @Query("SELECT DISTINCT r.collegeRegistrationId FROM StudentRegistration r WHERE r.collegeRegistrationId IS NOT NULL AND TRIM(r.collegeRegistrationId) != '' ORDER BY r.collegeRegistrationId DESC")
       List<String> findDistinctCollegeRegistrationIds();
}

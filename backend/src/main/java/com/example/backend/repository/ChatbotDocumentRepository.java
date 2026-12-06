package com.example.backend.repository;

import com.example.backend.entity.ChatbotDocument;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ChatbotDocumentRepository extends JpaRepository<ChatbotDocument, Long> {

    /**
     * Finds the latest active document of the given type.
     */
    Optional<ChatbotDocument> findTopByDocumentTypeAndStatusOrderByUploadedAtDesc(String documentType, String status);

    /**
     * Finds all documents by document type and status.
     */
    List<ChatbotDocument> findByDocumentTypeAndStatus(String documentType, String status);
}

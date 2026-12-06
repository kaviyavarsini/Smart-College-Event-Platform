package com.example.backend.controller;

import com.example.backend.dto.DocumentUploadResponse;
import com.example.backend.service.DocumentService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Map;

/**
 * DocumentController — REST endpoint for per-event PDF upload and RAG indexing.
 *
 * POST /api/documents/upload
 * - Requires ADMIN role (enforced in SecurityConfig)
 * - Accepts: multipart/form-data with fields: file (PDF), eventId (Long)
 * - Returns: DocumentUploadResponse with chunk count, documentId, namespace
 * info
 *
 * This controller is separate from ChatbotController (/api/chatbot/*)
 * which handles the global TECHNOVA.pdf pipeline.
 */
@RestController
@RequestMapping("/api/documents")
public class DocumentController {

    private static final Logger logger = LoggerFactory.getLogger(DocumentController.class);

    private final DocumentService documentService;

    public DocumentController(DocumentService documentService) {
        this.documentService = documentService;
    }

    /**
     * POST /api/documents/upload
     *
     * Admin uploads a PDF for a specific event. The backend will:
     * 1. Validate the event exists
     * 2. Extract text via Apache PDFBox
     * 3. Chunk the text into overlapping segments
     * 4. Generate Gemini embeddings
     * 5. Upsert vectors to Pinecone namespace "event_{eventId}"
     *
     * @param eventId the ID of the event this PDF belongs to
     * @param file    the PDF file to index
     * @return DocumentUploadResponse on success, error details on failure
     */
    @PostMapping("/upload")
    public ResponseEntity<?> uploadEventPdf(
            @RequestParam("eventId") Long eventId,
            @RequestParam("file") MultipartFile file) {

        logger.info("Received document upload request for eventId={}, file='{}'",
                eventId, file != null ? file.getOriginalFilename() : "null");

        try {
            DocumentUploadResponse response = documentService.uploadEventPdf(eventId, file);
            return ResponseEntity.ok(response);

        } catch (IllegalArgumentException e) {
            // Event not found or invalid file type
            logger.warn("Document upload validation failed for eventId={}: {}", eventId, e.getMessage());
            return ResponseEntity.badRequest()
                    .body(Map.of("error", e.getMessage()));

        } catch (IllegalStateException e) {
            // No text extracted, services not configured
            logger.warn("Document upload state error for eventId={}: {}", eventId, e.getMessage());
            return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY)
                    .body(Map.of("error", e.getMessage()));

        } catch (IOException e) {
            logger.error("I/O error reading PDF for eventId={}: {}", eventId, e.getMessage(), e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "Failed to read the uploaded PDF file: " + e.getMessage()));

        } catch (Exception e) {
            logger.error("Unexpected error during document upload for eventId={}: {}", eventId, e.getMessage(), e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "An unexpected error occurred: " + e.getMessage()));
        }
    }
}

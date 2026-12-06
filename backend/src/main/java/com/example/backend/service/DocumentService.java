package com.example.backend.service;

import com.example.backend.dto.DocumentUploadResponse;
import com.example.backend.entity.Event;
import com.example.backend.repository.EventRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.List;

/**
 * DocumentService — orchestrates the full per-event PDF → Pinecone indexing pipeline.
 *
 * Flow:
 *   1. Validate that the event exists in MySQL (uses existing EventRepository).
 *   2. Extract text from the uploaded PDF via PdfProcessingService.
 *   3. Split text into overlapping chunks.
 *   4. Clear any previously indexed vectors for this event in Pinecone.
 *   5. Generate Gemini embeddings for all chunks via EmbeddingService.
 *   6. Upsert vectors + metadata (eventId, documentId, chunkIndex, text, fileName) to Pinecone.
 *   7. Return a DocumentUploadResponse with indexing statistics.
 *
 * Metadata stored per vector in Pinecone:
 *   - text        : the chunk text
 *   - eventId     : Long event ID (reuses existing Event.id)
 *   - documentId  : unique string per upload (event_{id}_{uuid})
 *   - chunkIndex  : position of chunk within the document
 *   - fileName    : original PDF filename
 */
@Service
public class DocumentService {

    private static final Logger logger = LoggerFactory.getLogger(DocumentService.class);

    private final EventRepository eventRepository;
    private final PdfProcessingService pdfProcessingService;
    private final EmbeddingService embeddingService;
    private final PineconeService pineconeService;

    public DocumentService(EventRepository eventRepository,
                           PdfProcessingService pdfProcessingService,
                           EmbeddingService embeddingService,
                           PineconeService pineconeService) {
        this.eventRepository = eventRepository;
        this.pdfProcessingService = pdfProcessingService;
        this.embeddingService = embeddingService;
        this.pineconeService = pineconeService;
    }

    /**
     * Uploads and indexes a PDF document for a specific event.
     *
     * @param eventId the event this PDF belongs to (must exist in the database)
     * @param file    the uploaded PDF file
     * @return DocumentUploadResponse with chunk count, documentId, and status
     * @throws IOException              if PDF reading fails
     * @throws IllegalArgumentException if the event doesn't exist or file is invalid
     * @throws IllegalStateException    if no text could be extracted or services are not configured
     */
    public DocumentUploadResponse uploadEventPdf(Long eventId, MultipartFile file) throws IOException {

        // 1. Validate that the event exists (reuses existing Event entity & repository)
        Event event = eventRepository.findById(eventId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Event not found with ID: " + eventId + ". Please select a valid event."));

        logger.info("Processing PDF upload for event '{}' (ID: {})", event.getName(), eventId);

        // 2. Validate service readiness
        if (!embeddingService.isConfigured()) {
            throw new IllegalStateException(
                    "Gemini API key is not configured. Set GEMINI_API_KEY in environment variables.");
        }
        if (!pineconeService.isConfigured()) {
            throw new IllegalStateException(
                    "Pinecone API key is not configured. Set PINECONE_API_KEY in environment variables.");
        }

        // 3. Extract text from PDF
        String extractedText = pdfProcessingService.extractText(file);
        if (extractedText == null || extractedText.trim().isEmpty()) {
            throw new IllegalStateException(
                    "No readable text could be extracted from the PDF. " +
                    "Ensure the PDF contains selectable (non-scanned) text.");
        }

        // 4. Chunk the text
        List<String> chunks = pdfProcessingService.chunkText(extractedText);
        if (chunks.isEmpty()) {
            throw new IllegalStateException("Text chunking produced 0 chunks. The PDF may be too short.");
        }
        logger.info("Produced {} chunks from PDF '{}' for event '{}'",
                chunks.size(), file.getOriginalFilename(), event.getName());

        // 5. Generate unique documentId for Pinecone metadata
        String documentId = pdfProcessingService.generateDocumentId(eventId, file.getOriginalFilename());

        // 6. Clear old vectors for this event before re-indexing
        logger.info("Clearing previous Pinecone vectors for event {} (namespace: event_{})", eventId, eventId);
        pineconeService.clearEventNamespace(eventId);

        // 7. Generate Gemini embeddings for all chunks
        logger.info("Generating Gemini embeddings for {} chunks...", chunks.size());
        List<List<Float>> embeddings = embeddingService.embedBatch(chunks);
        if (embeddings.size() != chunks.size()) {
            throw new RuntimeException("Embedding count mismatch: expected " + chunks.size() +
                    ", got " + embeddings.size());
        }

        // 8. Upsert to Pinecone with full metadata
        logger.info("Upserting {} vectors to Pinecone namespace 'event_{}'...", chunks.size(), eventId);
        int upsertedCount = pineconeService.upsertEventChunks(
                chunks, embeddings, eventId, documentId, file.getOriginalFilename());

        logger.info("Successfully indexed {} chunks for event '{}' (documentId: {})",
                upsertedCount, event.getName(), documentId);

        return DocumentUploadResponse.builder()
                .eventId(eventId)
                .documentId(documentId)
                .fileName(file.getOriginalFilename())
                .fileSizeBytes(file.getSize())
                .chunksCount(upsertedCount)
                .status("SUCCESS")
                .message("PDF successfully indexed for event \"" + event.getName() +
                        "\". " + upsertedCount + " chunks stored in Pinecone.")
                .indexedAt(LocalDateTime.now())
                .pineconeNamespace("event_" + eventId)
                .build();
    }
}

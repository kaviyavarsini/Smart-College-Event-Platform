package com.example.backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

/**
 * PdfProcessingService — orchestrates PDF extraction and chunking for per-event RAG.
 *
 * Delegates to the existing PdfTextExtractionService for the actual PDFBox processing,
 * and adds event-specific document ID generation for Pinecone metadata tracking.
 *
 * This service does NOT replace PdfTextExtractionService, which continues to be
 * used by the existing global ChatbotService pipeline.
 */
@Service
public class PdfProcessingService {

    private static final Logger logger = LoggerFactory.getLogger(PdfProcessingService.class);

    private final PdfTextExtractionService pdfTextExtractionService;

    public PdfProcessingService(PdfTextExtractionService pdfTextExtractionService) {
        this.pdfTextExtractionService = pdfTextExtractionService;
    }

    /**
     * Extracts plain text from a PDF file using Apache PDFBox.
     *
     * @param file the uploaded MultipartFile PDF
     * @return extracted text string
     * @throws IOException if file reading fails
     * @throws IllegalArgumentException if the file is empty or not a PDF
     */
    public String extractText(MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Cannot extract text from an empty file.");
        }
        String name = file.getOriginalFilename();
        if (name == null || !name.toLowerCase().endsWith(".pdf")) {
            throw new IllegalArgumentException("Only PDF files (.pdf) are accepted.");
        }
        logger.info("Extracting text from PDF '{}' ({} bytes)", name, file.getSize());
        return pdfTextExtractionService.extractTextFromPdf(file);
    }

    /**
     * Splits raw extracted text into overlapping semantic chunks ready for embedding.
     * Uses the existing chunking logic (900 char target, 150 char overlap).
     *
     * @param rawText the full extracted text
     * @return list of text chunks
     */
    public List<String> chunkText(String rawText) {
        List<String> chunks = pdfTextExtractionService.chunkText(rawText);
        logger.info("Produced {} chunks from extracted PDF text", chunks.size());
        return chunks;
    }

    /**
     * Generates a unique document identifier to be stored in Pinecone metadata.
     * Format: event_{eventId}_{8-char UUID suffix}
     *
     * @param eventId the event this document belongs to
     * @param fileName original filename (used for logging only)
     * @return a unique document ID string
     */
    public String generateDocumentId(Long eventId, String fileName) {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 8);
        String docId = "event_" + eventId + "_" + suffix;
        logger.debug("Generated documentId '{}' for file '{}'", docId, fileName);
        return docId;
    }
}

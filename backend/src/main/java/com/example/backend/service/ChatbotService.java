package com.example.backend.service;

import com.example.backend.dto.ChatbotAskResponse;
import com.example.backend.dto.ChatbotStatusResponse;
import com.example.backend.dto.ChatbotUploadResponse;
import com.example.backend.entity.ChatbotDocument;
import com.example.backend.repository.ChatbotDocumentRepository;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

@Service
public class ChatbotService {

    private static final Logger logger = LoggerFactory.getLogger(ChatbotService.class);
    private static final String UPLOAD_DIR = "uploads" + File.separator + "chatbot";

    private final PdfTextExtractionService pdfTextExtractionService;
    private final GeminiService geminiService;
    private final PineconeService pineconeService;
    private final ChatbotDocumentRepository chatbotDocumentRepository;

    // In-memory tracking of active document status (synced with database)
    private final AtomicBoolean isReady = new AtomicBoolean(false);
    private final AtomicReference<String> activeDocumentName = new AtomicReference<>("Technova.pdf");
    private final AtomicInteger activeChunksCount = new AtomicInteger(0);
    private final AtomicReference<LocalDateTime> lastUploadedAt = new AtomicReference<>(null);

    public ChatbotService(PdfTextExtractionService pdfTextExtractionService,
            GeminiService geminiService,
            PineconeService pineconeService,
            ChatbotDocumentRepository chatbotDocumentRepository) {
        this.pdfTextExtractionService = pdfTextExtractionService;
        this.geminiService = geminiService;
        this.pineconeService = pineconeService;
        this.chatbotDocumentRepository = chatbotDocumentRepository;
    }

    /**
     * Initializes chatbot document state from the persistent database on application startup.
     * Ensures that once a document is uploaded, it is never lost across server restarts.
     */
    @PostConstruct
    public void init() {
        try {
            chatbotDocumentRepository
                    .findTopByDocumentTypeAndStatusOrderByUploadedAtDesc("GLOBAL_TECHNOVA", "ACTIVE")
                    .ifPresent(doc -> {
                        isReady.set(true);
                        activeDocumentName.set(doc.getFileName());
                        activeChunksCount.set(doc.getChunksCount() != null ? doc.getChunksCount() : 0);
                        lastUploadedAt.set(doc.getUploadedAt());
                        logger.info("Restored persistent chatbot document: '{}' ({} chunks, uploaded at {})",
                                doc.getFileName(), doc.getChunksCount(), doc.getUploadedAt());
                    });
        } catch (Exception e) {
            logger.warn("Could not load persistent chatbot document on startup: {}", e.getMessage());
        }
    }

    /**
     * Processes and indexes uploaded PDF:
     * 1. Extracts text with Apache PDFBox
     * 2. Splits text into semantic chunks
     * 3. Clears previous vectors in Pinecone namespace
     * 4. Generates 768-dim embeddings via Gemini
     * 5. Stores embeddings + chunk text + metadata in Pinecone
     * 6. Saves the physical PDF and persists metadata in MySQL for permanent retention
     */
    public ChatbotUploadResponse processAndIndexPdf(MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Please provide a valid, non-empty PDF file.");
        }

        String originalFilename = file.getOriginalFilename();
        if (originalFilename == null || !originalFilename.toLowerCase().endsWith(".pdf")) {
            throw new IllegalArgumentException("Only PDF files (.pdf) are supported.");
        }

        logger.info("Starting processing of uploaded PDF: {} (size: {} bytes)", originalFilename, file.getSize());

        // 1. Extract text
        String extractedText = pdfTextExtractionService.extractTextFromPdf(file);
        if (extractedText == null || extractedText.trim().isEmpty()) {
            throw new IllegalStateException(
                    "Failed to extract any readable text from the uploaded PDF. Please ensure the PDF contains selectable text.");
        }

        // 2. Chunk text
        List<String> chunks = pdfTextExtractionService.chunkText(extractedText);
        if (chunks.isEmpty()) {
            throw new IllegalStateException("Text chunking resulted in 0 chunks.");
        }
        logger.info("Extracted {} chunks from document '{}'", chunks.size(), originalFilename);

        // 3. Clear existing vectors in Pinecone namespace to avoid stale context
        pineconeService.clearNamespace();

        // 4. Generate embeddings via Gemini
        logger.info("Requesting Gemini embeddings for {} chunks...", chunks.size());
        List<List<Float>> embeddings = geminiService.getBatchEmbeddings(chunks);
        if (embeddings.size() != chunks.size()) {
            throw new RuntimeException("Generated embeddings count (" + embeddings.size()
                    + ") does not match chunks count (" + chunks.size() + ")");
        }

        // 5. Upsert to Pinecone
        logger.info("Upserting vectors into Pinecone...");
        int upsertedCount = pineconeService.upsertChunks(chunks, embeddings, originalFilename);

        // 6. Save physical file to uploads/chatbot directory
        String savedFilePath = null;
        try {
            Path uploadPath = Paths.get(UPLOAD_DIR);
            if (!Files.exists(uploadPath)) {
                Files.createDirectories(uploadPath);
            }
            Path destination = uploadPath.resolve(System.currentTimeMillis() + "_" + originalFilename);
            Files.copy(file.getInputStream(), destination, StandardCopyOption.REPLACE_EXISTING);
            savedFilePath = destination.toAbsolutePath().toString();
            logger.info("Saved local backup of PDF at {}", savedFilePath);
        } catch (Exception e) {
            logger.warn("Could not save local PDF backup: {}", e.getMessage());
        }

        // 7. Persist document metadata in MySQL database
        try {
            // Mark any previous active documents as REMOVED
            List<ChatbotDocument> previousDocs = chatbotDocumentRepository
                    .findByDocumentTypeAndStatus("GLOBAL_TECHNOVA", "ACTIVE");
            for (ChatbotDocument prev : previousDocs) {
                prev.setStatus("REMOVED");
                chatbotDocumentRepository.save(prev);
            }

            ChatbotDocument doc = ChatbotDocument.builder()
                    .fileName(originalFilename)
                    .fileSizeBytes(file.getSize())
                    .chunksCount(upsertedCount)
                    .documentType("GLOBAL_TECHNOVA")
                    .status("ACTIVE")
                    .filePath(savedFilePath)
                    .build();
            chatbotDocumentRepository.save(doc);
            logger.info("Persisted ChatbotDocument record to MySQL successfully");
        } catch (Exception e) {
            logger.error("Failed to persist ChatbotDocument to database: {}", e.getMessage(), e);
        }

        // 8. Update status tracking
        LocalDateTime now = LocalDateTime.now();
        isReady.set(true);
        activeDocumentName.set(originalFilename);
        activeChunksCount.set(upsertedCount);
        lastUploadedAt.set(now);

        logger.info("Successfully indexed {} chunks from '{}' into Pinecone", upsertedCount, originalFilename);

        return ChatbotUploadResponse.builder()
                .fileName(originalFilename)
                .fileSizeBytes(file.getSize())
                .chunksCount(upsertedCount)
                .status("SUCCESS")
                .message(
                        "Document successfully processed, indexed into Pinecone, and permanently saved. It will remain active until manually removed.")
                .uploadedAt(now)
                .build();
    }

    /**
     * Removes the active knowledge base document:
     * 1. Clears all vectors from Pinecone namespace
     * 2. Marks database record as REMOVED
     * 3. Deletes local file if present
     * 4. Resets in-memory status
     */
    public void removeActiveDocument() {
        logger.info("Admin requested removal of active chatbot knowledge document...");

        // 1. Clear Pinecone vectors
        pineconeService.clearNamespace();

        // 2. Update database records
        try {
            List<ChatbotDocument> activeDocs = chatbotDocumentRepository
                    .findByDocumentTypeAndStatus("GLOBAL_TECHNOVA", "ACTIVE");
            for (ChatbotDocument doc : activeDocs) {
                doc.setStatus("REMOVED");
                chatbotDocumentRepository.save(doc);

                // Delete local file if present
                if (doc.getFilePath() != null) {
                    try {
                        Files.deleteIfExists(Paths.get(doc.getFilePath()));
                    } catch (Exception ignored) {}
                }
            }
        } catch (Exception e) {
            logger.error("Error updating database during document removal: {}", e.getMessage(), e);
        }

        // 3. Reset in-memory state
        isReady.set(false);
        activeDocumentName.set(null);
        activeChunksCount.set(0);
        lastUploadedAt.set(null);

        logger.info("Successfully removed chatbot document and cleared vector database.");
    }

    /**
     * Answers a user question strictly from TECHNOVA.pdf:
     * 1. Converts question to embedding via Gemini
     * 2. Queries Pinecone for top 4 relevant chunks
     * 3. Sends retrieved chunks + question to Gemini for grounded answer generation
     * 4. Cleans boilerplate phrases like "Based on the provided Document"
     */
    public ChatbotAskResponse askQuestion(String question) {
        if (question == null || question.trim().isEmpty()) {
            return ChatbotAskResponse.builder()
                    .question(question)
                    .answer("Please ask a valid question about the event.")
                    .sources(Collections.emptyList())
                    .matchCount(0)
                    .foundInDocument(false)
                    .build();
        }

        String trimmedQuestion = question.trim();
        logger.info("Received chatbot question: '{}'", trimmedQuestion);

        // Check if services are configured
        if (!geminiService.isConfigured()) {
            return ChatbotAskResponse.builder()
                    .question(trimmedQuestion)
                    .answer("Chatbot is currently offline: Gemini API key is not configured in Spring Boot backend.")
                    .sources(Collections.emptyList())
                    .matchCount(0)
                    .foundInDocument(false)
                    .build();
        }

        if (!pineconeService.isConfigured()) {
            return ChatbotAskResponse.builder()
                    .question(trimmedQuestion)
                    .answer("Chatbot is currently offline: Pinecone API key is not configured in Spring Boot backend.")
                    .sources(Collections.emptyList())
                    .matchCount(0)
                    .foundInDocument(false)
                    .build();
        }

        // Lazy check: if in-memory is false, check if database has an active document
        if (!isReady.get()) {
            init();
        }

        if (!isReady.get() || activeChunksCount.get() == 0) {
            return ChatbotAskResponse.builder()
                    .question(trimmedQuestion)
                    .answer("I'm sorry, but no official event document has been uploaded yet. Please ask the administrator to upload the event document.")
                    .sources(Collections.emptyList())
                    .matchCount(0)
                    .foundInDocument(false)
                    .build();
        }

        try {
            // 1. Embed question
            List<Float> questionVector = geminiService.getEmbedding(trimmedQuestion);

            // 2. Query Pinecone for top matching chunks
            List<String> relevantChunks = pineconeService.queryRelevantChunks(questionVector, 4);

            if (relevantChunks.isEmpty()) {
                return ChatbotAskResponse.builder()
                        .question(trimmedQuestion)
                        .answer("I'm sorry, but this information is not available in the event document.")
                        .sources(Collections.emptyList())
                        .matchCount(0)
                        .foundInDocument(false)
                        .build();
            }

            // 3. Grounded generation via Gemini
            String generatedAnswer = geminiService.generateAnswer(trimmedQuestion, relevantChunks);
            generatedAnswer = geminiService.cleanAnswer(generatedAnswer);

            boolean foundInDoc = !generatedAnswer.toLowerCase().contains("not available in the technova document")
                    && !generatedAnswer.toLowerCase().contains("not available in the");

            return ChatbotAskResponse.builder()
                    .question(trimmedQuestion)
                    .answer(generatedAnswer)
                    .sources(relevantChunks)
                    .matchCount(relevantChunks.size())
                    .foundInDocument(foundInDoc)
                    .build();

        } catch (Exception e) {
            logger.error("Error answering question: {}", e.getMessage(), e);
            return ChatbotAskResponse.builder()
                    .question(trimmedQuestion)
                    .answer("An error occurred while searching the Technova document: " + e.getMessage())
                    .sources(Collections.emptyList())
                    .matchCount(0)
                    .foundInDocument(false)
                    .build();
        }
    }

    /**
     * Returns current status of TECHNOVA RAG indexing.
     */
    public ChatbotStatusResponse getStatus() {
        if (!isReady.get()) {
            init();
        }

        boolean geminiReady = geminiService.isConfigured();
        boolean pineconeReady = pineconeService.isConfigured();
        boolean docIndexed = isReady.get() && activeChunksCount.get() > 0;

        String message;
        if (!geminiReady && !pineconeReady) {
            message = "Gemini API and Pinecone API keys are not configured in application.properties.";
        } else if (!geminiReady) {
            message = "Gemini API key is missing in backend configuration.";
        } else if (!pineconeReady) {
            message = "Pinecone API key is missing in backend configuration.";
        } else if (!docIndexed) {
            message = "System ready. Event document has not been indexed yet. Please upload it from the Admin panel.";
        } else {
            message = "Event knowledge base is active and permanently saved (" + activeChunksCount.get() + " chunks indexed).";
        }

        return ChatbotStatusResponse.builder()
                .ready(geminiReady && pineconeReady && docIndexed)
                .documentName(activeDocumentName.get())
                .totalChunks(activeChunksCount.get())
                .lastUploadedAt(lastUploadedAt.get())
                .pineconeIndex(pineconeService.getIndexName())
                .pineconeNamespace(pineconeService.getNamespace())
                .message(message)
                .build();
    }
}

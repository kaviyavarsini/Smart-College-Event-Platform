package com.example.backend.service;

import com.example.backend.dto.ChatResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.List;

/**
 * ChatService — handles per-event AI question answering using the RAG pipeline.
 *
 * Flow:
 * 1. Validate services are configured (Gemini + Pinecone API keys).
 * 2. Retrieve top-K relevant chunks from the event-specific Pinecone namespace.
 * 3. If no chunks found → return "information not found" response.
 * 4. Generate grounded answer via Gemini (answer strictly from PDF context).
 * 5. Return ChatResponse with answer, sources, and metadata.
 *
 * This service is separate from the existing ChatbotService which handles
 * the global TECHNOVA.pdf pipeline. Both can operate simultaneously.
 */
@Service
public class ChatService {

    private static final Logger logger = LoggerFactory.getLogger(ChatService.class);

    private final EmbeddingService embeddingService;
    private final RetrievalService retrievalService;
    private final GeminiService geminiService;
    private final PineconeService pineconeService;

    public ChatService(EmbeddingService embeddingService,
            RetrievalService retrievalService,
            GeminiService geminiService,
            PineconeService pineconeService) {
        this.embeddingService = embeddingService;
        this.retrievalService = retrievalService;
        this.geminiService = geminiService;
        this.pineconeService = pineconeService;
    }

    /**
     * Answers a question strictly from the PDF indexed for a specific event.
     *
     * @param eventId  the event whose PDF knowledge base to query
     * @param question the user's natural language question
     * @return ChatResponse with grounded answer or "information not found" message
     */
    public ChatResponse chat(Long eventId, String question) {

        // Validate inputs
        if (eventId == null) {
            return buildNotFoundResponse(eventId, question,
                    "Event ID is required to answer questions.");
        }

        if (question == null || question.trim().isEmpty()) {
            return buildNotFoundResponse(eventId, question,
                    "Please ask a valid question about the event.");
        }

        String trimmedQuestion = question.trim();
        logger.info("Chat request — event: {}, question: '{}'", eventId, trimmedQuestion);

        // Check service configuration
        if (!embeddingService.isConfigured()) {
            return buildNotFoundResponse(eventId, trimmedQuestion,
                    "The AI chatbot is temporarily offline: Gemini API key is not configured.");
        }

        if (!pineconeService.isConfigured()) {
            return buildNotFoundResponse(eventId, trimmedQuestion,
                    "The AI chatbot is temporarily offline: Pinecone API key is not configured.");
        }

        try {
            // Step 1: Retrieve relevant chunks from the event-specific Pinecone namespace
            List<String> relevantChunks = retrievalService.retrieveForEvent(eventId, trimmedQuestion);

            // Step 2: If no chunks found, the event PDF hasn't been indexed yet
            if (relevantChunks.isEmpty()) {
                logger.info("No indexed chunks found for event {} — PDF may not have been uploaded", eventId);
                return buildNotFoundResponse(eventId, trimmedQuestion,
                        "I'm sorry, but no information is available for this event yet. " +
                                "The event PDF may not have been uploaded by the admin.");
            }

            // Step 3: Generate grounded answer using Gemini
            String answer = geminiService.generateAnswer(trimmedQuestion, relevantChunks);
            answer = geminiService.cleanAnswer(answer);

            // Detect if Gemini reported the answer is not in the document
            boolean foundInDocument = !answer.toLowerCase().contains("not available in the technova document")
                    && !answer.toLowerCase().contains("not available in the")
                    && !answer.toLowerCase().contains("i'm sorry, but i could not");

            logger.info("Generated answer for event {} — foundInDocument: {}", eventId, foundInDocument);

            return ChatResponse.builder()
                    .eventId(eventId)
                    .question(trimmedQuestion)
                    .answer(answer)
                    .sources(relevantChunks)
                    .matchCount(relevantChunks.size())
                    .foundInDocument(foundInDocument)
                    .build();

        } catch (Exception e) {
            logger.error("Error in ChatService for event {}: {}", eventId, e.getMessage(), e);
            return ChatResponse.builder()
                    .eventId(eventId)
                    .question(trimmedQuestion)
                    .answer("An error occurred while processing your question: " + e.getMessage() +
                            ". Please try again.")
                    .sources(Collections.emptyList())
                    .matchCount(0)
                    .foundInDocument(false)
                    .build();
        }
    }

    /** Convenience method to build a "not found" / offline response. */
    private ChatResponse buildNotFoundResponse(Long eventId, String question, String message) {
        return ChatResponse.builder()
                .eventId(eventId)
                .question(question)
                .answer(message)
                .sources(Collections.emptyList())
                .matchCount(0)
                .foundInDocument(false)
                .build();
    }
}

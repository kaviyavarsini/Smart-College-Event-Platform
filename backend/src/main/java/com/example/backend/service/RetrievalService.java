package com.example.backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * RetrievalService — retrieves relevant text chunks from Pinecone for a
 * specific event.
 *
 * Converts a user question into a Gemini embedding, then queries the
 * event-specific Pinecone namespace (event_{eventId}) to find the most
 * semantically similar text chunks from that event's uploaded PDF.
 *
 * This service handles ONLY per-event retrieval and does not interact
 * with the global TECHNOVA namespace used by the existing ChatbotService.
 */
@Service
public class RetrievalService {

    private static final Logger logger = LoggerFactory.getLogger(RetrievalService.class);

    /** Default number of top-K chunks to retrieve from Pinecone. */
    private static final int DEFAULT_TOP_K = 4;

    private final EmbeddingService embeddingService;
    private final PineconeService pineconeService;

    public RetrievalService(EmbeddingService embeddingService, PineconeService pineconeService) {
        this.embeddingService = embeddingService;
        this.pineconeService = pineconeService;
    }

    /**
     * Retrieves the top relevant text chunks for a user question, scoped to a
     * specific event.
     *
     * Steps:
     * 1. Embeds the question using Gemini text-embedding-004.
     * 2. Queries Pinecone namespace "event_{eventId}" for the top-K closest
     * vectors.
     * 3. Returns the text of matching chunks.
     *
     * @param eventId  the event to scope retrieval to
     * @param question the user's natural language question
     * @return list of relevant text chunks (may be empty if no PDF indexed for
     *         event)
     */
    public List<String> retrieveForEvent(Long eventId, String question) {
        return retrieveForEvent(eventId, question, DEFAULT_TOP_K);
    }

    /**
     * Retrieves the top-K relevant text chunks for a question, scoped to a specific
     * event.
     *
     * @param eventId  the event to scope retrieval to
     * @param question the user's natural language question
     * @param topK     number of chunks to retrieve
     * @return list of relevant text chunks
     */
    public List<String> retrieveForEvent(Long eventId, String question, int topK) {
        logger.info("Retrieving top {} chunks for event {} — question: '{}'", topK, eventId, question);

        // Embed the question
        List<Float> questionVector = embeddingService.embed(question);

        // Query the event-specific Pinecone namespace
        List<String> chunks = pineconeService.queryByEventNamespace(questionVector, eventId, topK);

        logger.info("Retrieved {} relevant chunks for event {}", chunks.size(), eventId);
        return chunks;
    }
}

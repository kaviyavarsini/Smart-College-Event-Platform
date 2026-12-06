package com.example.backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * EmbeddingService — clean wrapper around GeminiService for vector embeddings.
 *
 * Provides a stable interface for DocumentService, RetrievalService, and ChatService
 * to generate Gemini text-embedding-004 vectors without depending directly on
 * the low-level GeminiService.
 */
@Service
public class EmbeddingService {

    private static final Logger logger = LoggerFactory.getLogger(EmbeddingService.class);

    private final GeminiService geminiService;

    public EmbeddingService(GeminiService geminiService) {
        this.geminiService = geminiService;
    }

    /**
     * Returns true if the Gemini API key is configured and the service is usable.
     */
    public boolean isConfigured() {
        return geminiService.isConfigured();
    }

    /**
     * Generates a single 768-dimensional embedding vector for the given text.
     *
     * @param text input text to embed
     * @return list of floats representing the embedding vector
     * @throws RuntimeException if Gemini API call fails
     */
    public List<Float> embed(String text) {
        logger.debug("Generating embedding for text of length {}", text.length());
        return geminiService.getEmbedding(text);
    }

    /**
     * Generates embeddings for a batch of texts (more efficient than individual calls).
     * Internally batches in groups of 20 to respect Gemini API limits.
     *
     * @param texts list of texts to embed
     * @return list of embedding vectors, in same order as input texts
     * @throws RuntimeException if Gemini API call fails
     */
    public List<List<Float>> embedBatch(List<String> texts) {
        logger.info("Generating batch embeddings for {} texts", texts.size());
        return geminiService.getBatchEmbeddings(texts);
    }
}

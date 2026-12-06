package com.example.backend.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class GeminiService {

    private static final Logger logger = LoggerFactory.getLogger(GeminiService.class);
    private static final String BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

    @Value("${gemini.api.key:}")
    private String apiKey;

    @Value("${gemini.model.chat:gemini-1.5-flash}")
    private String chatModel;

    @Value("${gemini.model.embedding:text-embedding-004}")
    private String embeddingModel;

    private final RestClient restClient;
    private final ObjectMapper objectMapper;

    public GeminiService() {
        this.restClient = RestClient.builder()
                .baseUrl(BASE_URL)
                .defaultHeader(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                .build();
        this.objectMapper = new ObjectMapper();
    }

    /**
     * Check if Gemini API key is configured.
     */
    public boolean isConfigured() {
        return apiKey != null && !apiKey.trim().isEmpty();
    }

    /**
     * Generates a 768-dimensional embedding vector for a single text using Gemini
     * text-embedding-004.
     */
    public List<Float> getEmbedding(String text) {
        if (!isConfigured()) {
            throw new IllegalStateException(
                    "Gemini API key is not configured. Please set GEMINI_API_KEY in environment or application.properties.");
        }

        try {
            Map<String, Object> body = Map.of(
                    "model", "models/" + embeddingModel,
                    "content", Map.of(
                            "parts", List.of(Map.of("text", text))));

            String response = restClient.post()
                    .uri(uriBuilder -> uriBuilder
                            .path("/models/{model}:embedContent")
                            .queryParam("key", apiKey)
                            .build(embeddingModel))
                    .body(body)
                    .retrieve()
                    .body(String.class);

            JsonNode root = objectMapper.readTree(response);
            JsonNode valuesNode = root.path("embedding").path("values");

            if (!valuesNode.isArray()) {
                throw new RuntimeException("Unexpected response structure from Gemini Embedding API: " + response);
            }

            List<Float> vector = new ArrayList<>(valuesNode.size());
            for (JsonNode val : valuesNode) {
                vector.add((float) val.asDouble());
            }

            return vector;
        } catch (Exception e) {
            logger.error("Error generating Gemini embedding: {}", e.getMessage(), e);
            throw new RuntimeException("Failed to generate embedding with Gemini: " + e.getMessage(), e);
        }
    }

    /**
     * Generates embeddings for a batch of texts.
     * Uses Gemini batchEmbedContents endpoint with fallback to single embedding if
     * necessary.
     */
    public List<List<Float>> getBatchEmbeddings(List<String> texts) {
        if (!isConfigured()) {
            throw new IllegalStateException("Gemini API key is not configured. Please set GEMINI_API_KEY.");
        }

        List<List<Float>> results = new ArrayList<>();
        if (texts == null || texts.isEmpty()) {
            return results;
        }

        // Process in batches of 20 to avoid exceeding payload limits
        int batchSize = 20;
        for (int i = 0; i < texts.size(); i += batchSize) {
            int end = Math.min(i + batchSize, texts.size());
            List<String> sublist = texts.subList(i, end);

            try {
                List<Map<String, Object>> requests = new ArrayList<>();
                for (String t : sublist) {
                    requests.add(Map.of(
                            "model", "models/" + embeddingModel,
                            "content", Map.of("parts", List.of(Map.of("text", t)))));
                }

                Map<String, Object> body = Map.of("requests", requests);

                String response = restClient.post()
                        .uri(uriBuilder -> uriBuilder
                                .path("/models/{model}:batchEmbedContents")
                                .queryParam("key", apiKey)
                                .build(embeddingModel))
                        .body(body)
                        .retrieve()
                        .body(String.class);

                JsonNode root = objectMapper.readTree(response);
                JsonNode embeddingsNode = root.path("embeddings");

                if (embeddingsNode.isArray()) {
                    for (JsonNode item : embeddingsNode) {
                        JsonNode valuesNode = item.path("values");
                        List<Float> vector = new ArrayList<>(valuesNode.size());
                        for (JsonNode val : valuesNode) {
                            vector.add((float) val.asDouble());
                        }
                        results.add(vector);
                    }
                } else {
                    // Fallback to single calls for this sublist
                    for (String t : sublist) {
                        results.add(getEmbedding(t));
                    }
                }
            } catch (Exception e) {
                logger.warn("Batch embedding failed, falling back to individual calls: {}", e.getMessage());
                for (String t : sublist) {
                    results.add(getEmbedding(t));
                }
            }
        }

        return results;
    }

    /**
     * Generates an answer strictly grounded in the retrieved TECHNOVA.pdf chunks.
     */
    public String generateAnswer(String question, List<String> retrievedChunks) {
        if (!isConfigured()) {
            throw new IllegalStateException("Gemini API key is not configured. Please set GEMINI_API_KEY.");
        }

        String context = String.join("\n\n---\n\n", retrievedChunks);

        String systemPrompt = """
                You are the official AI Assistant for TECHNOVA event management.
                Your task is to answer the user's question strictly based ONLY on the provided context retrieved from the TECHNOVA.pdf document.

                RULES:
                1. Answer ONLY using the facts, rules, guidelines, dates, and details explicitly mentioned in the context below.
                2. Do NOT preface, begin, or include phrases like "Based on the provided document", "Based on the provided TECHNOVA document", "Based on the document", "According to the document", or similar introductory clauses. Give the answer directly, politely, and clearly.
                3. If the answer is NOT present, mentioned, or clearly verifiable in the provided context, you MUST state:
                   "I'm sorry, but this information is not available in the TECHNOVA document."
                4. Do NOT assume, extrapolate, guess, or use any general or outside knowledge.
                5. Do NOT make up names, rules, prize money, contact details, or event schedules.
                6. Keep your answer polite, direct, well-structured, and easy to read.
                """;

        String userContent = "Context from TECHNOVA.pdf:\n" +
                "==============================\n" +
                context + "\n" +
                "==============================\n\n" +
                "User Question: " + question;

        Map<String, Object> body = new HashMap<>();
        body.put("systemInstruction", Map.of(
                "parts", List.of(Map.of("text", systemPrompt))));
        body.put("contents", List.of(
                Map.of(
                        "role", "user",
                        "parts", List.of(Map.of("text", userContent)))));
        body.put("generationConfig", Map.of(
                "temperature", 0.2,
                "maxOutputTokens", 1024));

        try {
            String response = restClient.post()
                    .uri(uriBuilder -> uriBuilder
                            .path("/models/{model}:generateContent")
                            .queryParam("key", apiKey)
                            .build(chatModel))
                    .body(body)
                    .retrieve()
                    .body(String.class);

            JsonNode root = objectMapper.readTree(response);
            JsonNode candidates = root.path("candidates");
            if (candidates.isArray() && candidates.size() > 0) {
                JsonNode parts = candidates.get(0).path("content").path("parts");
                if (parts.isArray() && parts.size() > 0) {
                    String rawText = parts.get(0).path("text").asText().trim();
                    return cleanAnswer(rawText);
                }
            }

            return "I'm sorry, but I could not generate a response from the document.";
        } catch (Exception e) {
            logger.error("Error generating Gemini chat response: {}", e.getMessage(), e);
            throw new RuntimeException("Failed to generate answer with Gemini: " + e.getMessage(), e);
        }
    }

    /**
     * Post-processes the generated answer to remove boilerplate introductory phrases
     * such as "Based on the provided TECHNOVA document," or "According to the document,"
     */
    public String cleanAnswer(String answer) {
        if (answer == null) {
            return "";
        }
        String cleaned = answer.trim();

        // Remove introductory phrases like:
        // "Based on the provided TECHNOVA document,"
        // "Based on the provided document,"
        // "According to the TECHNOVA document,"
        // "From the provided TECHNOVA document,"
        // "As per the TECHNOVA document,"
        cleaned = cleaned.replaceFirst("(?i)^(based\\s+on|according\\s+to|as\\s+per|from)\\s+(the\\s+)?(provided\\s+)?(technova\\s+)?(pdf\\s+)?(document|information|context|details|brochure)[,:\\s-]*", "");

        // If the remaining string begins with a lowercase letter, capitalize it
        if (!cleaned.isEmpty() && Character.isLowerCase(cleaned.charAt(0))) {
            cleaned = Character.toUpperCase(cleaned.charAt(0)) + cleaned.substring(1);
        }

        return cleaned.trim();
    }
}

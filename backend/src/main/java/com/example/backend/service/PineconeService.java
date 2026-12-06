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

import java.util.*;

@Service
public class PineconeService {

    private static final Logger logger = LoggerFactory.getLogger(PineconeService.class);

    @Value("${pinecone.api.key:}")
    private String apiKey;

    @Value("${pinecone.index.host:}")
    private String configuredIndexHost;

    @Value("${pinecone.index.name:chatbot}")
    private String indexName;

    @Value("${pinecone.namespace:technova}")
    private String namespace;

    private final RestClient generalClient;
    private final ObjectMapper objectMapper;
    private String resolvedHost = null;

    public PineconeService() {
        this.generalClient = RestClient.builder()
                .defaultHeader(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                .build();
        this.objectMapper = new ObjectMapper();
    }

    public boolean isConfigured() {
        return apiKey != null && !apiKey.trim().isEmpty();
    }

    /**
     * Resolves the Pinecone Index Host.
     * Uses configured host if present, otherwise discovers via Pinecone control
     * plane API.
     */
    public synchronized String getIndexHost() {
        if (resolvedHost != null && !resolvedHost.isEmpty()) {
            return resolvedHost;
        }

        if (configuredIndexHost != null && !configuredIndexHost.trim().isEmpty()) {
            String host = configuredIndexHost.trim();
            if (!host.startsWith("http://") && !host.startsWith("https://")) {
                host = "https://" + host;
            }
            resolvedHost = host;
            return resolvedHost;
        }

        if (!isConfigured()) {
            throw new IllegalStateException("Pinecone API key is not configured. Please set PINECONE_API_KEY.");
        }

        try {
            logger.info("Discovering Pinecone index host for index '{}'...", indexName);
            String response = generalClient.get()
                    .uri("https://api.pinecone.io/indexes/" + indexName)
                    .header("Api-Key", apiKey)
                    .retrieve()
                    .body(String.class);

            JsonNode root = objectMapper.readTree(response);
            String host = root.path("host").asText();
            if (host == null || host.trim().isEmpty()) {
                throw new RuntimeException("Could not find 'host' in Pinecone index description: " + response);
            }

            if (!host.startsWith("http://") && !host.startsWith("https://")) {
                host = "https://" + host;
            }
            resolvedHost = host;
            logger.info("Resolved Pinecone index host: {}", resolvedHost);
            return resolvedHost;
        } catch (Exception e) {
            logger.error("Failed to resolve Pinecone index host: {}", e.getMessage());
            throw new RuntimeException("Failed to discover Pinecone index host: " + e.getMessage() +
                    ". Please specify pinecone.index.host in application.properties or PINECONE_INDEX_HOST environment variable.",
                    e);
        }
    }

    /**
     * Clears all existing vectors in the technova namespace before re-indexing.
     */
    public void clearNamespace() {
        if (!isConfigured())
            return;
        try {
            String host = getIndexHost();
            Map<String, Object> body = Map.of(
                    "deleteAll", true,
                    "namespace", namespace);

            generalClient.post()
                    .uri(host + "/vectors/delete")
                    .header("Api-Key", apiKey)
                    .body(body)
                    .retrieve()
                    .toBodilessEntity();

            logger.info("Cleared existing vectors in Pinecone namespace '{}'", namespace);
        } catch (Exception e) {
            // Pinecone may throw error if namespace doesn't exist yet, which is fine
            logger.warn("Could not clear Pinecone namespace '{}' (may already be empty): {}", namespace,
                    e.getMessage());
        }
    }

    /**
     * Upserts chunks and their embedding vectors into Pinecone.
     */
    public int upsertChunks(List<String> chunks, List<List<Float>> embeddings, String documentName) {
        if (!isConfigured()) {
            throw new IllegalStateException("Pinecone API key is not configured.");
        }
        if (chunks.size() != embeddings.size()) {
            throw new IllegalArgumentException(
                    "Chunks count (" + chunks.size() + ") does not match embeddings count (" + embeddings.size() + ")");
        }

        String host = getIndexHost();
        int total = chunks.size();
        int batchSize = 50;

        for (int i = 0; i < total; i += batchSize) {
            int end = Math.min(i + batchSize, total);
            List<Map<String, Object>> vectorList = new ArrayList<>();

            for (int j = i; j < end; j++) {
                String chunkId = "technova_chunk_" + j;
                Map<String, Object> metadata = new HashMap<>();
                metadata.put("text", chunks.get(j));
                metadata.put("document", documentName);
                metadata.put("chunkIndex", j);

                Map<String, Object> vectorItem = new HashMap<>();
                vectorItem.put("id", chunkId);
                vectorItem.put("values", embeddings.get(j));
                vectorItem.put("metadata", metadata);

                vectorList.add(vectorItem);
            }

            Map<String, Object> payload = Map.of(
                    "vectors", vectorList,
                    "namespace", namespace);

            try {
                generalClient.post()
                        .uri(host + "/vectors/upsert")
                        .header("Api-Key", apiKey)
                        .body(payload)
                        .retrieve()
                        .toBodilessEntity();

                logger.info("Upserted batch [{} - {}] of {} vectors to Pinecone", i, end - 1, total);
            } catch (Exception e) {
                logger.error("Error upserting vectors to Pinecone: {}", e.getMessage(), e);
                throw new RuntimeException("Failed to upsert vectors to Pinecone: " + e.getMessage(), e);
            }
        }

        return total;
    }

    /**
     * Queries Pinecone using the question embedding vector and returns the top
     * matching chunk texts.
     */
    public List<String> queryRelevantChunks(List<Float> queryVector, int topK) {
        if (!isConfigured()) {
            throw new IllegalStateException("Pinecone API key is not configured.");
        }

        String host = getIndexHost();
        Map<String, Object> payload = Map.of(
                "vector", queryVector,
                "topK", topK,
                "includeMetadata", true,
                "namespace", namespace);

        try {
            String response = generalClient.post()
                    .uri(host + "/query")
                    .header("Api-Key", apiKey)
                    .body(payload)
                    .retrieve()
                    .body(String.class);

            JsonNode root = objectMapper.readTree(response);
            JsonNode matches = root.path("matches");
            List<String> chunkTexts = new ArrayList<>();

            if (matches.isArray()) {
                for (JsonNode match : matches) {
                    double score = match.path("score").asDouble(0.0);
                    JsonNode metadata = match.path("metadata");
                    String text = metadata.path("text").asText("");
                    if (!text.isEmpty()) {
                        logger.debug("Found matching chunk with score {}", score);
                        chunkTexts.add(text);
                    }
                }
            }

            logger.info("Pinecone query retrieved {} matching chunks for question", chunkTexts.size());
            return chunkTexts;
        } catch (Exception e) {
            logger.error("Error querying Pinecone index: {}", e.getMessage(), e);
            throw new RuntimeException("Failed to query Pinecone: " + e.getMessage(), e);
        }
    }

    public String getIndexName() {
        return indexName;
    }

    public String getNamespace() {
        return namespace;
    }

    // ── Per-Event RAG Methods ─────────────────────────────────────────────────
    // These use a dedicated namespace per event: "event_{eventId}"
    // This strategy works on ALL Pinecone plans (free starter & paid).

    /**
     * Builds the per-event Pinecone namespace string.
     */
    private String eventNamespace(Long eventId) {
        return "event_" + eventId;
    }

    /**
     * Clears all existing vectors in the event-specific Pinecone namespace.
     * Called before re-indexing a new PDF for an event to avoid stale data.
     *
     * @param eventId the event ID whose namespace should be cleared
     */
    public void clearEventNamespace(Long eventId) {
        if (!isConfigured())
            return;
        String ns = eventNamespace(eventId);
        try {
            String host = getIndexHost();
            Map<String, Object> body = Map.of(
                    "deleteAll", true,
                    "namespace", ns);
            generalClient.post()
                    .uri(host + "/vectors/delete")
                    .header("Api-Key", apiKey)
                    .body(body)
                    .retrieve()
                    .toBodilessEntity();
            logger.info("Cleared Pinecone namespace '{}' for event {}", ns, eventId);
        } catch (Exception e) {
            logger.warn("Could not clear event namespace '{}' (may be empty): {}", ns, e.getMessage());
        }
    }

    /**
     * Upserts per-event chunks with rich metadata into the event-specific Pinecone
     * namespace.
     * Each vector is stored with: eventId, documentId, chunkIndex, text, fileName.
     *
     * @param chunks     list of text chunks
     * @param embeddings list of embedding vectors (same size as chunks)
     * @param eventId    ID of the event this PDF belongs to
     * @param documentId unique document identifier
     * @param fileName   original PDF filename
     * @return total number of vectors upserted
     */
    public int upsertEventChunks(List<String> chunks,
            List<List<Float>> embeddings,
            Long eventId,
            String documentId,
            String fileName) {
        if (!isConfigured()) {
            throw new IllegalStateException("Pinecone API key is not configured.");
        }
        if (chunks.size() != embeddings.size()) {
            throw new IllegalArgumentException("Chunks count (" + chunks.size() +
                    ") does not match embeddings count (" + embeddings.size() + ")");
        }

        String host = getIndexHost();
        String ns = eventNamespace(eventId);
        int total = chunks.size();
        int batchSize = 50;

        for (int i = 0; i < total; i += batchSize) {
            int end = Math.min(i + batchSize, total);
            List<Map<String, Object>> vectorList = new ArrayList<>();

            for (int j = i; j < end; j++) {
                String vectorId = documentId + "_chunk_" + j;

                Map<String, Object> metadata = new HashMap<>();
                metadata.put("text", chunks.get(j));
                metadata.put("eventId", eventId);
                metadata.put("documentId", documentId);
                metadata.put("chunkIndex", j);
                metadata.put("fileName", fileName);

                Map<String, Object> vectorItem = new HashMap<>();
                vectorItem.put("id", vectorId);
                vectorItem.put("values", embeddings.get(j));
                vectorItem.put("metadata", metadata);

                vectorList.add(vectorItem);
            }

            Map<String, Object> payload = Map.of(
                    "vectors", vectorList,
                    "namespace", ns);

            try {
                generalClient.post()
                        .uri(host + "/vectors/upsert")
                        .header("Api-Key", apiKey)
                        .body(payload)
                        .retrieve()
                        .toBodilessEntity();
                logger.info("Upserted batch [{}-{}] of {} vectors to namespace '{}'", i, end - 1, total, ns);
            } catch (Exception e) {
                logger.error("Error upserting event vectors to Pinecone: {}", e.getMessage(), e);
                throw new RuntimeException("Failed to upsert event vectors: " + e.getMessage(), e);
            }
        }

        return total;
    }

    /**
     * Queries the event-specific Pinecone namespace for the top-K most relevant
     * chunks.
     *
     * @param queryVector the embedding of the user's question
     * @param eventId     the event to scope retrieval to
     * @param topK        number of top chunks to retrieve
     * @return list of matching chunk texts, ordered by relevance score
     */
    public List<String> queryByEventNamespace(List<Float> queryVector, Long eventId, int topK) {
        if (!isConfigured()) {
            throw new IllegalStateException("Pinecone API key is not configured.");
        }

        String host = getIndexHost();
        String ns = eventNamespace(eventId);

        Map<String, Object> payload = Map.of(
                "vector", queryVector,
                "topK", topK,
                "includeMetadata", true,
                "namespace", ns);

        try {
            String response = generalClient.post()
                    .uri(host + "/query")
                    .header("Api-Key", apiKey)
                    .body(payload)
                    .retrieve()
                    .body(String.class);

            JsonNode root = objectMapper.readTree(response);
            JsonNode matches = root.path("matches");
            List<String> chunkTexts = new ArrayList<>();

            if (matches.isArray()) {
                for (JsonNode match : matches) {
                    double score = match.path("score").asDouble(0.0);
                    String text = match.path("metadata").path("text").asText("");
                    if (!text.isEmpty()) {
                        logger.debug("Event {} namespace match with score {}", eventId, score);
                        chunkTexts.add(text);
                    }
                }
            }

            logger.info("Pinecone event query retrieved {} chunks for event {}", chunkTexts.size(), eventId);
            return chunkTexts;
        } catch (Exception e) {
            logger.error("Error querying Pinecone event namespace for event {}: {}", eventId, e.getMessage(), e);
            throw new RuntimeException("Failed to query Pinecone event namespace: " + e.getMessage(), e);
        }
    }
}

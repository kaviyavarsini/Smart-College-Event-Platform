package com.example.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * Response DTO for the per-event chatbot endpoint POST /api/chat.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatResponse {

    /** The event this answer pertains to. */
    private Long eventId;

    /** The original question asked. */
    private String question;

    /** The AI-generated answer grounded in the event PDF. */
    private String answer;

    /** Top retrieved text chunks from Pinecone used to generate the answer. */
    private List<String> sources;

    /** Number of Pinecone chunks retrieved. */
    private int matchCount;

    /** True if the answer was found in the indexed PDF; false if "not found" response. */
    private boolean foundInDocument;
}

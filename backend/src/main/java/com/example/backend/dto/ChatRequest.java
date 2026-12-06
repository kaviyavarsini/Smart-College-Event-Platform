package com.example.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Request body for the per-event chatbot endpoint POST /api/chat.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ChatRequest {

    /** The event whose indexed PDF the chatbot should search. */
    @NotNull(message = "eventId is required")
    private Long eventId;

    /** The user's question. */
    @NotBlank(message = "Question cannot be blank")
    private String question;
}

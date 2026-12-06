package com.example.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatbotStatusResponse {
    private boolean ready;
    private String documentName;
    private int totalChunks;
    private LocalDateTime lastUploadedAt;
    private String pineconeIndex;
    private String pineconeNamespace;
    private String message;
}

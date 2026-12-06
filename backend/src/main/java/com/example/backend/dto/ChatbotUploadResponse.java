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
public class ChatbotUploadResponse {
    private String fileName;
    private long fileSizeBytes;
    private int chunksCount;
    private String status;
    private String message;
    private LocalDateTime uploadedAt;
}

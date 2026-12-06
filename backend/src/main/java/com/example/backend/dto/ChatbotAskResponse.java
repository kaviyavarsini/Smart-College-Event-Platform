package com.example.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatbotAskResponse {
    private String question;
    private String answer;
    private List<String> sources;
    private int matchCount;
    private boolean foundInDocument;
}

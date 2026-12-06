package com.example.backend.controller;

import com.example.backend.dto.ChatbotAskRequest;
import com.example.backend.dto.ChatbotAskResponse;
import com.example.backend.dto.ChatbotStatusResponse;
import com.example.backend.dto.ChatbotUploadResponse;
import com.example.backend.service.ChatbotService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Map;

/**
 * Clean REST controller for TECHNOVA RAG Chatbot.
 *
 * POST /api/chatbot/upload - Upload TECHNOVA.pdf and index to Pinecone (Admin
 * only)
 * POST /api/chatbot/ask - Ask question grounded in TECHNOVA.pdf (User / Public)
 * GET /api/chatbot/status - Retrieve index and knowledge base status
 */
@RestController
@RequestMapping("/api/chatbot")
public class ChatbotController {

    private final ChatbotService chatbotService;

    public ChatbotController(ChatbotService chatbotService) {
        this.chatbotService = chatbotService;
    }

    /**
     * POST /api/chatbot/upload
     * Admin uploads TECHNOVA.pdf, extracts text, chunks it, generates Gemini
     * embeddings,
     * and upserts to Pinecone.
     */
    @PostMapping("/upload")
    public ResponseEntity<?> uploadTechnovaPdf(@RequestParam("file") MultipartFile file) {
        try {
            ChatbotUploadResponse response = chatbotService.processAndIndexPdf(file);
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY).body(Map.of("error", e.getMessage()));
        } catch (IOException e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "I/O error reading PDF file: " + e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "Error processing document: " + e.getMessage()));
        }
    }

    /**
     * DELETE /api/chatbot/remove (or /document)
     * Admin explicitly removes the uploaded document: clears Pinecone vectors,
     * updates database status to REMOVED, and resets the chatbot readiness.
     */
    @DeleteMapping({ "/remove", "/document" })
    public ResponseEntity<?> removeTechnovaPdf() {
        try {
            chatbotService.removeActiveDocument();
            return ResponseEntity.ok(Map.of(
                    "status", "SUCCESS",
                    "message",
                    "Document successfully removed from the knowledge base and vectors cleared from Pinecone."));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "Error removing document: " + e.getMessage()));
        }
    }

    /**
     * POST /api/chatbot/ask
     * Converts question to embedding, searches Pinecone for closest chunks,
     * and queries Gemini to generate answer strictly from TECHNOVA.pdf.
     */
    @PostMapping("/ask")
    public ResponseEntity<ChatbotAskResponse> askQuestion(@Valid @RequestBody ChatbotAskRequest request) {
        ChatbotAskResponse response = chatbotService.askQuestion(request.getQuestion());
        return ResponseEntity.ok(response);
    }

    /**
     * GET /api/chatbot/status
     * Returns current knowledge base readiness and chunk statistics.
     */
    @GetMapping("/status")
    public ResponseEntity<ChatbotStatusResponse> getStatus() {
        return ResponseEntity.ok(chatbotService.getStatus());
    }
}

package com.example.backend.controller;

import com.example.backend.dto.ChatRequest;
import com.example.backend.dto.ChatResponse;
import com.example.backend.service.ChatService;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * ChatController — REST endpoint for per-event AI chatbot Q&A.
 *
 * POST /api/chat
 * - Public access (no authentication required, like /api/chatbot/ask)
 * - Body: { "eventId": 1, "question": "What are the rules?" }
 * - Returns: ChatResponse with grounded answer from the event's indexed PDF
 *
 * The chatbot answers ONLY from the PDF uploaded for that specific event.
 * If no PDF has been indexed for the event, returns an informative "not found"
 * response.
 * If the answer is not present in the PDF, Gemini is instructed to say so
 * explicitly.
 *
 * This controller is separate from ChatbotController (/api/chatbot/*)
 * which handles the global TECHNOVA.pdf pipeline.
 */
@RestController
@RequestMapping("/api/chat")
public class ChatController {

    private static final Logger logger = LoggerFactory.getLogger(ChatController.class);

    private final ChatService chatService;

    public ChatController(ChatService chatService) {
        this.chatService = chatService;
    }

    /**
     * POST /api/chat
     *
     * Ask a question about a specific event. The backend will:
     * 1. Embed the question using Gemini
     * 2. Query Pinecone namespace "event_{eventId}" for relevant chunks
     * 3. Generate a grounded answer using Gemini (answer only from PDF)
     * 4. Return the answer with source excerpts
     *
     * @param request ChatRequest containing eventId and question
     * @return ChatResponse with answer, sources, and foundInDocument flag
     */
    @PostMapping
    public ResponseEntity<ChatResponse> chat(@Valid @RequestBody ChatRequest request) {
        logger.info("Chat request received — eventId: {}, question: '{}'",
                request.getEventId(), request.getQuestion());

        ChatResponse response = chatService.chat(request.getEventId(), request.getQuestion());
        return ResponseEntity.ok(response);
    }
}

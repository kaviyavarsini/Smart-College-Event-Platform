package com.example.backend.service;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

@Service
public class PdfTextExtractionService {

    private static final Logger logger = LoggerFactory.getLogger(PdfTextExtractionService.class);

    private static final int DEFAULT_CHUNK_SIZE = 900;
    private static final int DEFAULT_CHUNK_OVERLAP = 150;

    /**
     * Extracts text from uploaded PDF file using Apache PDFBox.
     */
    public String extractTextFromPdf(MultipartFile file) throws IOException {
        if (file.isEmpty()) {
            throw new IllegalArgumentException("Cannot extract text from an empty PDF file.");
        }

        byte[] bytes = file.getBytes();
        try (PDDocument document = Loader.loadPDF(bytes)) {
            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setSortByPosition(true);
            String text = stripper.getText(document);
            if (text == null || text.trim().isEmpty()) {
                logger.warn("Extracted text from PDF '{}' is empty.", file.getOriginalFilename());
                return "";
            }
            logger.info("Successfully extracted {} characters of text from PDF '{}'", text.length(), file.getOriginalFilename());
            return text;
        }
    }

    /**
     * Splits text into overlapping chunks, attempting to respect paragraph and sentence boundaries.
     */
    public List<String> chunkText(String rawText) {
        return chunkText(rawText, DEFAULT_CHUNK_SIZE, DEFAULT_CHUNK_OVERLAP);
    }

    public List<String> chunkText(String rawText, int chunkSize, int overlap) {
        List<String> chunks = new ArrayList<>();
        if (rawText == null || rawText.trim().isEmpty()) {
            return chunks;
        }

        // Normalize line breaks and remove redundant spaces
        String normalized = rawText.replaceAll("\\r\\n", "\n")
                                   .replaceAll("\\r", "\n")
                                   .replaceAll("[ \\t]+", " ")
                                   .replaceAll("\\n{3,}", "\n\n")
                                   .trim();

        if (normalized.length() <= chunkSize) {
            chunks.add(normalized);
            return chunks;
        }

        int start = 0;
        int textLength = normalized.length();

        while (start < textLength) {
            int end = Math.min(start + chunkSize, textLength);

            // If we are not at the end of the text, try to find a natural break point (paragraph, sentence, or newline)
            if (end < textLength) {
                int breakPoint = -1;
                // Check for paragraph break
                int lastParagraph = normalized.lastIndexOf("\n\n", end);
                if (lastParagraph > start + (chunkSize / 2)) {
                    breakPoint = lastParagraph + 2;
                } else {
                    // Check for sentence end (.!?)
                    int lastPeriod = Math.max(
                            normalized.lastIndexOf(". ", end),
                            Math.max(normalized.lastIndexOf("! ", end), normalized.lastIndexOf("? ", end))
                    );
                    if (lastPeriod > start + (chunkSize / 2)) {
                        breakPoint = lastPeriod + 2;
                    } else {
                        // Check for newline
                        int lastNewline = normalized.lastIndexOf("\n", end);
                        if (lastNewline > start + (chunkSize / 2)) {
                            breakPoint = lastNewline + 1;
                        } else {
                            // Check for whitespace
                            int lastSpace = normalized.lastIndexOf(" ", end);
                            if (lastSpace > start + (chunkSize / 3)) {
                                breakPoint = lastSpace + 1;
                            }
                        }
                    }
                }

                if (breakPoint > start) {
                    end = breakPoint;
                }
            }

            String chunk = normalized.substring(start, end).trim();
            if (!chunk.isEmpty()) {
                chunks.add(chunk);
            }

            if (end >= textLength) {
                break;
            }

            // Move forward, taking overlap into account
            start = Math.max(start + 1, end - overlap);
        }

        logger.info("Split text into {} meaningful chunks (target size={}, overlap={})", chunks.size(), chunkSize, overlap);
        return chunks;
    }
}

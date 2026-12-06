package com.example.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * Response DTO returned after successfully uploading and indexing
 * a per-event PDF into Pinecone.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DocumentUploadResponse {

    /** The event this PDF was indexed for. */
    private Long eventId;

    /** Auto-generated unique document identifier stored in Pinecone metadata. */
    private String documentId;

    /** Original filename of the uploaded PDF. */
    private String fileName;

    /** File size in bytes. */
    private long fileSizeBytes;

    /** Number of vector chunks indexed into Pinecone. */
    private int chunksCount;

    /** SUCCESS or ERROR. */
    private String status;

    /** Human-readable summary message. */
    private String message;

    /** Timestamp of when indexing completed. */
    private LocalDateTime indexedAt;

    /** Pinecone namespace used (event_{eventId}). */
    private String pineconeNamespace;
}

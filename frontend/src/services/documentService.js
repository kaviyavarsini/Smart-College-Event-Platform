import api from './api';

/**
 * documentService — frontend service for per-event AI Chatbot + RAG endpoints.
 *
 * Connects to:
 *   POST /api/documents/upload  — Admin uploads event PDF for indexing
 *   POST /api/chat              — Student asks a question about a specific event
 *
 * These are separate from chatbotService.js which handles the global TECHNOVA.pdf pipeline.
 */
const documentService = {
  /**
   * Upload a PDF for a specific event (Admin only).
   * The backend will extract text, chunk it, generate Gemini embeddings,
   * and store vectors in Pinecone namespace "event_{eventId}".
   *
   * @param {number} eventId - The event ID this PDF belongs to
   * @param {File} file - The PDF file to upload
   * @returns {Promise<Object>} DocumentUploadResponse with chunksCount, documentId, status
   */
  async uploadEventPdf(eventId, file) {
    const formData = new FormData();
    formData.append('eventId', eventId);
    formData.append('file', file);

    const response = await api.post('/documents/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 180000, // 3 minutes — PDF processing + embedding can take time
    });
    return response.data;
  },

  /**
   * Ask the AI a question about a specific event.
   * Retrieves answer grounded in the event's uploaded PDF only.
   * Returns an "information not found" response if the answer is not in the PDF.
   *
   * @param {number} eventId - The event to query
   * @param {string} question - The user's natural language question
   * @returns {Promise<Object>} ChatResponse with answer, sources, foundInDocument
   */
  async askEventQuestion(eventId, question) {
    const response = await api.post(
      '/chat',
      { eventId, question },
      { timeout: 45000 }
    );
    return response.data;
  },
};

export default documentService;

import api from './api';

const chatbotService = {
  /**
   * Upload TECHNOVA.pdf to the backend for RAG processing (Admin only).
   * @param {File} file - TECHNOVA.pdf file
   * @returns {Promise<Object>}
   */
  async uploadTechnovaPdf(file) {
    const formData = new FormData();
    formData.append('file', file);

    const response = await api.post('/chatbot/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 120000, // 2 minutes for processing & embeddings
    });
    return response.data;
  },

  /**
   * Ask question to the TECHNOVA RAG chatbot (Public / User).
   * @param {string} question
   * @returns {Promise<Object>}
   */
  async askQuestion(question) {
    const response = await api.post(
      '/chatbot/ask',
      { question },
      { timeout: 30000 }
    );
    return response.data;
  },

  /**
   * Retrieve current knowledge base status.
   * @returns {Promise<Object>}
   */
  async getStatus() {
    const response = await api.get('/chatbot/status');
    return response.data;
  },

  /**
   * Explicitly remove TECHNOVA.pdf and clear Pinecone vectors (Admin only).
   * @returns {Promise<Object>}
   */
  async removeTechnovaPdf() {
    const response = await api.delete('/chatbot/remove');
    return response.data;
  },
};

export default chatbotService;

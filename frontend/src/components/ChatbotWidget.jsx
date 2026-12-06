import React, { useState, useEffect, useRef } from 'react';
import {
  FiMessageSquare,
  FiX,
  FiSend,
  FiMinus,
  FiTrash2,
  FiChevronDown,
  FiChevronUp,
  FiCheckCircle,
  FiAlertCircle,
  FiCpu,
} from 'react-icons/fi';
import chatbotService from '../services/chatbotService';
import '../styles/chatbot.css';

const QUICK_PROMPTS = [
  'What technical events are available?',
  'What are the general rules of the event?',
  'What are the event registration fees and deadlines?',
  'What are the cash prizes and certificates?',
];

const cleanBotAnswer = (raw) => {
  if (!raw) return "I'm sorry, but this information is not available in the event document.";
  let cleaned = raw.trim();
  cleaned = cleaned.replace(/^(based\s+on|according\s+to|as\s+per|from)\s+(the\s+)?(provided\s+)?(technova\s+)?(pdf\s+)?(document|information|context|details|brochure)[,:\s-]*/i, '');
  if (cleaned.length > 0 && /^[a-z]/.test(cleaned)) {
    cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }
  return cleaned;
};

const ChatbotWidget = () => {
  const [isOpen, setIsOpen] = useState(false);

  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: 'bot',
      text: 'Hello! I am your Event AI Assistant. Ask me about event schedules, rules, guidelines, eligibility, and other event information.',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      sources: [],
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [expandedSources, setExpandedSources] = useState({});
  const [status, setStatus] = useState(null);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // Auto-scroll to bottom of messages
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen, messages]);

  // Fetch status when opening
  useEffect(() => {
    if (isOpen && !status) {
      chatbotService
        .getStatus()
        .then((data) => setStatus(data))
        .catch((err) => console.warn('Chatbot status fetch error:', err));
    }
  }, [isOpen]);

  const handleSend = async (textToSend) => {
    const query = (textToSend || input).trim();
    if (!query || loading) return;

    const userMsg = {
      id: Date.now(),
      sender: 'user',
      text: query,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const response = await chatbotService.askQuestion(query);

      const botMsg = {
        id: Date.now() + 1,
        sender: 'bot',
        text: cleanBotAnswer(response.answer),
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        sources: response.sources || [],
        foundInDocument: response.foundInDocument,
      };

      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      console.error('Chatbot request error:', err);
      const errorMsg = {
        id: Date.now() + 1,
        sender: 'bot',
        text: 'Sorry, I encountered an issue reaching the AI server. Please make sure the backend is running.',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        sources: [],
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const clearChat = () => {
    setMessages([
      {
        id: 1,
        sender: 'bot',
        text: 'Chat history cleared. How can I help you regarding event schedules, rules, or guidelines?',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        sources: [],
      },
    ]);
  };

  const toggleSource = (msgId) => {
    setExpandedSources((prev) => ({
      ...prev,
      [msgId]: !prev[msgId],
    }));
  };

  return (
    <>
      {/* Floating Launcher Button */}
      <button
        type="button"
        id="technova-chat-toggle-btn"
        className={`technova-chat-launcher ${isOpen ? 'launcher-open' : ''}`}
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Toggle AI Chatbot"
      >
        <div className="technova-launcher-icon-wrap">
          {isOpen ? <FiX /> : <FiMessageSquare />}
          {!isOpen && <span className="technova-launcher-pulse" />}
        </div>
        <span>{isOpen ? 'Close Chat' : 'AI Assistant'}</span>
      </button>

      {/* Chat Window Modal */}
      {isOpen && (
        <div className="technova-chat-modal" role="dialog" aria-modal="true">
          {/* Header */}
          <div className="technova-chat-header">
            <div className="technova-header-left">
              <div className="technova-bot-avatar">
                <FiCpu />
              </div>
              <div>
                <div className="technova-header-title">Event AI Assistant</div>
                <div className="technova-header-badge">
                  <span className="technova-header-badge-dot"></span>
                  <span>
                    {status?.ready
                      ? `${status?.documentName || 'Event Document'} Grounded`
                      : status?.documentName
                        ? 'RAG Active'
                        : 'Event Knowledge Base'}
                  </span>
                </div>
              </div>
            </div>

            <div className="technova-header-actions">
              <button
                type="button"
                className="technova-icon-btn"
                onClick={clearChat}
                title="Clear conversation"
              >
                <FiTrash2 />
              </button>
              <button
                type="button"
                className="technova-icon-btn"
                onClick={() => setIsOpen(false)}
                title="Minimize chat"
              >
                <FiMinus />
              </button>
            </div>
          </div>

          {/* Messages Body */}
          <div className="technova-chat-messages">
            {messages.map((msg) => (
              <div key={msg.id} className={`technova-message-row ${msg.sender}`}>
                <div className="technova-message-bubble">
                  <div style={{ whiteSpace: 'pre-wrap' }}>{msg.text}</div>

                  {/* Sources Preview (if bot answer has retrieved chunks) */}
                  {msg.sources && msg.sources.length > 0 && (
                    <div style={{ marginTop: '8px' }}>
                      <button
                        type="button"
                        className="technova-source-toggle"
                        onClick={() => toggleSource(msg.id)}
                      >
                        <span>Document References ({msg.sources.length})</span>
                        {expandedSources[msg.id] ? <FiChevronUp /> : <FiChevronDown />}
                      </button>

                      {expandedSources[msg.id] && (
                        <div className="technova-source-box">
                          {msg.sources.map((src, i) => (
                            <div key={i} style={{ marginBottom: i < msg.sources.length - 1 ? '8px' : 0 }}>
                              <strong style={{ color: '#38bdf8' }}>Excerpt #{i + 1}:</strong>
                              <p style={{ margin: '2px 0 0 0', opacity: 0.9 }}>{src}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="technova-message-time">{msg.time}</div>
              </div>
            ))}

            {/* Typing Indicator */}
            {loading && (
              <div className="technova-message-row bot">
                <div className="technova-typing-row">
                  <div className="technova-typing-dot" />
                  <div className="technova-typing-dot" />
                  <div className="technova-typing-dot" />
                </div>
              </div>
            )}

            {/* Quick Prompt Chips (only shown if few messages) */}
            {messages.length <= 2 && !loading && (
              <div className="technova-prompt-chips">
                <span className="technova-prompt-title">Suggested questions:</span>
                {QUICK_PROMPTS.map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="technova-chip-btn"
                    onClick={() => handleSend(prompt)}
                  >
                    <span>{prompt}</span>
                    <span>&rarr;</span>
                  </button>
                ))}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <div className="technova-chat-input-wrapper">
            <form
              className="technova-chat-form"
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
            >
              <input
                ref={inputRef}
                type="text"
                className="technova-chat-input"
                placeholder="Ask about event schedules, rules or guidelines..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={loading}
              />
              <button
                type="submit"
                className="technova-send-btn"
                disabled={!input.trim() || loading}
                aria-label="Send question"
              >
                <FiSend />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default ChatbotWidget;

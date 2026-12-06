import React, { useState, useEffect, useRef } from 'react';
import {
  FiMessageSquare,
  FiX,
  FiSend,
  FiMinus,
  FiTrash2,
  FiChevronDown,
  FiChevronUp,
  FiCpu,
  FiZap,
} from 'react-icons/fi';
import documentService from '../services/documentService';
import '../styles/EventChatbot.css';

/**
 * EventChatbot — per-event AI chatbot floating widget.
 *
 * Props:
 *   eventId   {number} — the event to query (required)
 *   eventName {string} — display name of the event
 *   onClose   {func}  — optional callback when widget is closed
 *
 * Answers questions strictly from the PDF indexed for this specific event.
 * Shows "information not found" if the answer is not in the PDF or no PDF uploaded.
 */
const cleanBotAnswer = (raw) => {
  if (!raw) return "I'm sorry, but this information is not available in the event document.";
  let cleaned = raw.trim();
  cleaned = cleaned.replace(/^(based\s+on|according\s+to|as\s+per|from)\s+(the\s+)?(provided\s+)?(event\s+)?(pdf\s+)?(document|information|context|details|brochure)[,:\s-]*/i, '');
  if (cleaned.length > 0 && /^[a-z]/.test(cleaned)) {
    cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }
  return cleaned;
};

const EventChatbot = ({ eventId, eventName, onClose }) => {
  const [isOpen, setIsOpen] = useState(true);
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: 'bot',
      text: `Hello! I'm the AI Assistant for **${eventName || 'this event'}**. Ask me anything about rules, schedules, prizes, eligibility, or contact details from the event document.`,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      sources: [],
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [expandedSources, setExpandedSources] = useState({});

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const QUICK_PROMPTS = [
    `What are the rules for ${eventName || 'this event'}?`,
    'What is the registration fee?',
    'What are the prizes or awards?',
    'Who is the contact person?',
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen, messages]);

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
      const response = await documentService.askEventQuestion(eventId, query);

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
      console.error('EventChatbot error:', err);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: 'bot',
          text:
            'Sorry, I could not reach the AI server. Please ensure the backend is running and API keys are configured.',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          sources: [],
        },
      ]);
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
        id: Date.now(),
        sender: 'bot',
        text: `Chat cleared. How can I help you with **${eventName || 'this event'}**?`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        sources: [],
      },
    ]);
  };

  const handleClose = () => {
    setIsOpen(false);
    if (onClose) onClose();
  };

  const toggleSource = (msgId) => {
    setExpandedSources((prev) => ({ ...prev, [msgId]: !prev[msgId] }));
  };

  if (!isOpen) return null;

  return (
    <div className="evtchat-modal" role="dialog" aria-modal="true" aria-label={`AI Assistant for ${eventName}`}>
      {/* ── Header ── */}
      <div className="evtchat-header">
        <div className="evtchat-header-left">
          <div className="evtchat-avatar">
            <FiCpu />
          </div>
          <div className="evtchat-header-info">
            <div className="evtchat-header-title">
              {eventName ? `${eventName} — AI` : 'Event AI Assistant'}
            </div>
            <div className="evtchat-status-badge">
              <span className="evtchat-status-dot" />
              <span>PDF Knowledge Base</span>
            </div>
          </div>
        </div>

        <div className="evtchat-header-actions">
          <button
            type="button"
            className="evtchat-icon-btn"
            onClick={clearChat}
            title="Clear conversation"
          >
            <FiTrash2 />
          </button>
          <button
            type="button"
            className="evtchat-icon-btn"
            onClick={handleClose}
            title="Close chatbot"
          >
            <FiX />
          </button>
        </div>
      </div>

      {/* ── Messages ── */}
      <div className="evtchat-messages">
        {messages.map((msg) => (
          <div key={msg.id} className={`evtchat-msg-row ${msg.sender}`}>
            <div className="evtchat-bubble">
              {/* Render basic bold markdown (**text**) */}
              <div
                style={{ whiteSpace: 'pre-wrap' }}
                dangerouslySetInnerHTML={{
                  __html: msg.text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>'),
                }}
              />

              {/* Source excerpts toggle */}
              {msg.sources && msg.sources.length > 0 && (
                <div style={{ marginTop: '8px' }}>
                  <button
                    type="button"
                    className="evtchat-src-toggle"
                    onClick={() => toggleSource(msg.id)}
                  >
                    <span>Document References ({msg.sources.length})</span>
                    {expandedSources[msg.id] ? <FiChevronUp /> : <FiChevronDown />}
                  </button>
                  {expandedSources[msg.id] && (
                    <div className="evtchat-src-box">
                      {msg.sources.map((src, i) => (
                        <div key={i} style={{ marginBottom: i < msg.sources.length - 1 ? '8px' : 0 }}>
                          <strong style={{ color: '#a78bfa' }}>Excerpt #{i + 1}:</strong>
                          <p style={{ margin: '2px 0 0 0', opacity: 0.9 }}>{src}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="evtchat-time">{msg.time}</div>
          </div>
        ))}

        {/* Typing indicator */}
        {loading && (
          <div className="evtchat-msg-row bot">
            <div className="evtchat-typing">
              <div className="evtchat-dot" />
              <div className="evtchat-dot" />
              <div className="evtchat-dot" />
            </div>
          </div>
        )}

        {/* Quick prompts (shown at start) */}
        {messages.length <= 2 && !loading && (
          <div className="evtchat-chips">
            <span className="evtchat-chip-label">Suggested questions:</span>
            {QUICK_PROMPTS.map((prompt, idx) => (
              <button
                key={idx}
                type="button"
                className="evtchat-chip"
                onClick={() => handleSend(prompt)}
              >
                <span>{prompt}</span>
                <span>→</span>
              </button>
            ))}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* ── Input ── */}
      <div className="evtchat-input-bar">
        <form
          className="evtchat-form"
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
        >
          <input
            ref={inputRef}
            type="text"
            className="evtchat-input"
            placeholder={`Ask about ${eventName || 'this event'}...`}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={loading}
            id="evtchat-question-input"
          />
          <button
            type="submit"
            className="evtchat-send"
            disabled={!input.trim() || loading}
            aria-label="Send question"
            id="evtchat-send-btn"
          >
            <FiSend />
          </button>
        </form>
      </div>
    </div>
  );
};

export default EventChatbot;

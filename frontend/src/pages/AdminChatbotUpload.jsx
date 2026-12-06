import React, { useState, useEffect, useRef } from 'react';
import {
  FiCpu,
  FiUploadCloud,
  FiRefreshCw,
  FiFileText,
  FiCheckCircle,
  FiAlertCircle,
  FiLoader,
  FiXCircle,
  FiSend,
  FiDatabase,
  FiLayers,
  FiBookOpen,
  FiCalendar,
  FiTrash2,
} from 'react-icons/fi';
import chatbotService from '../services/chatbotService';
import documentService from '../services/documentService';
import adminService from '../services/adminService';
import Alert from '../components/Alert';
import '../styles/dashboard.css';


const AdminChatbotUpload = () => {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [alertMsg, setAlertMsg] = useState({ type: '', text: '' });

  // Global TECHNOVA upload state (existing)
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef(null);

  // Admin test sandbox state (existing)
  const [testQuestion, setTestQuestion] = useState('');
  const [testingQuestion, setTestingQuestion] = useState(false);
  const [testResult, setTestResult] = useState(null);

  // ── Per-Event PDF Upload State (new) ──────────────────────────────────────
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [eventFile, setEventFile] = useState(null);
  const [eventUploading, setEventUploading] = useState(false);
  const [eventAlertMsg, setEventAlertMsg] = useState({ type: '', text: '' });
  const [eventDragging, setEventDragging] = useState(false);
  const eventFileInputRef = useRef(null);


  const loadStatus = async () => {
    setLoading(true);
    try {
      const data = await chatbotService.getStatus();
      setStatus(data);
    } catch (err) {
      console.error('Failed to fetch status:', err);
      setAlertMsg({ type: 'error', text: 'Failed to connect to chatbot backend service.' });
    } finally {
      setLoading(false);
    }
  };

  const loadEvents = async () => {
    try {
      const data = await adminService.getAllEvents();
      setEvents(data || []);
    } catch (err) {
      console.error('Failed to load events for per-event upload:', err);
    }
  };

  useEffect(() => {
    loadStatus();
    loadEvents();
  }, []);

  // ── Per-Event Upload Handlers ────────────────────────────────────────────
  const handleEventFileChange = (file) => {
    if (!file) return;
    const ext = file.name.split('.').pop().toLowerCase();
    if (ext !== 'pdf') {
      setEventAlertMsg({ type: 'error', text: 'Please select a valid PDF file (.pdf).' });
      return;
    }
    setEventFile(file);
    setEventAlertMsg({ type: '', text: '' });
  };

  const handleEventUpload = async () => {
    if (!selectedEventId) {
      setEventAlertMsg({ type: 'error', text: 'Please select an event first.' });
      return;
    }
    if (!eventFile) {
      setEventAlertMsg({ type: 'error', text: 'Please select a PDF file to upload.' });
      return;
    }

    setEventUploading(true);
    setEventAlertMsg({ type: '', text: '' });

    try {
      const result = await documentService.uploadEventPdf(Number(selectedEventId), eventFile);
      setEventAlertMsg({
        type: 'success',
        text: `✅ Success! ${result.chunksCount} chunks from "${result.fileName}" indexed for "${events.find((e) => String(e.id) === String(selectedEventId))?.name || 'event'
          }".`,
      });
      setEventFile(null);
      if (eventFileInputRef.current) eventFileInputRef.current.value = '';
    } catch (err) {
      console.error('Per-event PDF upload failed:', err);
      const msg =
        err.response?.data?.error ||
        err.response?.data?.message ||
        err.message ||
        'Upload failed. Verify Gemini and Pinecone API keys.';
      setEventAlertMsg({ type: 'error', text: msg });
    } finally {
      setEventUploading(false);
    }
  };



  const handleFileChange = (file) => {
    if (!file) return;
    const ext = file.name.split('.').pop().toLowerCase();
    if (ext !== 'pdf') {
      setAlertMsg({ type: 'error', text: 'Please select a valid PDF file (.pdf).' });
      return;
    }
    setSelectedFile(file);
    setAlertMsg({ type: '', text: '' });
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    handleFileChange(file);
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setAlertMsg({ type: 'error', text: 'Please select an event PDF document first.' });
      return;
    }

    setUploading(true);
    setUploadProgress('Extracting text with PDFBox & generating Gemini embeddings...');
    setAlertMsg({ type: '', text: '' });

    try {
      const result = await chatbotService.uploadTechnovaPdf(selectedFile);
      setAlertMsg({
        type: 'success',
        text: `Success! ${result.chunksCount} chunks from "${result.fileName}" indexed into Pinecone.`,
      });
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      await loadStatus();
    } catch (err) {
      console.error('PDF upload failed:', err);
      const msg =
        err.response?.data?.error ||
        err.response?.data?.message ||
        err.message ||
        'Upload failed. Please verify Gemini and Pinecone API keys in Spring Boot.';
      setAlertMsg({ type: 'error', text: msg });
    } finally {
      setUploading(false);
      setUploadProgress('');
    }
  };

  const handleRemoveDocument = async () => {
    if (
      !window.confirm(
        'Are you sure you want to remove the current event document? This will clear the chatbot knowledge base vectors from Pinecone until a new document is uploaded.'
      )
    ) {
      return;
    }
    setRemoving(true);
    setAlertMsg({ type: '', text: '' });
    try {
      const res = await chatbotService.removeTechnovaPdf();
      setAlertMsg({
        type: 'success',
        text: res.message || 'Event document and vectors successfully removed.',
      });
      await loadStatus();
    } catch (err) {
      console.error('Failed to remove document:', err);
      const msg =
        err.response?.data?.error ||
        err.response?.data?.message ||
        err.message ||
        'Failed to remove document.';
      setAlertMsg({ type: 'error', text: msg });
    } finally {
      setRemoving(false);
    }
  };

  const handleTestQuestion = async (e) => {
    e.preventDefault();
    if (!testQuestion.trim() || testingQuestion) return;

    setTestingQuestion(true);
    setTestResult(null);

    try {
      const res = await chatbotService.askQuestion(testQuestion.trim());
      setTestResult(res);
    } catch (err) {
      console.error('Test ask failed:', err);
      setTestResult({
        answer: 'Error testing question: ' + (err.response?.data?.message || err.message),
        sources: [],
      });
    } finally {
      setTestingQuestion(false);
    }
  };

  return (
    <div className="admin-page-container">
      {/* Page Header */}
      <div className="page-header-row-between">
        <div>
          <div
            className="page-header-badge"
            style={{
              background: 'rgba(56, 189, 248, 0.15)',
              borderColor: 'rgba(56, 189, 248, 0.3)',
              color: '#38bdf8',
            }}
          >
            <FiCpu />
            <span>AI Knowledge Base & RAG</span>
          </div>
          <h1 className="page-main-title">Event Document &amp; Chatbot Setup</h1>
          <p className="page-main-subtitle">
            Upload the official event PDF document. The Spring Boot backend extracts text,
            generates vector embeddings via Gemini, and stores them in Pinecone for grounded Q&amp;A.
          </p>
        </div>

        <button
          type="button"
          onClick={loadStatus}
          className="refresh-stats-btn"
          disabled={loading}
          title="Refresh Status"
        >
          <FiRefreshCw className={loading ? 'spin-icon' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      {alertMsg.text && (
        <Alert
          type={alertMsg.type}
          message={alertMsg.text}
          onClose={() => setAlertMsg({ type: '', text: '' })}
        />
      )}

      {/* Summary Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '16px',
          marginBottom: '24px',
        }}
      >
        {[
          {
            label: 'Active Document',
            value: status?.documentName || 'No document uploaded',
            sub: status?.ready ? 'Indexed in Pinecone' : 'Pending Upload',
            color: status?.ready ? '#059669' : '#D97706',
            bg: '#FFFFFF',
            border: '#E2E8F0',
            icon: <FiFileText size={20} color="var(--primary-blue, #1B54B5)" />,
          },
          {
            label: 'Indexed Chunks',
            value: loading ? '…' : status?.totalChunks || 0,
            sub: 'Vectors in Pinecone',
            color: 'var(--primary-blue, #1B54B5)',
            bg: '#FFFFFF',
            border: '#E2E8F0',
            icon: <FiLayers size={20} color="var(--secondary-blue, #547EEB)" />,
          },
          {
            label: 'Pinecone Index',
            value: status?.pineconeIndex || 'technova-rag',
            sub: `Namespace: ${status?.pineconeNamespace || 'technova'}`,
            color: 'var(--primary-blue, #1B54B5)',
            bg: '#FFFFFF',
            border: '#E2E8F0',
            icon: <FiDatabase size={20} color="var(--primary-blue, #1B54B5)" />,
          },
          {
            label: 'System Status',
            value: status?.ready ? 'Ready' : 'Not Ready',
            sub: status?.ready ? 'Grounded AI Active' : 'Requires PDF Upload',
            color: status?.ready ? '#059669' : '#DC2626',
            bg: '#FFFFFF',
            border: '#E2E8F0',
            icon: status?.ready ? <FiCheckCircle size={20} color="#059669" /> : <FiAlertCircle size={20} color="#DC2626" />,
          },
        ].map((c, i) => (
          <div
            key={i}
            style={{
              background: c.bg,
              border: `1px solid ${c.border}`,
              borderRadius: '14px',
              padding: '20px 24px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              boxShadow: '0 4px 12px rgba(27, 84, 181, 0.05)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span
                style={{
                  fontSize: '0.75rem',
                  color: '#64748B',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                }}
              >
                {c.label}
              </span>
              {c.icon}
            </div>
            <span style={{ fontSize: '1.5rem', fontWeight: 800, color: c.color, lineHeight: 1.2 }}>
              {c.value}
            </span>
            <span style={{ fontSize: '0.75rem', color: '#64748B' }}>{c.sub}</span>
          </div>
        ))}
      </div>

      {/* Active Document Card (when document is trained and active) */}
      {status?.ready && (status?.totalChunks > 0 || status?.documentName) && (
        <div
          className="table-card-container"
          style={{
            marginBottom: '24px',
            padding: '22px 24px',
            background: '#FFFFFF',
            border: '1.5px solid #A7F3D0',
            borderRadius: '14px',
            boxShadow: '0 4px 16px rgba(16, 185, 129, 0.08)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '16px',
            }}
          >
            <div style={{ flex: 1, minWidth: '280px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
                <FiCheckCircle color="#059669" size={20} />
                <span style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary, #0F172A)' }}>
                  Active Document: {status.documentName || 'Event Document'}
                </span>
                <span
                  style={{
                    fontSize: '0.72rem',
                    padding: '3px 10px',
                    borderRadius: '20px',
                    background: 'rgba(16, 185, 129, 0.12)',
                    color: '#059669',
                    border: '1px solid rgba(16, 185, 129, 0.3)',
                    fontWeight: 700,
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase',
                  }}
                >
                  Permanently Saved & Trained
                </span>
              </div>
              <p style={{ fontSize: '0.84rem', color: '#64748B', margin: 0, lineHeight: 1.5 }}>
                Indexed <strong>{status.totalChunks || 0} chunks</strong> in Pinecone.
                {status.lastUploadedAt && (
                  <span> Uploaded on {new Date(status.lastUploadedAt).toLocaleString()}.</span>
                )}
                <br />
                <span style={{ color: '#475569' }}>
                  This document is permanently preserved in MySQL &amp; Pinecone across server restarts. It will remain active until you explicitly click <strong>Remove Document</strong>.
                </span>
              </p>
            </div>

            <button
              type="button"
              onClick={handleRemoveDocument}
              disabled={removing}
              className="admin-secondary-btn"
              style={{
                borderColor: '#FCA5A5',
                color: '#DC2626',
                background: '#FEF2F2',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 18px',
                borderRadius: '8px',
                fontWeight: 600,
                cursor: removing ? 'not-allowed' : 'pointer',
              }}
              title="Remove this document from the knowledge base"
            >
              {removing ? <FiLoader className="spin-icon" /> : <FiTrash2 />}
              <span>{removing ? 'Removing…' : 'Remove Document'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Upload Box */}
      <div className="table-card-container" style={{ marginBottom: '24px', padding: '24px' }}>
        <h2
          style={{
            fontSize: '1.05rem',
            fontWeight: 800,
            color: 'var(--text-primary, #0F172A)',
            marginBottom: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <FiUploadCloud style={{ color: 'var(--primary-blue, #1B54B5)' }} />
          {status?.ready ? 'Replace / Update Event Document' : 'Upload Event Document'}
        </h2>

        <p style={{ fontSize: '0.85rem', color: '#64748B', marginBottom: '20px', lineHeight: 1.5 }}>
          Upload the complete event brochure or rules PDF. The system will automatically
          extract all text, split into overlapping chunks, generate embeddings via Gemini,
          and persist them permanently in Pinecone &amp; MySQL database.
        </p>

        {/* Drag and Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          style={{
            border: `2px dashed ${dragging ? 'var(--primary-blue, #1B54B5)' : selectedFile ? '#059669' : '#CBD5E1'}`,
            borderRadius: '12px',
            padding: '36px 24px',
            textAlign: 'center',
            cursor: 'pointer',
            background: dragging
              ? 'rgba(27, 84, 181, 0.05)'
              : selectedFile
                ? 'rgba(16, 185, 129, 0.05)'
                : '#F8FAFC',
            transition: 'all 0.2s ease',
            marginBottom: '16px',
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            style={{ display: 'none' }}
            onChange={(e) => handleFileChange(e.target.files?.[0])}
          />
          <FiUploadCloud
            size={40}
            style={{
              color: selectedFile ? '#059669' : 'var(--primary-blue, #1B54B5)',
              margin: '0 auto 12px',
              display: 'block',
            }}
          />
          {selectedFile ? (
            <>
              <p style={{ color: '#059669', fontWeight: 700, fontSize: '1rem', marginBottom: '4px' }}>
                {selectedFile.name}
              </p>
              <p style={{ color: '#64748B', fontSize: '0.8rem' }}>
                {(selectedFile.size / 1024).toFixed(1)} KB &bull; Ready to index &bull; Click to replace
              </p>
            </>
          ) : (
            <>
              <p style={{ color: 'var(--primary-blue, #1B54B5)', fontWeight: 700, fontSize: '0.95rem', marginBottom: '4px' }}>
                Drag &amp; drop your event PDF here
              </p>
              <p style={{ color: '#64748B', fontSize: '0.8rem' }}>
                or click to browse from computer (PDF format only)
              </p>
            </>
          )}
        </div>

        {uploading && (
          <div
            style={{
              background: 'rgba(27, 84, 181, 0.08)',
              border: '1px solid rgba(27, 84, 181, 0.2)',
              borderRadius: '8px',
              padding: '12px 16px',
              marginBottom: '16px',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              color: 'var(--primary-blue, #1B54B5)',
              fontSize: '0.85rem',
              fontWeight: 600,
            }}
          >
            <FiLoader className="spin-icon" size={18} />
            <span>{uploadProgress || 'Processing document...'}</span>
          </div>
        )}

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleUpload}
            disabled={!selectedFile || uploading}
            className="admin-primary-btn"
            style={{
              background:
                !selectedFile || uploading
                  ? '#CBD5E1'
                  : 'linear-gradient(135deg, #1B54B5, #547EEB)',
              cursor: !selectedFile || uploading ? 'not-allowed' : 'pointer',
              opacity: !selectedFile || uploading ? 0.7 : 1,
              color: '#FFFFFF',
              border: 'none',
              padding: '10px 20px',
              borderRadius: '8px',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            {uploading ? (
              <>
                <FiLoader className="spin-icon" />
                <span>Processing & Indexing…</span>
              </>
            ) : (
              <>
                <FiUploadCloud />
                <span>Index Document to Pinecone</span>
              </>
            )}
          </button>

          {selectedFile && !uploading && (
            <button
              type="button"
              onClick={() => {
                setSelectedFile(null);
                if (fileInputRef.current) fileInputRef.current.value = '';
              }}
              className="admin-secondary-btn"
              style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', color: '#64748B', borderRadius: '8px', padding: '10px 16px', cursor: 'pointer' }}
            >
              <FiXCircle />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Admin Test Sandbox */}
      <div className="table-card-container" style={{ padding: '24px' }}>
        <h2
          style={{
            fontSize: '1.05rem',
            fontWeight: 800,
            color: 'var(--text-primary, #0F172A)',
            marginBottom: '10px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <FiCpu style={{ color: 'var(--primary-blue, #1B54B5)' }} />
          Admin Verification Sandbox
        </h2>
        <p style={{ fontSize: '0.83rem', color: '#64748B', marginBottom: '16px' }}>
          Test questions against the uploaded event document directly here to verify embeddings, Pinecone
          retrieval, and Gemini response accuracy.
        </p>

        <form onSubmit={handleTestQuestion} style={{ display: 'flex', gap: '10px', marginBottom: '16px', flexWrap: 'wrap' }}>
          <input
            type="text"
            className="filter-search-input"
            style={{ flex: '1 1 280px', background: '#FFFFFF', border: '1.5px solid #CBD5E1', color: '#0F172A' }}
            placeholder="e.g. What are the rules for Code Relay? or What is the entry fee?"
            value={testQuestion}
            onChange={(e) => setTestQuestion(e.target.value)}
            disabled={testingQuestion}
          />
          <button
            type="submit"
            className="admin-primary-btn"
            disabled={!testQuestion.trim() || testingQuestion}
            style={{
              background: 'linear-gradient(135deg, #1B54B5, #547EEB)',
              minWidth: '130px',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: '8px',
              padding: '10px 20px',
              fontWeight: 700,
              cursor: testingQuestion ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            {testingQuestion ? (
              <>
                <FiLoader className="spin-icon" />
                <span>Querying…</span>
              </>
            ) : (
              <>
                <FiSend />
                <span>Ask AI</span>
              </>
            )}
          </button>
        </form>

        {testResult && (
          <div
            style={{
              background: '#F8FAFC',
              border: '1px solid #E2E8F0',
              borderRadius: '12px',
              padding: '16px',
            }}
          >
            <div style={{ fontSize: '0.8rem', color: '#64748B', marginBottom: '6px' }}>
              <strong>Answer from Gemini (RAG):</strong>
            </div>
            <div style={{ color: 'var(--text-primary, #0F172A)', fontSize: '0.92rem', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
              {testResult.answer}
            </div>

            {testResult.sources && testResult.sources.length > 0 && (
              <div style={{ marginTop: '16px', borderTop: '1px solid #E2E8F0', paddingTop: '12px' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--primary-blue, #1B54B5)', fontWeight: 700, marginBottom: '8px' }}>
                  Retrieved Chunks from Pinecone ({testResult.sources.length}):
                </div>
                {testResult.sources.map((src, idx) => (
                  <div
                    key={idx}
                    style={{
                      background: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      padding: '10px',
                      marginBottom: '8px',
                      fontSize: '0.76rem',
                      color: '#475569',
                      lineHeight: 1.45,
                    }}
                  >
                    <strong style={{ color: 'var(--primary-blue, #1B54B5)' }}>Chunk #{idx + 1}:</strong> {src}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Per-Event PDF Upload Section (NEW) ─────────────────────────── */}
      <div className="table-card-container" style={{ padding: '24px', marginTop: '24px' }}>
        <h2
          style={{
            fontSize: '1.05rem',
            fontWeight: 800,
            color: 'var(--text-primary, #0F172A)',
            marginBottom: '8px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <FiCalendar style={{ color: 'var(--primary-blue, #1B54B5)' }} />
          Per-Event PDF Upload
        </h2>
        <p style={{ fontSize: '0.84rem', color: '#64748B', marginBottom: '20px', lineHeight: 1.5 }}>
          Upload a PDF document for a specific event. Students asking questions about that event
          will receive answers grounded <strong>only</strong> in this document. Each event has its
          own Pinecone namespace (<code style={{ color: 'var(--primary-blue, #1B54B5)' }}>event_&#123;eventId&#125;</code>
          ). Re-uploading replaces any previous PDF for that event.
        </p>

        {eventAlertMsg.text && (
          <Alert
            type={eventAlertMsg.type}
            message={eventAlertMsg.text}
            onClose={() => setEventAlertMsg({ type: '', text: '' })}
          />
        )}

        {/* Event Selector */}
        <div style={{ marginBottom: '16px' }}>
          <label
            htmlFor="event-select"
            style={{ fontSize: '0.82rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '6px' }}
          >
            Select Event
          </label>
          <select
            id="event-select"
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="filter-select-input"
            style={{ width: '100%', maxWidth: '420px', background: '#FFFFFF', border: '1.5px solid #CBD5E1', color: '#0F172A' }}
          >
            <option value="">— Choose an event —</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                [{ev.id}] {ev.name} {ev.category ? `(${ev.category})` : ''}
              </option>
            ))}
          </select>
        </div>

        {/* File Drop Zone */}
        <div
          onDragOver={(e) => { e.preventDefault(); setEventDragging(true); }}
          onDragLeave={() => setEventDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setEventDragging(false);
            handleEventFileChange(e.dataTransfer.files?.[0]);
          }}
          onClick={() => eventFileInputRef.current?.click()}
          style={{
            border: `2px dashed ${eventDragging ? 'var(--primary-blue, #1B54B5)' : eventFile ? '#059669' : '#CBD5E1'}`,
            borderRadius: '12px',
            padding: '32px 24px',
            textAlign: 'center',
            cursor: 'pointer',
            background: eventDragging
              ? 'rgba(27, 84, 181, 0.05)'
              : eventFile
                ? 'rgba(16, 185, 129, 0.05)'
                : '#F8FAFC',
            transition: 'all 0.2s ease',
            marginBottom: '14px',
          }}
        >
          <input
            ref={eventFileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            style={{ display: 'none' }}
            onChange={(e) => handleEventFileChange(e.target.files?.[0])}
          />
          <FiBookOpen
            size={36}
            style={{ color: eventFile ? '#059669' : 'var(--primary-blue, #1B54B5)', margin: '0 auto 10px', display: 'block' }}
          />
          {eventFile ? (
            <>
              <p style={{ color: '#059669', fontWeight: 700, fontSize: '0.95rem', marginBottom: '3px' }}>
                {eventFile.name}
              </p>
              <p style={{ color: '#64748B', fontSize: '0.78rem' }}>
                {(eventFile.size / 1024).toFixed(1)} KB · Ready · Click to replace
              </p>
            </>
          ) : (
            <>
              <p style={{ color: 'var(--primary-blue, #1B54B5)', fontWeight: 700, fontSize: '0.9rem', marginBottom: '3px' }}>
                Drag &amp; drop event PDF here
              </p>
              <p style={{ color: '#64748B', fontSize: '0.78rem' }}>
                or click to browse (PDF only)
              </p>
            </>
          )}
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            id="event-pdf-upload-btn"
            onClick={handleEventUpload}
            disabled={!selectedEventId || !eventFile || eventUploading}
            className="admin-primary-btn"
            style={{
              background:
                !selectedEventId || !eventFile || eventUploading
                  ? '#334155'
                  : 'linear-gradient(135deg, #7c3aed, #2563eb)',
              cursor: !selectedEventId || !eventFile || eventUploading ? 'not-allowed' : 'pointer',
              opacity: !selectedEventId || !eventFile || eventUploading ? 0.7 : 1,
            }}
          >
            {eventUploading ? (
              <>
                <FiLoader className="spin-icon" />
                <span>Indexing to Pinecone…</span>
              </>
            ) : (
              <>
                <FiUploadCloud />
                <span>Index Event PDF to Pinecone</span>
              </>
            )}
          </button>

          {eventFile && !eventUploading && (
            <button
              type="button"
              onClick={() => {
                setEventFile(null);
                if (eventFileInputRef.current) eventFileInputRef.current.value = '';
              }}
              className="admin-secondary-btn"
            >
              <FiXCircle />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminChatbotUpload;


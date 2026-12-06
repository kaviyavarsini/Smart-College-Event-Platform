import React, { useState, useEffect, useRef } from 'react';
import {
  FiPackage,
  FiUploadCloud,
  FiRefreshCw,
  FiTrash2,
  FiCheckCircle,
  FiXCircle,
  FiLoader,
  FiAlertCircle,
  FiSearch,
  FiX,
  FiFilter,
  FiLayers,
} from 'react-icons/fi';
import adminService from '../services/adminService';
import Alert from '../components/Alert';
import '../styles/dashboard.css';

const ImportLotNames = () => {
  const [lots, setLots] = useState([]);
  const [summary, setSummary] = useState({ total: 0, assigned: 0, available: 0 });
  const [loading, setLoading] = useState(true);
  const [alertMsg, setAlertMsg] = useState({ type: '', text: '' });

  // Upload state
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef(null);

  // Delete state
  const [deletingId, setDeletingId] = useState(null);
  const [deletingAll, setDeletingAll] = useState(false);

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'AVAILABLE' | 'ASSIGNED'

  const filteredLots = lots.filter((lot) => {
    const matchesSearch =
      !searchQuery.trim() ||
      lot.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(lot.assignedCollegeRegistrationId || '').includes(searchQuery);

    const matchesStatus =
      statusFilter === 'ALL' || lot.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [lotsData, summaryData] = await Promise.all([
        adminService.getAllLots(),
        adminService.getLotSummary(),
      ]);
      setLots(Array.isArray(lotsData) ? lotsData : []);
      setSummary(summaryData || { total: 0, assigned: 0, available: 0 });
    } catch (err) {
      console.error('Failed to load lots:', err);
      setAlertMsg({ type: 'error', text: 'Failed to load lot data from server.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleFileChange = (file) => {
    if (!file) return;
    const ext = file.name.split('.').pop().toLowerCase();
    if (!['xlsx', 'xls'].includes(ext)) {
      setAlertMsg({ type: 'error', text: 'Please upload a valid Excel file (.xlsx or .xls).' });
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

  const handleImport = async () => {
    if (!selectedFile) {
      setAlertMsg({ type: 'error', text: 'Please select an Excel file first.' });
      return;
    }
    setUploading(true);
    setAlertMsg({ type: '', text: '' });
    try {
      const result = await adminService.importLotNames(selectedFile);
      setAlertMsg({ type: 'success', text: result.message || 'Lots imported successfully.' });
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      await loadData();
    } catch (err) {
      console.error('Import failed:', err);
      const msg = err.response?.data?.message || err.message || 'Import failed. Please try again.';
      setAlertMsg({ type: 'error', text: msg });
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (lot) => {
    if (!window.confirm(`Delete lot "${lot.name}"? This cannot be undone.`)) return;
    setDeletingId(lot.id);
    try {
      await adminService.deleteLot(lot.id);
      setAlertMsg({ type: 'success', text: `Lot "${lot.name}" deleted.` });
      await loadData();
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Delete failed.';
      setAlertMsg({ type: 'error', text: msg });
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteAll = async () => {
    if (lots.length === 0) {
      setAlertMsg({ type: 'info', text: 'No lot names to delete.' });
      return;
    }

    if (summary.assigned > 0) {
      setAlertMsg({
        type: 'error',
        text: `Cannot delete all lot names: ${summary.assigned} lot(s) are currently assigned to college delegations. Lot names can only be deleted when no lots are assigned.`,
      });
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete ALL ${lots.length} lot name(s) from the database? This action cannot be undone.`
    );
    if (!confirmed) return;

    setDeletingAll(true);
    setAlertMsg({ type: '', text: '' });
    try {
      const res = await adminService.deleteAllLots();
      setAlertMsg({
        type: 'success',
        text: res.message || 'All lot names deleted successfully from database.',
      });
      await loadData();
    } catch (err) {
      console.error('Failed to delete all lots:', err);
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Failed to delete all lot names.';
      setAlertMsg({ type: 'error', text: msg });
    } finally {
      setDeletingAll(false);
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
              background: '#EDE9FE',
              borderColor: '#DDD6FE',
              color: '#6D28D9',
            }}
          >
            <FiPackage />
            <span>Lot Management</span>
          </div>
          <h1 className="page-main-title">Import Lot Names</h1>
          <p className="page-main-subtitle">
            Upload an Excel file to import lot names. Each college delegation is
            automatically assigned one lot after successful payment.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="refresh-stats-btn"
          disabled={loading}
          title="Refresh"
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

      {/* ── Summary Cards ─────────────────────────────────────────────── */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
          gap: '16px',
          marginBottom: '24px',
        }}
      >
        {[
          {
            label: 'Total Lots',
            value: loading ? '…' : summary.total,
            color: '#6D28D9',
            bg: '#F5F3FF',
            border: '#DDD6FE',
          },
          {
            label: 'Available Lots',
            value: loading ? '…' : summary.available,
            color: '#047857',
            bg: '#ECFDF5',
            border: '#A7F3D0',
          },
          {
            label: 'Assigned Lots',
            value: loading ? '…' : summary.assigned,
            color: '#1D4ED8',
            bg: '#EFF6FF',
            border: '#BFDBFE',
          },
        ].map((card) => (
          <div
            key={card.label}
            style={{
              background: card.bg,
              border: `1.5px solid ${card.border}`,
              borderRadius: '14px',
              padding: '20px 24px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              boxShadow: '0 2px 6px rgba(15, 23, 42, 0.03)',
            }}
          >
            <span style={{ fontSize: '0.8rem', color: '#475569', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              {card.label}
            </span>
            <span style={{ fontSize: '2.1rem', fontWeight: 800, color: card.color, lineHeight: 1 }}>
              {card.value}
            </span>
          </div>
        ))}
      </div>

      {/* ── Upload Panel ──────────────────────────────────────────────── */}
      <div
        className="table-card-container"
        style={{ marginBottom: '24px', padding: '24px' }}
      >
        <h2
          style={{
            fontSize: '1.05rem',
            fontWeight: 700,
            color: '#0F172A',
            marginBottom: '10px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <FiUploadCloud style={{ color: '#1B54B5' }} size={20} />
          Upload Excel File
        </h2>

        <p style={{ fontSize: '0.85rem', color: '#475569', marginBottom: '18px', lineHeight: 1.5 }}>
          The Excel file should contain lot names in <strong>Column A</strong> or <strong>Column B</strong>, one per row.
          Existing duplicate names will be automatically skipped during import.
        </p>

        {/* Drag & Drop zone */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          style={{
            border: `2px dashed ${
              dragging
                ? '#1B54B5'
                : selectedFile
                ? '#059669'
                : '#CBD5E1'
            }`,
            borderRadius: '14px',
            padding: '32px 24px',
            textAlign: 'center',
            cursor: 'pointer',
            background: dragging
              ? '#EFF6FF'
              : selectedFile
              ? '#ECFDF5'
              : '#F8FAFC',
            transition: 'all 0.2s ease',
            marginBottom: '18px',
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls"
            style={{ display: 'none' }}
            onChange={(e) => handleFileChange(e.target.files?.[0])}
          />
          <FiUploadCloud
            size={40}
            style={{
              color: selectedFile ? '#059669' : dragging ? '#1B54B5' : '#64748B',
              marginBottom: '10px',
              display: 'block',
              margin: '0 auto 10px',
            }}
          />
          {selectedFile ? (
            <>
              <p style={{ color: '#065F46', fontWeight: 700, fontSize: '0.95rem', marginBottom: '4px' }}>
                {selectedFile.name}
              </p>
              <p style={{ color: '#334155', fontSize: '0.82rem', fontWeight: 500 }}>
                {(selectedFile.size / 1024).toFixed(1)} KB — Click or drag another file to replace
              </p>
            </>
          ) : (
            <>
              <p style={{ color: '#0F172A', fontWeight: 700, fontSize: '0.95rem', marginBottom: '4px' }}>
                Drag & drop your Excel file here
              </p>
              <p style={{ color: '#475569', fontSize: '0.82rem' }}>
                or click to browse from computer — <span style={{ color: '#1B54B5', fontWeight: 600 }}>.xlsx / .xls</span> supported
              </p>
            </>
          )}
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleImport}
            disabled={!selectedFile || uploading}
            className="admin-primary-btn"
            style={{
              background: !selectedFile || uploading ? '#94A3B8' : 'linear-gradient(135deg, #1B54B5, #3B82F6)',
              cursor: !selectedFile || uploading ? 'not-allowed' : 'pointer',
              opacity: !selectedFile || uploading ? 0.7 : 1,
            }}
          >
            {uploading ? (
              <>
                <FiLoader className="spin-icon" />
                <span>Importing Lot Names…</span>
              </>
            ) : (
              <>
                <FiUploadCloud />
                <span>Import Lot Names</span>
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
            >
              <FiX />
              <span>Clear File</span>
            </button>
          )}
        </div>
      </div>

      {/* ── Lots Table ────────────────────────────────────────────────── */}
      <div className="table-card-container">
        {/* Table Header Bar */}
        <div
          style={{
            padding: '18px 24px',
            borderBottom: '1px solid #E2E8F0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '14px',
            background: '#FFFFFF',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <h2
              style={{
                fontSize: '1.05rem',
                fontWeight: 700,
                color: '#0F172A',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                margin: 0,
              }}
            >
              <FiLayers style={{ color: '#1B54B5' }} size={20} />
              Available & Assigned Lot Names
            </h2>
            <span
              style={{
                fontSize: '0.8rem',
                fontWeight: 700,
                color: '#1B54B5',
                background: '#EFF6FF',
                border: '1px solid #BFDBFE',
                padding: '3px 10px',
                borderRadius: '20px',
              }}
            >
              {filteredLots.length === lots.length
                ? `${lots.length} Total Lots`
                : `${filteredLots.length} of ${lots.length} Lots`}
            </span>
          </div>

          <button
            type="button"
            id="delete-all-lots-btn"
            onClick={handleDeleteAll}
            disabled={loading || deletingAll || lots.length === 0}
            title={
              lots.length === 0
                ? 'No lots to delete'
                : summary.assigned > 0
                ? 'Cannot delete all: assigned lots exist'
                : 'Delete all unassigned lot names from database'
            }
            className="admin-danger-btn btn-sm-auto"
            style={{
              opacity: lots.length === 0 || loading || deletingAll ? 0.6 : 1,
              cursor: lots.length === 0 || loading || deletingAll ? 'not-allowed' : 'pointer',
            }}
          >
            {deletingAll ? (
              <FiLoader className="spin-icon" size={14} />
            ) : (
              <FiTrash2 size={14} />
            )}
            <span>Delete All Lot Names</span>
          </button>
        </div>

        {/* Filter and Search Bar */}
        <div className="lot-table-controls-bar">
          <div className="directory-search-box lot-search-box">
            <FiSearch className="search-box-icon" />
            <input
              type="text"
              placeholder="Search lot name or college ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="directory-search-input"
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => setSearchQuery('')}
                title="Clear search"
              >
                <FiX />
              </button>
            )}
          </div>

          {/* Status Filter Tabs */}
          <div className="lot-status-filter-group">
            <button
              type="button"
              className={`lot-filter-tab-btn ${statusFilter === 'ALL' ? 'active' : ''}`}
              onClick={() => setStatusFilter('ALL')}
            >
              All ({lots.length})
            </button>
            <button
              type="button"
              className={`lot-filter-tab-btn ${statusFilter === 'AVAILABLE' ? 'active' : ''}`}
              onClick={() => setStatusFilter('AVAILABLE')}
            >
              Available ({summary.available})
            </button>
            <button
              type="button"
              className={`lot-filter-tab-btn ${statusFilter === 'ASSIGNED' ? 'active' : ''}`}
              onClick={() => setStatusFilter('ASSIGNED')}
            >
              Assigned ({summary.assigned})
            </button>
          </div>
        </div>

        {/* Table Content */}
        <div className="table-wrapper">
          <table className="admin-data-table">
            <thead>
              <tr>
                <th style={{ width: '70px', textAlign: 'center' }}>S.No</th>
                <th style={{ minWidth: '220px' }}>Lot Name</th>
                <th style={{ width: '150px' }}>Status</th>
                <th style={{ minWidth: '200px' }}>Assigned College Registration</th>
                <th style={{ width: '120px', textAlign: 'center' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5" className="empty-table-cell">
                    <FiLoader className="spin-icon" size={20} />
                    <span style={{ marginLeft: '8px', color: '#475569', fontWeight: 600 }}>Loading lot names…</span>
                  </td>
                </tr>
              ) : filteredLots.length === 0 ? (
                <tr>
                  <td colSpan="5" className="empty-table-cell">
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', padding: '24px 0' }}>
                      <FiAlertCircle size={32} style={{ color: '#64748B' }} />
                      <span style={{ color: '#0F172A', fontWeight: 700, fontSize: '0.95rem' }}>
                        {lots.length === 0
                          ? 'No lot names imported yet'
                          : 'No matching lots found'}
                      </span>
                      <span style={{ color: '#475569', fontSize: '0.85rem' }}>
                        {lots.length === 0
                          ? 'Upload an Excel (.xlsx/.xls) file above to populate available lot names.'
                          : 'Try modifying your search query or switching the status filter.'}
                      </span>
                      {lots.length > 0 && (searchQuery || statusFilter !== 'ALL') && (
                        <button
                          type="button"
                          className="admin-secondary-btn btn-sm-auto"
                          onClick={() => {
                            setSearchQuery('');
                            setStatusFilter('ALL');
                          }}
                          style={{ marginTop: '8px' }}
                        >
                          Reset Filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredLots.map((lot, idx) => {
                  const isAssigned = lot.status === 'ASSIGNED';
                  const isDeleting = deletingId === lot.id;
                  return (
                    <tr key={lot.id}>
                      <td style={{ textAlign: 'center' }}>
                        <span className="sno-badge">{idx + 1}</span>
                      </td>
                      <td>
                        <div className="lot-name-cell">
                          <span className="lot-icon-badge">
                            <FiPackage size={14} />
                          </span>
                          <strong className="lot-name-tag">
                            {lot.name}
                          </strong>
                        </div>
                      </td>
                      <td>
                        <span className={`lot-status-badge ${isAssigned ? 'status-assigned' : 'status-available'}`}>
                          {isAssigned ? <FiXCircle size={13} /> : <FiCheckCircle size={13} />}
                          <span>{lot.status}</span>
                        </span>
                      </td>
                      <td>
                        {isAssigned && lot.assignedCollegeRegistrationId ? (
                          <span className="team-pill">
                            College Registration #{lot.assignedCollegeRegistrationId}
                          </span>
                        ) : (
                          <span style={{ color: '#64748B', fontStyle: 'italic', fontSize: '0.85rem' }}>
                            Unassigned (Ready for draw)
                          </span>
                        )}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        {!isAssigned ? (
                          <button
                            type="button"
                            onClick={() => handleDelete(lot)}
                            disabled={isDeleting}
                            title={`Delete lot "${lot.name}"`}
                            className="delete-action-btn"
                          >
                            {isDeleting ? (
                              <FiLoader className="spin-icon" size={13} />
                            ) : (
                              <FiTrash2 size={13} />
                            )}
                            <span>Delete</span>
                          </button>
                        ) : (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '4px',
                              color: '#64748B',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              background: '#F1F5F9',
                              border: '1px solid #E2E8F0',
                              padding: '4px 8px',
                              borderRadius: '6px',
                            }}
                            title="Cannot delete an assigned lot"
                          >
                            Locked
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ImportLotNames;

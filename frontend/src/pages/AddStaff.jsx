import React, { useState, useEffect } from 'react';
import {
  FiUserPlus,
  FiUser,
  FiPhone,
  FiMail,
  FiBriefcase,
  FiLoader,
  FiCheckCircle,
  FiTrash2,
  FiUsers,
  FiSearch,
  FiX,
} from 'react-icons/fi';
import adminService from '../services/adminService';
import Alert from '../components/Alert';
import ActionPopup from '../components/ActionPopup';
import '../styles/dashboard.css';

const AddStaff = () => {
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    department: '',
  });

  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [serverSuccess, setServerSuccess] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [popup, setPopup] = useState({
    isOpen: false,
    type: 'success',
    title: '',
    message: '',
  });

  const fetchStaffList = async () => {
    setFetching(true);
    try {
      const data = await adminService.getAllStaff();
      setStaffList(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load staff list:', err);
      setStaffList([]);
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    fetchStaffList();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));

    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (serverError) setServerError('');
    if (serverSuccess) setServerSuccess('');
  };

  const validate = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Staff name is required';
    } else if (formData.name.trim().length < 2) {
      newErrors.name = 'Staff name must be at least 2 characters';
    }

    const phoneRegex = /^[0-9]{10}$/;
    if (!formData.phone.trim()) {
      newErrors.phone = 'Phone number is required';
    } else if (!phoneRegex.test(formData.phone.trim())) {
      newErrors.phone = 'Enter a valid 10-digit phone number.';
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!formData.email.trim()) {
      newErrors.email = 'Email address is required';
    } else if (!emailRegex.test(formData.email.trim())) {
      newErrors.email = 'Please enter a valid email address';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    setServerSuccess('');

    if (!validate()) return;

    setLoading(true);
    try {
      const created = await adminService.addStaff({
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        email: formData.email.trim(),
        department: formData.department.trim() || 'Faculty Coordinator',
      });

      const successMsg = `Staff member "${created.name}" was added successfully.`;
      setServerSuccess(successMsg);
      setPopup({
        isOpen: true,
        type: 'success',
        title: 'Staff Member Added',
        message: successMsg,
      });

      setFormData({
        name: '',
        phone: '',
        email: '',
        department: '',
      });
      fetchStaffList();
    } catch (err) {
      let errorMsg = 'Failed to add staff member. Please try again.';
      if (err.response?.status === 409) {
        const message = err.response?.data?.message || '';
        if (message.toLowerCase().includes('phone')) {
          errorMsg = 'Phone number already exists.';
        } else if (message.toLowerCase().includes('email')) {
          errorMsg = 'Email already exists.';
        } else {
          errorMsg = message || 'A staff member with this email or phone already exists.';
        }
      } else {
        errorMsg = err.response?.data?.message || errorMsg;
      }

      setServerError(errorMsg);
      setPopup({
        isOpen: true,
        type: 'error',
        title: 'Action Failed',
        message: errorMsg,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteStaff = async (id, name) => {
    if (!window.confirm(`Are you sure you want to remove staff member "${name}"?`)) {
      return;
    }

    try {
      await adminService.deleteStaff(id);
      const successMsg = `Staff member "${name}" was deleted successfully.`;
      setServerSuccess(successMsg);
      setPopup({
        isOpen: true,
        type: 'success',
        title: 'Staff Member Deleted',
        message: successMsg,
      });
      fetchStaffList();
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Failed to delete staff member.';
      setServerError(errorMsg);
      setPopup({
        isOpen: true,
        type: 'error',
        title: 'Delete Failed',
        message: errorMsg,
      });
    }
  };

  const filteredStaff = staffList.filter((s) => {
    const q = searchQuery.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      s.email.toLowerCase().includes(q) ||
      s.phone.toLowerCase().includes(q) ||
      (s.department && s.department.toLowerCase().includes(q))
    );
  });

  return (
    <div className="admin-page-container">
      {/* Page Header */}
      <div className="page-header-block">
        <div className="page-header-badge">
          <FiUserPlus />
          <span>Staff Management</span>
        </div>
        <h1 className="page-main-title">Add Staff Member</h1>
        <p className="page-main-subtitle">
          Register new faculty coordinators and event organizers. Email and phone numbers must be unique.
        </p>
      </div>

      <div className="add-staff-grid-layout">
        {/* Left Column: Add Staff Form */}
        <div className="form-card-container">
          <div className="card-top-header">
            <h2 className="card-inner-title">
              <FiUserPlus className="card-title-icon" />
              <span>Staff Information Form</span>
            </h2>
            <span className="card-subtitle-hint">All fields marked with * are required</span>
          </div>

          {serverSuccess && <Alert type="success" message={serverSuccess} />}
          {serverError && <Alert type="error" message={serverError} />}

          <form onSubmit={handleSubmit} className="admin-custom-form" noValidate>
            {/* Staff Name */}
            <div className="form-field-group">
              <label className="field-label" htmlFor="staff-name">
                Staff Name *
              </label>
              <div className="field-input-box">
                <FiUser className="field-icon" />
                <input
                  type="text"
                  id="staff-name"
                  name="name"
                  className={`field-input ${errors.name ? 'input-invalid' : ''}`}
                  placeholder="Enter name"
                  value={formData.name}
                  onChange={handleChange}
                  disabled={loading}
                />
              </div>
              {errors.name && <span className="field-error-msg">{errors.name}</span>}
            </div>

            {/* Phone Number */}
            <div className="form-field-group">
              <label className="field-label" htmlFor="staff-phone">
                Phone Number * <span className="unique-badge">Must be unique</span>
              </label>
              <div className="field-input-box">
                <FiPhone className="field-icon" />
                <input
                  type="tel"
                  id="staff-phone"
                  name="phone"
                  className={`field-input ${errors.phone ? 'input-invalid' : ''}`}
                  placeholder="Enter phone number"
                  value={formData.phone}
                  onChange={handleChange}
                  disabled={loading}
                />
              </div>
              {errors.phone && <span className="field-error-msg">{errors.phone}</span>}
            </div>

            {/* Email Address */}
            <div className="form-field-group">
              <label className="field-label" htmlFor="staff-email">
                Email Address * <span className="unique-badge">Must be unique</span>
              </label>
              <div className="field-input-box">
                <FiMail className="field-icon" />
                <input
                  type="email"
                  id="staff-email"
                  name="email"
                  className={`field-input ${errors.email ? 'input-invalid' : ''}`}
                  placeholder="Enter email"
                  value={formData.email}
                  onChange={handleChange}
                  disabled={loading}
                />
              </div>
              {errors.email && <span className="field-error-msg">{errors.email}</span>}
            </div>

            {/* Department */}
            <div className="form-field-group">
              <label className="field-label" htmlFor="staff-department">
                Department / Designation
              </label>
              <div className="field-input-box">
                <FiBriefcase className="field-icon" />
                <input
                  type="text"
                  id="staff-department"
                  name="department"
                  className="field-input"
                  placeholder="Enter department"
                  value={formData.department}
                  onChange={handleChange}
                  disabled={loading}
                />
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              className="admin-primary-btn"
              id="add-staff-btn"
              disabled={loading}
            >
              {loading ? (
                <>
                  <FiLoader className="spin-icon" />
                  <span>Saving Staff Record...</span>
                </>
              ) : (
                <>
                  <FiUserPlus />
                  <span>Add Staff Member</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Right Column: Staff Directory Table */}
        <div className="directory-card-container">
          <div className="directory-header-row">
            <div className="directory-title-wrap">
              <FiUsers className="card-title-icon" />
              <h3>Registered Staff Directory</h3>
              <span className="directory-count-badge">
                {filteredStaff.length} {filteredStaff.length === 1 ? 'member' : 'members'}
              </span>
            </div>
            <div className="directory-search-box">
              <FiSearch className="search-box-icon" />
              <input
                type="text"
                placeholder="Search staff by name, email, phone..."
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
          </div>

          <div className="table-wrapper">
            <table className="admin-data-table">
              <thead>
                <tr>
                  <th style={{ width: '32%' }}>Staff Member</th>
                  <th style={{ width: '36%' }}>Contact Details</th>
                  <th style={{ width: '22%' }}>Department</th>
                  <th className="th-action" style={{ width: '10%' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredStaff.length > 0 ? (
                  filteredStaff.map((staff) => (
                    <tr key={staff.id}>
                      <td>
                        <div className="staff-cell-name">
                          <div className="staff-cell-avatar">
                            {staff.name ? staff.name.charAt(0).toUpperCase() : 'S'}
                          </div>
                          <div>
                            <div className="staff-name-text">{staff.name}</div>
                            <div className="staff-role-subtext">Faculty Member</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="contact-cell-group">
                          <div className="contact-cell-item">
                            <FiMail className="contact-cell-icon" />
                            <span className="contact-cell-email">{staff.email}</span>
                          </div>
                          <div className="contact-cell-item">
                            <FiPhone className="contact-cell-icon" />
                            <span className="contact-cell-phone">{staff.phone}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="department-tag">
                          {staff.department || 'Faculty Coordinator'}
                        </span>
                      </td>
                      <td className="td-action">
                        <button
                          type="button"
                          onClick={() => handleDeleteStaff(staff.id, staff.name)}
                          className="delete-action-btn"
                          title={`Delete ${staff.name}`}
                        >
                          <FiTrash2 size={13} />
                          <span>Delete</span>
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="4" className="empty-table-cell">
                      {fetching ? (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                          <FiLoader className="spin-icon" />
                          <span>Loading staff records...</span>
                        </div>
                      ) : searchQuery ? (
                        `No staff members matching "${searchQuery}"`
                      ) : (
                        'No staff members registered yet.'
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <ActionPopup
        isOpen={popup.isOpen}
        type={popup.type}
        title={popup.title}
        message={popup.message}
        onClose={() => setPopup((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
};

export default AddStaff;

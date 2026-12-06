import React from 'react';
import { useNavigate } from 'react-router-dom';
import { FiLogOut, FiMenu, FiShield, FiUser } from 'react-icons/fi';
import authService from '../services/authService';

const Navbar = ({ admin, onToggleSidebar }) => {
  const navigate = useNavigate();

  const handleLogout = () => {
    authService.logout();
    navigate('/login', { replace: true });
  };

  const getFirstLetter = (name) => {
    if (!name || typeof name !== 'string') return 'A';
    const trimmed = name.trim();
    return trimmed ? trimmed.charAt(0).toUpperCase() : 'A';
  };

  return (
    <header className="dash-navbar">
      <div className="dash-nav-left">
        <button
          className="mobile-sidebar-toggle"
          onClick={onToggleSidebar}
          aria-label="Toggle Sidebar"
        >
          <FiMenu />
        </button>
        <div className="dash-brand-title-wrap">
          <span className="dash-brand-title">Smart College Event Platform</span>
          <span className="dash-brand-subtitle">Administrator Portal</span>
        </div>
      </div>

      <div className="dash-nav-actions">
        <div
          className="admin-profile-pill"
          title={admin?.name ? `${admin.name} (${admin.email || ''})` : 'Administrator'}
          aria-label={`Logged in as ${admin?.name || 'Administrator'}`}
        >
          <div className="admin-avatar">
            {getFirstLetter(admin?.name)}
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="logout-btn"
          title="Logout from Admin Account"
          id="logout-btn"
        >
          <FiLogOut />
          <span>Logout</span>
        </button>
      </div>
    </header>
  );
};

export default Navbar;

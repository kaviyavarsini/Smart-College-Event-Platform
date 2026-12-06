import React, { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import {
  FiGrid,
  FiCalendar,
  FiPlusCircle,
  FiLogOut,
  FiMenu,
  FiX,
  FiShield,
  FiCamera,
  FiChevronLeft,
} from 'react-icons/fi';
import authService from '../services/authService';
import '../styles/dashboard.css';

const OrganizerLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const navigate = useNavigate();
  const currentUser = authService.getCurrentUser();

  useEffect(() => {
    // Auto-collapse sidebar on tablet viewports
    const handleResize = () => {
      if (window.innerWidth <= 1024 && window.innerWidth > 768) {
        setSidebarCollapsed(true);
      } else if (window.innerWidth > 1024) {
        setSidebarCollapsed(false);
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleLogout = () => {
    authService.logout();
    navigate('/organizer/login', { replace: true });
  };

  const getFirstLetter = (name) => {
    if (!name || typeof name !== 'string') return 'O';
    const trimmed = name.trim();
    return trimmed ? trimmed.charAt(0).toUpperCase() : 'O';
  };

  const navItems = [
    {
      name: 'Dashboard',
      path: '/organizer/dashboard',
      icon: <FiGrid />,
      description: 'Overview & my events',
    },
    {
      name: 'QR Attendance',
      path: '/organizer/attendance',
      icon: <FiCamera />,
      description: 'Camera scan & live attendance',
    },
    {
      name: 'Publish Event',
      path: '/organizer/publish-event',
      icon: <FiPlusCircle />,
      description: 'Create & publish event',
    },
    {
      name: 'Assign mark',
      path: '/organizer/participants',
      icon: <FiCalendar />,
      description: 'Track attendees & marks',
    },
  ];

  return (
    <div className="admin-app-layout">
      {/* Mobile Backdrop Overlay */}
      {sidebarOpen && (
        <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)}></div>
      )}

      {/* Organizer Sidebar */}
      <aside
        className={`admin-sidebar ${sidebarOpen ? 'sidebar-open' : ''} ${
          sidebarCollapsed ? 'sidebar-collapsed' : ''
        }`}
      >
        <div className="sidebar-header">
          <div className="sidebar-brand-box">
            <div className="brand-logo-icon">
              <FiShield />
            </div>
            <div className="brand-text-block">
              <span className="brand-primary-name">Smart Events</span>
              <span className="brand-secondary-role">Organizer Portal</span>
            </div>
          </div>
          <div className="sidebar-header-actions">
            <button
              type="button"
              className="sidebar-collapse-toggle"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
              aria-label="Toggle Sidebar Collapse"
            >
              <FiChevronLeft />
            </button>
            <button
              className="sidebar-close-btn"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close Sidebar"
            >
              <FiX />
            </button>
          </div>
        </div>

        <div className="sidebar-nav-section">
          <div className="nav-group-label">ORGANIZER MENU</div>
          <nav className="sidebar-nav-list">
            {navItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `sidebar-nav-link ${isActive ? 'nav-link-active' : ''}`
                }
                onClick={() => setSidebarOpen(false)}
                title={item.name}
              >
                <div className="nav-link-icon">{item.icon}</div>
                <div className="nav-link-text">
                  <span className="nav-link-title">{item.name}</span>
                  <span className="nav-link-desc">{item.description}</span>
                </div>
              </NavLink>
            ))}

            {/* Logout item in sidebar list */}
            <button
              type="button"
              className="sidebar-nav-link"
              onClick={handleLogout}
              id="organizer-sidebar-logout-btn"
              style={{
                width: '100%',
                background: 'transparent',
                border: 'none',
                textAlign: 'left',
                cursor: 'pointer',
                marginTop: '1rem',
              }}
              title="Logout"
            >
              <div className="nav-link-icon" style={{ color: 'var(--error-text)' }}>
                <FiLogOut />
              </div>
              <div className="nav-link-text">
                <span className="nav-link-title" style={{ color: 'var(--error-text)' }}>
                  Logout
                </span>
                <span className="nav-link-desc">End organizer session</span>
              </div>
            </button>
          </nav>
        </div>

        <div className="sidebar-footer">
          <div className="system-pill">
            <span className="system-status-indicator"></span>
            <span>Organizer Active</span>
          </div>
        </div>
      </aside>

      {/* Main Workspace Area */}
      <div className="admin-main-wrapper">
        <header className="dash-navbar">
          <div className="dash-nav-left">
            <button
              className="mobile-sidebar-toggle"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              aria-label="Toggle Sidebar"
            >
              <FiMenu />
            </button>
            <div className="dash-brand-title-wrap">
              <span className="dash-brand-title">Smart College Event Platform</span>
              <span className="dash-brand-subtitle">Organizer Console</span>
            </div>
          </div>

          <div className="dash-nav-actions">
            <div
              className="admin-profile-pill"
              title={currentUser?.name ? `${currentUser.name} (${currentUser.email || ''})` : 'Organizer'}
              aria-label={`Logged in as ${currentUser?.name || 'Organizer'}`}
            >
              <div className="admin-avatar">{getFirstLetter(currentUser?.name)}</div>
            </div>

            <button
              onClick={handleLogout}
              className="logout-btn"
              title="Logout from Organizer Account"
              id="organizer-logout-btn"
            >
              <FiLogOut />
              <span>Logout</span>
            </button>
          </div>
        </header>

        <main className="admin-page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default OrganizerLayout;

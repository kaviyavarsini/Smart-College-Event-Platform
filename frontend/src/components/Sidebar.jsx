import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  FiGrid,
  FiUserPlus,
  FiPlusCircle,
  FiCalendar,
  FiUserCheck,
  FiUsers,
  FiShield,
  FiX,
  FiPackage,
  FiCpu,
  FiAward,
  FiClock,
  FiChevronLeft,
} from 'react-icons/fi';

const Sidebar = ({ isOpen, onClose, isCollapsed, onToggleCollapse }) => {
  const navItems = [
    {
      name: 'Dashboard',
      path: '/admin/dashboard',
      icon: <FiGrid />,
      description: 'System metrics & overview',
    },
    {
      name: 'Add Staff',
      path: '/admin/add-staff',
      icon: <FiUserPlus />,
      description: 'Staff directory & registration',
    },
    {
      name: 'Add Events',
      path: '/admin/add-events',
      icon: <FiPlusCircle />,
      description: 'Create new event titles',
    },
    {
      name: 'View Events',
      path: '/admin/events',
      icon: <FiCalendar />,
      description: 'Event listings & capacity',
    },
    {
      name: 'Assign Staff',
      path: '/admin/assign-staff',
      icon: <FiUserCheck />,
      description: 'Staff-to-event coordinator mapping',
    },
    {
      name: 'Student Registrations',
      path: '/admin/registrations',
      icon: <FiUsers />,
      description: 'Participant records & food types',
    },
    {
      name: 'Import Lot Names',
      path: '/admin/lots',
      icon: <FiPackage />,
      description: 'Upload & manage college lot names',
    },
    {
      name: 'Winner Announcement',
      path: '/admin/winners',
      icon: <FiAward />,
      description: 'Evaluate & publish official winners',
    },
    {
      name: 'Event Schedule & Venue',
      path: '/admin/event-settings',
      icon: <FiClock />,
      description: 'Intercollegiate fest date, time & venue',
    },
    {
      name: 'AI Chatbot',
      path: '/admin/chatbot',
      icon: <FiCpu />,
      description: 'Manage event documents and AI knowledge',
    },
  ];

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpen && <div className="sidebar-backdrop" onClick={onClose}></div>}

      <aside
        className={`admin-sidebar ${isOpen ? 'sidebar-open' : ''} ${
          isCollapsed ? 'sidebar-collapsed' : ''
        }`}
      >
        <div className="sidebar-header">
          <div className="sidebar-brand-box">
            <div className="brand-logo-icon">
              <FiShield />
            </div>
            <div className="brand-text-block">
              <span className="brand-primary-name">Smart Events</span>
              <span className="brand-secondary-role">Admin Workspace</span>
            </div>
          </div>
          <div className="sidebar-header-actions">
            {onToggleCollapse && (
              <button
                type="button"
                className="sidebar-collapse-toggle"
                onClick={onToggleCollapse}
                title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
                aria-label="Toggle Sidebar Collapse"
              >
                <FiChevronLeft />
              </button>
            )}
            {onClose && (
              <button className="sidebar-close-btn" onClick={onClose} aria-label="Close Sidebar">
                <FiX />
              </button>
            )}
          </div>
        </div>

        <div className="sidebar-nav-section">
          <div className="nav-group-label">MAIN NAVIGATION</div>
          <nav className="sidebar-nav-list">
            {navItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `sidebar-nav-link ${isActive ? 'nav-link-active' : ''}`
                }
                onClick={onClose}
                title={item.name}
              >
                <div className="nav-link-icon">{item.icon}</div>
                <div className="nav-link-text">
                  <span className="nav-link-title">{item.name}</span>
                  <span className="nav-link-desc">{item.description}</span>
                </div>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="sidebar-footer">
          <div className="system-pill">
            <span className="system-status-indicator"></span>
            <span>Admin Active</span>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;

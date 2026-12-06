import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import authService from '../services/authService';

/**
 * ProtectedRoute — Role-based route guard.
 * 
 * Props:
 *   allowedRole: 'ROLE_ADMIN' | 'ROLE_ORGANIZER' | null (any authenticated)
 *   children: JSX to render when access is granted
 */
const ProtectedRoute = ({ children, allowedRole = null }) => {
  const location = useLocation();
  const isAuth = authService.isAuthenticated();
  const role = authService.getRole();

  if (!isAuth) {
    // Not logged in — redirect to appropriate login
    const loginPath = allowedRole === 'ROLE_ORGANIZER' ? '/organizer/login' : '/login';
    return <Navigate to={loginPath} replace state={{ from: location }} />;
  }

  if (allowedRole && role !== allowedRole) {
    // Logged in with wrong role — redirect to their own dashboard
    let dashboardPath = '/login';
    if (role === 'ROLE_ORGANIZER') dashboardPath = '/organizer/dashboard';
    else if (role === 'ROLE_USER') dashboardPath = '/user/dashboard';
    else if (role === 'ROLE_ADMIN') dashboardPath = '/admin/dashboard';
    return <Navigate to={dashboardPath} replace />;
  }

  return children;
};

export default ProtectedRoute;

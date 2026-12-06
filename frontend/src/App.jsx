import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { EventConfigProvider } from './context/EventConfigContext';

// Public User Panel & Registration (No login required)
import UserPanel from './pages/UserPanel';
import CollegeRegistration from './pages/CollegeRegistration';
import StudentRegistration from './pages/StudentRegistration';
import EventAssignment from './pages/EventAssignment';
import CollegeRegistrationSuccess from './pages/CollegeRegistrationSuccess';

// Auth pages
import AdminLogin from './pages/AdminLogin';
import OrganizerLogin from './pages/OrganizerLogin';
import OrganizerRegister from './pages/OrganizerRegister';
import OrganizerForgotPassword from './pages/OrganizerForgotPassword';
import ForgotPassword from './pages/ForgotPassword';

// User / Student Auth pages
import UserLogin from './pages/UserLogin';
import UserRegister from './pages/UserRegister';
import UserForgotPassword from './pages/UserForgotPassword';
import UserDashboard from './pages/UserDashboard';

// Organizer pages
import OrganizerLayout from './components/OrganizerLayout';
import OrganizerDashboard from './pages/OrganizerDashboard';
import PublishEvent from './pages/PublishEvent';
import ViewParticipants from './pages/ViewParticipants';
import OrganizerAttendance from './pages/OrganizerAttendance';

// Admin pages
import AdminLayout from './components/AdminLayout';
import AdminDashboard from './pages/AdminDashboard';
import AddStaff from './pages/AddStaff';
import AddEvents from './pages/AddEvents';
import ViewEvents from './pages/ViewEvents';
import AssignStaff from './pages/AssignStaff';
import StudentRegistrations from './pages/StudentRegistrations';
import ImportLotNames from './pages/ImportLotNames';
import AdminChatbotUpload from './pages/AdminChatbotUpload';
import AdminWinnerAnnouncement from './pages/AdminWinnerAnnouncement';
import AdminEventSettings from './pages/AdminEventSettings';
import PublicWinnersView from './pages/PublicWinnersView';

// Guards
import ProtectedRoute from './components/ProtectedRoute';
import authService from './services/authService';

function RootRedirect() {
  if (!authService.isAuthenticated()) {
    return <Navigate to="/events" replace />;
  }
  const role = authService.getRole();
  if (role === 'ROLE_ORGANIZER') return <Navigate to="/organizer/dashboard" replace />;
  if (role === 'ROLE_USER') return <Navigate to="/events" replace />;
  return <Navigate to="/admin/dashboard" replace />;
}

function App() {
  return (
    <EventConfigProvider>
      <BrowserRouter>
      <Routes>
        {/* Root redirect -> opens /events as the primary landing page */}
        <Route path="/" element={<RootRedirect />} />

        {/* ── Public User Panel Routes (No Login Needed) ── */}
        <Route path="/events" element={<UserPanel />} />
        <Route path="/user" element={<UserPanel />} />
        <Route path="/winners" element={<PublicWinnersView />} />
        <Route path="/college-registration" element={<CollegeRegistration />} />
        <Route path="/student-registration" element={<StudentRegistration />} />
        <Route path="/event-assignment" element={<EventAssignment />} />
        <Route path="/registration-success" element={<CollegeRegistrationSuccess />} />
        <Route path="/college-status" element={<CollegeRegistrationSuccess />} />

        {/* ── Admin Public Auth Routes ── */}
        <Route path="/login" element={<AdminLogin />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />

        {/* ── Organizer Auth Routes ── */}
        <Route path="/organizer/login" element={<OrganizerLogin />} />
        <Route path="/organizer/register" element={<OrganizerRegister />} />
        <Route path="/organizer/forgot-password" element={<OrganizerForgotPassword />} />

        {/* ── Student / User Auth & Dashboard Routes ── */}
        <Route path="/user/login" element={<UserLogin />} />
        <Route path="/user/register" element={<UserRegister />} />
        <Route path="/user/forgot-password" element={<UserForgotPassword />} />
        <Route
          path="/user/dashboard"
          element={<Navigate to="/events" replace />}
        />

        {/* ── Protected Admin Routes ── */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRole="ROLE_ADMIN">
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="add-staff" element={<AddStaff />} />
          <Route path="add-events" element={<AddEvents />} />
          <Route path="events" element={<ViewEvents />} />
          <Route path="assign-staff" element={<AssignStaff />} />
          <Route path="registrations" element={<StudentRegistrations />} />
          <Route path="lots" element={<ImportLotNames />} />
          <Route path="winners" element={<AdminWinnerAnnouncement />} />
          <Route path="event-settings" element={<AdminEventSettings />} />
          <Route path="chatbot" element={<AdminChatbotUpload />} />
        </Route>

        {/* ── Protected Organizer Routes ── */}
        <Route
          path="/organizer"
          element={
            <ProtectedRoute allowedRole="ROLE_ORGANIZER">
              <OrganizerLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/organizer/dashboard" replace />} />
          <Route path="dashboard" element={<OrganizerDashboard />} />
          <Route path="attendance" element={<OrganizerAttendance />} />
          <Route path="publish-event" element={<PublishEvent />} />
          <Route path="participants" element={<ViewParticipants />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/events" replace />} />
      </Routes>
      </BrowserRouter>
    </EventConfigProvider>
  );
}

export default App;

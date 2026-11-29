import React from 'react';
import { useAuth } from './context/AuthContext.jsx';
import LoginPage from './pages/LoginPage.jsx';
import OrgDashboard from './pages/OrgDashboard.jsx';
import ParentDashboard from './pages/ParentDashboard.jsx';

export default function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading SmartBus Attendance System...
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return user.role === 'admin' ? <OrgDashboard /> : <ParentDashboard />;
}

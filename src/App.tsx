/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { Sidebar } from './components/Sidebar';
import { Navbar } from './components/Navbar';
import { SortyxWidget } from './components/SortyxWidget';
import { Dashboard } from './pages/Dashboard';
import { Devices } from './pages/Devices';
import { Monitoring } from './pages/Monitoring';
import { Alerts } from './pages/Alerts';
import { Reports } from './pages/Reports';
import { Admin } from './pages/Admin';
import { SortyxAI } from './pages/SortyxAI';
import { Login } from './pages/Login';
import { AuthProvider, useAuth } from './context/AuthContext';
import { cn } from './lib/utils';

function AppContent() {
  const { user, loading } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-brand-purple flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-brand-primary/30 border-t-brand-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  // Determine active tab from current path
  const activeTab = location.pathname.substring(1) || 'dashboard';

  return (
    <div className="min-h-screen flex">
      <Sidebar 
        collapsed={collapsed} 
        setCollapsed={setCollapsed} 
        activeTab={activeTab} 
      />
      
      <main className={cn(
        "flex-1 flex flex-col transition-all duration-300",
        collapsed ? "ml-20" : "ml-64"
      )}>
        <Navbar />
        
        <div className="p-8 max-w-7xl mx-auto w-full">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/dashboard" element={<Navigate to="/" replace />} />
            <Route path="/devices" element={<Devices />} />
            <Route path="/monitoring" element={<Monitoring />} />
            <Route path="/alerts" element={<Alerts />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/ai" element={<SortyxAI />} />
            <Route path="/admin" element={user.role === 'admin' ? <Admin /> : <Navigate to="/" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>

      {/* Quick Access AI Twin */}
      <SortyxWidget sidebarCollapsed={collapsed} />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </BrowserRouter>
  );
}


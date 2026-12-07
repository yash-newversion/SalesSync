import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import DsasPage from './pages/DsasPage';
import DsaProfilePage from './pages/DsaProfilePage';
import ConversationsPage from './pages/ConversationsPage';
import DemosPage from './pages/DemosPage';
import FollowupsPage from './pages/FollowupsPage';
import CallHistoryPage from './pages/CallHistoryPage';
import CallingQueuePage from './pages/CallingQueuePage';
import SettingsPage from './pages/SettingsPage';

function ProtectedRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading application...
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/dsas" element={<DsasPage />} />
        <Route path="/dsas/:id" element={<DsaProfilePage />} />
        <Route path="/conversations" element={<ConversationsPage />} />
        <Route path="/demos" element={<DemosPage />} />
        <Route path="/followups" element={<FollowupsPage />} />
        <Route path="/calling-queue" element={<CallingQueuePage />} />
        <Route path="/calls" element={<CallHistoryPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ProtectedRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}


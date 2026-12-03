// Admin panel ildizi (/admin). main.tsx dan React.lazy orqali alohida chunk bo'lib yuklanadi:
// oddiy diler ilovasi bu kodni umuman yuklamaydi.
import { LogOut, Moon, Sun } from 'lucide-react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { LogoFull } from '../components/Logo';
import { IconButton, Pill } from '../components/ui';
import { useUi } from '../store/ui';
import AdminLoginPage from './pages/AdminLoginPage';
import DealershipsPage from './pages/DealershipsPage';
import { AdminProvider, useAdmin } from './store';
import './admin.css';

function Shell() {
  const { logout } = useAdmin();
  const { isDark, setTheme } = useUi();
  return (
    <div className="admin">
      <header className="admin-top">
        <div className="admin-top-in">
          <LogoFull width={150} />
          <Pill tone="accent">Admin</Pill>
          <span className="grow" />
          <IconButton label={isDark ? 'Yorug‘ rejim' : 'Qorong‘i rejim'} onClick={() => setTheme(isDark ? 'light' : 'dark')}>
            {isDark ? <Sun size={20} /> : <Moon size={20} />}
          </IconButton>
          <IconButton label="Chiqish" onClick={logout}>
            <LogOut size={20} />
          </IconButton>
        </div>
      </header>
      <main className="admin-main">
        <DealershipsPage />
      </main>
    </div>
  );
}

function Gate() {
  const { authed } = useAdmin();
  return (
    <Routes>
      <Route path="/admin/login" element={authed ? <Navigate to="/admin" replace /> : <AdminLoginPage />} />
      <Route path="/admin" element={authed ? <Shell /> : <Navigate to="/admin/login" replace />} />
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}

export default function AdminApp() {
  return (
    <AdminProvider>
      <Gate />
    </AdminProvider>
  );
}

// Admin panel ildizi (/admin). main.tsx dan React.lazy orqali alohida chunk bo'lib yuklanadi:
// oddiy diler ilovasi bu kodni umuman yuklamaydi.
import { useEffect, useState } from 'react';
import { CalendarClock, LayoutDashboard, LogOut, Maximize2, Menu, Minimize2, Moon, PanelLeftClose, PanelLeftOpen, Store, Sun, X } from 'lucide-react';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { LogoFull, LogoMark } from '../components/Logo';
import { IconButton } from '../components/ui';
import { useUi } from '../store/ui';
import { useFullscreen } from './fullscreen';
import AdminLoginPage from './pages/AdminLoginPage';
import DealershipsPage from './pages/DealershipsPage';
import OverviewPage from './pages/OverviewPage';
import { AdminProvider, DealershipsProvider, useAdmin, useDealershipsData } from './store';
import './admin.css';

const NAV = [
  { to: '/admin', end: true, label: 'Umumiy ko‘rinish', icon: LayoutDashboard },
  { to: '/admin/salonlar', end: false, label: 'Salonlar', icon: Store },
  { to: '/admin/obuna', end: false, label: 'Obuna', icon: CalendarClock },
];
const TITLES: Record<string, string> = { '/admin': 'Umumiy ko‘rinish', '/admin/salonlar': 'Salonlar', '/admin/obuna': 'Obuna' };
const COLLAPSE_KEY = 'admin_sidebar_collapsed';

function Shell() {
  const { logout } = useAdmin();
  const { isDark, setTheme } = useUi();
  const { stats } = useDealershipsData();
  const fs = useFullscreen();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1');
  const [drawer, setDrawer] = useState(false);

  useEffect(() => setDrawer(false), [pathname]);
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawer]);

  const toggleCollapsed = () =>
    setCollapsed((c) => {
      localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1');
      return !c;
    });
  const title = TITLES[pathname.replace(/\/$/, '')] ?? 'Admin';
  const urgent = stats ? stats.expired : 0;

  return (
    <div className={`admin${collapsed ? ' is-collapsed' : ''}${drawer ? ' drawer-open' : ''}`}>
      <aside className="admin-side" aria-label="Asosiy menyu">
        <div className="admin-side-head">
          {collapsed ? <LogoMark size={34} /> : <LogoFull width={140} />}
          <button type="button" className="admin-side-close" aria-label="Menyuni yopish" onClick={() => setDrawer(false)}>
            <X size={20} />
          </button>
        </div>
        <nav className="admin-nav">
          {NAV.map(({ to, end, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={end} className="admin-nav-link" title={collapsed ? label : undefined}>
              <Icon size={20} aria-hidden />
              <span className="admin-nav-label">{label}</span>
              {to === '/admin/obuna' && urgent > 0 && <span className="admin-nav-badge">{urgent}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="admin-side-foot">
          <button type="button" className="admin-nav-link" onClick={logout} title="Chiqish">
            <LogOut size={20} aria-hidden />
            <span className="admin-nav-label">Chiqish</span>
          </button>
          <button type="button" className="admin-nav-link admin-collapse" onClick={toggleCollapsed} aria-label={collapsed ? 'Menyuni yoyish' : 'Menyuni yig‘ish'}>
            {collapsed ? <PanelLeftOpen size={20} aria-hidden /> : <PanelLeftClose size={20} aria-hidden />}
            <span className="admin-nav-label">Yig‘ish</span>
          </button>
        </div>
      </aside>
      {drawer && <div className="admin-scrim" onClick={() => setDrawer(false)} aria-hidden />}

      <div className="admin-body">
        <header className="admin-top">
          <IconButton label="Menyuni ochish" className="admin-burger" onClick={() => setDrawer(true)}>
            <Menu size={22} />
          </IconButton>
          <h1 className="admin-top-title">{title}</h1>
          <span className="grow" />
          {fs.supported && (
            <IconButton label={fs.active ? 'To‘liq ekrandan chiqish' : 'To‘liq ekran'} onClick={fs.toggle}>
              {fs.active ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
            </IconButton>
          )}
          <IconButton label={isDark ? 'Yorug‘ rejim' : 'Qorong‘i rejim'} onClick={() => setTheme(isDark ? 'light' : 'dark')}>
            {isDark ? <Sun size={20} /> : <Moon size={20} />}
          </IconButton>
        </header>
        <main className="admin-main">
          <Routes>
            <Route index element={<OverviewPage />} />
            <Route path="salonlar" element={<DealershipsPage mode="all" />} />
            <Route path="obuna" element={<DealershipsPage mode="subs" />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

function Gate() {
  const { authed } = useAdmin();
  return (
    <Routes>
      <Route path="/admin/login" element={authed ? <Navigate to="/admin" replace /> : <AdminLoginPage />} />
      <Route
        path="/admin/*"
        element={
          authed ? (
            <DealershipsProvider>
              <Shell />
            </DealershipsProvider>
          ) : (
            <Navigate to="/admin/login" replace />
          )
        }
      />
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

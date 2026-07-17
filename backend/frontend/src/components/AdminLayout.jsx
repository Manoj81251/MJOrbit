import { Bell, ChevronsLeft, Menu, Moon, Search, Settings, User, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import AppFooter from './AppFooter';
import { APP_NAME } from '../config/brand';
import { ADMIN_PANEL_ITEMS, getAdminPanelMeta } from './adminPanelConfig';
import { useLoading } from './LoadingProvider';
import { logout } from '../services/api';
import { clearSession, getCurrentAdmin } from '../services/authSession';

export default function AdminLayout({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { isBusy, navigateWithLoading, runWithLoading } = useLoading();
  const profile = getCurrentAdmin();
  const activeItem = useMemo(() => getAdminPanelMeta(location.pathname), [location.pathname]);
  const profileMenuRef = useRef(null);
  const [sidebarOpen, setSidebarOpen] = useState(() => (typeof window === 'undefined' ? true : window.innerWidth > 991));
  const [isMobile, setIsMobile] = useState(() => (typeof window === 'undefined' ? false : window.innerWidth <= 991));
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  useEffect(() => {
    const onResize = () => {
      const mobile = window.innerWidth <= 991;
      setIsMobile(mobile);
      setSidebarOpen(!mobile);
    };

    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (isMobile) {
      setSidebarOpen(false);
    }
  }, [isMobile, location.pathname]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setProfileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleLogout = async () => {
    try {
      await runWithLoading(() => logout(), 'Please wait...');
    } catch (_error) {
      // ignore logout transport issues
    } finally {
      clearSession();
      navigate('/login', { replace: true });
    }
  };

  const visibleNavItems = ADMIN_PANEL_ITEMS.filter((item) => !item.hidden);
  const isDashboardPage = activeItem.to === '/admin/dashboard';
  const todayLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  }).format(new Date());

  useEffect(() => {
    document.title = isDashboardPage ? `${APP_NAME} Admin Dashboard` : `${APP_NAME} Admin | ${activeItem.label}`;
  }, [activeItem.label, isDashboardPage]);

  return (
    <div className="admin-panel-shell admin-reference-shell">
      {isMobile && sidebarOpen ? <button className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} type="button" /> : null}

      <aside className={`admin-panel-sidebar ${sidebarOpen ? 'open' : 'collapsed'} ${isMobile ? (sidebarOpen ? 'mobile-open' : 'mobile-hidden') : ''}`}>
        <div className="admin-panel-brand">
          <button
            aria-label={isMobile && sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
            className="admin-panel-logo"
            disabled={isBusy}
            onClick={() => navigateWithLoading('/admin/dashboard')}
            type="button"
          >
            <span className="admin-panel-brand-text">MJ</span>
          </button>

          {isMobile ? (
            <button
              aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
              className="sidebar-collapse-btn admin-mobile-close-btn"
              onClick={() => setSidebarOpen((value) => !value)}
              type="button"
            >
              {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          ) : null}
        </div>

        <nav className="admin-panel-nav">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);

            return (
              <Link
                className={`admin-panel-link ${isActive ? 'active' : ''}`}
                key={item.to}
                aria-label={item.label}
                title={item.label}
                onClick={(event) => {
                  event.preventDefault();
                  navigateWithLoading(item.to);
                }}
                to={item.to}
              >
                <Icon size={20} />
                <span>{item.label}</span>
                <span className="sidebar-tooltip">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="admin-panel-sidebar-footer">
          <button className="admin-panel-footer-action" disabled={isBusy} onClick={() => navigateWithLoading('/dashboard')} title="Back" type="button">
            <ChevronsLeft size={18} />
            <span>Back</span>
            <span className="sidebar-tooltip">Back</span>
          </button>
        </div>
      </aside>

      <main className="admin-panel-main">
        <header className="admin-panel-header">
          <div className="admin-panel-header-left">
            <button className="header-icon-btn header-tool-btn" onClick={() => setSidebarOpen((value) => !value)} type="button">
              <Menu size={18} />
            </button>

            <div className="admin-panel-app-label">
              <div className="admin-panel-app-name">{APP_NAME}</div>
              <div className="admin-panel-app-subtitle">{activeItem.label}</div>
            </div>
          </div>

          <div className="admin-panel-header-search">
            <Search size={16} />
            <input placeholder="Search jobs, companies, skills..." type="text" />
          </div>

          <div className="admin-panel-header-right">
            <button className="header-icon-btn header-tool-btn" onClick={() => navigateWithLoading('/admin/notifications')} type="button">
              <Bell size={18} />
            </button>

            <button className="header-icon-btn header-tool-btn" type="button">
              <Moon size={18} />
            </button>

            <div className="admin-panel-profile-wrap" ref={profileMenuRef}>
              <button
                className="admin-panel-profile-chip"
                onClick={() => setProfileMenuOpen((value) => !value)}
                type="button"
              >
                <div className="admin-panel-profile-avatar">
                  {profile?.photo_url ? <img alt={profile?.name || 'Super Admin'} src={profile.photo_url} /> : <User size={16} />}
                </div>
              </button>

              {profileMenuOpen ? (
                <div className="admin-panel-profile-menu">
                  <button className="admin-panel-profile-menu-item" onClick={() => navigateWithLoading('/admin/profile')} type="button">
                    <User size={16} />
                    <span>Profile</span>
                  </button>
                  <button className="admin-panel-profile-menu-item" onClick={() => navigateWithLoading('/admin/settings')} type="button">
                    <Settings size={16} />
                    <span>Settings</span>
                  </button>
                  <button className="admin-panel-profile-menu-item danger" onClick={handleLogout} type="button">
                    <span>Logout</span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <div className="content page-shell admin-panel-content">
          <div className="admin-page-intro">
            <div>
              <h1 className="admin-panel-page-title">
                {isDashboardPage ? `Welcome back, ${profile?.name || 'Manoj'}!` : activeItem.label}
              </h1>
              <p className="admin-panel-page-copy">
                {isDashboardPage
                  ? "Here's what's happening with your platform today."
                  : `Manage ${activeItem.label.toLowerCase()} from one clean workspace.`}
              </p>
            </div>
            <div className="admin-panel-date-pill">{todayLabel}</div>
          </div>
          {children}
        </div>
        <AppFooter />
      </main>
    </div>
  );
}

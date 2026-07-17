import { Menu, Plus, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import { getCurrentAdmin, getDashboardRoute, isAuthenticated as hasAuthSession } from '../services/authSession';

const NAV_LINKS = [
  { label: 'Home', path: '/' },
  { label: 'Find Jobs', path: '/jobs' },
  { label: 'Company Careers', path: '/company-careers' },
  { label: 'Freelance Projects', path: '/freelance-projects' },
  { label: 'Career Optimizer', path: '/career-optimizer' },
  { label: 'Email Assistant', path: '/email-assistant' }
];

export default function PublicNavbar({ mobileMenuOpen, onMenuToggle }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [sessionActive, setSessionActive] = useState(false);
  const [dashboardRoute, setDashboardRoute] = useState('/dashboard');

  useEffect(() => {
    const syncAuthState = () => {
      const account = getCurrentAdmin();
      setSessionActive(hasAuthSession());
      setDashboardRoute(getDashboardRoute(account));
    };

    syncAuthState();
    window.addEventListener('storage', syncAuthState);
    window.addEventListener('profiletrackhub-session-updated', syncAuthState);
    return () => {
      window.removeEventListener('storage', syncAuthState);
      window.removeEventListener('profiletrackhub-session-updated', syncAuthState);
    };
  }, []);

  const activePath = useMemo(() => {
    const exactMatch = NAV_LINKS.find((item) => item.path === location.pathname);

    if (exactMatch) {
      return exactMatch.path;
    }

    return NAV_LINKS.find((item) => item.path !== '/' && location.pathname.startsWith(item.path))?.path || '/';
  }, [location.pathname]);

  return (
    <header className="public-navbar-wrap">
      <nav className="public-navbar">
        <div className="public-navbar-container">
          <Link className="public-navbar-brand" to="/">
            <div className="public-navbar-logo">
              <span className="public-brand-text">MJ</span>
            </div>
            <span className="public-brand-name">MJOrbit</span>
          </Link>

          <div className="public-navbar-links d-none d-lg-flex">
            {NAV_LINKS.map((link) => (
              <Link
                className={`public-navbar-link ${activePath === link.path ? 'active' : ''}`}
                key={link.path}
                to={link.path}
              >
                {link.label}
              </Link>
            ))}
          </div>

          <div className="public-navbar-actions d-none d-lg-flex">
            {sessionActive ? (
              <button className="public-nav-ghost" onClick={() => navigate(dashboardRoute)} type="button">
                Dashboard
              </button>
            ) : (
              <>
                <Link className="public-nav-ghost" to="/login">
                  Login / Register
                </Link>
                <button className="public-nav-primary" onClick={() => navigate('/jobs')} type="button">
                  <Plus size={16} />
                  <span>Post a Job</span>
                </button>
              </>
            )}
          </div>

          <button aria-label="Toggle navigation" className="public-navbar-toggle d-lg-none" onClick={onMenuToggle} type="button">
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {mobileMenuOpen ? (
          <div className="public-navbar-mobile-menu d-lg-none">
            {NAV_LINKS.map((link) => (
              <Link
                className={`public-navbar-mobile-link ${activePath === link.path ? 'active' : ''}`}
                key={link.path}
                onClick={onMenuToggle}
                to={link.path}
              >
                {link.label}
              </Link>
            ))}

            <div className="public-navbar-mobile-actions">
              {sessionActive ? (
                <button className="public-nav-ghost" onClick={() => navigate(dashboardRoute)} type="button">
                  Dashboard
                </button>
              ) : (
                <>
                  <Link className="public-nav-ghost" onClick={onMenuToggle} to="/login">
                    Login / Register
                  </Link>
                  <button className="public-nav-primary" onClick={() => navigate('/jobs')} type="button">
                    <Plus size={16} />
                    <span>Post a Job</span>
                  </button>
                </>
              )}
            </div>
          </div>
        ) : null}
      </nav>
    </header>
  );
}

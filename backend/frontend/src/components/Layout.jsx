import {
  Bell,
  BriefcaseBusiness,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  HelpCircle,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Megaphone,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  UserPlus2,
  UserRoundCog,
  Users,
  X
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import AppFooter from './AppFooter';
import { APP_NAME, APP_TAGLINE } from '../config/brand';
import { useLoading } from './LoadingProvider';
import {
  globalSearch as searchWorkspace,
  getNotifications,
  getSessionProfile,
  getUnreadNotificationsCount,
  logout,
  markAllNotificationsRead
} from '../services/api';
import { clearSession, getCurrentAdmin } from '../services/authSession';

function isRouteMatch(pathname, routes) {
  return routes.some((route) => pathname === route || pathname.startsWith(`${route}/`) || pathname.includes('#'));
}

function getWorkspaceDocumentTitle(pathname, role, sections, appName) {
  if (pathname === '/dashboard' || pathname === '/user/dashboard') {
    if (role === 'user') {
      return `${appName} User Dashboard`;
    }

    if (role === 'super_admin') {
      return `${appName} Super Admin Dashboard`;
    }

    return `${appName} Recruiter Dashboard`;
  }

  if (pathname === '/profile') {
    return `${appName} Profile`;
  }

  const matchedItem = sections
    .flatMap((section) => section.items || [])
    .find((item) => isRouteMatch(pathname, item.matchRoutes || [item.to]));

  return matchedItem ? `${appName} ${matchedItem.label}` : `${appName} Dashboard`;
}

function getSidebarSections(role) {
  const helpItem = { to: '/help-center', label: 'Help Center', icon: HelpCircle, matchRoutes: ['/help-center'] };

  if (role === 'super_admin') {
    return [
      {
        title: 'Workspace',
        items: [
          { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard, matchRoutes: ['/admin/dashboard', '/dashboard', '/super-admin/dashboard', '/super-admin/workspace'] },
          { to: '/recruiter-jobs', label: 'Job Openings', icon: BriefcaseBusiness, matchRoutes: ['/recruiter-jobs', '/manage-jobs', '/create-job', '/applications'] },
          { to: '/company-jobs', label: 'Company Careers', icon: Search, matchRoutes: ['/company-jobs'] },
          { to: '/workspace/freelance-projects', label: 'Freelance Projects', icon: Megaphone, matchRoutes: ['/workspace/freelance-projects', '/freelance-projects'] },
          { to: '/saved-jobs', label: 'Saved Jobs', icon: ShieldCheck, matchRoutes: ['/saved-jobs'] },
          { to: '/my-applications', label: 'Applications', icon: CheckCheck, matchRoutes: ['/my-applications'] },
          { to: '/profile-optimizer', label: 'Career Optimizer', icon: UserRoundCog, matchRoutes: ['/profile-optimizer'] },
          { to: '/recruiter-email', label: 'Email Assistant', icon: Bell, matchRoutes: ['/recruiter-email'] },
          { to: '/notifications', label: 'Notifications', icon: Bell, matchRoutes: ['/notifications', '/super-admin/notifications'] },
          helpItem,
          { to: '/admin', label: 'Admin Panel', icon: ShieldCheck, matchRoutes: ['/admin'] }
        ]
      }
    ];
  }

  if (role === 'user') {
    return [
      {
        title: 'Workspace',
        items: [
          { to: '/user/dashboard', label: 'Dashboard', icon: LayoutDashboard, matchRoutes: ['/user/dashboard', '/dashboard'] },
          { to: '/company-jobs', label: 'Company Careers', icon: Search, matchRoutes: ['/company-jobs'] },
          { to: '/workspace/freelance-projects', label: 'Freelance Projects', icon: Megaphone, matchRoutes: ['/workspace/freelance-projects', '/freelance-projects'] },
          { to: '/saved-jobs', label: 'Saved Jobs', icon: ShieldCheck, matchRoutes: ['/saved-jobs'] },
          { to: '/my-applications', label: 'Applications', icon: CheckCheck, matchRoutes: ['/my-applications'] },
          { to: '/profile-optimizer', label: 'Career Optimizer', icon: UserRoundCog, matchRoutes: ['/profile-optimizer'] },
          { to: '/recruiter-email', label: 'Email Assistant', icon: Bell, matchRoutes: ['/recruiter-email'] },
          { to: '/notifications', label: 'Notifications', icon: Bell, matchRoutes: ['/notifications'] },
          helpItem,
          { to: '/profile', label: 'Profile', icon: Users, matchRoutes: ['/profile'] }
        ]
      }
    ];
  }

  return [
    {
      title: 'Workspace',
      items: [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, matchRoutes: ['/dashboard', '/admin/dashboard'] },
        { to: '/recruiter-jobs', label: 'Job Openings', icon: BriefcaseBusiness, matchRoutes: ['/recruiter-jobs', '/manage-jobs', '/create-job', '/applications'] },
        { to: '/company-jobs', label: 'Company Careers', icon: Search, matchRoutes: ['/company-jobs'] },
        { to: '/workspace/freelance-projects', label: 'Freelance Projects', icon: Megaphone, matchRoutes: ['/workspace/freelance-projects', '/freelance-projects'] },
        { to: '/saved-jobs', label: 'Saved Jobs', icon: ShieldCheck, matchRoutes: ['/saved-jobs'] },
        { to: '/my-applications', label: 'Applications', icon: CheckCheck, matchRoutes: ['/my-applications'] },
        { to: '/profile-optimizer', label: 'Career Optimizer', icon: UserRoundCog, matchRoutes: ['/profile-optimizer'] },
        { to: '/recruiter-email', label: 'Email Assistant', icon: Bell, matchRoutes: ['/recruiter-email'] },
        { to: '/notifications', label: 'Notifications', icon: Bell, matchRoutes: ['/notifications', '/admin/notifications'] },
        helpItem,
        { to: '/profile', label: 'Profile', icon: Users, matchRoutes: ['/profile'] }
      ]
    }
  ];
}

function getNotificationIcon(type) {
  if (type?.includes('JOB') || type?.includes('EXPORT')) {
    return BriefcaseBusiness;
  }

  if (type?.includes('PASSWORD') || type?.includes('HELP')) {
    return LifeBuoy;
  }

  if (type?.includes('ADMIN')) {
    return UserPlus2;
  }

  if (type === 'SYSTEM') {
    return ShieldCheck;
  }

  return CircleAlert;
}

function formatNotificationTime(value) {
  if (!value) {
    return '';
  }

  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(new Date(value));
}

function getSearchResultIcon(sectionKey) {
  if (sectionKey === 'jobs') {
    return BriefcaseBusiness;
  }

  if (sectionKey === 'profiles') {
    return Users;
  }

  if (sectionKey === 'users') {
    return UserRoundCog;
  }

  if (sectionKey === 'helpRequests') {
    return HelpCircle;
  }

  return Search;
}

export default function Layout({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { isBusy, navigateWithLoading, runWithLoading } = useLoading();
  const headerRef = useRef(null);
  const notificationMenuRef = useRef(null);
  const profileMenuRef = useRef(null);
  const searchMenuRef = useRef(null);
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    if (typeof window === 'undefined') {
      return true;
    }

    return window.innerWidth > 991;
  });
  const [isMobileSidebar, setIsMobileSidebar] = useState(() => {
    if (typeof window === 'undefined') {
      return false;
    }

    return window.innerWidth <= 991;
  });
  const [profile, setProfile] = useState(getCurrentAdmin());
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [searchResults, setSearchResults] = useState({
    jobs: [],
    profiles: [],
    users: [],
    helpRequests: []
  });
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [mobileDropdownTop, setMobileDropdownTop] = useState(76);

  useEffect(() => {
    setProfile(getCurrentAdmin());
  }, [location.pathname]);

  useEffect(() => {
    const syncMobileDropdownTop = () => {
      const nextTop = Math.round((headerRef.current?.getBoundingClientRect().bottom || 64) + 8);
      setMobileDropdownTop(nextTop);
    };

    syncMobileDropdownTop();
    window.addEventListener('resize', syncMobileDropdownTop);
    return () => window.removeEventListener('resize', syncMobileDropdownTop);
  }, []);

  useEffect(() => {
    const onResize = () => {
      const mobile = window.innerWidth <= 991;
      setIsMobileSidebar((previousMobile) => {
        if (mobile !== previousMobile) {
          setSidebarOpen(!mobile);
        }

        return mobile;
      });

      if (mobile) {
        setProfileMenuOpen(false);
        setNotificationsOpen(false);
        setSearchOpen(false);
      }
    };

    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const syncSession = () => setProfile(getCurrentAdmin());
    window.addEventListener('profiletrackhub-session-updated', syncSession);
    return () => window.removeEventListener('profiletrackhub-session-updated', syncSession);
  }, []);

  useEffect(() => {
    async function hydrateProfile() {
      try {
        const response = await getSessionProfile();
        setProfile(response.data.admin || response.data.user || null);
      } catch (_error) {
        clearSession();
        navigate('/login', { replace: true });
      }
    }

    hydrateProfile();
  }, [navigate]);

  useEffect(() => {
    async function loadNotificationsSummary() {
      if (!profile?.role) {
        setNotifications([]);
        setUnreadCount(0);
        return;
      }

      try {
        const [feedResponse, countResponse] = await Promise.all([
          getNotifications({ limit: 10 }, { meta: { skipGlobalLoading: true } }),
          getUnreadNotificationsCount()
        ]);

        setNotifications(feedResponse.data?.data || []);
        setUnreadCount(countResponse.data?.unreadCount || 0);
      } catch (_error) {
        setNotifications([]);
        setUnreadCount(0);
      }
    }

    loadNotificationsSummary();
    const intervalId = window.setInterval(loadNotificationsSummary, 30000);

    return () => window.clearInterval(intervalId);
  }, [profile?.role, location.pathname]);

  useEffect(() => {
    setProfileMenuOpen(false);
    setNotificationsOpen(false);
    setSearchOpen(false);

    if (isMobileSidebar) {
      setSidebarOpen(false);
    }
  }, [isMobileSidebar, location.pathname]);

  useEffect(() => {
    const query = globalSearch.trim();

    if (query.length < 2) {
      setSearchLoading(false);
      setSearchResults({
        jobs: [],
        profiles: [],
        users: [],
        helpRequests: []
      });
      return undefined;
    }

    setSearchLoading(true);
    const timeoutId = window.setTimeout(async () => {
      try {
        const response = await searchWorkspace(query);
        setSearchResults(response.data?.results || {
          jobs: [],
          profiles: [],
          users: [],
          helpRequests: []
        });
      } catch (_error) {
        setSearchResults({
          jobs: [],
          profiles: [],
          users: [],
          helpRequests: []
        });
      } finally {
        setSearchLoading(false);
      }
    }, 300);

    return () => window.clearTimeout(timeoutId);
  }, [globalSearch]);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (notificationMenuRef.current && !notificationMenuRef.current.contains(event.target)) {
        setNotificationsOpen(false);
      }

      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setProfileMenuOpen(false);
      }

      if (searchMenuRef.current && !searchMenuRef.current.contains(event.target)) {
        setSearchOpen(false);
      }
    }

    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const sidebarSections = getSidebarSections(profile?.role);
  useEffect(() => {
    document.title = getWorkspaceDocumentTitle(location.pathname, profile?.role, sidebarSections, APP_NAME);
  }, [location.pathname, profile?.role, sidebarSections]);

  const settingsRoute = profile?.role === 'user' ? '/admin/profile' : '/admin/settings';
  const homeRoute = '/dashboard';
  const changePasswordRoute = `${settingsRoute}#change-password`;
  const searchSections = [
    { key: 'jobs', label: 'Jobs' },
    { key: 'profiles', label: 'Profiles' },
    { key: 'users', label: profile?.role === 'super_admin' ? 'Users' : 'Users', hidden: profile?.role !== 'super_admin' },
    { key: 'helpRequests', label: 'Help Requests', hidden: profile?.role !== 'super_admin' }
  ].filter((section) => !section.hidden);
  const totalSearchResults = searchSections.reduce(
    (count, section) => count + (searchResults[section.key]?.length || 0),
    0
  );

  const handleLogout = async () => {
    try {
      await runWithLoading(() => logout(), 'Please wait...');
    } catch (_error) {
      // ignore cleanup transport issues
    } finally {
      clearSession();
      navigate('/login', { replace: true });
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      setNotifications((items) => items.map((item) => ({ ...item, is_read: true })));
      setUnreadCount(0);
    } catch (_error) {
      // keep current UI state if request fails
    }
  };

  const toggleSidebar = () => {
    if (isBusy && isMobileSidebar) {
      return;
    }

    setSidebarOpen((value) => !value);
  };

  const handleNavigation = (event, to, message = 'Page is loading...') => {
    event.preventDefault();
    navigateWithLoading(to, { message });
  };

  const mobileDropdownStyle = isMobileSidebar
    ? {
        left: 'auto',
        position: 'fixed',
        right: '12px',
        top: `${mobileDropdownTop}px`,
        zIndex: 9999
      }
    : undefined;

  return (
    <div className={`d-flex app-container app-shell ${profile?.role === 'super_admin' ? 'role-super-admin' : 'role-admin'}`}>
      {isMobileSidebar && sidebarOpen ? <button className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} type="button" /> : null}

      <aside className={`sidebar icon-sidebar flex-column ${sidebarOpen ? 'open' : 'collapsed'} ${isMobileSidebar ? (sidebarOpen ? 'mobile-open' : 'mobile-hidden') : ''}`}>
        <div className="sidebar-top">
          <button
            aria-label={isMobileSidebar && sidebarOpen ? 'Close sidebar' : sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            className="sidebar-collapse-btn"
            onClick={toggleSidebar}
            type="button"
          >
            {isMobileSidebar && sidebarOpen ? <X size={18} /> : sidebarOpen ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
          </button>

          <button className="brand-wrap sidebar-brand-btn" disabled={isBusy} onClick={() => navigateWithLoading(homeRoute)} type="button">
            <div className="brand-mark">
              <span className="brand-mark-text">MJ</span>
            </div>
            <div className={`brand ${sidebarOpen ? '' : 'd-none'}`}>{APP_NAME}</div>
          </button>
        </div>

        <nav className="sidebar-nav px-2">
          {sidebarSections.map((section) => (
            <div className="sidebar-section" key={section.title}>
              <div className={`sidebar-section-title ${sidebarOpen ? '' : 'd-none'}`}>{section.title}</div>
              <ul className="list-unstyled mb-0 d-grid gap-2">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = isRouteMatch(location.pathname, item.matchRoutes || [item.to]);

                  return (
                    <li key={item.to}>
                      <Link
                        className={`sidebar-link text-decoration-none ${isActive ? 'active' : ''}`}
                        aria-label={item.label}
                        title={item.label}
                        onClick={(event) => handleNavigation(event, item.to)}
                        to={item.to}
                      >
                        <Icon size={20} />
                        <span className={sidebarOpen ? '' : 'd-none'}>{item.label}</span>
                        <span className="sidebar-tooltip">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button className="sidebar-footer-action" disabled={isBusy} onClick={() => navigateWithLoading(settingsRoute)} type="button">
            <Settings size={18} />
            <span className={sidebarOpen ? '' : 'd-none'}>Settings</span>
            <span className="sidebar-tooltip">Settings</span>
          </button>
          <button className="sidebar-footer-action danger" disabled={isBusy} onClick={handleLogout} title="Logout" type="button">
            <LogOut size={18} />
            <span className={sidebarOpen ? '' : 'd-none'}>Logout</span>
            <span className="sidebar-tooltip">Logout</span>
          </button>
        </div>
      </aside>

      <main className="flex-grow-1 app-main d-flex flex-column">
        <header className="header app-header" ref={headerRef}>
          <div className="header-left-group">
            <button className="header-icon-btn" onClick={toggleSidebar} type="button">
              <Menu size={20} />
            </button>

            <button className="header-brand-center" disabled={isBusy} onClick={() => navigateWithLoading(homeRoute)} type="button">
              <div className="brand-mark small">
                <span className="brand-mark-text">MJ</span>
              </div>
              <span>
                <strong>{APP_NAME}</strong>
                <small>{profile?.role === 'super_admin' ? APP_TAGLINE : 'Jobs, careers, recruiter workflows, and freelance opportunities in one place.'}</small>
              </span>
            </button>
          </div>

          <div className="header-search-shell">
            <div className="header-search-wrap" ref={searchMenuRef}>
              <Search className="header-search-icon" size={16} />
              <input
                aria-label="Global search"
                className="header-search-input"
                placeholder="Search jobs, candidates, recruiters, or pages"
                type="text"
                value={globalSearch}
                onChange={(event) => {
                  setGlobalSearch(event.target.value);
                  setSearchOpen(true);
                }}
                onFocus={() => setSearchOpen(true)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    setSearchOpen(false);
                  }

                  if (event.key === 'Enter' && totalSearchResults > 0) {
                    const firstSection = searchSections.find((section) => (searchResults[section.key] || []).length);
                    const firstResult = firstSection ? searchResults[firstSection.key][0] : null;

                    if (firstResult?.route) {
                      event.preventDefault();
                      setSearchOpen(false);
                      navigateWithLoading(firstResult.route, { message: 'Page is loading...' });
                    }
                  }
                }}
              />

              {searchOpen && globalSearch.trim().length >= 2 ? (
                <div className="header-search-dropdown glass-card">
                  {searchLoading ? (
                    <div className="header-search-empty">Page is loading...</div>
                  ) : totalSearchResults === 0 ? (
                    <div className="header-search-empty">No results found</div>
                  ) : (
                    <div className="header-search-results">
                      {searchSections.map((section) => {
                        const items = searchResults[section.key] || [];

                        if (!items.length) {
                          return null;
                        }

                        const SectionIcon = getSearchResultIcon(section.key);

                        return (
                          <div className="header-search-section" key={section.key}>
                            <div className="header-search-section-title">
                              <SectionIcon size={15} />
                              <span>{section.label}</span>
                            </div>

                            {items.map((item) => (
                              <button
                                className="header-search-result"
                                key={`${section.key}-${item.id}`}
                                onClick={() => {
                                  setSearchOpen(false);
                                  navigateWithLoading(item.route, { message: 'Page is loading...' });
                                }}
                                type="button"
                              >
                                <div className="header-search-result-title">{item.title}</div>
                                <div className="header-search-result-subtitle">{item.subtitle}</div>
                                {item.meta ? <div className="header-search-result-meta">{item.meta}</div> : null}
                              </button>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </div>

          <div className="header-right-group">
            <div className="notification-wrap" ref={notificationMenuRef}>
              <button
                className="header-icon-btn header-tool-btn"
                onClick={() => {
                  setProfileMenuOpen(false);
                  setNotificationsOpen((value) => !value);
                }}
                type="button"
              >
                <Bell size={18} />
              </button>
              {unreadCount > 0 ? <span className="notification-badge">{unreadCount}</span> : null}

              {notificationsOpen ? (
                <div
                  className="notifications-dropdown glass-card"
                  style={isMobileSidebar ? {
                    ...mobileDropdownStyle,
                    maxHeight: '70vh',
                    overflowY: 'auto',
                    width: 'calc(100vw - 24px)'
                  } : undefined}
                >
                  <div className="notifications-dropdown-head">
                    <div>
                      <strong>Notifications</strong>
                      <small>{unreadCount} unread</small>
                    </div>
                    <button className="ghost-btn" onClick={handleMarkAllRead} type="button">
                      <CheckCheck size={15} />
                      <span>Mark all as read</span>
                    </button>
                  </div>

                  <div className="notifications-dropdown-list">
                    {notifications.length ? (
                      notifications.map((item) => {
                        const Icon = getNotificationIcon(item.type);

                        return (
                          <button
                            className={`notification-dropdown-item ${item.is_read ? 'is-read' : 'is-unread'}`}
                            key={item.id}
                            disabled={isBusy}
                            onClick={() => {
                              setNotificationsOpen(false);
                              navigateWithLoading('/notifications');
                            }}
                            type="button"
                          >
                            <div className="notification-dropdown-icon">
                              <Icon size={16} />
                            </div>
                            <div className="notification-dropdown-copy">
                              <div className="notification-dropdown-title-row">
                                <strong>{item.title}</strong>
                                <span className={`badge ${item.is_read ? 'badge-neutral' : 'badge-info'}`}>
                                  {item.is_read ? 'Read' : 'Unread'}
                                </span>
                              </div>
                              <p>{item.message}</p>
                              <small>{formatNotificationTime(item.created_at)}</small>
                            </div>
                          </button>
                        );
                      })
                    ) : (
                      <div className="notifications-empty-state">
                        <p>No notifications yet</p>
                      </div>
                    )}
                  </div>

                  <div className="notifications-dropdown-foot">
                    <button className="ghost-btn" disabled={isBusy} onClick={() => navigateWithLoading('/notifications')} type="button">
                      <Bell size={15} />
                      <span>View all</span>
                    </button>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="header-profile-dropdown" ref={profileMenuRef}>
              <button
                className="header-admin profile-nav-btn"
                onClick={() => {
                  setNotificationsOpen(false);
                  setProfileMenuOpen((value) => !value);
                }}
                type="button"
              >
                {profile?.photo_url ? (
                  <img alt={profile.name || 'Recruiter'} className="header-avatar-image" src={profile.photo_url} />
                ) : (
                  <div className="admin-avatar">{(profile?.name?.trim() || 'Recruiter').slice(0, 1).toUpperCase()}</div>
                )}
                <div className="header-admin-copy">
                  <div className="header-admin-name">{profile?.name || 'Recruiter'}</div>
                  <div className="header-admin-role">
                    {profile?.role === 'super_admin' ? 'Super Admin' : profile?.role === 'user' ? 'Candidate User' : 'Recruiter'}
                  </div>
                </div>
                <ChevronDown size={16} />
              </button>

              {profileMenuOpen ? (
                <div
                  className="header-profile-menu"
                  style={isMobileSidebar ? {
                    ...mobileDropdownStyle,
                    maxWidth: '320px',
                    overflowY: 'auto',
                    width: 'calc(100vw - 24px)'
                  } : undefined}
                >
                  <button className="header-profile-menu-item" disabled={isBusy} onClick={() => navigateWithLoading('/admin/profile')} type="button">
                    <UserRoundCog size={16} />
                    <span>Profile</span>
                  </button>
                  <button className="header-profile-menu-item" disabled={isBusy} onClick={() => navigateWithLoading(settingsRoute)} type="button">
                    <Settings size={16} />
                    <span>Settings</span>
                  </button>
                  <button className="header-profile-menu-item" disabled={isBusy} onClick={() => navigateWithLoading(changePasswordRoute)} type="button">
                    <ShieldCheck size={16} />
                    <span>Change Password</span>
                  </button>
                  <button className="header-profile-menu-item danger" onClick={handleLogout} type="button">
                    <LogOut size={16} />
                    <span>Logout</span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <div className="content page-shell container-fluid flex-grow-1">{children}</div>
        <AppFooter />
      </main>
    </div>
  );
}

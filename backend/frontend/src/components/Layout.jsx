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
  UsersRound
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import AppFooter from './AppFooter';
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

function getSidebarSections(role) {
  const helpItem = { to: '/help-center', label: 'Help Center', icon: HelpCircle, matchRoutes: ['/help-center'] };

  if (role === 'super_admin') {
    return [
      {
        title: 'Workspace',
        items: [
          { to: '/super-admin/dashboard', label: 'Dashboard', icon: LayoutDashboard, matchRoutes: ['/super-admin/dashboard', '/super-admin/workspace'] },
          { to: '/super-admin/candidates', label: 'All Users', icon: UsersRound, matchRoutes: ['/super-admin/candidates'] },
          helpItem
        ]
      },
      {
        title: 'Platform',
        items: [
          { to: '/super-admin/admins', label: 'All Recruiters', icon: UsersRound },
          { to: '/super-admin/ads', label: 'Ads Management', icon: Megaphone },
          { to: '/super-admin/jobs', label: 'All Jobs', icon: BriefcaseBusiness },
          { to: '/super-admin/profiles', label: 'All Profiles', icon: Users }
        ]
      }
    ];
  }

  return [
    {
      title: 'Workspace',
      items: [
        { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/admin/profiles', label: 'All Users', icon: UsersRound, matchRoutes: ['/admin/profiles'] },
        helpItem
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
        setProfile(response.data.admin);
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

  const initials = useMemo(() => {
    const name = profile?.name?.trim() || 'Recruiter';
    return name.slice(0, 1).toUpperCase();
  }, [profile?.name]);

  const sidebarSections = getSidebarSections(profile?.role);
  const profileRoute = '/admin/profile';
  const settingsRoute = '/admin/settings';
  const homeRoute = profile?.role === 'super_admin' ? '/super-admin/dashboard' : '/admin/dashboard';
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

  const handleNavigation = (event, to, message = 'Please wait...') => {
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
          <div className="brand-wrap">
            <div className="brand-mark">
              <div className="brand-mark-dot" />
            </div>
            <div className={`brand ${sidebarOpen ? '' : 'd-none'}`}>ProfileTrackHub</div>
          </div>

          <button
            aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            className="sidebar-collapse-btn"
            onClick={toggleSidebar}
            type="button"
          >
            {sidebarOpen ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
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
                        onClick={(event) => handleNavigation(event, item.to)}
                        title={item.label}
                        to={item.to}
                      >
                        <Icon size={20} />
                        <span className={sidebarOpen ? '' : 'd-none'}>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <button
          className={`sidebar-admin-card sidebar-admin-button ${sidebarOpen ? '' : 'collapsed'}`}
          disabled={isBusy}
          onClick={() => navigateWithLoading(profileRoute)}
          type="button"
        >
          {profile?.photo_url ? (
            <img alt={profile.name || 'Recruiter'} className="sidebar-admin-avatar-image" src={profile.photo_url} />
          ) : (
            <div className="sidebar-admin-avatar">{initials}</div>
          )}
          <div className={`sidebar-admin-copy ${sidebarOpen ? '' : 'd-none'}`}>
            <div className="sidebar-admin-name">{profile?.name || 'Recruiter'}</div>
            <div className="sidebar-admin-role">
              {profile?.role === 'super_admin' ? 'Super Admin' : 'Recruiter'}
            </div>
          </div>
        </button>
      </aside>

      <main className="flex-grow-1 app-main d-flex flex-column">
        <header className="header app-header" ref={headerRef}>
          <div className="header-left-group">
            <button className="header-icon-btn" onClick={toggleSidebar} type="button">
              <Menu size={20} />
            </button>

            <button className="header-brand-center" disabled={isBusy} onClick={() => navigateWithLoading(homeRoute)} type="button">
              <div className="brand-mark small">
                <div className="brand-mark-dot" />
              </div>
              <span>
                <strong>ProfileTrackHub</strong>
                <small>{profile?.role === 'super_admin' ? 'Unified hiring command center' : 'Recruit Smarter. Hire Better.'}</small>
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
                      navigateWithLoading(firstResult.route, { message: 'Please wait...' });
                    }
                  }
                }}
              />

              {searchOpen && globalSearch.trim().length >= 2 ? (
                <div className="header-search-dropdown glass-card">
                  {searchLoading ? (
                    <div className="header-search-empty">Please wait...</div>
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
                                  navigateWithLoading(item.route, { message: 'Please wait...' });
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
                  <div className="admin-avatar">{initials}</div>
                )}
                <div className="header-admin-copy">
                  <div className="header-admin-name">{profile?.name || 'Recruiter'}</div>
                  <div className="header-admin-role">
                    {profile?.role === 'super_admin' ? 'Super Admin' : 'Recruiter'}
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
                  <button className="header-profile-menu-item" disabled={isBusy} onClick={() => navigateWithLoading(profileRoute)} type="button">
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

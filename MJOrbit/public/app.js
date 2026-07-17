const PUBLIC_SESSION_KEY = 'mjorbit_public_session_id';
const PUBLIC_SAVED_KEY = 'mjorbit_public_saved';
const PUBLIC_COMPANY_APPLIED_KEY = 'mjorbit_public_company_applied';
const PUBLIC_PROFILE_KEY = 'mjorbit_public_candidate_profile';
const PUBLIC_FREELANCER_KEY = 'mjorbit_public_freelancer_profile';
const SIDEBAR_COLLAPSED_KEY = 'mjorbit_sidebar_collapsed_v2';
const UI_BUILD_VERSION = 'mjorbit-ui-v6-walkin-drives';

console.log(`MJOrbit UI Loaded: ${UI_BUILD_VERSION}`);

const state = {
  token: localStorage.getItem('mjorbit_token') || '',
  user: null,
  route: 'dashboard',
  message: null,
  toast: null,
  pendingAction: '',
  overlay: null,
  toastTimer: null,
  jobInsightTab: 'resume-match',
  mobileSidebarOpen: false,
  publicMenuOpen: false,
  sidebarCollapsed: localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true',
  themeMode: localStorage.getItem('mjorbit_theme_mode') || 'light',
  settingsOpen: false,
  adminJobsFilter: 'all',
  privateJobFilters: { q: '', location: '', job_type: '' },
  walkinFilters: { search: '', city: '' },
  publicRecruiterFilters: { q: '', location: '', experience: '', job_type: '', skills: '' },
  privateCompanyFilters: { company: '', category: '', location: '', experience: '', work_mode: '' },
  privateFreelanceFilters: { q: '', skills: '', budget: '' },
  publicCompanyFilters: { company: '', category: '', location: '', experience: '', work_mode: '' },
  adminCompanyFilters: { company: '', category: '', location: '', experience: '', work_mode: '' },
  selectedRecruiterJobId: null,
  selectedCompanyJobId: null,
  selectedProjectId: null,
  activityTab: 'all-activity',
  optimizerTab: 'match-analysis',
  latestOptimizerResult: null,
  emailPreview: buildEmailPreview({}),
  publicSessionId: getOrCreatePublicSessionId(),
  publicEmailTone: 'Professional',
  publicSaved: loadJson(PUBLIC_SAVED_KEY, { company: [], freelance: [], recruiter: [] }),
  publicCompanyApplied: loadJson(PUBLIC_COMPANY_APPLIED_KEY, []),
  publicCandidateProfile: loadJson(PUBLIC_PROFILE_KEY, null),
  publicFreelancerProfile: loadJson(PUBLIC_FREELANCER_KEY, null),
  modal: null,
  publicEmailResult: null,
  adminCompanyDiagnosticsResult: null,
  adminUserSearch: '',
  matchingJobsTab: 'mjorbit',
  walkinDashboardFilter: 'today',
  adminWalkinTab: 'pending',
  selectedWalkinDriveId: null
};

function iconSvg(paths) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

const adminNavIcons = {
  dashboard: iconSvg('<rect x="3" y="3" width="8" height="8" rx="2"></rect><rect x="13" y="3" width="8" height="5" rx="2"></rect><rect x="13" y="10" width="8" height="11" rx="2"></rect><rect x="3" y="13" width="8" height="8" rx="2"></rect>'),
  jobs: iconSvg('<path d="M16 20V4a2 2 0 0 0-2-2H10a2 2 0 0 0-2 2v16"></path><path d="M2 20h20"></path><path d="M8 6h8"></path><path d="M8 10h8"></path>'),
  careers: iconSvg('<path d="M3 21h18"></path><path d="M5 21V7l7-4 7 4v14"></path><path d="M9 10h.01"></path><path d="M15 10h.01"></path><path d="M9 14h.01"></path><path d="M15 14h.01"></path>'),
  freelance: iconSvg('<path d="M4.5 16.5 15 6"></path><path d="M9 6h6v6"></path><path d="M5 19c2.5-1.5 4-1.5 6.5 0 2.5 1.5 4 1.5 6.5 0"></path>'),
  applications: iconSvg('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><path d="M14 2v6h6"></path><path d="M8 13h8"></path><path d="M8 17h5"></path>'),
  users: iconSvg('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path>'),
  external: iconSvg('<path d="M14 3h7v7"></path><path d="M10 14 21 3"></path><path d="M19 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5"></path>'),
  ai: iconSvg('<path d="M12 2v4"></path><path d="M12 18v4"></path><path d="M4.93 4.93l2.83 2.83"></path><path d="M16.24 16.24l2.83 2.83"></path><path d="M2 12h4"></path><path d="M18 12h4"></path><path d="M4.93 19.07l2.83-2.83"></path><path d="M16.24 7.76l2.83-2.83"></path><rect x="7" y="7" width="10" height="10" rx="2"></rect>'),
  help: iconSvg('<circle cx="12" cy="12" r="10"></circle><path d="M9.09 9a3 3 0 1 1 5.82 1c0 2-3 3-3 3"></path><path d="M12 17h.01"></path>')
};

const appNavIcons = {
  home: iconSvg('<path d="M3 11.5 12 4l9 7.5"></path><path d="M5 10.5V20h14v-9.5"></path>'),
  dashboard: adminNavIcons.dashboard,
  jobs: adminNavIcons.jobs,
  careers: adminNavIcons.careers,
  freelance: adminNavIcons.freelance,
  optimizer: iconSvg('<path d="M12 3v4"></path><path d="M12 17v4"></path><path d="M4.93 4.93l2.83 2.83"></path><path d="M16.24 16.24l2.83 2.83"></path><path d="M3 12h4"></path><path d="M17 12h4"></path><path d="M4.93 19.07l2.83-2.83"></path><path d="M16.24 7.76l2.83-2.83"></path><circle cx="12" cy="12" r="3.5"></circle>'),
  email: iconSvg('<rect x="3" y="5" width="18" height="14" rx="2"></rect><path d="m3 7 9 6 9-6"></path>'),
  activity: iconSvg('<path d="M4 12h4l2-6 4 12 2-6h4"></path>'),
  admin: iconSvg('<path d="M12 2 4 6v6c0 5 3.5 8.5 8 10 4.5-1.5 8-5 8-10V6l-8-4z"></path><path d="M12 8v4"></path><path d="M12 16h.01"></path>'),
  publicJobs: iconSvg('<path d="M4 19.5V6.5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v13"></path><path d="M2 19.5h20"></path><path d="M8 8.5h8"></path><path d="M8 12.5h8"></path>'),
  publicCareers: iconSvg('<path d="M3 21h18"></path><path d="M5 21V7l7-4 7 4v14"></path><path d="M9 10h.01"></path><path d="M15 10h.01"></path><path d="M9 14h.01"></path><path d="M15 14h.01"></path>'),
  publicFreelance: adminNavIcons.freelance
  ,
  walkin: iconSvg('<path d="M8 2v4"></path><path d="M16 2v4"></path><rect x="3" y="4" width="18" height="18" rx="2"></rect><path d="M3 10h18"></path><path d="M8 14h3"></path><path d="M13 14h3"></path><path d="M8 18h8"></path>')
};

const headerIcons = {
  menu: iconSvg('<path d="M4 7h16"></path><path d="M4 12h16"></path><path d="M4 17h16"></path>'),
  collapse: iconSvg('<path d="M15 6 9 12l6 6"></path>'),
  expand: iconSvg('<path d="m9 6 6 6-6 6"></path>'),
  close: iconSvg('<path d="M6 6 18 18"></path><path d="M18 6 6 18"></path>'),
  search: iconSvg('<circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path>'),
  bell: iconSvg('<path d="M15 17H5l1.4-1.4A2 2 0 0 0 7 14.2V10a5 5 0 1 1 10 0v4.2a2 2 0 0 0 .6 1.4L19 17h-4"></path><path d="M10 20a2 2 0 0 0 4 0"></path>'),
  theme: iconSvg('<path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"></path>'),
  login: iconSvg('<path d="M10 17l5-5-5-5"></path><path d="M15 12H3"></path><path d="M21 3v18"></path>')
};

const publicNavItems = [
  { key: 'public-home', label: 'Home', icon: appNavIcons.home },
  { key: 'public-jobs', label: 'Find Jobs', icon: appNavIcons.publicJobs },
  { key: 'public-walkin-drives', label: 'Walk-in Drives', icon: appNavIcons.walkin },
  { key: 'public-smart-job-match', label: 'Smart Job Match', icon: appNavIcons.jobs },
  { key: 'public-company-careers', label: 'Company Careers', icon: appNavIcons.publicCareers },
  { key: 'public-freelance', label: 'Freelance Projects', icon: appNavIcons.publicFreelance },
  { key: 'public-career-optimizer', label: 'Career Optimizer', icon: appNavIcons.optimizer },
  { key: 'public-email-assistant', label: 'Email Assistant', icon: appNavIcons.email }
];

const privateRoutes = {
  dashboard: { path: '/dashboard', label: 'Dashboard', icon: appNavIcons.dashboard },
  'recruiter-jobs': { path: '/recruiter-jobs', label: 'Find Jobs', icon: appNavIcons.jobs },
  'smart-job-match': { path: '/smart-job-match', label: 'Smart Job Match', icon: appNavIcons.jobs },
  'walkin-drives': { path: '/walkin-drives', label: 'Walk-in Drives', icon: appNavIcons.walkin },
  'company-jobs': { path: '/company-jobs', label: 'Company Careers', icon: appNavIcons.careers },
  'freelance-projects': { path: '/freelance-projects', label: 'Freelance Projects', icon: appNavIcons.freelance },
  'profile-optimizer': { path: '/profile-optimizer', label: 'Career Optimizer', icon: appNavIcons.optimizer },
  'recruiter-email': { path: '/recruiter-email', label: 'Email Assistant', icon: appNavIcons.email },
  'my-activity': { path: '/my-activity', label: 'My Activity', icon: appNavIcons.activity },
  notifications: { path: '/notifications', label: 'Notifications' },
  'help-center': { path: '/help-center', label: 'Help Center' },
  profile: { path: '/profile', label: 'My Profile' },
  'change-password': { path: '/change-password', label: 'Change Password' },
  admin: { path: '/admin', label: 'Admin Panel', icon: appNavIcons.admin, adminOnly: true }
};

const adminRoutes = {
  admin: { path: '/admin/dashboard', label: 'Admin Dashboard', icon: adminNavIcons.dashboard },
  'admin-job-openings': { path: '/admin/job-openings', label: 'Jobs', icon: adminNavIcons.jobs },
  'admin-job-openings-jobs': { path: '/admin/job-openings/jobs', label: 'Recruiters', icon: adminNavIcons.jobs },
  'admin-job-openings-applications': { path: '/admin/job-openings/applications', label: 'Job Applications', icon: adminNavIcons.jobs },
  'admin-company-careers': { path: '/admin/company-careers', label: 'Company Careers', icon: adminNavIcons.careers },
  'admin-company-careers-jobs': { path: '/admin/company-careers/jobs', label: 'Company Career Jobs', icon: adminNavIcons.careers },
  'admin-company-careers-portals': { path: '/admin/company-careers/portals', label: 'Company Portals', icon: adminNavIcons.careers },
  'admin-company-careers-diagnostics': { path: '/admin/company-careers/diagnostics', label: 'Company Import Diagnostics', icon: adminNavIcons.careers },
  'admin-company-careers-imports': { path: '/admin/company-careers/imports', label: 'Import Jobs', icon: adminNavIcons.careers },
  'admin-freelance-projects': { path: '/admin/freelance-projects', label: 'Freelance Projects', icon: adminNavIcons.freelance },
  'admin-freelance-projects-projects': { path: '/admin/freelance-projects/projects', label: 'Projects', icon: adminNavIcons.freelance },
  'admin-freelance-projects-telegram-channels': { path: '/admin/freelance-projects/telegram-channels', label: 'Telegram Channels', icon: adminNavIcons.freelance },
  'admin-freelance-projects-proposals': { path: '/admin/freelance-projects/proposals', label: 'Proposals', icon: adminNavIcons.freelance },
  'admin-applications': { path: '/admin/applications', label: 'Applications', icon: adminNavIcons.applications },
  'admin-users': { path: '/admin/users', label: 'Users', icon: adminNavIcons.users },
  'admin-walkin-drives': { path: '/admin/walkin-drives', label: 'Walk-in Drives', icon: appNavIcons.walkin },
  'admin-external-sources': { path: '/admin/external-sources', label: 'External Sources', icon: adminNavIcons.external },
  'admin-ai-integration': { path: '/admin/ai-integration', label: 'AI Integration', icon: adminNavIcons.ai },
  'admin-help': { path: '/admin/help', label: 'Help Center', icon: adminNavIcons.help },
  'admin-reports': { path: '/admin/reports', label: 'Reports', icon: adminNavIcons.dashboard },
  'admin-settings': { path: '/admin/settings', label: 'Settings', icon: adminNavIcons.users }
};

const publicRoutes = {
  'public-home': { path: '/public', label: 'Public Home' },
  'public-jobs': { path: '/public/jobs', label: 'Job Openings' },
  'public-walkin-drives': { path: '/public/walkin-drives', label: 'Walk-in Drives' },
  'public-smart-job-match': { path: '/public/smart-job-match', label: 'Smart Job Match' },
  'public-company-careers': { path: '/public/company-careers', label: 'Company Careers' },
  'public-freelance': { path: '/public/freelance', label: 'Freelance Projects' },
  'public-career-optimizer': { path: '/public/career-optimizer', label: 'Career Optimizer' },
  'public-email-assistant': { path: '/public/email-assistant', label: 'Email Assistant' }
};

const authRoutes = {
  login: { path: '/', label: 'Login' },
  register: { path: '/register', label: 'Register' }
};

const sidebarRoutes = [
  'dashboard',
  'profile',
  'recruiter-jobs',
  'smart-job-match',
  'walkin-drives',
  'company-jobs',
  'freelance-projects',
  'profile-optimizer',
  'recruiter-email',
  'my-activity',
  'admin'
];

const adminSidebarRoutes = [
  'admin',
  'admin-job-openings',
  'admin-walkin-drives',
  'admin-users',
  'admin-applications',
  'admin-company-careers',
  'admin-freelance-projects',
  'admin-external-sources',
  'admin-ai-integration',
  'admin-reports',
  'admin-settings'
];

const activityTabs = [
  { key: 'all-activity', label: 'All Activity' },
  { key: 'applications', label: 'Applications' },
  { key: 'saved-jobs', label: 'Saved Jobs' },
  { key: 'profile-updates', label: 'Profile Updates' },
  { key: 'emails', label: 'Emails' }
];

function loadJson(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback));
  } catch (_error) {
    return fallback;
  }
}

function saveJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function downloadJsonFile(fileName, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function downloadTextFile(fileName, text, type = 'text/plain;charset=utf-8;') {
  const blob = new Blob([String(text || '')], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function getOrCreatePublicSessionId() {
  const existing = localStorage.getItem(PUBLIC_SESSION_KEY);
  if (existing) {
    return existing;
  }

  const created = `public-${Math.random().toString(36).slice(2)}-${Date.now()}`;
  localStorage.setItem(PUBLIC_SESSION_KEY, created);
  return created;
}

function apiPath(path) {
  return `/api${path}`;
}

async function api(path, options = {}) {
  const method = String(options.method || 'GET').toUpperCase();
  const shouldShowOverlay = method !== 'GET' && !state.overlay;
  if (shouldShowOverlay) {
    state.overlay = { type: 'loading', title: 'Please wait...', text: 'Processing your request...' };
    render();
  }
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  try {
    const response = await fetch(apiPath(path), {
      ...options,
      headers
    });

    let data = {};
    try {
      data = await response.json();
    } catch (_error) {
      data = {};
    }
    if (!response.ok) {
      const error = new Error(data.error || 'Request failed');
      error.details = data;
      console.error('MJOrbit API error:', path, error.message, data);
      state.toast = {
        type: 'error',
        text: 'Error: This action is not working right now. Please try again.'
      };
      render();
      throw error;
    }

    return data;
  } finally {
    if (shouldShowOverlay && state.overlay?.type === 'loading') {
      state.overlay = null;
      render();
    }
  }
}

async function withPending(label, work) {
  state.pendingAction = label;
  state.overlay = { type: 'loading', title: 'Please wait...', text: label };
  render();
  try {
    return await work();
  } catch (error) {
    console.error('MJOrbit action failed:', label, error);
    state.overlay = {
      type: 'error',
      title: 'Action failed',
      text: 'Error: This action is not working right now. Please try again.'
    };
    render();
    return null;
  } finally {
    state.pendingAction = '';
    if (state.overlay?.type === 'loading') {
      state.overlay = null;
    }
    render();
  }
}

function currentPath() {
  return window.location.pathname || '/';
}

function isPublicPath(pathname = currentPath()) {
  return pathname === '/public' || pathname.startsWith('/public/');
}

function isAdminUser() {
  return ['admin', 'super_admin'].includes(state.user?.role);
}

function isAdminSection(routeKey = state.route) {
  return routeKey === 'admin' || routeKey.startsWith('admin-');
}

function adminParentRoute(routeKey = state.route) {
  if (routeKey.startsWith('admin-job-openings')) return 'admin-job-openings';
  if (routeKey.startsWith('admin-company-careers')) return 'admin-company-careers';
  if (routeKey.startsWith('admin-freelance-projects')) return 'admin-freelance-projects';
  return routeKey;
}

function resolveRoute(pathname = currentPath()) {
  if (pathname === '/' || pathname === '') {
    return state.token ? { key: 'dashboard' } : { key: 'login' };
  }
  if (pathname === '/register') {
    return { key: 'register' };
  }

  if (pathname === '/public') {
    return { key: 'public-home' };
  }
  if (pathname === '/public/jobs') {
    return { key: 'public-jobs' };
  }
  if (pathname === '/public/walkin-drives') {
    return { key: 'public-walkin-drives' };
  }
  if (pathname === '/public/smart-job-match') {
    return { key: 'public-smart-job-match' };
  }
  if (pathname === '/public/career-optimizer') {
    return { key: 'public-career-optimizer' };
  }
  if (pathname === '/public/email-assistant') {
    return { key: 'public-email-assistant' };
  }
  if (pathname === '/public/company-careers') {
    return { key: 'public-company-careers', detailId: null };
  }
  if (pathname.startsWith('/public/company-careers/')) {
    return { key: 'public-company-careers', detailId: Number(pathname.split('/').pop()) || null };
  }
  if (pathname === '/public/freelance') {
    return { key: 'public-freelance', detailId: null };
  }
  if (pathname.startsWith('/public/freelance/')) {
    return { key: 'public-freelance', detailId: Number(pathname.split('/').pop()) || null };
  }
  if (pathname === '/admin') {
    return { key: 'admin' };
  }
  if (pathname === '/admin/help' || pathname === '/admin/help-center') {
    return { key: 'admin-help' };
  }

  const adminMatch = Object.entries(adminRoutes).find(([, config]) => config.path === pathname);
  if (adminMatch) {
    return { key: adminMatch[0] };
  }

  const privateMatch = Object.entries(privateRoutes).find(([, config]) => config.path === pathname);
  if (privateMatch) {
    return { key: privateMatch[0] };
  }

  return { key: state.token ? 'dashboard' : 'login' };
}

function navigateTo(routeKey, options = {}) {
  const route = adminRoutes[routeKey] || privateRoutes[routeKey] || publicRoutes[routeKey] || authRoutes[routeKey];
  if (!route) {
    return;
  }

  if (isAdminSection(routeKey) && !isAdminUser()) {
    state.message = { type: 'error', text: 'Admin access required.' };
    routeKey = 'dashboard';
  }

  state.route = routeKey;
  state.mobileSidebarOpen = false;
  state.publicMenuOpen = false;
  state.settingsOpen = false;

  if (options.message) {
    state.message = options.message;
  }

  const target = options.path || route.path;
  if (currentPath() !== target) {
    window.history[options.replace ? 'replaceState' : 'pushState']({}, '', target);
  }

  render();
}

function setMessage(type, text) {
  state.message = { type, text };
  render();
}

function clearMessage() {
  state.message = null;
}

function setToast(type, text) {
  if (state.toastTimer) {
    window.clearTimeout(state.toastTimer);
    state.toastTimer = null;
  }
  state.toast = { type, text };
  render();
  if (type === 'success' || type === 'warning') {
    state.toastTimer = window.setTimeout(() => {
      state.toast = null;
      state.toastTimer = null;
      render();
    }, 2600);
  }
}

function requireFields(values, fields) {
  return fields.filter((key) => !String(values[key] || '').trim());
}

function logout() {
  localStorage.removeItem('mjorbit_token');
  state.token = '';
  state.user = null;
  state.route = 'login';
  state.mobileSidebarOpen = false;
  state.settingsOpen = false;
  clearMessage();
  window.history.replaceState({}, '', '/');
  render();
}

async function loadUser() {
  if (!state.token) {
    return;
  }

  try {
    const result = await api('/auth/me');
    state.user = result.user;
  } catch (_error) {
    logout();
  }
}

function formDataObject(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function profileDisplayValue(value, fallback = 'Not added yet') {
  const text = String(value || '').trim();
  return text || fallback;
}

function buildSignedInProfileText(profile = {}) {
  return [
    profile.preferred_job_role,
    profile.current_role,
    profile.experience,
    profile.skills,
    profile.bio,
    profile.preferred_location,
    profile.current_location,
    profile.work_mode,
    profile.notice_period,
    profile.preferred_job_type
  ].filter(Boolean).join('\n');
}

function buildProfileHeadline(profile = {}) {
  return [
    profile.preferred_job_role || profile.current_role || 'Candidate profile',
    profile.experience || '',
    profile.preferred_location || '',
    profile.work_mode || profile.preferred_job_type || ''
  ].filter(Boolean).join(' | ');
}

function buildProfileCompletion(profile = {}) {
  const fields = [
    profile.name,
    profile.email,
    profile.phone,
    profile.current_role,
    profile.preferred_job_role,
    profile.experience,
    profile.skills,
    profile.preferred_location,
    profile.current_location,
    profile.work_mode,
    profile.notice_period,
    profile.preferred_job_type,
    profile.linkedin_url,
    profile.naukri_url,
    profile.resume_url,
    profile.avatar_url
  ];
  const filled = fields.filter((value) => String(value || '').trim()).length;
  return Math.round((filled / fields.length) * 100);
}

function buildResumeStatus(profile = {}) {
  return profile.resume_url ? 'Resume connected' : 'Resume required';
}

function buildProfileSummaryCard(profile = {}, options = {}) {
  const {
    compact = false,
    action = '',
    caption = 'Keep your profile updated so matching, optimizer, and email suggestions stay relevant.'
  } = options;
  const initials = (profile.name || profile.email || 'U').split(' ').map((item) => item[0] || '').join('').slice(0, 2).toUpperCase();
  const completion = buildProfileCompletion(profile);
  return `
    <section class="panel signed-profile-card ${compact ? 'compact' : ''}">
      <div class="signed-profile-head">
        <div class="signed-profile-identity">
          <div class="signed-profile-avatar ${profile.avatar_url ? 'has-image' : ''}"${profile.avatar_url ? ` style="background-image:url('${escapeHtml(profile.avatar_url)}')"` : ''}>${profile.avatar_url ? '' : escapeHtml(initials)}</div>
          <div>
            <h2>${escapeHtml(profile.name || 'User')}</h2>
            <p>${escapeHtml(buildProfileHeadline(profile))}</p>
            <small class="profile-completion">Profile ${completion}% complete · ${escapeHtml(buildResumeStatus(profile))}</small>
          </div>
        </div>
        ${action}
      </div>
      <div class="signed-profile-meta-grid">
        <div><strong>Email</strong><span>${escapeHtml(profileDisplayValue(profile.email))}</span></div>
        <div><strong>Phone</strong><span>${escapeHtml(profileDisplayValue(profile.phone))}</span></div>
        <div><strong>Role</strong><span>${escapeHtml(profileDisplayValue(profile.role))}</span></div>
        <div><strong>Preferred Job Role</strong><span>${escapeHtml(profileDisplayValue(profile.preferred_job_role))}</span></div>
        <div><strong>Current Role</strong><span>${escapeHtml(profileDisplayValue(profile.current_role))}</span></div>
        <div><strong>Skills</strong><span>${escapeHtml(profileDisplayValue(profile.skills))}</span></div>
        <div><strong>Preferred Location</strong><span>${escapeHtml(profileDisplayValue(profile.preferred_location))}</span></div>
        <div><strong>Current Location</strong><span>${escapeHtml(profileDisplayValue(profile.current_location))}</span></div>
        <div><strong>Work Mode</strong><span>${escapeHtml(profileDisplayValue(profile.work_mode))}</span></div>
        <div><strong>Expected Salary</strong><span>${escapeHtml(profileDisplayValue(profile.expected_salary))}</span></div>
        <div><strong>Notice Period</strong><span>${escapeHtml(profileDisplayValue(profile.notice_period))}</span></div>
        <div><strong>Preferred Job Type</strong><span>${escapeHtml(profileDisplayValue(profile.preferred_job_type))}</span></div>
        <div><strong>LinkedIn</strong><span>${profile.linkedin_url ? `<a href="${escapeHtml(profile.linkedin_url)}" target="_blank" rel="noreferrer">Open profile</a>` : 'Not added yet'}</span></div>
        <div><strong>Naukri</strong><span>${profile.naukri_url ? `<a href="${escapeHtml(profile.naukri_url)}" target="_blank" rel="noreferrer">Open profile</a>` : 'Not added yet'}</span></div>
        <div><strong>Resume</strong><span>${profile.resume_url ? `<a href="${escapeHtml(profile.resume_url)}" target="_blank" rel="noreferrer">Open resume</a>` : 'Paste drive/file URL in profile'}</span></div>
      </div>
      <div class="profile-progress"><span style="width:${completion}%"></span></div>
      <p class="signed-profile-caption">${escapeHtml(caption)}</p>
    </section>
  `;
}

function matchingProfileRole(profile = {}) {
  return String(profile.preferred_job_role || profile.current_role || '').trim();
}

function matchingProfileLocation(profile = {}) {
  return String(profile.preferred_location || profile.current_location || '').trim();
}

function matchingProfileSkills(profile = {}) {
  return String(profile.skills || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function isMatchingProfileComplete(profile = {}) {
  return Boolean(
    matchingProfileRole(profile) &&
    matchingProfileSkills(profile).length &&
    String(profile.experience || '').trim() &&
    matchingProfileLocation(profile) &&
    String(profile.work_mode || profile.preferred_job_type || '').trim()
  );
}

function buildMatchingKeywordText(profile = {}) {
  return [matchingProfileRole(profile), ...matchingProfileSkills(profile).slice(0, 6)].filter(Boolean).join(' ');
}

function tokenizeMatchingText(value) {
  return String(value || '')
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .map((item) => item.trim())
    .filter((item) => item.length > 2);
}

function scoreMatchingJob(profile = {}, job = {}) {
  const profileTokens = tokenizeMatchingText([
    matchingProfileRole(profile),
    profile.skills,
    profile.experience,
    matchingProfileLocation(profile),
    profile.work_mode || profile.preferred_job_type
  ].filter(Boolean).join(' '));
  const jobTokens = tokenizeMatchingText([
    job.title,
    job.job_title,
    job.company_name,
    job.location,
    job.experience,
    job.experience_level,
    job.skills,
    job.work_mode,
    job.job_type,
    job.career_category,
    job.career_sub_category
  ].filter(Boolean).join(' '));
  const matched = [...new Set(jobTokens.filter((token) => profileTokens.includes(token)))];
  const score = jobTokens.length ? Math.round((matched.length / jobTokens.length) * 100) : 0;
  return { score, matched };
}

function buildMatchingJobsForList(profile = {}, jobs = []) {
  return jobs
    .map((job) => {
      const { score, matched } = scoreMatchingJob(profile, job);
      return { ...job, matchingScore: Math.max(score, matched.length ? 60 : 0), matchedKeywords: matched };
    })
    .sort((left, right) => right.matchingScore - left.matchingScore || String(left.job_title || left.title || '').localeCompare(String(right.job_title || right.title || '')))
    .slice(0, 6);
}

function formatDate(value) {
  if (!value) {
    return 'Not available';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return String(value);
  }
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function previewSnippet(value, fallback = 'Not available') {
  const text = String(value || '').trim();
  if (!text) {
    return fallback;
  }
  return text.length > 100 ? `${text.slice(0, 97)}...` : text;
}

function capitalizeStatus(value) {
  return String(value || 'pending')
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');
}

function buildEmailPreview(values) {
  const candidateName = String(values.candidate_name || values.user_name || '').trim() || 'Candidate';
  const recruiterEmail = String(values.recruiter_email || '').trim() || 'recruiter@example.com';
  const role = String(values.current_role || '').trim() || 'Target Role';
  const topic = String(values.email_topic || '').trim() || 'Application';
  const targetCompany = String(values.target_company || '').trim() || 'your company';
  const tone = String(values.tone || '').trim() || 'Professional';
  const phone = String(values.phone || '').trim() || 'Available on request';
  const experience = String(values.experience || '').trim() || 'Relevant experience summary';
  const jdText = String(values.jd_text || '').trim();
  const profileSummary = String(values.profile_summary || '').trim();
  const subject = `${topic} for ${role}${targetCompany ? ` at ${targetCompany}` : ''}`;
  const body = [
    'Hello Recruiter,',
    '',
    `I am ${candidateName} and I am interested in the ${role} opportunity.`,
    `Preferred tone: ${tone}`,
    `Experience: ${experience}`,
    `JD alignment: ${jdText ? previewSnippet(jdText, '') : 'Please review my resume for detailed alignment.'}`,
    profileSummary ? `LinkedIn/Naukri summary: ${previewSnippet(profileSummary, '')}` : '',
    `Contact: ${phone}`,
    '',
    'Regards,',
    candidateName
  ].filter(Boolean).join('\n');

  const followUpEmail = [
    'Hello Recruiter,',
    '',
    `Following up on my application for the ${role} role.`,
    'I remain interested in the opportunity and would be glad to connect.',
    `Please reach me at ${phone}.`,
    '',
    'Regards,',
    candidateName
  ].join('\n');

  return { recruiterEmail, subject, body, followUpEmail, status: 'Draft' };
}

function formatSkills(skills) {
  return String(skills || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => `<span class="pill">${item}</span>`)
    .join('');
}

function parseCurrencyAmount(value) {
  const numeric = Number(String(value ?? '').replace(/[^\d.]/g, ''));
  return Number.isFinite(numeric) ? numeric : 0;
}

function formatCompactNumber(value) {
  const numeric = Number(value) || 0;
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(numeric);
}

function formatRelativeTime(value) {
  if (!value) return 'Recently';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Recently';
  const diff = date.getTime() - Date.now();
  const formatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  const ranges = [
    ['day', 86400000],
    ['hour', 3600000],
    ['minute', 60000]
  ];
  for (const [unit, ms] of ranges) {
    const amount = Math.round(diff / ms);
    if (Math.abs(amount) >= 1) {
      return formatter.format(amount, unit);
    }
  }
  return 'Just now';
}

function buildInitials(value, fallback = 'MJ') {
  const parts = String(value || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return fallback;
  return parts.slice(0, 2).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
}

function logoAvatar(name, tone = 'indigo') {
  return `<span class="logo-avatar tone-${tone}" aria-hidden="true">${escapeHtml(buildInitials(name, 'M'))}</span>`;
}

function buildScoreRing(value, label = 'Score') {
  const numeric = Math.max(0, Math.min(Number(value) || 0, 100));
  return `
    <div class="score-ring" style="--score:${numeric}">
      <div class="score-ring-inner">
        <strong>${numeric}%</strong>
        <span>${escapeHtml(label)}</span>
      </div>
    </div>
  `;
}

const optimizerSkillCatalog = [
  'manual testing', 'automation testing', 'qa automation', 'quality assurance', 'test automation',
  'selenium', 'playwright', 'cypress', 'tosca', 'postman', 'rest assured', 'soapui', 'api testing',
  'regression testing', 'smoke testing', 'sanity testing', 'functional testing', 'uat',
  'jira', 'agile', 'scrum', 'sql', 'mysql', 'postgresql', 'oracle', 'pl/sql',
  'jenkins', 'ci/cd', 'git', 'github actions', 'gitlab ci', 'azure devops',
  'java', 'javascript', 'typescript', 'python', 'node.js', 'react', 'spring boot',
  'aws', 'azure', 'docker', 'kubernetes', 'linux', 'test cases', 'test scenarios',
  'bug tracking', 'bdd', 'tdd', 'mobile testing', 'web testing', 'performance testing'
];

const optimizerStopWords = new Set([
  'about', 'after', 'against', 'also', 'among', 'and', 'are', 'around', 'been', 'before',
  'being', 'both', 'candidate', 'company', 'deliver', 'details', 'each', 'ensure', 'from',
  'have', 'into', 'its', 'job', 'knowledge', 'must', 'need', 'needs', 'our', 'role',
  'should', 'strong', 'such', 'team', 'that', 'their', 'them', 'they', 'this', 'those',
  'through', 'using', 'with', 'within', 'will', 'your'
]);

const optimizerRolePatterns = [
  'qa automation engineer', 'automation test engineer', 'tosca automation tester', 'qa engineer',
  'software test engineer', 'quality analyst', 'manual tester', 'sdet',
  'frontend developer', 'react developer', 'java developer', 'full stack developer',
  'backend developer', 'python developer', 'data analyst', 'business analyst'
];

const optimizerDomainKeywords = {
  banking: ['banking', 'payments', 'fintech', 'loan', 'insurance'],
  healthcare: ['healthcare', 'hospital', 'clinical', 'medical'],
  ecommerce: ['ecommerce', 'marketplace', 'shopping', 'checkout', 'catalog'],
  telecom: ['telecom', 'network', 'billing', 'subscriber'],
  edtech: ['education', 'learning', 'student', 'course', 'lms'],
  hrtech: ['recruitment', 'hiring', 'candidate', 'talent', 'staffing']
};

const optimizerPartialRules = [
  {
    jdSkill: 'automation testing',
    evidence: ['selenium', 'playwright', 'cypress', 'tosca', 'framework'],
    note: 'Automation testing is mentioned, but framework depth is still light.'
  },
  {
    jdSkill: 'api testing',
    evidence: ['postman', 'rest assured', 'soapui', 'api'],
    note: 'API testing context appears partial. Add tools, validations, or response-check examples.'
  },
  {
    jdSkill: 'sql',
    evidence: ['query', 'queries', 'mysql', 'postgresql', 'oracle', 'joins'],
    note: 'SQL is visible, but stronger query-writing or data-validation examples will help.'
  },
  {
    jdSkill: 'ci/cd',
    evidence: ['jenkins', 'pipeline', 'github actions', 'gitlab ci', 'azure devops'],
    note: 'CI/CD exposure is partial. Mention the exact pipeline or deployment flow you supported.'
  },
  {
    jdSkill: 'agile',
    evidence: ['scrum', 'sprint', 'standup', 'jira'],
    note: 'Agile delivery is implied, but explicit sprint ownership can be stronger.'
  }
];

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeRegExp(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toSentenceCase(value) {
  const text = String(value || '').trim();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
}

function parseDelimitedList(value) {
  return [...new Set(
    String(value || '')
      .split(/[\n,]+/)
      .map((item) => item.trim())
      .filter(Boolean)
  )];
}

function normalizeOptimizerText(value) {
  return String(value || '').toLowerCase();
}

function tokenizeOptimizerText(value) {
  return [...new Set(
    normalizeOptimizerText(value)
      .split(/[^a-z0-9+#./-]+/)
      .map((item) => item.trim())
      .filter((item) => item.length > 2 && !optimizerStopWords.has(item))
  )];
}

function extractOptimizerSkills(value) {
  const source = normalizeOptimizerText(value);
  return optimizerSkillCatalog.filter((skill) => {
    const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegExp(skill)}([^a-z0-9]|$)`, 'i');
    return pattern.test(source);
  });
}

function extractOptimizerKeywords(value, limit = 28) {
  return tokenizeOptimizerText(value)
    .sort((left, right) => right.length - left.length)
    .slice(0, limit);
}

function extractOptimizerYears(value) {
  const matches = [...String(value || '').matchAll(/(\d+)\s*\+?\s*(?:years?|yrs?)/gi)]
    .map((match) => Number.parseInt(match[1], 10))
    .filter((item) => Number.isFinite(item));
  return matches.length ? Math.max(...matches) : null;
}

function extractOptimizerRole(value) {
  const source = normalizeOptimizerText(value);
  return optimizerRolePatterns.find((role) => source.includes(role)) || '';
}

function detectOptimizerDomain(jdText, resumeText) {
  const jdSource = normalizeOptimizerText(jdText);
  const resumeSource = normalizeOptimizerText(resumeText);
  const matchedDomain = Object.entries(optimizerDomainKeywords).find(([, keywords]) => keywords.some((keyword) => jdSource.includes(keyword)));
  if (!matchedDomain) {
    return { label: 'General', score: 74 };
  }
  const resumeHit = matchedDomain[1].some((keyword) => resumeSource.includes(keyword));
  return {
    label: matchedDomain[0],
    score: resumeHit ? 100 : 46
  };
}

function detectOptimizerLocation(text) {
  const source = String(text || '').trim();
  if (!source) {
    return '';
  }
  const remoteMatch = source.match(/\b(remote|hybrid|onsite|on-site|work from home)\b/i);
  if (remoteMatch) {
    return remoteMatch[1];
  }
  const lineMatch = source.match(/location[:\s-]+([^\n]+)/i);
  if (lineMatch?.[1]) {
    return lineMatch[1].trim();
  }
  const cityMatch = source.match(/\b(hyderabad|bangalore|bengaluru|chennai|pune|mumbai|delhi|gurgaon|noida|remote)\b/i);
  return cityMatch?.[1] || '';
}

function extractOptimizerResponsibilities(text) {
  return String(text || '')
    .split(/\n|[.â€¢]/)
    .map((line) => line.trim())
    .filter((line) => line.length >= 24);
}

function computeResponsibilityCoverage(jdText, resumeText) {
  const jdLines = extractOptimizerResponsibilities(jdText);
  if (!jdLines.length) {
    return { total: 0, matched: 0, coverage: 72 };
  }

  const resumeSource = normalizeOptimizerText(resumeText);
  const matched = jdLines.filter((line) => {
    const words = tokenizeOptimizerText(line).slice(0, 8);
    if (!words.length) {
      return false;
    }
    const overlap = words.filter((word) => resumeSource.includes(word)).length;
    return overlap >= Math.min(2, words.length);
  }).length;

  return {
    total: jdLines.length,
    matched,
    coverage: Math.round((matched / jdLines.length) * 100)
  };
}

function computeExperienceStatus(requiredYears, resumeYears) {
  if (!requiredYears) {
    return { label: 'Experience not specified in JD', score: 72 };
  }
  if (!resumeYears) {
    return { label: `JD expects ${requiredYears}+ years, but resume proof is unclear`, score: 35 };
  }
  if (resumeYears >= requiredYears) {
    return { label: `${resumeYears}+ years aligned against ${requiredYears}+ required`, score: 96 };
  }
  const ratio = Math.max(0.3, resumeYears / requiredYears);
  return {
    label: `${resumeYears}+ years shown against ${requiredYears}+ required`,
    score: Math.round(40 + (ratio * 42))
  };
}

function computeOptimizerPartialMatches(jdSkills, resumeText, matchedSkills, missingSkills) {
  const source = normalizeOptimizerText(resumeText);
  return optimizerPartialRules
    .filter((rule) => jdSkills.includes(rule.jdSkill) && !matchedSkills.includes(rule.jdSkill) && missingSkills.includes(rule.jdSkill))
    .filter((rule) => rule.evidence.some((keyword) => source.includes(keyword)))
    .map((rule) => rule.note);
}

function buildOptimizerLinkedinModel(report) {
  const skillHeadline = report.matchedSkills.slice(0, 5).join(' | ') || 'ATS-ready skills';
  return {
    headline: `${report.roleMatch || 'Target Role'} | ${skillHeadline}`,
    about: `Position yourself as a ${report.roleMatch || 'candidate'} with ${report.resumeYears ? `${report.resumeYears}+ years of experience` : 'relevant experience'} and highlight the strongest JD-aligned tools, outcomes, and delivery ownership.`,
    skills: report.matchedSkills.slice(0, 10),
    experience: 'Rewrite each experience entry into impact bullets with tools used, scope owned, and measurable outcomes.',
    featuredProjects: 'Pin the most relevant project, framework, dashboard, or delivery story first.',
    certifications: 'Keep certifications visible only if they support the target role.',
    openToWork: [report.roleMatch || 'Target Role', 'QA Engineer', 'Automation Engineer', 'Test Analyst']
  };
}

function buildOptimizerNaukriModel(report) {
  return {
    headline: `${report.roleMatch || 'Target Role'} with ${report.matchedSkills.slice(0, 4).join(', ') || 'relevant skills'}`,
    summary: `Create a recruiter-friendly summary for the ${report.roleMatch || 'target role'} and add strong evidence for ${report.matchedSkills.slice(0, 6).join(', ') || 'your core skills'}.`,
    keySkills: [...report.matchedSkills, ...report.missingSkills.slice(0, 3)].slice(0, 12),
    employment: 'Add ownership, tools used, project scope, and measurable impact for each role.',
    projectDetails: 'Highlight the most JD-relevant project with tools, scale, and results.',
    preferredRole: report.roleMatch || 'Target Role',
    preferredLocation: report.locationSummary || 'Preferred city / Remote',
    noticePeriod: 'Keep your notice period updated.',
    salary: 'Add a realistic expected salary range only if you want recruiter filtering support.'
  };
}

function formatOptimizerMultiline(value) {
  return escapeHtml(value).replace(/\n/g, '<br />');
}

function highlightOptimizerText(text, phrases, highlightClass) {
  let html = escapeHtml(text || '');
  [...new Set((phrases || []).filter(Boolean))]
    .sort((left, right) => right.length - left.length)
    .forEach((phrase) => {
      const escapedPhrase = escapeHtml(phrase);
      const regex = new RegExp(`(${escapeRegExp(escapedPhrase)})`, 'gi');
      html = html.replace(regex, `<mark class="optimizer-highlight ${highlightClass}">$1</mark>`);
    });
  return html.replace(/\n/g, '<br />');
}

function buildOptimizerHighlightedHtml(text, matchPhrases, weakPhrases) {
  let html = escapeHtml(text || '');
  [...new Set((weakPhrases || []).filter(Boolean))]
    .sort((left, right) => right.length - left.length)
    .forEach((phrase) => {
      const escapedPhrase = escapeHtml(phrase);
      const regex = new RegExp(`(${escapeRegExp(escapedPhrase)})`, 'gi');
      html = html.replace(regex, `<mark class="optimizer-highlight weak">$1</mark>`);
    });
  [...new Set((matchPhrases || []).filter(Boolean))]
    .sort((left, right) => right.length - left.length)
    .forEach((phrase) => {
      const escapedPhrase = escapeHtml(phrase);
      const regex = new RegExp(`(${escapeRegExp(escapedPhrase)})`, 'gi');
      html = html.replace(regex, `<mark class="optimizer-highlight match">$1</mark>`);
    });
  return html.replace(/\n/g, '<br />');
}

function formatOptimizerList(items, emptyText, variant = 'neutral') {
  const values = (items || []).filter(Boolean);
  if (!values.length) {
    return `<div class="empty">${emptyText}</div>`;
  }
  return `
    <div class="optimizer-chip-list">
      ${values.map((item) => `<span class="optimizer-chip ${variant}">${escapeHtml(item)}</span>`).join('')}
    </div>
  `;
}

function buildOptimizerReport(result) {
  if (!result) {
    return null;
  }

  const resumeText = String(result.resume_text || '').trim();
  const jdText = String(result.jd_text || '').trim();
  const linkedinText = String(result.linkedin_text || '').trim();
  const naukriText = String(result.naukri_text || '').trim();
  const jdSkills = extractOptimizerSkills(jdText);
  const resumeSkills = extractOptimizerSkills(resumeText);
  const storedMatched = parseDelimitedList(result.matched_skills);
  const storedMissing = parseDelimitedList(result.missing_skills);
  const matchedSkills = [...new Set([...jdSkills.filter((skill) => resumeSkills.includes(skill)), ...storedMatched])];
  const missingSkills = [...new Set([...jdSkills.filter((skill) => !resumeSkills.includes(skill)), ...storedMissing])];
  const partialMatches = computeOptimizerPartialMatches(jdSkills, resumeText, matchedSkills, missingSkills);
  const weakHighlightPhrases = optimizerPartialRules
    .filter((rule) => jdSkills.includes(rule.jdSkill))
    .flatMap((rule) => rule.evidence.filter((entry) => normalizeOptimizerText(resumeText).includes(entry)));
  const jdKeywords = extractOptimizerKeywords(jdText);
  const resumeTokens = tokenizeOptimizerText(resumeText);
  const matchedKeywords = jdKeywords.filter((keyword) => resumeTokens.includes(keyword) || normalizeOptimizerText(resumeText).includes(keyword));
  const missingKeywords = jdKeywords.filter((keyword) => !matchedKeywords.includes(keyword));
  const keywordCoverage = {
    total: jdKeywords.length,
    found: matchedKeywords.length,
    missing: missingKeywords.length,
    coverage: jdKeywords.length ? Math.round((matchedKeywords.length / jdKeywords.length) * 100) : 0
  };
  const requiredYears = extractOptimizerYears(jdText);
  const resumeYears = extractOptimizerYears(resumeText);
  const experienceMatch = computeExperienceStatus(requiredYears, resumeYears);
  const responsibilityCoverage = computeResponsibilityCoverage(jdText, resumeText);
  const domainMatch = detectOptimizerDomain(jdText, resumeText);
  const jdLocation = detectOptimizerLocation(jdText);
  const resumeLocation = detectOptimizerLocation(resumeText) || detectOptimizerLocation(linkedinText) || detectOptimizerLocation(naukriText);
  const locationScore = jdLocation
    ? (resumeLocation && normalizeOptimizerText(jdLocation).includes(normalizeOptimizerText(resumeLocation)) ? 100 : (normalizeOptimizerText(jdLocation).includes('remote') || normalizeOptimizerText(resumeLocation).includes('remote') ? 82 : 48))
    : 72;
  const roleMatch = extractOptimizerRole(jdText) || extractOptimizerRole(resumeText) || toSentenceCase(previewSnippet(jdText.split('\n')[0], 'Target Role'));
  const skillCoverage = jdSkills.length ? Math.round((matchedSkills.length / jdSkills.length) * 100) : Math.min(keywordCoverage.coverage, 75);
  const overallMatch = Math.max(28, Math.min(98, Math.round(
    (skillCoverage * 0.42) +
    (keywordCoverage.coverage * 0.21) +
    (responsibilityCoverage.coverage * 0.15) +
    (experienceMatch.score * 0.12) +
    (domainMatch.score * 0.05) +
    (locationScore * 0.05)
  )));

  const selectionStatus = overallMatch >= 90
    ? 'Highly Recommended'
    : overallMatch >= 75
      ? 'Recommended'
      : overallMatch >= 60
        ? 'Need Improvement'
        : 'Not Recommended';

  const improvementPlan = [
    {
      title: 'Fix Professional Summary',
      detail: `Rewrite the opening summary for the ${roleMatch || 'target'} role and mention the strongest matching tools first.`
    },
    {
      title: 'Add Missing Skills',
      detail: `Add only genuine skills and place evidence for ${missingSkills.slice(0, 5).join(', ') || 'the remaining JD gaps'} inside projects, tools, or achievements.`
    },
    {
      title: 'Improve Project Description',
      detail: `Current responsibility coverage is ${responsibilityCoverage.coverage}%. Mirror the JD responsibilities with concrete ownership and outcomes.`
    },
    {
      title: 'Add Tools Section',
      detail: partialMatches[0] || 'Create a dedicated tools section and prioritize JD tools before secondary skills.'
    },
    {
      title: 'Add Metrics',
      detail: 'Use metrics such as reduced testing time, executed test cases, bugs prevented, automation count, or stakeholder impact.'
    },
    {
      title: 'Final ATS Optimization',
      detail: `Natural keyword coverage is ${keywordCoverage.coverage}%. Reuse JD keywords naturally and keep the resume clean and easy to scan.`
    }
  ];

  const linkedinModel = buildOptimizerLinkedinModel({
    roleMatch,
    matchedSkills,
    missingSkills,
    resumeYears,
    locationSummary: resumeLocation || jdLocation || ''
  });
  const naukriModel = buildOptimizerNaukriModel({
    roleMatch,
    matchedSkills,
    missingSkills,
    locationSummary: resumeLocation || jdLocation || ''
  });

  const linkedinCopy = [
    `LinkedIn Headline: ${linkedinModel.headline}`,
    `About Section: ${linkedinModel.about}`,
    `Skills Section: ${linkedinModel.skills.join(', ') || 'Add relevant JD skills'}`,
    `Experience Bullet Points: ${linkedinModel.experience}`,
    `Featured Projects: ${linkedinModel.featuredProjects}`,
    `Certifications: ${linkedinModel.certifications}`,
    `Open to Work Role Titles: ${linkedinModel.openToWork.join(', ')}`
  ].join('\n');

  const naukriCopy = [
    `Resume Headline: ${naukriModel.headline}`,
    `Profile Summary: ${naukriModel.summary}`,
    `Key Skills: ${naukriModel.keySkills.join(', ') || 'Add relevant JD skills'}`,
    `Employment Section: ${naukriModel.employment}`,
    `Project Details: ${naukriModel.projectDetails}`,
    `Preferred Role: ${naukriModel.preferredRole}`,
    `Preferred Location: ${naukriModel.preferredLocation}`,
    `Notice Period: ${naukriModel.noticePeriod}`,
    `Expected Salary Suggestions: ${naukriModel.salary}`
  ].join('\n');

  const reportText = [
    'MJOrbit ATS Match Report',
    `Generated: ${formatDate(result.created_at || new Date().toISOString())}`,
    '',
    `Overall Match Score: ${overallMatch}%`,
    `Selection Status: ${selectionStatus}`,
    `Role Match: ${roleMatch || 'Target Role'}`,
    `Experience Match: ${experienceMatch.label}`,
    `Domain Match: ${capitalizeStatus(domainMatch.label)}`,
    `Location Match: ${resumeLocation || 'Not clearly available'} vs ${jdLocation || 'Not specified in JD'}`,
    '',
    `Matched Skills: ${matchedSkills.join(', ') || 'None identified'}`,
    `Missing Skills: ${missingSkills.join(', ') || 'None identified'}`,
    `Partially Matched Skills: ${partialMatches.join(' | ') || 'No partial gaps detected'}`,
    '',
    `Keyword Coverage: ${keywordCoverage.found}/${keywordCoverage.total} (${keywordCoverage.coverage}%)`,
    `Responsibilities Match: ${responsibilityCoverage.matched}/${responsibilityCoverage.total} (${responsibilityCoverage.coverage}%)`,
    '',
    'Improvement Plan:',
    ...improvementPlan.map((step, index) => `${index + 1}. ${step.title} - ${step.detail}`),
    '',
    'LinkedIn Update:',
    linkedinCopy,
    '',
    'Naukri Update:',
    naukriCopy,
    '',
    `Final Recommendation: Candidate is ${selectionStatus.toLowerCase()} because the resume matches ${overallMatch}% of the current JD expectations. Focus on ${missingSkills.slice(0, 3).join(', ') || 'final wording improvements'} to improve shortlisting chances further.`
  ].join('\n');

  return {
    result,
    resumeText,
    jdText,
    roleMatch,
    matchedSkills,
    missingSkills,
    partialMatches,
    keywordCoverage,
    matchedKeywords,
    missingKeywords,
    experienceMatch,
    responsibilityCoverage,
    domainMatch,
    overallMatch,
    selectionStatus,
    skillCoverage,
    requiredYears,
    resumeYears,
    jdLocation,
    resumeLocation,
    locationScore,
    locationSummary: resumeLocation || jdLocation || 'Not clearly available',
    improvementPlan,
    linkedinModel,
    naukriModel,
    linkedinCopy,
    naukriCopy,
    reportText,
    finalRecommendation: `Candidate is ${selectionStatus.toLowerCase()} for this JD because the resume matches ${overallMatch}% of the required skills, experience, keywords, and responsibilities. ${missingSkills.length ? `Improve ${missingSkills.slice(0, 3).join(', ')} to increase shortlisting chances.` : 'Only small wording refinements are needed for stronger recruiter confidence.'}`,
    highlightResumeHtml: buildOptimizerHighlightedHtml(resumeText, [...matchedSkills, ...matchedKeywords.slice(0, 10)], weakHighlightPhrases),
    highlightJdHtml: highlightOptimizerText(jdText, [...matchedSkills, ...missingSkills], 'jd')
  };
}

function optimizerProgressCard(label, value, note, tone = 'neutral') {
  return `
    <article class="optimizer-progress-card ${tone}">
      <div class="optimizer-progress-head">
        <strong>${escapeHtml(label)}</strong>
        <span>${escapeHtml(typeof value === 'number' ? `${value}%` : value)}</span>
      </div>
      ${typeof value === 'number' ? `<div class="optimizer-progress-track"><span style="width:${Math.max(0, Math.min(value, 100))}%"></span></div>` : ''}
      <p>${escapeHtml(note)}</p>
    </article>
  `;
}

function renderOptimizerTabContent(report) {
  switch (state.optimizerTab) {
    case 'resume-preview':
      return `
        <div class="optimizer-tab-layout">
          <section class="panel optimizer-subpanel">
            <div class="panel-head">
              <h3>Resume Preview</h3>
              <span class="status">Matched terms highlighted</span>
            </div>
            <div class="optimizer-legend">
              <span><mark class="optimizer-highlight match">Matched</mark></span>
              <span><mark class="optimizer-highlight weak">Weak / improvement area</mark></span>
            </div>
            <div class="optimizer-preview-scroll">${report.highlightResumeHtml || '<div class="empty">Resume text not available.</div>'}</div>
          </section>
          <section class="panel optimizer-subpanel">
            <div class="panel-head">
              <h3>Weak Areas To Add</h3>
              <span class="status">${report.missingSkills.length} missing</span>
            </div>
            ${formatOptimizerList(report.missingSkills, 'No critical missing skills found.', 'danger')}
            <div class="optimizer-note-card">
              <strong>Suggestion</strong>
              <p>Add only genuine experience for the missing skills and place them near project evidence, tools used, or measurable outcomes.</p>
            </div>
          </section>
        </div>
      `;
    case 'jd-preview':
      return `
        <div class="optimizer-tab-layout">
          <section class="panel optimizer-subpanel">
            <div class="panel-head">
              <h3>JD Preview</h3>
              <span class="status">Required terms highlighted</span>
            </div>
            <div class="optimizer-legend">
              <span><mark class="optimizer-highlight jd">Required keyword</mark></span>
            </div>
            <div class="optimizer-preview-scroll">${report.highlightJdHtml || '<div class="empty">JD text not available.</div>'}</div>
          </section>
          <section class="panel optimizer-subpanel">
            <div class="panel-head">
              <h3>Keyword Summary</h3>
              <span class="status">${report.keywordCoverage.coverage}% coverage</span>
            </div>
            ${formatOptimizerList(report.matchedKeywords, 'No JD keywords matched yet.', 'success')}
            <div class="optimizer-divider"></div>
            ${formatOptimizerList(report.missingKeywords.slice(0, 14), 'No high-priority keywords missing.', 'warning')}
          </section>
        </div>
      `;
    case 'improvement-suggestions':
      return `
        <div class="optimizer-steps-grid">
          ${report.improvementPlan.map((step, index) => `
            <article class="panel optimizer-step-card">
              <span class="optimizer-step-number">Step ${index + 1}</span>
              <h3>${escapeHtml(step.title)}</h3>
              <p>${escapeHtml(step.detail)}</p>
            </article>
          `).join('')}
        </div>
      `;
    case 'linkedin-update':
      return `
        <div class="optimizer-tab-layout">
          <section class="panel optimizer-subpanel">
            <div class="panel-head">
              <h3>LinkedIn Update Suggestions</h3>
              <span class="status">Ready to copy</span>
            </div>
            <div class="optimizer-copy-block">
              <strong>Headline</strong>
              <p>${escapeHtml(report.linkedinModel.headline)}</p>
              <strong>About Section</strong>
              <p>${escapeHtml(report.linkedinModel.about)}</p>
              <strong>Skills Section</strong>
              <p>${escapeHtml(report.linkedinModel.skills.join(', ') || 'Add relevant JD skills')}</p>
              <strong>Experience Bullet Points</strong>
              <p>${escapeHtml(report.linkedinModel.experience)}</p>
              <strong>Featured Projects</strong>
              <p>${escapeHtml(report.linkedinModel.featuredProjects)}</p>
              <strong>Certifications</strong>
              <p>${escapeHtml(report.linkedinModel.certifications)}</p>
              <strong>Open to Work Role Titles</strong>
              <p>${escapeHtml(report.linkedinModel.openToWork.join(', '))}</p>
            </div>
          </section>
          <section class="panel optimizer-subpanel">
            <div class="panel-head">
              <h3>Best-fit Skills</h3>
              <span class="status">${report.matchedSkills.length} matched</span>
            </div>
            ${formatOptimizerList(report.matchedSkills, 'No strong matched skills found yet.', 'success')}
          </section>
        </div>
      `;
    case 'naukri-update':
      return `
        <div class="optimizer-tab-layout">
          <section class="panel optimizer-subpanel">
            <div class="panel-head">
              <h3>Naukri Update Suggestions</h3>
              <span class="status">Ready to copy</span>
            </div>
            <div class="optimizer-copy-block">
              <strong>Resume Headline</strong>
              <p>${escapeHtml(report.naukriModel.headline)}</p>
              <strong>Profile Summary</strong>
              <p>${escapeHtml(report.naukriModel.summary)}</p>
              <strong>Key Skills</strong>
              <p>${escapeHtml(report.naukriModel.keySkills.join(', ') || 'Add relevant JD skills')}</p>
              <strong>Employment Section</strong>
              <p>${escapeHtml(report.naukriModel.employment)}</p>
              <strong>Project Details</strong>
              <p>${escapeHtml(report.naukriModel.projectDetails)}</p>
              <strong>Preferred Role</strong>
              <p>${escapeHtml(report.naukriModel.preferredRole)}</p>
              <strong>Preferred Location</strong>
              <p>${escapeHtml(report.naukriModel.preferredLocation)}</p>
              <strong>Notice Period</strong>
              <p>${escapeHtml(report.naukriModel.noticePeriod)}</p>
              <strong>Expected Salary Suggestions</strong>
              <p>${escapeHtml(report.naukriModel.salary)}</p>
            </div>
          </section>
          <section class="panel optimizer-subpanel">
            <div class="panel-head">
              <h3>High-priority Gaps</h3>
              <span class="status">${report.missingSkills.length} missing</span>
            </div>
            ${formatOptimizerList(report.missingSkills, 'No critical missing skills found.', 'warning')}
          </section>
        </div>
      `;
    case 'match-analysis':
    default:
      return `
        <div class="optimizer-analysis-grid">
          <section class="panel optimizer-subpanel">
            <div class="panel-head">
              <h3>JD vs Resume Matching</h3>
              <span class="status">${report.overallMatch}% overall match</span>
            </div>
            <div class="optimizer-analysis-sections">
              <div>
                <h4>Matched Skills</h4>
                ${formatOptimizerList(report.matchedSkills, 'No matched skills identified yet.', 'success')}
              </div>
              <div>
                <h4>Missing Skills</h4>
                ${formatOptimizerList(report.missingSkills, 'No critical missing skills found.', 'danger')}
              </div>
              <div>
                <h4>Partially Matched Skills</h4>
                ${report.partialMatches.length ? `<ul class="optimizer-bullet-list">${report.partialMatches.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : '<div class="empty">No partial-match warnings detected.</div>'}
              </div>
              <div class="optimizer-match-meta">
                <div><strong>Experience Match</strong><p>${escapeHtml(report.experienceMatch.label)}</p></div>
                <div><strong>Responsibilities Match</strong><p>${report.responsibilityCoverage.matched}/${report.responsibilityCoverage.total || 0} responsibilities aligned.</p></div>
                <div><strong>Keywords Match</strong><p>${report.keywordCoverage.found} found, ${report.keywordCoverage.missing} missing, ${report.keywordCoverage.coverage}% coverage.</p></div>
              </div>
            </div>
          </section>
          <section class="panel optimizer-subpanel">
            <div class="panel-head">
              <h3>Final Recommendation</h3>
              <span class="status">${escapeHtml(report.selectionStatus)}</span>
            </div>
            <div class="optimizer-note-card emphasis">
              <p>${escapeHtml(report.finalRecommendation)}</p>
            </div>
            <div class="optimizer-multiline-card">
              <strong>Saved Resume Suggestions</strong>
              <p>${formatOptimizerMultiline(report.result.resume_suggestions || '')}</p>
            </div>
          </section>
        </div>
      `;
  }
}

function renderOptimizerReport(report, heading = 'ATS Candidate Screening Report') {
  if (!report) {
    return '<div class="empty">Run the optimizer to see ATS score and tailored profile suggestions.</div>';
  }

  const tabs = [
    ['match-analysis', 'Score'],
    ['jd-preview', 'Job X-Ray'],
    ['resume-preview', 'Resume'],
    ['improvement-suggestions', 'Optimized Resume'],
    ['linkedin-update', 'LinkedIn Update'],
    ['naukri-update', 'Naukri Update']
  ];

  return `
    <div class="optimizer-report-shell">
      <div class="results-head optimizer-results-head">
        <div>
          <h3>${heading}</h3>
          <p class="muted">Professional JD-based screening summary with ATS-style recommendation.</p>
        </div>
        <span class="score-badge">ATS ${report.overallMatch}%</span>
      </div>

      <div class="optimizer-summary-grid">
        <article class="panel optimizer-score-card">
          <span class="optimizer-status ${report.selectionStatus.toLowerCase().replace(/\s+/g, '-')}">${escapeHtml(report.selectionStatus)}</span>
          <strong>${report.overallMatch}%</strong>
          <p>${escapeHtml(report.roleMatch || 'Target Role')}</p>
          <small>${escapeHtml(report.finalRecommendation)}</small>
        </article>
        <div class="optimizer-kpi-grid">
          ${optimizerProgressCard('Experience Match', report.experienceMatch.score, report.experienceMatch.label, 'info')}
          ${optimizerProgressCard('Skills Match', report.skillCoverage, `${report.matchedSkills.length} matched of ${report.matchedSkills.length + report.missingSkills.length || report.matchedSkills.length} key skills`, 'success')}
          ${optimizerProgressCard('Domain Match', report.domainMatch.score, capitalizeStatus(report.domainMatch.label), 'neutral')}
          ${optimizerProgressCard('Location Match', report.locationScore, report.locationSummary, 'warning')}
          ${optimizerProgressCard('Keyword Coverage', report.keywordCoverage.coverage, `${report.keywordCoverage.found}/${report.keywordCoverage.total} JD keywords found`, 'info')}
          ${optimizerProgressCard('Responsibilities Match', report.responsibilityCoverage.coverage, `${report.responsibilityCoverage.matched}/${report.responsibilityCoverage.total || 0} responsibilities aligned`, 'success')}
        </div>
      </div>

      <div class="optimizer-tabs">
        ${tabs.map(([key, label]) => `<button class="optimizer-tab ${state.optimizerTab === key ? 'active' : ''}" data-optimizer-tab="${key}" type="button">${label}</button>`).join('')}
      </div>

      ${renderOptimizerTabContent(report)}

      <div class="panel optimizer-footer-panel">
        <div class="panel-head">
          <h3>Action Center</h3>
          <span class="status">Copy or download</span>
        </div>
        <div class="optimizer-actions">
          <button class="button primary js-optimizer-print" type="button">Download Report</button>
          ${copyButton('Copy LinkedIn Update', report.linkedinCopy, 'copy-linkedin-report')}
          ${copyButton('Copy Naukri Update', report.naukriCopy, 'copy-naukri-report')}
          <button class="button secondary js-optimizer-download-suggestions" data-report="${encodeURIComponent(report.reportText)}" type="button">Download Optimized Resume</button>
          <button class="button secondary js-optimizer-rerun" type="button">Re-run Optimizer</button>
        </div>
      </div>
    </div>
  `;
}

function getStatusClass(value) {
  const normalized = String(value || '').toLowerCase();
  if (normalized.includes('sent') || normalized.includes('applied') || normalized.includes('submitted')) return 'status status-applied';
  if (normalized.includes('interview')) return 'status status-interview';
  if (normalized.includes('selected')) return 'status status-selected';
  if (normalized.includes('reject')) return 'status status-rejected';
  return 'status';
}

function messageView() {
  if (!state.message) {
    return '';
  }
  return `<div class="alert ${state.message.type}" role="alert">${state.message.text}</div>`;
}

function toastView() {
  if (!state.toast) {
    return '';
  }
  return `
    <div class="toast toast-${state.toast.type}" role="status" aria-live="polite">
      <span>${escapeHtml(state.toast.text)}</span>
      <button class="toast-close" type="button" aria-label="Dismiss toast" data-toast-close>×</button>
    </div>
  `;
}

function modalView() {
  if (!state.modal) {
    return '';
  }

  const { title, content } = state.modal;
  return `
    <div class="modal-backdrop" id="modal-close">
      <div class="modal-card" role="dialog" aria-modal="true">
        <div class="modal-head">
          <h2>${title}</h2>
          <button class="header-icon-btn" id="modal-dismiss" type="button" aria-label="Close">Ã—</button>
        </div>
        <div class="modal-body">${content}</div>
      </div>
    </div>
  `;
}

function openModal(title, content) {
  state.modal = { title, content };
  render();
}

function closeModal() {
  state.modal = null;
  render();
}

function loginView() {
  return `
    <div class="login-shell">
      <div class="login-card">
        <div class="brand login-brand">
          <div class="brand-badge">MJOrbit</div>
          <p class="brand-eyebrow">Jobs, careers, and freelance opportunities</p>
          <h1>Professional access to jobs, careers, and freelance opportunities</h1>
          <p>Sign in to manage your profile, run JD matching, and track company careers and freelance opportunities from one compact workspace.</p>
        </div>
        <form id="login-form" class="form-stack">
          <label>Email
            <input class="field" name="email" type="email" autocomplete="email" placeholder="admin@mjorbit.local" required />
          </label>
          <label>Password
            <div class="password-field">
              <input class="field" name="password" type="password" autocomplete="current-password" placeholder="Admin@12345" required />
              <button class="password-toggle" type="button" data-password-toggle="login-form">Show</button>
            </div>
          </label>
          <button class="button primary fill" type="submit">Login to MJOrbit</button>
        </form>
        <div class="login-actions">
          <a class="button secondary fill" href="/public">Continue as Candidate</a>
          <button class="button light fill" data-route="register" type="button">Create Account</button>
        </div>
        <p class="login-switch-copy">New here? <a href="/register">Create your MJOrbit account</a> · <a href="#" aria-disabled="true">Forgot password</a></p>
        ${messageView()}
        ${toastView()}
      </div>
    </div>
  `;
}

function registerView() {
  return `
    <div class="login-shell">
      <div class="login-card register-card">
        <div class="brand login-brand">
          <div class="brand-badge">MJOrbit</div>
          <p class="brand-eyebrow">Create your account</p>
          <h1>Create your professional workspace</h1>
          <p>Register with the same MJOrbit user database used for login. Admin and recruiter access remain unchanged.</p>
        </div>
        <form id="register-form" class="form-stack register-form-grid">
          <input class="field" name="name" placeholder="Full name" autocomplete="name" required />
          <input class="field" name="email" type="email" placeholder="Email address" autocomplete="email" required />
          <input class="field" name="phone" placeholder="Phone number" autocomplete="tel" required />
          <select class="field" name="role" aria-label="Role">
            <option value="candidate">Candidate / User</option>
            <option value="recruiter" disabled>Recruiter (approval required)</option>
          </select>
          <input class="field" name="current_role" placeholder="Current role" />
          <input class="field" name="experience" placeholder="Experience" />
          <input class="field" name="skills" placeholder="Key skills (comma separated)" required />
          <input class="field" name="preferred_location" placeholder="Preferred location" />
          <input class="field" name="preferred_job_type" placeholder="Preferred job type" />
          <input class="field" name="linkedin_url" placeholder="LinkedIn profile URL" />
          <input class="field" name="naukri_url" placeholder="Naukri profile URL" />
          <input class="field" name="resume_url" placeholder="Resume drive/file URL" required />
          <input class="field" name="avatar_url" placeholder="Profile photo URL (optional)" />
          <textarea class="textarea" name="bio" placeholder="Short profile summary"></textarea>
          <label>Password
            <div class="password-field">
              <input class="field" name="password" type="password" autocomplete="new-password" placeholder="Password" required />
              <button class="password-toggle" type="button" data-password-toggle="register-form">Show</button>
            </div>
          </label>
          <label>Confirm Password
            <div class="password-field">
              <input class="field" name="confirm_password" type="password" autocomplete="new-password" placeholder="Confirm password" required />
              <button class="password-toggle" type="button" data-password-toggle="register-form">Show</button>
            </div>
          </label>
          <button class="button primary fill" type="submit">Create Account</button>
          <small class="muted">Recruiter access remains protected. Use the candidate/user option unless an admin has approved recruiter access.</small>
        </form>
        <div class="login-actions">
          <button class="button secondary fill" data-route="login" type="button">Back to Login</button>
          <a class="button light fill" href="/public">Continue as Candidate</a>
        </div>
        <p class="login-switch-copy">Already have an account? <a href="/">Sign in here</a></p>
        ${messageView()}
        ${toastView()}
      </div>
    </div>
  `;
}

function privateHeader() {
  const userRoleLabel = isAdminUser() ? 'Admin Workspace' : 'Job Seeker';
  return `
    <header class="app-header">
      <div class="header-left">
        <button class="header-icon-btn mobile-only" id="mobile-menu-btn" title="Open menu" aria-label="Open menu" type="button">${headerIcons.menu}</button>
        <button class="brand-link" data-route="dashboard" type="button">
          <span class="brand-mark">M</span>
          <span class="brand-copy">
            <span class="brand-name">MJOrbit</span>
            <span class="brand-subtitle">Jobs, Careers & Freelance Opportunities</span>
          </span>
        </button>
      </div>
      <div class="header-center">
        <div class="search-shell">
          <span class="search-icon">${headerIcons.search}</span>
          <input class="header-search" id="global-search-input" placeholder="Search jobs, companies, skills..." />
        </div>
      </div>
      <div class="header-right">
        <button class="header-icon-btn" id="notifications-btn" title="Notifications" type="button">${headerIcons.bell}</button>
        <button class="header-icon-btn desktop-only" id="theme-btn" title="Theme" type="button">${headerIcons.theme}</button>
        <div class="header-menu-wrap">
          <button class="header-profile-btn" id="settings-btn" title="Profile menu" type="button">
            <span class="profile-avatar">${(state.user?.name || 'U').charAt(0).toUpperCase()}</span>
            <span class="profile-meta">
              <strong>${state.user?.name || 'User'}</strong>
              <small>${userRoleLabel}</small>
            </span>
          </button>
          ${state.settingsOpen ? `
            <div class="settings-dropdown">
              <button class="settings-item" id="profile-menu-btn" type="button">My Profile</button>
              <button class="settings-item" id="settings-menu-btn" type="button">Settings</button>
              <button class="settings-item" data-route="change-password" type="button">Change Password</button>
              <button class="settings-item danger" id="logout-btn" type="button">Logout</button>
            </div>
          ` : ''}
        </div>
      </div>
    </header>
  `;
}

function privateSidebar() {
  const adminSection = isAdminSection();
  const items = isAdminSection()
    ? adminSidebarRoutes.map((key) => ({
        key,
        label: adminRoutes[key].label,
        icon: adminRoutes[key].icon || ''
      }))
    : sidebarRoutes.filter((key) => key !== 'admin' || isAdminUser()).map((key) => ({
        key,
        label: privateRoutes[key].label,
        icon: privateRoutes[key].icon || ''
      }));

  return `
    <aside class="sidebar icon-rail ${adminSection ? 'admin-sidebar' : 'workspace-sidebar'} ${state.mobileSidebarOpen ? 'mobile-open' : ''} ${state.sidebarCollapsed ? 'collapsed' : 'rail-open'}">
      <div class="sidebar-rail-top">
        <button class="sidebar-brand-badge sidebar-brand-card" data-route="dashboard" type="button" aria-label="Go to dashboard">
          <span class="sidebar-brand-mark">M</span>
          <span class="sidebar-brand-text">
            <strong>MJOrbit</strong>
            <small>${adminSection ? 'Admin Workspace' : 'Career Workspace'}</small>
          </span>
        </button>
        <button class="sidebar-control-btn mobile-only js-mobile-sidebar-close" aria-label="Close sidebar" type="button">${headerIcons.close}</button>
      </div>
      <nav class="sidebar-nav icon-rail-nav ${adminSection ? 'admin-sidebar-nav' : ''}">
        ${items.map((item) => `
          <button class="nav-link icon-rail-link ${state.route === item.key ? 'active' : ''}" data-route="${item.key}" data-tooltip="${item.label}" aria-label="${item.label}" title="${item.label}" type="button">
            <span class="nav-label">
              <span class="nav-icon">${item.icon}</span>
              <span class="${adminSection ? 'admin-nav-copy' : 'nav-copy'}">${item.label}</span>
            </span>
          </button>
        `).join('')}
      </nav>
      <div class="sidebar-rail-bottom"></div>
    </aside>
  `;
}

function buildJobIntelligenceReport(profile, job) {
  if (!profile || !job) {
    return null;
  }

  const syntheticResult = {
    created_at: new Date().toISOString(),
    resume_text: [buildSignedInProfileText(profile), profile.resume_url].filter(Boolean).join('\n'),
    jd_text: [job.job_description || job.description, job.skills, job.experience_level || job.experience, job.work_mode].filter(Boolean).join('\n'),
    linkedin_text: [profile.linkedin_url, profile.current_role, profile.skills].filter(Boolean).join('\n'),
    naukri_text: [profile.naukri_url, profile.preferred_job_type, profile.preferred_location].filter(Boolean).join('\n'),
    matched_skills: Array.isArray(job.matchedSkills) ? job.matchedSkills.join(', ') : '',
    missing_skills: Array.isArray(job.missingSkills) ? job.missingSkills.join(', ') : '',
    resume_suggestions: `Tailor the resume for ${job.job_title || job.title || 'this opportunity'} and foreground ${profile.current_role || 'your current role'} alignment.`,
    linkedin_suggestions: '',
    naukri_suggestions: ''
  };

  return buildOptimizerReport(syntheticResult);
}

function renderJobIntelligencePanel(profile, job, panelTitle = 'Career Intelligence') {
  const report = buildJobIntelligenceReport(profile, job);
  if (!report) {
    return `
      <section class="panel signed-intelligence-panel">
        <div class="panel-head">
          <h3>${panelTitle}</h3>
          <span class="status">Profile needed</span>
        </div>
        <div class="empty">Complete your profile to unlock LinkedIn, Naukri, resume match, and JD-based suggestions.</div>
      </section>
    `;
  }

  const tabs = [
    ['resume-match', 'Resume Match'],
    ['linkedin', 'LinkedIn'],
    ['naukri', 'Naukri'],
    ['suggestions', 'Suggestions']
  ];

  const tabContent = (() => {
    switch (state.jobInsightTab) {
      case 'linkedin':
        return `
          <div class="intelligence-copy-card">
            <strong>LinkedIn profile data</strong>
            <p>${escapeHtml(profile.linkedin_url || 'LinkedIn URL not added yet')}</p>
            <p>${escapeHtml([profile.current_role, profile.skills, profile.preferred_location].filter(Boolean).join(' · ') || 'Add role, skills, and preferred location to strengthen matching.')}</p>
          </div>
          <div class="intelligence-copy-card">
            <strong>Copy-ready LinkedIn update</strong>
            <p>${formatOptimizerMultiline(report.linkedinCopy)}</p>
            ${copyButton('Copy LinkedIn Text', report.linkedinCopy, 'copy-job-linkedin')}
          </div>
        `;
      case 'naukri':
        return `
          <div class="intelligence-copy-card">
            <strong>Naukri profile data</strong>
            <p>${escapeHtml(profile.naukri_url || 'Naukri URL not added yet')}</p>
            <p>${escapeHtml([profile.current_role, profile.experience, profile.preferred_job_type].filter(Boolean).join(' · ') || 'Add work history and job preference details to improve recruiter visibility.')}</p>
          </div>
          <div class="intelligence-copy-card">
            <strong>Copy-ready Naukri update</strong>
            <p>${formatOptimizerMultiline(report.naukriCopy)}</p>
            ${copyButton('Copy Naukri Text', report.naukriCopy, 'copy-job-naukri')}
          </div>
        `;
      case 'suggestions':
        return `
          <div class="intelligence-copy-card">
            <strong>Suggested updates</strong>
            <p>${escapeHtml(report.finalRecommendation)}</p>
          </div>
          <div class="intelligence-suggestion-list">
            ${report.improvementPlan.slice(0, 4).map((step) => `
              <article class="intelligence-suggestion-card">
                <strong>${escapeHtml(step.title)}</strong>
                <p>${escapeHtml(step.detail)}</p>
              </article>
            `).join('')}
            <div class="card-actions">
              <button class="button secondary js-copy" data-copy="${encodeURIComponent(report.reportText)}" type="button">Copy Match Report</button>
              <button class="button primary" data-route="profile-optimizer" type="button">Run Career Optimizer</button>
            </div>
          </div>
        `;
      case 'resume-match':
      default:
        return `
          <div class="intelligence-score-grid">
            ${optimizerProgressCard('JD Match', report.overallMatch, report.finalRecommendation, 'success')}
            ${optimizerProgressCard('Keyword Coverage', report.keywordCoverage.coverage, `${report.keywordCoverage.found}/${report.keywordCoverage.total} key terms found`, 'info')}
          </div>
          <div class="intelligence-chip-sections">
            <div>
              <strong>Matched Skills</strong>
              ${formatOptimizerList(report.matchedSkills, 'No strong matches yet.', 'success')}
            </div>
            <div>
              <strong>Missing Skills</strong>
              ${formatOptimizerList(report.missingSkills, 'No critical missing skills found.', 'warning')}
            </div>
          </div>
          <div class="intelligence-copy-card">
            <strong>Candidate summary</strong>
            <p>${escapeHtml(report.finalRecommendation)}</p>
          </div>
        `;
    }
  })();

  return `
    <section class="panel signed-intelligence-panel">
      <div class="panel-head">
        <h3>${panelTitle}</h3>
        <span class="status">JD-based</span>
      </div>
      <div class="intelligence-tabs">
        ${tabs.map(([key, label]) => `<button class="optimizer-tab ${state.jobInsightTab === key ? 'active' : ''}" data-job-insight-tab="${key}" type="button">${label}</button>`).join('')}
      </div>
      ${tabContent}
    </section>
  `;
}

function overlayView() {
  if (!state.overlay && !state.pendingAction) {
    return '';
  }
  const overlay = state.overlay || { type: 'loading', title: 'Please wait...', text: state.pendingAction };
  return `
    <div class="global-overlay ${overlay.type}" aria-live="polite" aria-busy="${overlay.type === 'loading' ? 'true' : 'false'}">
      <div class="global-overlay-card">
        ${overlay.type === 'loading' ? '<div class="global-overlay-spinner"></div>' : '<div class="global-overlay-icon">!</div>'}
        <strong>${escapeHtml(overlay.title || 'Please wait...')}</strong>
        <p>${escapeHtml(overlay.text || '')}</p>
        ${overlay.type !== 'loading' ? '<button class="button secondary" type="button" data-overlay-close>Close</button>' : ''}
      </div>
    </div>
  `;
}

function publicMobileDock(activeKey) {
  const items = [
    { key: 'public-jobs', label: 'Jobs', icon: appNavIcons.publicJobs },
    { key: 'public-company-careers', label: 'Careers', icon: appNavIcons.publicCareers },
    { key: 'public-freelance', label: 'Projects', icon: appNavIcons.publicFreelance },
    { key: 'public-career-optimizer', label: 'Optimizer', icon: appNavIcons.optimizer }
  ];

  return `
    <nav class="mobile-bottom-nav" aria-label="Mobile navigation">
      ${items.map((item) => `
        <button class="mobile-bottom-link ${activeKey === item.key ? 'active' : ''}" data-public-route="${item.key}" type="button">
          <span class="mobile-bottom-icon">${item.icon}</span>
          <span>${item.label}</span>
        </button>
      `).join('')}
      <a class="mobile-bottom-link ${activeKey === 'profile' ? 'active' : ''}" href="/">
        <span class="mobile-bottom-icon">${headerIcons.login}</span>
        <span>Profile</span>
      </a>
    </nav>
  `;
}

function publicHeader(activeKey) {
  return `
    <header class="public-header ${state.publicMenuOpen ? 'menu-open' : ''}">
      <div class="public-header-inner">
        <div class="public-header-top">
          <button class="brand-link public-brand" data-public-route="public-home" type="button">
            <span class="brand-mark">M</span>
            <span class="brand-copy">
              <span class="brand-name">MJOrbit</span>
              <span class="brand-subtitle">Jobs, Careers & Freelance Opportunities</span>
            </span>
          </button>

          <div class="public-search-shell">
            <span class="search-icon">${headerIcons.search}</span>
            <input class="header-search public-header-search" id="public-global-search" placeholder="Search jobs, companies, skills..." />
          </div>

          <div class="public-header-actions">
            <a class="public-login-btn" href="/">
              <span class="public-login-copy">
                <span class="public-login-label">Login / Register</span>
                <span class="public-login-subtitle">Sign in</span>
              </span>
              <span class="public-login-icon">${headerIcons.login}</span>
            </a>
            <button class="public-header-menu-btn mobile-only" id="public-menu-btn" type="button" aria-expanded="${state.publicMenuOpen ? 'true' : 'false'}" aria-label="Toggle public navigation">
              ${state.publicMenuOpen ? headerIcons.close : headerIcons.menu}
            </button>
          </div>
        </div>

        <nav class="public-nav ${state.publicMenuOpen ? 'open' : ''}">
          ${publicNavItems.map(({ key, label, icon }) => `
            <button class="public-nav-link ${activeKey === key ? 'active' : ''}" data-public-route="${key}" type="button">
              <span class="public-nav-icon">${icon}</span>
              <span>${label}</span>
            </button>
          `).join('')}
        </nav>
      </div>
    </header>
  `;
}

function appFooter() {
  return `
    <footer class="app-footer">
      <span>&copy; 2026 MJHub Technologies Pvt Ltd. All Rights Reserved.</span>
      <small class="footer-build-version">UI ${UI_BUILD_VERSION}</small>
    </footer>
  `;
}

function shellView(content) {
  if (isPublicPath()) {
    return `
      <div class="public-shell">
        ${publicHeader(state.route)}
        ${state.publicMenuOpen ? '<button class="public-header-backdrop" id="public-header-backdrop" type="button" aria-label="Close navigation"></button>' : ''}
        <main class="public-content">
          ${messageView()}
          ${content}
        </main>
        ${publicMobileDock(state.route)}
        ${appFooter()}
        ${toastView()}
        ${modalView()}
        ${overlayView()}
      </div>
    `;
  }

  return `
    <div class="app-shell ${isAdminSection() ? 'admin-app-shell' : ''}">
      ${privateHeader()}
      <div class="app-layout">
        ${privateSidebar()}
        ${state.mobileSidebarOpen ? '<button class="sidebar-backdrop" id="sidebar-backdrop" type="button"></button>' : ''}
        <main class="content ${isAdminSection() ? 'admin-content' : ''}">
          ${messageView()}
          ${content}
        </main>
      </div>
      ${appFooter()}
      ${toastView()}
      ${modalView()}
      ${overlayView()}
    </div>
  `;
}

function pageHead(title, copy, actions = '') {
  return `
    <div class="page-head">
      <div>
        <h1>${title}</h1>
        <p>${copy}</p>
      </div>
      ${actions ? `<div class="page-head-actions">${actions}</div>` : ''}
    </div>
  `;
}

function premiumBadge(label, tone = 'lavender') {
  return `<span class="premium-badge ${tone}">${label}</span>`;
}

function pageHero(options) {
  const {
    eyebrow = 'Workspace',
    title,
    copy,
    actions = '',
    aside = '',
    dark = false,
    className = ''
  } = options;
  return `
    <section class="page-hero ${dark ? 'dark' : ''} ${className}">
      <div class="page-hero-copy">
        <span class="page-hero-eyebrow">${eyebrow}</span>
        <h1>${title}</h1>
        <p>${copy}</p>
        ${actions ? `<div class="page-hero-actions">${actions}</div>` : ''}
      </div>
      ${aside ? `<div class="page-hero-aside">${aside}</div>` : ''}
    </section>
  `;
}

function buildQueryString(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (String(value || '').trim()) {
      query.set(key, String(value).trim());
    }
  });
  const serialized = query.toString();
  return serialized ? `?${serialized}` : '';
}

function compactPageHeader(options) {
  const {
    eyebrow = '',
    title,
    copy,
    actions = '',
    aside = '',
    className = ''
  } = options;

  return `
    <section class="compact-page-header ${aside ? 'has-aside' : ''} ${className}">
      <div class="compact-page-header-copy">
        ${eyebrow ? `<span class="compact-page-header-eyebrow">${eyebrow}</span>` : ''}
        <div class="compact-page-header-text">
          <h1>${title}</h1>
          <p>${copy}</p>
        </div>
        ${actions ? `<div class="compact-page-header-actions">${actions}</div>` : ''}
      </div>
      ${aside ? `<div class="compact-page-header-aside">${aside}</div>` : ''}
    </section>
  `;
}

function premiumKpiCard(title, value, caption, tone = 'peach') {
  return `
    <article class="premium-kpi-card ${tone}">
      <span>${title}</span>
      <strong>${value}</strong>
      <small>${caption}</small>
    </article>
  `;
}

function emptyState(title, copy) {
  return `<div class="empty-state"><strong>${title}</strong><p>${copy}</p></div>`;
}

const tableActionIcons = {
  edit: iconSvg('<path d="M12 20h9"></path><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"></path>'),
  delete: iconSvg('<path d="M3 6h18"></path><path d="M8 6V4h8v2"></path><path d="M6 6l1 14h10l1-14"></path><path d="M10 11v5"></path><path d="M14 11v5"></path>'),
  sync: iconSvg('<path d="M21 12a9 9 0 0 1-15 6.7"></path><path d="M3 12a9 9 0 0 1 15-6.7"></path><path d="M7 18H3v4"></path><path d="M21 2v4h-4"></path>')
};

function companyInitials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'CP';
  return parts.slice(0, 2).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
}

function walkinStatusTone(status = '') {
  const normalized = String(status || '').toLowerCase();
  if (normalized === 'approved') return 'success';
  if (normalized === 'rejected' || normalized === 'expired') return 'warning';
  return '';
}

function walkinSummaryMeta(drive = {}) {
  return [
    drive.experience || 'Experience open',
    drive.city || 'Location pending',
    drive.walkin_date ? formatDate(drive.walkin_date) : 'Date pending',
    drive.reporting_time || 'Time pending'
  ].join(' | ');
}

function publicCard(route, title, description, count = null) {
  const iconMap = {
    'public-jobs': appNavIcons.publicJobs,
    'public-smart-job-match': appNavIcons.jobs,
    'public-company-careers': appNavIcons.publicCareers,
    'public-freelance': appNavIcons.publicFreelance,
    'public-career-optimizer': appNavIcons.optimizer,
    'public-email-assistant': appNavIcons.email
  };
  return `
    <button class="metric-card" data-public-route="${route}" type="button">
      <div class="metric-icon">${iconMap[route] || 'M'}</div>
      <div class="metric-copy">
        <strong>${title}</strong>
        <span>${description}</span>
      </div>
      <div class="metric-foot">
        <em>${count ?? ''}</em>
        <span>Open</span>
      </div>
    </button>
  `;
}

function statsCard(title, value, caption) {
  return `
    <div class="stat-card premium-stat-card">
      <span>${title}</span>
      <strong>${value}</strong>
      <small>${caption}</small>
    </div>
  `;
}

function buildApplicationModal(job) {
  return `
    <form id="public-apply-form" class="form-stack" data-job-id="${job.id}">
      <input class="field" name="full_name" placeholder="Full Name" required />
      <input class="field" name="email" type="email" placeholder="Email" required />
      <input class="field" name="phone" placeholder="Phone" required />
      <input class="field" name="current_location" placeholder="Current Location" />
      <input class="field" name="experience" placeholder="Experience" />
      <input class="field" name="skills" placeholder="Skills" />
      <textarea class="textarea" name="resume_text" placeholder="Paste resume text or profile summary" required></textarea>
      <input class="field" name="resume_file" placeholder="Resume Upload URL or file name" required />
      <textarea class="textarea" name="cover_note" placeholder="Cover Note"></textarea>
      <button class="button primary" type="submit">Submit Application</button>
    </form>
  `;
}

function buildCareerProfileModal(profile = {}) {
  return `
    <form id="public-career-profile-form" class="form-stack">
      <input class="field" name="name" value="${profile.name || ''}" placeholder="Name" required />
      <input class="field" name="email" value="${profile.email || ''}" placeholder="Email" required />
      <input class="field" name="phone" value="${profile.phone || ''}" placeholder="Phone" />
      <input class="field" name="current_role" value="${profile.current_role || ''}" placeholder="Current Role" />
      <input class="field" name="experience" value="${profile.experience || ''}" placeholder="Total Experience" />
      <input class="field" name="skills" value="${profile.skills || ''}" placeholder="Skills" />
      <input class="field" name="preferred_location" value="${profile.preferred_location || ''}" placeholder="Preferred Location" />
      <input class="field" name="work_mode" value="${profile.work_mode || ''}" placeholder="Work Mode" />
      <textarea class="textarea" name="resume_text" placeholder="Resume Text" required>${profile.resume_text || ''}</textarea>
      <input class="field" name="resume_file" value="${profile.resume_file || ''}" placeholder="Resume Upload URL or file name" required />
      <button class="button primary" type="submit">Save My Career Profile</button>
    </form>
  `;
}

function buildFreelancerProfileModal(profile = {}) {
  return `
    <form id="public-freelancer-profile-form" class="form-stack">
      <input class="field" name="name" value="${profile.name || ''}" placeholder="Name" required />
      <input class="field" name="email" value="${profile.email || ''}" placeholder="Email" required />
      <input class="field" name="phone" value="${profile.phone || ''}" placeholder="Phone" />
      <input class="field" name="skills" value="${profile.skills || ''}" placeholder="Skills" />
      <input class="field" name="experience" value="${profile.experience || ''}" placeholder="Experience" />
      <input class="field" name="expected_budget" value="${profile.expected_budget || ''}" placeholder="Hourly Rate / Expected Budget" />
      <input class="field" name="portfolio_link" value="${profile.portfolio_link || ''}" placeholder="Portfolio Link" />
      <input class="field" name="work_mode" value="${profile.work_mode || ''}" placeholder="Preferred Work Mode" />
      <textarea class="textarea" name="resume_text" placeholder="Resume / Profile Text">${profile.resume_text || ''}</textarea>
      <input class="field" name="resume_file" value="${profile.resume_file || ''}" placeholder="Resume/Profile Upload URL or file name" />
      <button class="button primary" type="submit">Save Freelancer Profile</button>
    </form>
  `;
}

function buildProposalModal(project) {
  return `
    <form id="public-proposal-form" class="form-stack" data-project-id="${project.id}">
      <input class="field" name="name" placeholder="Name" required />
      <input class="field" name="email" type="email" placeholder="Email" required />
      <input class="field" name="phone" placeholder="Phone" />
      <textarea class="textarea" name="proposal_text" placeholder="Proposal Text" required></textarea>
      <input class="field" name="expected_budget" placeholder="Expected Budget" />
      <input class="field" name="delivery_time" placeholder="Delivery Time" />
      <button class="button primary" type="submit">Submit Proposal</button>
    </form>
  `;
}

async function publicHomeView() {
  const [summaryResult, recruiterJobsResult, companyJobsResult, walkinTeaserResult] = await Promise.all([
    api('/public/summary'),
    api('/public/recruiter-jobs'),
    api('/public/company-jobs'),
    api('/public/walkin-drives/teaser')
  ]);
  const summary = summaryResult.data || {};
  const recruiterJobs = recruiterJobsResult.data || [];
  const companyJobs = companyJobsResult.data || [];
  const walkinTeaser = walkinTeaserResult.data || {};
  const featuredJobs = recruiterJobs.slice(0, 3);
  const topCompanies = topCompaniesFromJobs(companyJobs);
  const trustedBrands = ['Amazon', 'Airbnb', 'Slack', 'PayPal', 'Google'];
  return `
    ${compactPageHeader({
      eyebrow: 'Your Career, Our Mission',
      title: 'Helping you Land a Job and Live your Dreams.',
      copy: 'Explore jobs, company careers, freelance projects, and AI career tools from one workspace.',
      className: 'public-landing-hero',
      actions: `
        <div class="public-home-search-panel">
          <div class="public-home-search-grid">
            <input class="field" id="public-home-keyword" value="${state.publicRecruiterFilters.q}" placeholder="Job title, keywords or company" />
            <input class="field" id="public-home-location" value="${state.publicRecruiterFilters.location}" placeholder="Location" />
            <button class="button primary" id="public-home-search-btn" type="button">Find Jobs</button>
          </div>
          <div class="public-trusted-strip">
            <span class="public-trusted-label">Trusted by 1000+ companies and startups</span>
            <div class="public-trusted-brands">
              ${trustedBrands.map(renderTrustedBrand).join('')}
            </div>
          </div>
        </div>
      `,
      aside: `
        <div class="public-home-visual">
          <div class="public-floating-badge inquiry">
            <span class="public-floating-icon">${appNavIcons.email}</span>
            <div><strong>Work Inquiry From</strong><small>Wade Warren</small></div>
          </div>
          <div class="public-home-figure">
            <div class="public-hero-orb orb-left"></div>
            <div class="public-hero-illustration">
              <div class="public-hero-avatar"><span>M</span></div>
            </div>
            <div class="public-hero-orb orb-right"></div>
          </div>
          <div class="public-floating-badge upload">
            <span class="public-floating-icon">${appNavIcons.publicJobs}</span>
            <div><strong>Upload Your CV</strong><small>It only takes a few seconds</small></div>
          </div>
          <div class="public-floating-badge candidates">
            <strong>10K+ Candidates</strong>
            <div class="public-candidate-stack"><span>A</span><span>B</span><span>C</span><span>+</span></div>
          </div>
          <div class="hero-mini-stats premium-hero-stats public-home-stat-stack">
            ${premiumKpiCard('Active Jobs', summary.recruiterJobs || 0, 'Live recruiter openings', 'peach')}
            ${premiumKpiCard('Company Careers', summary.companyJobs || 0, 'Imported company jobs', 'lavender')}
            ${premiumKpiCard('Freelance Projects', summary.freelanceProjects || 0, 'Remote opportunities', 'mint')}
            ${premiumKpiCard('Career Optimizer', 'AI', 'ATS, LinkedIn and Naukri guidance', 'sky')}
          </div>
        </div>
      `
    })}
    <div class="dashboard-grid public-card-grid public-home-feature-grid">
      ${publicCard('public-jobs', 'Job Openings', 'Apply to recruiter-posted jobs', summary.recruiterJobs || 0)}
      ${publicCard('public-smart-job-match', 'Smart Job Match', 'Login required for external profile-based matching')}
      ${publicCard('public-company-careers', 'Company Careers', 'Find jobs at your dream companies', summary.companyJobs || 0)}
      ${publicCard('public-freelance', 'Freelance Projects', 'Discover remote freelance projects', summary.freelanceProjects || 0)}
      ${publicCard('public-career-optimizer', 'Career Optimizer', 'Improve resume, LinkedIn and Naukri profile')}
      ${publicCard('public-email-assistant', 'Email Assistant', 'AI-powered email writing assistant')}
    </div>
    <div class="public-home-sections">
      <section class="panel public-featured-jobs-panel">
        <div class="public-section-head">
          <div>
            <h2>Featured Jobs</h2>
            <p>Updated from live recruiter-posted openings.</p>
          </div>
          <button class="button ghost-light" data-public-route="public-jobs" type="button">View all jobs</button>
        </div>
        <div class="public-featured-jobs-list">
          ${featuredJobs.length ? featuredJobs.map(renderFeaturedJobCard).join('') : emptyState('No featured jobs yet', 'Recruiter-posted roles will appear here as soon as they are available.')}
        </div>
      </section>
      <aside class="panel public-top-companies-panel">
        <div class="public-section-head">
          <div>
            <h2>Top Companies Hiring</h2>
            <p>Curated from imported company career feeds.</p>
          </div>
          <button class="button ghost-light" data-public-route="public-company-careers" type="button">View all</button>
        </div>
        <div class="public-top-companies-list">
          ${topCompanies.length ? topCompanies.map(renderTopCompanyCard).join('') : emptyState('No companies available', 'Top hiring companies will appear here after the next sync.')}
        </div>
      </aside>
    </div>
    <section class="panel public-login-upgrade-panel">
      <div>
        <span class="compact-page-header-eyebrow">Private Matching</span>
        <h2>Find more private jobs with MJOrbit</h2>
        <p>Public page shows limited jobs. If you need more matching jobs, login is required.</p>
      </div>
      <div class="card-actions">
        <button class="button primary" data-route="login" type="button">Login to View More Jobs</button>
      </div>
    </section>
    <section class="panel public-login-upgrade-panel">
      <div>
        <span class="compact-page-header-eyebrow">Walk-in Drives</span>
        <h2>Walk-in Drives</h2>
        <p>${escapeHtml(walkinTeaser.message || 'Walk-in drives are available for logged-in users only. Login to view latest private company walk-in drives.')}</p>
      </div>
      <div class="card-actions">
        <button class="button primary" data-route="public-walkin-drives" type="button">Login to View Walk-in Drives</button>
      </div>
    </section>
  `;
}

function matchingBadge(item) {
  if (typeof item.matchPercentage !== 'number') {
    return '';
  }
  return `<span class="job-status">Match ${item.matchPercentage}%</span>`;
}

function publicPortalTimeLabel(value) {
  if (!value) return 'Recently updated';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Recently updated';
  const diffMs = Date.now() - date.getTime();
  const diffHours = Math.max(1, Math.round(diffMs / (1000 * 60 * 60)));
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.round(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDate(value);
}

function publicPortalMoneyRange(primary, secondary, currency = 'INR') {
  const values = [primary, secondary]
    .map((value) => Number(value))
    .filter((value) => Number.isFinite(value) && value > 0);
  if (!values.length) return 'Compensation not disclosed';
  if (values.length === 1) return `${currency} ${values[0].toLocaleString('en-IN')}`;
  const [min, max] = [Math.min(...values), Math.max(...values)];
  return `${currency} ${min.toLocaleString('en-IN')} - ${max.toLocaleString('en-IN')}`;
}

function recruiterJobSalary(job) {
  if (job.salary) return String(job.salary);
  return publicPortalMoneyRange(job.salary_min, job.salary_max, job.currency || 'INR');
}

function freelanceBudgetLabel(project) {
  if (project.budget) return `${project.currency || 'INR'} ${project.budget}`;
  return publicPortalMoneyRange(project.budget_min, project.budget_max, project.currency || 'INR');
}

function renderPublicPortalHero(options) {
  const {
    eyebrow,
    title,
    accent = '',
    copy,
    search = '',
    chips = [],
    actions = '',
    visualTitle = '',
    visualCopy = '',
    stats = []
  } = options;

  return `
    <section class="public-portal-hero panel">
      <div class="public-portal-hero-copy">
        <span class="compact-page-header-eyebrow">${eyebrow}</span>
        <div class="public-portal-hero-text">
          <h1>${title}${accent ? ` <span>${accent}</span>` : ''}</h1>
          <p>${copy}</p>
        </div>
        ${search}
        ${chips.length ? `<div class="public-portal-chip-row">${chips.map((chip) => `<span class="public-portal-chip">${chip}</span>`).join('')}</div>` : ''}
        ${actions ? `<div class="compact-page-header-actions public-portal-hero-actions">${actions}</div>` : ''}
      </div>
      <div class="public-portal-hero-visual">
        <div class="public-portal-orb orb-indigo"></div>
        <div class="public-portal-orb orb-blue"></div>
        <div class="public-portal-visual-card primary">
          <span class="public-portal-visual-label">Live Portal</span>
          <strong>${visualTitle}</strong>
          <p>${visualCopy}</p>
        </div>
        <div class="public-portal-visual-stack">
          ${stats.map((stat) => `
            <div class="public-portal-stat">
              <strong>${stat.value}</strong>
              <span>${stat.label}</span>
            </div>
          `).join('')}
        </div>
      </div>
    </section>
  `;
}

async function publicJobsView() {
  const [result, profileResult] = await Promise.all([
    api(`/public/recruiter-jobs${buildQueryString(state.publicRecruiterFilters)}`),
    state.token ? api('/profile') : Promise.resolve({ data: state.publicCandidateProfile || null })
  ]);
  const jobs = result.data;
  const visibleJobs = state.token ? jobs : jobs.slice(0, 12);
  const profile = profileResult.data || state.publicCandidateProfile || {};
  const selected = visibleJobs.find((item) => item.id === state.selectedRecruiterJobId) || visibleJobs[0] || null;
  if (selected && !state.selectedRecruiterJobId) {
    state.selectedRecruiterJobId = selected.id;
  }

  return `
    ${renderPublicPortalHero({
      eyebrow: 'Public Find Jobs',
      title: 'Find Your',
      accent: 'Dream Job',
      copy: 'Discover recruiter-posted roles with the same apply flow and backend logic, now redesigned to match the new public home experience.',
      search: `
        <div class="public-home-search-grid public-portal-search-grid">
          <input class="field public-inline-search-field" id="public-jobs-search" value="${state.publicRecruiterFilters.q}" placeholder="${selected ? 'Job title, skills, or company' : 'Search job title, keyword, or company'}" />
          <input class="field" id="public-jobs-location" value="${state.publicRecruiterFilters.location}" placeholder="Location" />
          <input class="field" id="public-jobs-experience" value="${state.publicRecruiterFilters.experience}" placeholder="Experience" />
          <input class="field" id="public-jobs-type" value="${state.publicRecruiterFilters.job_type}" placeholder="Job Type" />
          <input class="field" id="public-jobs-skills" value="${state.publicRecruiterFilters.skills}" placeholder="Skills" />
          <button class="button primary" id="public-jobs-filter-btn" type="button">Search Jobs</button>
        </div>
      `,
      chips: ['Glass filters', 'Sticky detail panel', 'One-click apply'],
      actions: `<button class="button light" data-public-route="public-career-optimizer" type="button">Open Career Optimizer</button>`,
      visualTitle: `${visibleJobs.length || 0} live openings`,
      visualCopy: 'Search, shortlist, save, and open the same application modal without changing routes or functionality.',
      stats: [
        { value: `${visibleJobs.length || 0}`, label: state.token ? 'Active roles' : 'Public roles' },
        { value: selected ? recruiterJobSalary(selected) : 'Live', label: 'Typical pay' },
        { value: selected ? publicPortalTimeLabel(selected.updated_at || selected.created_at) : 'Now', label: 'Last update' }
      ]
    })}
    <div class="panel public-login-upgrade-panel compact">
      <div>
        <strong>Walk-in Drives</strong>
        <p>Walk-in drives are available for logged-in users only. Login to view latest private company walk-in drives.</p>
      </div>
      <button class="button primary" data-route="public-walkin-drives" type="button">Login to View Walk-in Drives</button>
    </div>
    ${!state.token && jobs.length > visibleJobs.length ? `
      <div class="panel public-login-upgrade-panel compact">
        <div>
          <strong>Showing limited public jobs.</strong>
          <p>Login to unlock the full MJOrbit jobs list, company careers, and external source matching links.</p>
        </div>
        <button class="button primary" data-route="login" type="button">Login to View More Jobs</button>
      </div>
    ` : ''}
    <div class="public-portal-layout public-market-layout public-intelligence-layout jobs-market-layout">
      <aside class="market-filters panel public-filter-card">
        <div class="public-section-head compact">
          <div>
            <h2>Smart Filters</h2>
            <p>Keep the current recruiter-job filters with a cleaner card layout.</p>
          </div>
          <button class="button secondary tiny" id="public-jobs-reset-btn" type="button">Reset</button>
        </div>
        <div class="public-filter-grid">
          <label class="public-filter-field"><span>Keyword</span><input class="field" value="${state.publicRecruiterFilters.q}" placeholder="Keyword" disabled /></label>
          <label class="public-filter-field"><span>Experience</span><input class="field" value="${state.publicRecruiterFilters.experience}" placeholder="Experience" disabled /></label>
          <label class="public-filter-field"><span>Location</span><input class="field" value="${state.publicRecruiterFilters.location}" placeholder="Location" disabled /></label>
          <label class="public-filter-field"><span>Job Type</span><input class="field" value="${state.publicRecruiterFilters.job_type}" placeholder="Job Type" disabled /></label>
          <label class="public-filter-field"><span>Salary</span><input class="field" value="${selected ? recruiterJobSalary(selected) : ''}" placeholder="Salary" disabled /></label>
          <label class="public-filter-field"><span>Skills</span><input class="field" value="${state.publicRecruiterFilters.skills}" placeholder="Skills" disabled /></label>
          <label class="public-filter-field"><span>Work Mode</span><input class="field" value="${selected?.work_mode || selected?.job_type || ''}" placeholder="Work Mode" disabled /></label>
          <label class="public-filter-field"><span>Company</span><input class="field" value="${selected?.company_name || ''}" placeholder="Company" disabled /></label>
          <label class="public-filter-field"><span>Date Posted</span><input class="field" value="${selected ? publicPortalTimeLabel(selected.updated_at || selected.created_at) : ''}" placeholder="Date Posted" disabled /></label>
        </div>
      </aside>
      <section class="market-list public-card-list public-job-stream">
        <div class="public-section-head compact">
          <div>
            <h2>Open Roles</h2>
            <p>${visibleJobs.length || 0} recruiter job${visibleJobs.length === 1 ? '' : 's'} available right now.</p>
          </div>
        </div>
        ${visibleJobs.length ? visibleJobs.map((job) => `
          <article class="job-card public-portal-card public-job-card ${selected?.id === job.id ? 'active' : ''}" data-public-recruiter-job="${job.id}">
            <div class="public-job-card-head">
              <div class="public-card-brand">
                <div class="public-company-badge">${companyInitials(job.company_name || job.title || 'MJ')}</div>
                <div>
                  <h3>${job.title}</h3>
                  <p class="company-line">${job.company_name}</p>
                </div>
              </div>
              <span class="job-status">${job.job_type || 'Full Time'}</span>
            </div>
            <div class="public-meta-grid">
              <span>${recruiterJobSalary(job)}</span>
              <span>${job.experience || 'Experience open'}</span>
              <span>${job.location || 'Location flexible'}</span>
              <span>${publicPortalTimeLabel(job.updated_at || job.created_at)}</span>
            </div>
            <div class="badge-row">
              <span class="remote-badge">${job.work_mode || 'Remote / Hybrid'}</span>
              <span class="source-badge">Vacancies ${job.vacancies || 'Open'}</span>
            </div>
            <div class="pill-row">${formatSkills(job.skills)}</div>
            <p>${previewSnippet(job.description, 'No description shared yet.')}</p>
            <div class="card-actions public-card-actions">
              <button class="button secondary js-public-save" data-type="recruiter" data-id="${job.id}" type="button">${state.publicSaved.recruiter.includes(job.id) ? 'Saved' : 'Save'}</button>
              <button class="button primary js-public-apply" data-job-id="${job.id}" type="button">Apply Now</button>
            </div>
          </article>
        `).join('') : '<div class="empty panel">No recruiter job openings are available right now.</div>'}
      </section>
      <section class="market-preview panel public-detail-panel public-detail-drawer">
        ${selected ? `
          <div class="public-detail-head">
            <div class="preview-company">${selected.company_name}</div>
            <h2>${selected.title}</h2>
            <p class="muted">${selected.location || 'Location flexible'} | ${selected.experience || 'Experience open'} | ${selected.job_type || 'Full Time'}</p>
          </div>
          <div class="public-detail-summary">
            <div><strong>Salary</strong><span>${recruiterJobSalary(selected)}</span></div>
            <div><strong>Experience</strong><span>${selected.experience || 'Experience open'}</span></div>
            <div><strong>Posted</strong><span>${publicPortalTimeLabel(selected.updated_at || selected.created_at)}</span></div>
            <div><strong>Company</strong><span>${selected.company_name || 'Confidential'}</span></div>
          </div>
          <div class="pill-row">${formatSkills(selected.skills)}</div>
          <div class="preview-block">
            <h3>Job Description</h3>
            <p>${selected.description || 'No detailed job description yet.'}</p>
          </div>
          <div class="card-actions stack public-detail-actions">
            <button class="button primary js-public-apply" data-job-id="${selected.id}" type="button">Apply Now</button>
            <button class="button secondary js-public-save" data-type="recruiter" data-id="${selected.id}" type="button">${state.publicSaved.recruiter.includes(selected.id) ? 'Saved' : 'Save Job'}</button>
            <button class="button light" data-public-route="public-company-careers" type="button">Company Careers</button>
          </div>
        ` : '<div class="empty">Select a recruiter job to preview details.</div>'}
      </section>
    </div>
  `;
}

function renderTrustedBrand(name) {
  return `<div class="trusted-brand-pill"><span>${name}</span></div>`;
}

function topCompaniesFromJobs(jobs = []) {
  return Object.values(jobs.reduce((acc, job) => {
    const name = String(job.company_name || 'Company').trim() || 'Company';
    if (!acc[name]) {
      acc[name] = { name, openings: 0 };
    }
    acc[name].openings += 1;
    return acc;
  }, {}))
    .sort((left, right) => right.openings - left.openings || left.name.localeCompare(right.name))
    .slice(0, 5);
}

function renderFeaturedJobCard(job) {
  return `
    <article class="public-featured-job-card">
      <div class="public-featured-job-main">
        <div class="public-company-badge">${companyInitials(job.company_name || job.title || 'MJ')}</div>
        <div class="public-featured-job-copy">
          <div class="public-featured-job-head">
            <div>
              <h3>${job.title || 'Open Role'}</h3>
              <p>${job.company_name || 'Confidential company'}</p>
            </div>
            <span class="public-feature-tag">${job.job_type || 'Featured'}</span>
          </div>
          <div class="public-featured-meta">
            <span>${job.location || 'Location flexible'}</span>
            <span>${job.experience || 'Experience open'}</span>
            <span>${formatDate(job.updated_at || job.created_at || new Date().toISOString())}</span>
          </div>
          <div class="pill-row">${formatSkills(job.skills)}</div>
        </div>
      </div>
      <button class="public-arrow-btn" data-public-route="public-jobs" type="button" aria-label="Open jobs">
        ${headerIcons.expand}
      </button>
    </article>
  `;
}

function renderTopCompanyCard(company) {
  return `
    <button class="public-top-company-card" data-public-route="public-company-careers" type="button">
      <div class="public-top-company-main">
        <div class="public-company-badge soft">${companyInitials(company.name)}</div>
        <div>
          <strong>${company.name}</strong>
          <span>${company.openings}+ Openings</span>
        </div>
      </div>
      <span class="public-top-company-arrow">${headerIcons.expand}</span>
    </button>
  `;
}

function renderHiringCompanyShowcase() {
  const companies = [
    'Infosys', 'TCS', 'Accenture', 'Cognizant', 'Wipro',
    'HCL', 'Capgemini', 'IBM', 'Oracle', 'Deloitte'
  ];
  return `
    <section class="panel public-company-showcase">
      <div class="public-section-head">
        <div>
          <h2>Top Hiring Companies</h2>
          <p>Explore marquee employer brands while keeping the same company-careers backend feed and matching logic.</p>
        </div>
      </div>
      <div class="public-company-grid">
        ${companies.map((company) => `
          <article class="public-company-brand-card">
            <div class="public-company-badge soft">${companyInitials(company)}</div>
            <strong>${company}</strong>
            <span>Official careers</span>
          </article>
        `).join('')}
      </div>
    </section>
  `;
}

async function publicCompanyCareersView(detailId = null) {
  const [result, filterOptions, profileResult] = await Promise.all([
    api(`/public/company-jobs${buildQueryString({
      candidate_session_id: state.publicSessionId,
      company: state.publicCompanyFilters.company,
      category: state.publicCompanyFilters.category,
      location: state.publicCompanyFilters.location,
      experience: state.publicCompanyFilters.experience,
      work_mode: state.publicCompanyFilters.work_mode
    })}`),
    api('/public/company-jobs/filter-options'),
    state.token ? api('/profile') : Promise.resolve({ data: state.publicCandidateProfile || null })
  ]);
  const jobs = result.data;
  const visibleJobs = state.token ? jobs : jobs.slice(0, 12);
  const filters = filterOptions.data || {};
  const profile = profileResult.data || state.publicCandidateProfile || {};
  const selected = visibleJobs.find((item) => item.id === (detailId || state.selectedCompanyJobId)) || visibleJobs[0] || null;
  if (selected && (!state.selectedCompanyJobId || detailId)) {
    state.selectedCompanyJobId = selected.id;
  }
  const profileText = state.publicCandidateProfile ? 'Update My Career Profile' : 'Save My Career Profile';

  return `
    ${renderPublicPortalHero({
      eyebrow: 'Company Careers',
      title: 'Explore',
      accent: 'Company Careers',
      copy: 'Track curated company career portals and discover active openings with the same backend feed and public match behavior.',
      search: `
        <div class="public-home-search-grid public-portal-search-grid company-search-grid">
          <input class="field" id="public-company-search" placeholder="Search company" />
          <input class="field" placeholder="Search role" />
          <input class="field" placeholder="Industry" />
          <input class="field" placeholder="Location" />
          <button class="button primary" id="open-career-profile-btn" type="button">${profileText}</button>
        </div>
      `,
      chips: ['Official apply links', 'Career match panel', 'Curated company feed'],
      visualTitle: `${visibleJobs.length || 0} official openings`,
      visualCopy: 'Use your public career profile and matching flow without changing the crawler, API routes, or company data model.',
      stats: [
        { value: `${visibleJobs.length || 0}`, label: state.token ? 'Openings' : 'Public openings' },
        { value: `${filters.companies?.length || 0}`, label: 'Companies' },
        { value: state.publicCandidateProfile ? 'Profile On' : 'Profile Off', label: 'Match mode' }
      ]
    })}
    <div class="panel public-login-upgrade-panel compact">
      <div>
        <strong>Walk-in Drives</strong>
        <p>Walk-in drives are available for logged-in users only. Login to view latest private company walk-in drives.</p>
      </div>
      <button class="button primary" data-route="public-walkin-drives" type="button">Login to View Walk-in Drives</button>
    </div>
    ${!state.token && jobs.length > visibleJobs.length ? `
      <div class="panel public-login-upgrade-panel compact">
        <div>
          <strong>Showing limited company-career jobs.</strong>
          <p>Login to unlock full company careers, MJOrbit job matching, and external redirect searches.</p>
        </div>
        <button class="button primary" data-route="login" type="button">Login to View More Jobs</button>
      </div>
    ` : ''}
    ${state.publicCandidateProfile ? `
      <div class="panel profile-summary-card">
        <strong>Matching Jobs</strong>
        <p>Showing jobs ranked for ${state.publicCandidateProfile.name || 'your saved profile'} based on skills and resume text.</p>
      </div>
    ` : ''}
    ${renderHiringCompanyShowcase()}
    <div class="public-section-head public-section-shell">
      <div>
        <h2>Official Career Openings</h2>
        <p>Same company openings feed, redesigned into a cleaner portal layout.</p>
      </div>
    </div>
    <div class="public-portal-layout public-market-layout public-intelligence-layout public-company-layout">
      <aside class="market-filters panel public-filter-card">
        <div class="public-section-head compact">
          <div>
            <h2>Search Filters</h2>
            <p>These controls keep the current company filtering behavior.</p>
          </div>
        </div>
        <form id="public-company-filters-form" class="public-filter-grid">
          <label class="public-filter-field"><span>Company</span><input class="field" list="public-company-options" name="company" placeholder="Company" value="${state.publicCompanyFilters.company || ''}" /></label>
          <label class="public-filter-field"><span>Role / Category</span><input class="field" list="public-category-options" name="category" placeholder="Category" value="${state.publicCompanyFilters.category || ''}" /></label>
          <label class="public-filter-field"><span>Location</span><input class="field" list="public-location-options" name="location" placeholder="Location" value="${state.publicCompanyFilters.location || ''}" /></label>
          <label class="public-filter-field"><span>Experience</span><input class="field" list="public-experience-options" name="experience" placeholder="Experience" value="${state.publicCompanyFilters.experience || ''}" /></label>
          <label class="public-filter-field"><span>Work Mode</span><select class="field" name="work_mode">
            <option value="">Work Mode</option>
            <option value="Remote" ${state.publicCompanyFilters.work_mode === 'Remote' ? 'selected' : ''}>Remote</option>
            <option value="Hybrid" ${state.publicCompanyFilters.work_mode === 'Hybrid' ? 'selected' : ''}>Hybrid</option>
            <option value="Onsite" ${state.publicCompanyFilters.work_mode === 'Onsite' ? 'selected' : ''}>Onsite</option>
          </select></label>
          <button class="button primary wide" type="submit">Apply Filters</button>
        </form>
        <datalist id="public-company-options">${(filters.companies || []).map((item) => `<option value="${item}"></option>`).join('')}</datalist>
        <datalist id="public-category-options">${(filters.categories || []).map((item) => `<option value="${item}"></option>`).join('')}</datalist>
        <datalist id="public-location-options">${(filters.locations || []).map((item) => `<option value="${item}"></option>`).join('')}</datalist>
        <datalist id="public-experience-options">${(filters.experienceLevels || []).map((item) => `<option value="${item}"></option>`).join('')}</datalist>
      </aside>
      <section class="market-list public-card-list public-company-stream">
        ${visibleJobs.length ? visibleJobs.map((job) => `
          <article class="job-card public-portal-card public-company-card ${selected?.id === job.id ? 'active' : ''}" data-public-company-job="${job.id}">
            <div class="public-job-card-head">
              <div class="public-card-brand">
                <div class="public-company-badge">${companyInitials(job.company_name || job.job_title || 'CP')}</div>
                <div>
                  <h3>${job.job_title}</h3>
                  <p class="company-line">${job.company_name}</p>
                </div>
              </div>
              ${matchingBadge(job)}
            </div>
            <div class="public-meta-grid">
              <span>${job.experience_level || job.experience || 'Experience open'}</span>
              <span>${job.location || 'Location not specified'}</span>
              <span>${job.work_mode || 'Flexible'}</span>
              <span>${publicPortalTimeLabel(job.updated_at || job.created_at)}</span>
            </div>
            <div class="badge-row">
              <span class="source-badge">${job.career_category || 'Company Careers'}</span>
              <span class="remote-badge">${job.career_sub_category || 'General'}</span>
              <span class="job-status">Openings ${job.openings_count || job.openings || 'Live'}</span>
            </div>
            <div class="pill-row">${formatSkills(job.skills)}</div>
            ${typeof job.matchPercentage === 'number' ? `<p class="muted">Matched: ${job.matchedSkills?.join(', ') || 'None'} | Missing: ${job.missingSkills?.join(', ') || 'None'}</p>` : ''}
            <div class="card-actions public-card-actions">
              <button class="button secondary js-public-save" data-type="company" data-id="${job.id}" type="button">${state.publicSaved.company.includes(job.id) ? 'Saved' : 'Save Job'}</button>
              <a class="button light js-company-apply-link" data-id="${job.id}" href="${job.apply_url}" target="_blank" rel="noreferrer">Visit Career</a>
              <a class="button primary js-company-apply-link" data-id="${job.id}" href="${job.apply_url}" target="_blank" rel="noreferrer">Apply</a>
            </div>
          </article>
        `).join('') : '<div class="empty panel">No latest company career jobs found. Please check again later.</div>'}
      </section>
      <section class="market-preview panel public-detail-panel public-detail-drawer">
        ${selected ? `
          <div class="preview-company">${selected.company_name}</div>
          <h2>${selected.job_title}</h2>
          <p class="muted">${selected.career_category || 'Company Careers'} | ${selected.career_sub_category || 'General'} | ${selected.location || 'Location not specified'}</p>
          <p class="muted">${selected.experience_level || selected.experience || 'Experience open'} | ${selected.work_mode || 'Flexible'}</p>
          <div class="public-detail-summary">
            <div><strong>Experience</strong><span>${selected.experience_level || selected.experience || 'Experience open'}</span></div>
            <div><strong>Location</strong><span>${selected.location || 'Not specified'}</span></div>
            <div><strong>Openings</strong><span>${selected.openings_count || selected.openings || 'Live'}</span></div>
            <div><strong>Match</strong><span>${typeof selected.matchPercentage === 'number' ? `${selected.matchPercentage}%` : 'Profile optional'}</span></div>
          </div>
          <div class="pill-row">${formatSkills(selected.skills)}</div>
          ${typeof selected.matchPercentage === 'number' ? `
            <div class="preview-block">
              <h3>Profile Match</h3>
              <p>Match ${selected.matchPercentage}%</p>
              <p>Matched skills: ${selected.matchedSkills?.join(', ') || 'None'}</p>
              <p>Missing skills: ${selected.missingSkills?.join(', ') || 'None'}</p>
            </div>
          ` : ''}
          <div class="preview-block">
            <h3>Role Overview</h3>
            <p>${selected.job_description || 'No job description available.'}</p>
          </div>
          <div class="card-actions stack">
            <a class="button primary js-company-apply-link" data-id="${selected.id}" href="${selected.apply_url}" target="_blank" rel="noreferrer">Apply Now</a>
            <a class="button light js-company-apply-link" data-id="${selected.id}" href="${selected.apply_url}" target="_blank" rel="noreferrer">Visit Career</a>
            <button class="button success js-public-company-mark" data-id="${selected.id}" type="button">${state.publicCompanyApplied.includes(selected.id) ? 'Applied' : 'Mark as Applied'}</button>
          </div>
        ` : '<div class="empty">Select a company opening to preview details.</div>'}
      </section>
      ${renderJobIntelligencePanel(profile, selected, 'Company Career Match Panel')}
    </div>
  `;
}

async function publicFreelanceView(detailId = null) {
  const result = await api(`/public/freelance-projects?candidate_session_id=${encodeURIComponent(state.publicSessionId)}`);
  const projects = result.data;
  const selected = projects.find((item) => item.id === (detailId || state.selectedProjectId)) || projects[0] || null;
  if (selected && (!state.selectedProjectId || detailId)) {
    state.selectedProjectId = selected.id;
  }
  const profileText = state.publicFreelancerProfile ? 'Update Freelancer Profile' : 'Save Freelancer Profile';

  return `
    ${renderPublicPortalHero({
      eyebrow: 'Freelance Projects',
      title: 'Find',
      accent: 'Freelance Projects',
      copy: 'Discover remote projects from the current freelance feed with the same save and proposal actions wrapped in a premium public portal UI.',
      search: `
        <div class="public-home-search-grid public-portal-search-grid company-search-grid">
          <input class="field" id="public-freelance-search" placeholder="Search project / source" />
          <input class="field" placeholder="Platform" />
          <input class="field" placeholder="Skills" />
          <input class="field" placeholder="Budget" />
          <button class="button primary" id="open-freelancer-profile-btn" type="button">${profileText}</button>
        </div>
      `,
      chips: ['Remote projects', 'Proposal-ready', 'Verified source styling'],
      visualTitle: `${projects.length || 0} freelance leads`,
      visualCopy: 'Platforms, budgets, and proposal actions stay identical to the current candidate flow.',
      stats: [
        { value: `${projects.length || 0}`, label: 'Projects' },
        { value: `${projects.filter((item) => item.source_type).length}`, label: 'Source tagged' },
        { value: state.publicFreelancerProfile ? 'Profile On' : 'Profile Off', label: 'Proposal mode' }
      ]
    })}
    <div class="public-portal-layout public-market-layout public-freelance-layout">
      <aside class="market-filters panel public-filter-card">
        <div class="public-section-head compact">
          <div>
            <h2>Project Filters</h2>
            <p>These controls are visual-only and preserve the current freelance page behavior.</p>
          </div>
        </div>
        <div class="public-filter-grid">
          <label class="public-filter-field"><span>Platform</span><input class="field" placeholder="Telegram / Upwork / Fiverr" disabled /></label>
          <label class="public-filter-field"><span>Budget</span><input class="field" placeholder="Budget" disabled /></label>
          <label class="public-filter-field"><span>Skills</span><input class="field" placeholder="Skills" disabled /></label>
          <label class="public-filter-field"><span>Experience</span><input class="field" placeholder="Experience" disabled /></label>
          <label class="public-filter-field"><span>Category</span><input class="field" placeholder="Category" disabled /></label>
          <label class="public-filter-field"><span>Country</span><input class="field" placeholder="Country" disabled /></label>
          <label class="public-filter-field"><span>Duration</span><input class="field" placeholder="Duration" disabled /></label>
        </div>
      </aside>
      <section class="market-list public-card-list public-project-stream">
        ${projects.length ? projects.map((project) => `
          <article class="project-card public-portal-card public-project-card ${selected?.id === project.id ? 'active' : ''}" data-public-project="${project.id}">
            <div class="project-card-top">
              <div class="public-card-brand">
                <div class="public-company-badge">${companyInitials(project.source_name || project.source_type || 'FP')}</div>
                <div>
                  <h3>${project.project_title}</h3>
                  <p class="company-line">${project.source_name || capitalizeStatus(project.source_type || 'manual')}</p>
                </div>
              </div>
              <div class="budget-badge">${freelanceBudgetLabel(project)}</div>
            </div>
            <div class="badge-row">
              <span class="source-badge">${capitalizeStatus(project.source_type || 'manual')}</span>
              <span class="remote-badge">${project.platform_name || project.source_name || 'Remote'}</span>
              <span class="job-status">Verified</span>
              ${matchingBadge(project)}
            </div>
            <div class="public-meta-grid">
              <span>${project.duration || 'Flexible duration'}</span>
              <span>${project.country || 'Global'}</span>
              <span>${project.experience || 'Experience open'}</span>
              <span>${publicPortalTimeLabel(project.posted_date || project.updated_at || project.created_at)}</span>
            </div>
            <p>${previewSnippet(project.description, 'No project details available.')}</p>
            <div class="pill-row">${formatSkills(project.skills)}</div>
            <div class="card-actions public-card-actions">
              <button class="button secondary js-public-project-open" data-id="${project.id}" type="button">View Details</button>
              <button class="button light js-public-save" data-type="freelance" data-id="${project.id}" type="button">${state.publicSaved.freelance.includes(project.id) ? 'Saved' : 'Save'}</button>
              ${project.original_message_url ? `<a class="button primary" href="${project.original_message_url}" target="_blank" rel="noreferrer">Open Telegram Source</a>` : (project.contact_link ? `<a class="button primary" href="${project.contact_link}" target="_blank" rel="noreferrer">Open Telegram Source</a>` : `<button class="button primary js-public-proposal" data-id="${project.id}" type="button">Open Telegram Source</button>`)}
            </div>
          </article>
        `).join('') : '<div class="empty panel">No freelance projects are available right now.</div>'}
      </section>
      <section class="market-preview panel public-detail-panel public-detail-drawer">
        ${selected ? `
          <div class="preview-company">${selected.source_name || 'Freelance Source'}</div>
          <h2>${selected.project_title}</h2>
          <p class="muted">${selected.work_mode || 'Remote'} | ${selected.duration || 'Flexible duration'} | ${formatDate(selected.posted_date)}</p>
          <div class="public-detail-summary">
            <div><strong>Budget</strong><span>${freelanceBudgetLabel(selected)}</span></div>
            <div><strong>Source Channel</strong><span>${selected.source_name || selected.platform_name || capitalizeStatus(selected.source_type || 'manual')}</span></div>
            <div><strong>Country</strong><span>${selected.country || 'Global'}</span></div>
            <div><strong>Updated</strong><span>${publicPortalTimeLabel(selected.posted_date || selected.updated_at || selected.created_at)}</span></div>
          </div>
          <div class="badge-row preview-badges">
            <span class="remote-badge">Remote Projects</span>
            <span class="source-badge">Source: ${capitalizeStatus(selected.source_type || 'manual')}</span>
            <span class="job-status">Verified</span>
            ${matchingBadge(selected)}
          </div>
          <div class="pill-row">${formatSkills(selected.skills)}</div>
          ${typeof selected.matchPercentage === 'number' ? `
            <div class="preview-block">
              <h3>Profile Match</h3>
              <p>Matched skills: ${selected.matchedSkills?.join(', ') || 'None'}</p>
              <p>Missing skills: ${selected.missingSkills?.join(', ') || 'None'}</p>
            </div>
          ` : ''}
          <div class="preview-block">
            <h3>Project Details</h3>
            <p>${selected.description}</p>
          </div>
          <div class="card-actions stack public-detail-actions">
            <button class="button secondary js-public-project-open" data-id="${selected.id}" type="button">View Details</button>
            <button class="button success js-public-proposal" data-id="${selected.id}" type="button">Submit Proposal</button>
            ${selected.original_message_url ? `<a class="button primary" href="${selected.original_message_url}" target="_blank" rel="noreferrer">Open Telegram Source</a>` : (selected.contact_link ? `<a class="button primary" href="${selected.contact_link}" target="_blank" rel="noreferrer">Open Telegram Source</a>` : '')}
          </div>
        ` : '<div class="empty">Select a freelance project to preview details.</div>'}
      </section>
    </div>
  `;
}

function copyButton(label, value, id) {
  return `<button class="button secondary js-copy" data-copy="${encodeURIComponent(value || '')}" id="${id}" type="button">${label}</button>`;
}

function optimizerCircleScore(value) {
  const score = Math.max(0, Math.min(Number(value) || 0, 100));
  return `
    <div class="optimizer-circle-score" style="--score:${score}">
      <div class="optimizer-circle-inner">
        <strong>${score}%</strong>
        <span>ATS Score</span>
      </div>
    </div>
  `;
}

function renderPublicOptimizerReport(report) {
  if (!report) {
    return `
      <div class="public-saas-empty">
        <strong>No report yet</strong>
        <p>Run the career optimizer to see ATS score, match breakdown, resume improvement ideas, and copy-ready profile updates.</p>
      </div>
    `;
  }

  const tabs = [
    ['match-analysis', 'Score'],
    ['jd-preview', 'Job X-Ray'],
    ['resume-preview', 'Resume'],
    ['improvement-suggestions', 'Optimized Resume'],
    ['linkedin-update', 'LinkedIn Update'],
    ['naukri-update', 'Naukri Update']
  ];

  const tabContent = (() => {
    switch (state.optimizerTab) {
      case 'jd-preview':
        return `
          <div class="public-saas-report-card">
            <div class="panel-head">
              <h3>Job X-Ray</h3>
              <span class="status">${report.keywordCoverage.coverage}% coverage</span>
            </div>
            <div class="optimizer-tab-layout">
              <section class="optimizer-subpanel">
                <div class="optimizer-preview-scroll">${report.highlightJdHtml || '<div class="empty">JD text not available.</div>'}</div>
              </section>
              <section class="optimizer-subpanel">
                <strong>Matched Keywords</strong>
                ${formatOptimizerList(report.matchedKeywords, 'No JD keywords matched yet.', 'success')}
                <div class="optimizer-divider"></div>
                <strong>Missing Keywords</strong>
                ${formatOptimizerList(report.missingKeywords.slice(0, 14), 'No high-priority keywords missing.', 'warning')}
              </section>
            </div>
          </div>
        `;
      case 'resume-preview':
        return `
          <div class="public-saas-report-card">
            <div class="panel-head">
              <h3>Resume Review</h3>
              <span class="status">${report.matchedSkills.length} skills matched</span>
            </div>
            <div class="optimizer-tab-layout">
              <section class="optimizer-subpanel">
                <div class="optimizer-preview-scroll">${report.highlightResumeHtml || '<div class="empty">Resume text not available.</div>'}</div>
              </section>
              <section class="optimizer-subpanel">
                <strong>Missing Skills</strong>
                ${formatOptimizerList(report.missingSkills, 'No critical missing skills found.', 'warning')}
              </section>
            </div>
          </div>
        `;
      case 'improvement-suggestions':
        return `
          <div class="public-saas-report-card">
            <div class="panel-head">
              <h3>Optimized Resume</h3>
              <span class="status">${report.improvementPlan.length} actions</span>
            </div>
            <div class="optimizer-steps-grid">
              ${report.improvementPlan.map((step, index) => `
                <article class="optimizer-step-card">
                  <span class="optimizer-step-number">Step ${index + 1}</span>
                  <h3>${escapeHtml(step.title)}</h3>
                  <p>${escapeHtml(step.detail)}</p>
                </article>
              `).join('')}
            </div>
          </div>
        `;
      case 'linkedin-update':
        return `
          <div class="public-saas-report-card">
            <div class="panel-head">
              <h3>LinkedIn Update</h3>
              <span class="status">Copy ready</span>
            </div>
            <div class="optimizer-multiline-card">
              <p>${formatOptimizerMultiline(report.linkedinCopy)}</p>
            </div>
          </div>
        `;
      case 'naukri-update':
        return `
          <div class="public-saas-report-card">
            <div class="panel-head">
              <h3>Naukri Update</h3>
              <span class="status">Copy ready</span>
            </div>
            <div class="optimizer-multiline-card">
              <p>${formatOptimizerMultiline(report.naukriCopy)}</p>
            </div>
          </div>
        `;
      case 'match-analysis':
      default:
        return `
          <div class="public-saas-grid public-optimizer-summary-grid">
            <article class="public-saas-report-card score-card">
              <div class="panel-head">
                <h3>Overall Score</h3>
                <span class="optimizer-status ${report.selectionStatus.toLowerCase().replace(/\s+/g, '-')}">${escapeHtml(report.selectionStatus)}</span>
              </div>
              <div class="public-optimizer-score-shell">
                ${optimizerCircleScore(report.overallMatch)}
                <p>${escapeHtml(report.finalRecommendation)}</p>
              </div>
            </article>
            <article class="public-saas-report-card">
              <div class="panel-head">
                <h3>Match Breakdown</h3>
                <span class="status">${report.roleMatch || 'Target Role'}</span>
              </div>
              <div class="public-optimizer-kpi-grid">
                ${optimizerProgressCard('JD Match Score', report.overallMatch, report.finalRecommendation, 'success')}
                ${optimizerProgressCard('Skills Match', report.skillCoverage, `${report.matchedSkills.length} matched skills`, 'success')}
                ${optimizerProgressCard('Experience Match', report.experienceMatch.score, report.experienceMatch.label, 'info')}
                ${optimizerProgressCard('Responsibilities Match', report.responsibilityCoverage.coverage, `${report.responsibilityCoverage.matched}/${report.responsibilityCoverage.total || 0} aligned`, 'warning')}
              </div>
            </article>
          </div>
          <div class="public-saas-grid public-optimizer-detail-grid">
            <article class="public-saas-report-card">
              <h3>Missing Skills</h3>
              ${formatOptimizerList(report.missingSkills, 'No critical missing skills found.', 'warning')}
            </article>
            <article class="public-saas-report-card">
              <h3>Experience & Responsibilities</h3>
              <div class="public-saas-mini-list">
                <div><strong>Experience Match</strong><span>${escapeHtml(report.experienceMatch.label)}</span></div>
                <div><strong>Required Years</strong><span>${report.requiredYears || 'Not specified'}</span></div>
                <div><strong>Resume Years</strong><span>${report.resumeYears || 'Not detected'}</span></div>
                <div><strong>Responsibilities Match</strong><span>${report.responsibilityCoverage.coverage}%</span></div>
              </div>
            </article>
          </div>
        `;
    }
  })();

  return `
    <div class="public-optimizer-report">
      <div class="optimizer-tabs public-saas-tabs">
        ${tabs.map(([key, label]) => `<button class="optimizer-tab ${state.optimizerTab === key ? 'active' : ''}" data-optimizer-tab="${key}" type="button">${label}</button>`).join('')}
      </div>
      ${tabContent}
      <div class="public-saas-report-card public-optimizer-action-card">
        <div class="panel-head">
          <h3>Action Center</h3>
          <span class="status">Copy or download</span>
        </div>
        <div class="public-saas-action-grid">
          ${copyButton('Copy LinkedIn Text', report.linkedinCopy, 'copy-linkedin-report')}
          ${copyButton('Copy Naukri Text', report.naukriCopy, 'copy-naukri-report')}
          ${copyButton('Copy Optimized Resume', report.reportText, 'copy-optimized-resume')}
          <button class="button secondary js-optimizer-download-suggestions" data-report="${encodeURIComponent(report.reportText)}" type="button">Download Optimized Resume</button>
          <button class="button secondary js-public-optimizer-download-report" data-report="${encodeURIComponent(report.reportText)}" type="button">Download Match Report</button>
          <button class="button primary js-optimizer-print" type="button">Download Optimized Resume PDF</button>
        </div>
      </div>
    </div>
  `;
}

function renderEmailToneChips() {
  const tones = ['Natural', 'Curious', 'Confident', 'Friendly', 'Professional', 'Cooperative'];
  const active = state.publicEmailTone || 'Professional';
  return `
    <div class="public-tone-chip-row">
      ${tones.map((tone) => `
        <button class="public-tone-chip ${active === tone ? 'active' : ''}" data-public-tone="${tone}" type="button">${tone}</button>
      `).join('')}
    </div>
  `;
}

async function publicCareerOptimizerView() {
  const report = buildOptimizerReport(state.latestOptimizerResult);
  return `
    <div class="public-saas-page">
      ${renderPublicPortalHero({
        eyebrow: 'Career Optimizer',
        title: 'Career',
        accent: 'Optimizer',
        copy: 'Upload your resume and JD to generate ATS score, LinkedIn updates, Naukri updates, and an optimized resume.',
        search: `
          <div class="public-home-search-grid public-portal-search-grid company-search-grid">
            <input class="field" id="public-optimizer-header-resume" placeholder="Resume Upload / Paste Resume" />
            <input class="field" id="public-optimizer-header-jd" placeholder="Job Description" />
            <input class="field" id="public-optimizer-header-linkedin" placeholder="LinkedIn Profile" />
            <input class="field" id="public-optimizer-header-naukri" placeholder="Naukri Profile" />
            <button class="button primary" id="public-optimizer-header-run" type="button">Run Career Optimizer</button>
          </div>
        `,
        visualTitle: report ? `${report.overallMatch}% ATS score` : 'ATS score ready',
        visualCopy: 'Use the same optimizer flow below with a cleaner header that matches the Freelance Projects page.',
        stats: [
          { value: report ? `${report.overallMatch}%` : 'Pending', label: 'ATS Score' },
          { value: report ? `${report.improvementPlan.length}` : 'Ready', label: 'Optimized Resume' },
          { value: report ? `${report.missingSkills.length}` : 'Live', label: 'Profile Suggestions' }
        ]
      })}
      <div class="public-saas-step-grid">
        <article class="panel public-saas-step-card"><span>1</span><strong>Resume Upload</strong><p>Paste your current resume text for ATS review.</p></article>
        <article class="panel public-saas-step-card"><span>2</span><strong>Job Description</strong><p>Add the target JD to compare skills, keywords, and responsibilities.</p></article>
        <article class="panel public-saas-step-card"><span>3</span><strong>Profile Inputs</strong><p>Include LinkedIn and Naukri details for stronger profile suggestions.</p></article>
      </div>
      <div class="public-saas-two-col public-optimizer-layout">
        <form id="public-optimizer-form" class="panel public-saas-form-card">
          <div class="panel-head">
            <h2>Optimizer Inputs</h2>
            <span class="status">3 steps</span>
          </div>
          <div class="public-saas-form-grid">
            <label class="public-saas-field full"><span>Upload Resume / Paste Resume Text</span><textarea class="textarea" name="resume_text" placeholder="Paste resume text or upload-ready content"></textarea></label>
            <label class="public-saas-field full"><span>Paste Job Description</span><textarea class="textarea" name="jd_text" placeholder="Paste the target JD here"></textarea></label>
            <label class="public-saas-field"><span>Paste LinkedIn details</span><textarea class="textarea compact" name="linkedin_text" placeholder="LinkedIn headline, summary, skills, and achievements"></textarea></label>
            <label class="public-saas-field"><span>Paste Naukri details</span><textarea class="textarea compact" name="naukri_text" placeholder="Naukri profile summary, skills, and target role"></textarea></label>
          </div>
          <div class="public-saas-form-actions">
            <button class="button primary" type="submit">Run Career Optimizer</button>
          </div>
        </form>
        <section class="panel public-saas-result-shell">
          <div class="panel-head">
            <h2>Optimizer Results</h2>
            <span class="status">${report ? `${report.overallMatch}% ready` : 'Waiting'}</span>
          </div>
          ${renderPublicOptimizerReport(report)}
        </section>
      </div>
    </div>
  `;
}

async function publicEmailAssistantView() {
  const preview = state.publicEmailResult || buildEmailPreview({});
  return `
    <div class="public-saas-page">
      ${renderPublicPortalHero({
        eyebrow: 'Email Assistant',
        title: 'Email',
        accent: 'Assistant',
        copy: 'Generate recruiter outreach emails, follow-ups, and application messages in one place.',
        search: `
          <div class="public-home-search-grid public-portal-search-grid company-search-grid">
            <input class="field" id="public-email-header-topic" placeholder="Email Topic" />
            <input class="field" id="public-email-header-role" placeholder="Target Role" />
            <input class="field" id="public-email-header-recruiter" placeholder="Recruiter Email" />
            <input class="field" id="public-email-header-tone" placeholder="Writing Tone" />
            <button class="button primary" id="public-email-header-generate" type="button">Generate Email</button>
          </div>
        `,
        visualTitle: preview.subject || 'Recruiter outreach',
        visualCopy: 'Use the same public email assistant flow below with a header style aligned to the current Freelance Projects page.',
        stats: [
          { value: preview.body ? 'Ready' : 'Draft', label: 'Draft Emails' },
          { value: 'Yes', label: 'Copy Ready' },
          { value: preview.recruiterEmail || 'Live', label: 'Recruiter Outreach' }
        ]
      })}
      <div class="public-saas-two-col public-email-layout">
        <section class="panel public-saas-form-card">
          <div class="panel-head">
            <h2>Draft Inputs</h2>
            <span class="status">Live preview</span>
          </div>
          <form id="public-email-form" class="public-saas-form-grid">
            <label class="public-saas-field"><span>Email Topic</span><input class="field public-email-input" name="email_topic" placeholder="Application, follow-up, referral, intro" /></label>
            <label class="public-saas-field"><span>Candidate Name</span><input class="field public-email-input" name="candidate_name" placeholder="Candidate Name" /></label>
            <label class="public-saas-field"><span>Candidate Email</span><input class="field public-email-input" name="candidate_email" placeholder="Candidate Email" /></label>
            <label class="public-saas-field"><span>Recruiter Email</span><input class="field public-email-input" name="recruiter_email" placeholder="Recruiter Email" /></label>
            <label class="public-saas-field"><span>Target Role</span><input class="field public-email-input" name="current_role" placeholder="Target Role" /></label>
            <label class="public-saas-field"><span>Target Company</span><input class="field public-email-input" name="target_company" placeholder="Target Company" /></label>
            <label class="public-saas-field"><span>Experience</span><input class="field public-email-input" name="experience" placeholder="Experience" /></label>
            <label class="public-saas-field"><span>Phone</span><input class="field public-email-input" name="phone" placeholder="Phone" /></label>
            <label class="public-saas-field full"><span>JD / Details</span><textarea class="textarea public-email-input" name="jd_text" placeholder="Paste JD, recruiter ask, or important context"></textarea></label>
            <label class="public-saas-field full"><span>Resume / Profile Summary</span><textarea class="textarea public-email-input" name="profile_summary" placeholder="Paste resume summary, LinkedIn notes, or Naukri profile details"></textarea></label>
            <label class="public-saas-field full"><span>Writing Tone</span>${renderEmailToneChips()}<input type="hidden" name="tone" value="${escapeHtml(state.publicEmailTone || 'Professional')}" /></label>
          </form>
        </section>
        <section class="panel public-saas-result-shell">
          <div class="panel-head">
            <h2>Email Preview</h2>
            <span class="${getStatusClass(preview.status)}">${preview.status}</span>
          </div>
          <div class="public-email-preview-card">
            <div class="preview-meta"><strong>To</strong><span>${preview.recruiterEmail}</span></div>
            <div class="preview-meta"><strong>Subject</strong><span>${preview.subject}</span></div>
            <div class="public-email-body-card">
              <strong>Body</strong>
              <pre class="email-body">${preview.body}</pre>
            </div>
            <div class="public-email-actions">
              <button class="button primary" id="public-email-draft" data-send="false" type="button">Generate Email</button>
              ${copyButton('Copy Email', preview.body, 'copy-public-email')}
              <button class="button secondary" id="public-email-download" type="button">Download Email</button>
              <button class="button light" id="public-email-reset" type="button">Reset</button>
            </div>
          </div>
        </section>
      </div>
    </div>
  `;
}

async function dashboardViewModern() {
  const [dashboard, applications, proposals, candidateProfiles, freelancerProfiles, profileResult, recruiterJobsResult, companyJobsResult, smartJobMatchResult, walkinResult] = await Promise.all([
    api('/dashboard'),
    api('/admin/applications'),
    api('/admin/freelance-proposals'),
    api('/admin/candidate-career-profiles'),
    api('/admin/freelancer-profiles'),
    api('/profile'),
    api('/recruiter-jobs'),
    api('/company-jobs'),
    api('/user/smart-job-match'),
    api(`/user/walkin-drives${buildQueryString({ filter: state.walkinDashboardFilter })}`)
  ]);
  const profile = profileResult.data || state.user || {};
  const recruiterJobs = recruiterJobsResult.data || [];
  const companyJobs = companyJobsResult.data || [];
  const walkinDrives = walkinResult.data || [];
  const recommendedJobs = [...recruiterJobs, ...companyJobs].slice(0, 4);
  const smartMatches = smartJobMatchResult.data || [];
  const isProfileReadyForMatching = smartJobMatchResult.profile_complete && isMatchingProfileComplete(profile);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 18 ? 'Good Afternoon' : 'Good Evening';
  const profileCompletion = buildProfileCompletion(profile);
  const latestReport = state.latestOptimizerResult ? buildOptimizerReport(state.latestOptimizerResult) : null;
  const interviewCalls = applications.data.filter((item) => String(item.status || '').toLowerCase().includes('interview')).length;
  const atsScore = latestReport?.overallMatch || Math.max(profileCompletion, 65);

  return `
    <section class="panel dashboard-welcome-card">
      <div class="dashboard-welcome-copy">
        <span class="compact-page-header-eyebrow">Dashboard</span>
        <h1>${greeting}${state.user?.name ? `, ${escapeHtml(state.user.name)}` : ''} <span aria-hidden="true">👋</span></h1>
        <p>Welcome back to MJOrbit. Complete your profile to improve job fit, email quality, and career optimizer results.</p>
        <div class="card-actions">
          <button class="button primary" data-route="profile" type="button">Update Profile</button>
          <button class="button secondary" data-route="profile-optimizer" type="button">Upload Resume</button>
          <a class="button light" href="/public">Open Public Page</a>
        </div>
      </div>
      <div class="dashboard-progress-card">
        <div>
          <strong>Profile Completion</strong>
          <p>${profileCompletion}% complete</p>
        </div>
        ${buildScoreRing(profileCompletion, 'Profile')}
      </div>
    </section>
    <div class="dashboard-reference-stats">
      ${[
        ['Applied Jobs', dashboard.counts.myApplications || applications.data.length, 'Applications submitted'],
        ['Saved Jobs', dashboard.counts.savedJobs || 0, 'Saved opportunities'],
        ['Interview Calls', interviewCalls, 'Interview stage updates'],
        ['ATS Score', `${atsScore}%`, 'Latest optimizer score']
      ].map(([title, value, caption]) => `
        <article class="dashboard-stat-card">
          <span>${title}</span>
          <strong>${value}</strong>
          <small>${caption}</small>
        </article>
      `).join('')}
    </div>
    <section class="panel dashboard-recommendations-panel">
      <div class="panel-head">
        <h2>Recommended Jobs</h2>
        <button class="text-link" data-route="recruiter-jobs" type="button">View all</button>
      </div>
      <div class="dashboard-recommendation-grid">
        ${recommendedJobs.length ? recommendedJobs.map((job, index) => {
          const title = job.job_title || job.title || 'Open role';
          const company = job.company_name || 'MJOrbit';
          const salary = job.salary || job.budget || job.experience || 'Competitive package';
          const location = job.location || 'Remote / Flexible';
          const route = job.job_title ? 'company-jobs' : 'recruiter-jobs';
          const match = Math.max(68, 92 - (index * 4));
          return `
            <article class="dashboard-recommendation-card">
              <div class="job-card-top">
                <div class="dashboard-job-brand">
                  ${logoAvatar(company, index % 2 === 0 ? 'indigo' : 'violet')}
                  <div>
                    <h3>${escapeHtml(title)}</h3>
                    <p class="company-line">${escapeHtml(company)}</p>
                  </div>
                </div>
                <span class="status">${match}% Match</span>
              </div>
              <p class="muted">${escapeHtml(salary)} • ${escapeHtml(location)}</p>
              <div class="card-actions">
                <button class="button primary" data-route="${route}" type="button">Apply Now</button>
              </div>
            </article>
          `;
        }).join('') : emptyState('No recommendations yet', 'New jobs will appear here after the next sync and as your profile becomes more complete.')}
      </div>
    </section>
    <section class="panel matching-jobs-panel">
      <div class="panel-head">
        <div>
          <h2>Smart Job Match</h2>
          <p>View external matching jobs based on your profile.</p>
        </div>
        <span class="status">${isProfileReadyForMatching ? `${smartMatches.length} live` : 'Profile update needed'}</span>
      </div>
      <div class="matching-jobs-empty">
        <div>
          <strong>${isProfileReadyForMatching ? 'External sources are ready.' : 'Complete your job profile to get accurate job matches.'}</strong>
          <p>${isProfileReadyForMatching ? 'Open the separate Smart Job Match page to view LinkedIn, Indeed, Naukri, and Foundit redirect matches.' : 'Save your preferred role, skills, experience, location, and work mode to unlock accurate external source matching.'}</p>
        </div>
        <button class="button primary" data-route="${isProfileReadyForMatching ? 'smart-job-match' : 'profile'}" type="button">${isProfileReadyForMatching ? 'Open Smart Job Match' : 'Complete Profile'}</button>
      </div>
    </section>
    <section class="panel matching-jobs-panel">
      <div class="panel-head">
        <div>
          <h2>Walk-in Drives</h2>
          <p>View latest private company walk-in drives.</p>
        </div>
        <button class="button primary" data-route="walkin-drives" type="button">View Walk-in Drives</button>
      </div>
      <div class="pill-row matching-jobs-tabs">
        ${[
          ['today', 'Today'],
          ['tomorrow', 'Tomorrow'],
          ['this-week', 'This Week'],
          ['near-me', 'Near Me'],
          ['freshers', 'Freshers'],
          ['experienced', 'Experienced']
        ].map(([key, label]) => `<button class="activity-tab js-walkin-filter ${state.walkinDashboardFilter === key ? 'active' : ''}" data-filter="${key}" type="button">${label}</button>`).join('')}
      </div>
      ${walkinDrives.length ? `
        <div class="matching-jobs-grid">
          ${walkinDrives.slice(0, 4).map((drive) => `
            <article class="matching-job-card">
              <div class="matching-job-head">
                <div>
                  <h3>${escapeHtml(drive.company_name || 'Company')}</h3>
                  <p>${escapeHtml(drive.role_title || 'Walk-in Drive')}</p>
                </div>
                <span class="status ${walkinStatusTone(drive.status)}">${escapeHtml(drive.status || 'approved')}</span>
              </div>
              <p class="muted">${escapeHtml(walkinSummaryMeta(drive))}</p>
              <p class="matching-keyword">Source: ${escapeHtml(drive.source_name || drive.source_type || 'MJOrbit')}</p>
              <div class="card-actions">
                <button class="button primary js-open-walkin-details" data-id="${drive.id}" type="button">View Details</button>
                <a class="button light" href="${escapeHtml(drive.official_source_url || '#')}" target="_blank" rel="noreferrer">Open Official Source</a>
              </div>
            </article>
          `).join('')}
        </div>
      ` : emptyState('No walk-in drives available right now. Please check again later.', 'Approved walk-in drives will appear here after admin verification.')}
    </section>
    <div class="dashboard-reference-grid">
      <section class="panel">
        <div class="panel-head">
          <h2>Quick Access</h2>
          <span class="status">Workspace</span>
        </div>
        <div class="dashboard-shortcut-grid">
          ${[
            ['recruiter-jobs', 'Find Jobs', dashboard.counts.recruiterJobs || recruiterJobs.length],
            ['smart-job-match', 'Smart Job Match', smartMatches.length],
            ['walkin-drives', 'Walk-in Drives', dashboard.counts.walkinDrives || walkinDrives.length],
            ['company-jobs', 'Company Careers', dashboard.counts.companyJobs || companyJobs.length],
            ['freelance-projects', 'Freelance Projects', dashboard.counts.freelanceProjects || 0],
            ['profile-optimizer', 'Career Optimizer', candidateProfiles.data.length + freelancerProfiles.data.length],
            ['recruiter-email', 'Email Assistant', dashboard.counts.savedJobs || 0],
            ['my-activity', 'My Activity', applications.data.length]
          ].map(([route, label, count]) => `
            <button class="metric-card metric-card-inline" data-route="${route}" type="button">
              <div class="metric-icon">${privateRoutes[route].icon}</div>
              <div class="metric-copy"><strong>${label}</strong><span>Open page</span></div>
              <div class="metric-foot"><em>${count}</em><span>Live</span></div>
            </button>
          `).join('')}
        </div>
      </section>
      <section class="panel dashboard-activity-panel">
        <div class="panel-head">
          <h2>Recent Activity</h2>
          <button class="text-link" data-route="my-activity" type="button">Open activity</button>
        </div>
        <div class="history-stack">
          ${[
            ...applications.data.slice(0, 3).map((item) => ({ title: item.full_name || 'Candidate', note: `Applied to ${item.recruiter_job_title || 'job'}`, time: formatRelativeTime(item.created_at) })),
            ...proposals.data.slice(0, 2).map((item) => ({ title: item.name || 'Freelancer', note: `Submitted proposal for ${item.project_title || 'project'}`, time: formatRelativeTime(item.created_at) }))
          ].map((item) => `
            <div class="history-row stacked timeline-row">
              <strong>${escapeHtml(item.title)}</strong>
              <span>${escapeHtml(item.note)}</span>
              <small>${escapeHtml(item.time)}</small>
            </div>
          `).join('') || '<div class="empty">No activity timeline yet.</div>'}
        </div>
      </section>
    </div>
  `;
}

async function recruiterJobsView() {
  const result = await api('/recruiter-jobs');
  const jobs = (result.data || []).filter((job) => {
    const q = normalizeOptimizerText(state.privateJobFilters.q);
    const location = normalizeOptimizerText(state.privateJobFilters.location);
    const jobType = normalizeOptimizerText(state.privateJobFilters.job_type);
    const haystack = normalizeOptimizerText([job.title, job.company_name, job.skills, job.location].join(' '));
    return (!q || haystack.includes(q))
      && (!location || normalizeOptimizerText(job.location).includes(location))
      && (!jobType || normalizeOptimizerText(job.job_type).includes(jobType));
  });
  const selected = jobs.find((item) => item.id === state.selectedRecruiterJobId) || jobs[0] || null;
  if (selected && !state.selectedRecruiterJobId) state.selectedRecruiterJobId = selected.id;

  return `
    ${compactPageHeader({
      eyebrow: 'Jobs',
      title: 'Find Jobs',
      copy: 'Search live openings, compare role fit, and keep the same apply and save flow.',
      className: 'reference-page-header',
      aside: `
        <form id="private-jobs-filters-form" class="reference-search-grid jobs-search-grid">
          <label class="reference-field"><span>Search</span><input class="field" name="q" placeholder="Search by job title, keyword or company" value="${escapeHtml(state.privateJobFilters.q)}" /></label>
          <label class="reference-field"><span>Location</span><input class="field" name="location" placeholder="Location" value="${escapeHtml(state.privateJobFilters.location)}" /></label>
          <label class="reference-field"><span>Job Type</span><input class="field" name="job_type" placeholder="Job Type" value="${escapeHtml(state.privateJobFilters.job_type)}" /></label>
          <button class="button primary" type="submit">Search</button>
        </form>
      `
    })}
    <div class="market-layout private-market-layout jobs-reference-layout">
      <section class="market-list jobs-reference-list panel">
        <div class="panel-head">
          <h2>${formatCompactNumber(jobs.length)} Jobs</h2>
          <span class="status">Sort by Relevance</span>
        </div>
        ${jobs.map((job) => `
          <article class="job-card ${selected?.id === job.id ? 'active' : ''}" data-private-recruiter-job="${job.id}">
            <div class="job-card-top">
              <div class="dashboard-job-brand">
                ${logoAvatar(job.company_name || job.title)}
                <div><h3>${escapeHtml(job.title)}</h3><p class="company-line">${escapeHtml(job.company_name || 'Company')}</p></div>
              </div>
              <span class="job-status">${escapeHtml(job.job_type || 'Full Time')}</span>
            </div>
            <p class="muted">${escapeHtml(job.salary || 'Salary not shared')} • ${escapeHtml(job.location || 'Location flexible')} • ${escapeHtml(job.experience || 'Experience open')}</p>
            <div class="pill-row">${formatSkills(job.skills)}</div>
            <div class="reference-job-actions">
              <span class="match-copy">${Math.max(72, 94 - (jobs.indexOf(job) * 3))}% Match</span>
              <div class="card-actions">
                <button class="button secondary js-private-save" data-type="recruiter" data-id="${job.id}" type="button">Save</button>
                <button class="button primary js-private-apply" data-job-id="${job.id}" type="button">Apply</button>
              </div>
            </div>
          </article>
        `).join('')}
      </section>
      <section class="market-preview panel reference-detail-panel">
        ${selected ? `
          <div class="preview-company">${escapeHtml(selected.company_name || 'Featured Role')}</div>
          <h2>${escapeHtml(selected.title)}</h2>
          <div class="detail-meta-grid">
            <div><strong>Salary</strong><span>${escapeHtml(selected.salary || 'Not shared')}</span></div>
            <div><strong>Location</strong><span>${escapeHtml(selected.location || 'Flexible')}</span></div>
            <div><strong>Experience</strong><span>${escapeHtml(selected.experience || 'Open')}</span></div>
            <div><strong>Company</strong><span>${escapeHtml(selected.company_name || 'Company')}</span></div>
          </div>
          <p>${escapeHtml(selected.description || 'No description yet.')}</p>
          <div class="pill-row">${formatSkills(selected.skills)}</div>
          <div class="card-actions">
            <button class="button secondary js-private-save" data-type="recruiter" data-id="${selected.id}" type="button">Save Job</button>
            <button class="button primary js-private-apply" data-job-id="${selected.id}" type="button">Apply Now</button>
          </div>
        ` : '<div class="empty">Select a job.</div>'}
      </section>
    </div>
  `;
}

function walkinDriveDetailsModal(drive = {}) {
  return `
    <div class="form-stack walkin-detail-stack">
      <div class="history-row stacked"><strong>Company Name</strong><span>${escapeHtml(drive.company_name || '-')}</span></div>
      <div class="history-row stacked"><strong>Role</strong><span>${escapeHtml(drive.role_title || '-')}</span></div>
      <div class="history-row stacked"><strong>Experience</strong><span>${escapeHtml(drive.experience || '-')}</span></div>
      <div class="history-row stacked"><strong>Eligibility</strong><span>${escapeHtml(drive.eligibility || '-')}</span></div>
      <div class="history-row stacked"><strong>Walk-in Date</strong><span>${escapeHtml(formatDate(drive.walkin_date))}</span></div>
      <div class="history-row stacked"><strong>Reporting Time</strong><span>${escapeHtml(drive.reporting_time || '-')}</span></div>
      <div class="history-row stacked"><strong>Venue</strong><span>${escapeHtml(drive.venue || '-')}</span></div>
      <div class="history-row stacked"><strong>City</strong><span>${escapeHtml(drive.city || '-')}</span></div>
      <div class="history-row stacked"><strong>Contact Person</strong><span>${escapeHtml(drive.contact_person || '-')}</span></div>
      <div class="history-row stacked"><strong>Registration Required</strong><span>${drive.registration_required ? 'Yes' : 'No'}</span></div>
      <div class="history-row stacked"><strong>Documents Required</strong><span>${escapeHtml(drive.documents_required || '-')}</span></div>
      <div class="history-row stacked"><strong>Instructions</strong><span>${escapeHtml(drive.instructions || '-')}</span></div>
      <div class="card-actions">
        <a class="button primary" href="${escapeHtml(drive.official_source_url || '#')}" target="_blank" rel="noreferrer">Open Official Source</a>
      </div>
    </div>
  `;
}

function walkinDriveAdminForm(drive = {}) {
  return `
    <form id="admin-walkin-drive-form" class="form-stack" data-id="${drive.id || ''}">
      <input class="field" name="company_name" value="${escapeHtml(drive.company_name || '')}" placeholder="Company Name" required />
      <input class="field" name="role_title" value="${escapeHtml(drive.role_title || '')}" placeholder="Role" required />
      <input class="field" name="experience" value="${escapeHtml(drive.experience || '')}" placeholder="Experience" />
      <input class="field" name="eligibility" value="${escapeHtml(drive.eligibility || '')}" placeholder="Eligibility" />
      <input class="field" name="walkin_date" value="${escapeHtml(String(drive.walkin_date || '').slice(0, 10))}" placeholder="Walk-in Date" required />
      <input class="field" name="reporting_time" value="${escapeHtml(drive.reporting_time || '')}" placeholder="Reporting Time" />
      <input class="field" name="venue" value="${escapeHtml(drive.venue || '')}" placeholder="Venue" />
      <input class="field" name="city" value="${escapeHtml(drive.city || '')}" placeholder="City" />
      <input class="field" name="contact_person" value="${escapeHtml(drive.contact_person || '')}" placeholder="Contact Person" />
      <select class="field" name="registration_required"><option value="true" ${drive.registration_required ? 'selected' : ''}>Registration Required</option><option value="false" ${!drive.registration_required ? 'selected' : ''}>Registration Not Required</option></select>
      <input class="field" name="official_source_url" value="${escapeHtml(drive.official_source_url || '')}" placeholder="Official Source URL" />
      <textarea class="textarea" name="documents_required" placeholder="Documents Required">${escapeHtml(drive.documents_required || '')}</textarea>
      <textarea class="textarea" name="instructions" placeholder="Instructions">${escapeHtml(drive.instructions || '')}</textarea>
      <input type="hidden" name="source_type" value="${escapeHtml(drive.source_type || 'admin')}" />
      <input type="hidden" name="source_name" value="${escapeHtml(drive.source_name || 'MJOrbit Admin')}" />
      <select class="field" name="status">
        <option value="pending" ${drive.status === 'pending' ? 'selected' : ''}>Pending</option>
        <option value="approved" ${drive.status === 'approved' || !drive.id ? 'selected' : ''}>Approved</option>
        <option value="rejected" ${drive.status === 'rejected' ? 'selected' : ''}>Rejected</option>
        <option value="expired" ${drive.status === 'expired' ? 'selected' : ''}>Expired</option>
      </select>
      <select class="field" name="is_verified"><option value="true" ${drive.is_verified || !drive.id ? 'selected' : ''}>Verified</option><option value="false" ${!drive.is_verified && drive.id ? 'selected' : ''}>Not Verified</option></select>
      <button class="button primary" type="submit">Save Walk-in Drive</button>
    </form>
  `;
}

async function smartJobMatchView() {
  const result = await api('/user/smart-job-match');
  const matches = result.data || [];
  const profileComplete = result.profile_complete;
  return `
    ${compactPageHeader({
      eyebrow: 'Smart Job Match',
      title: 'Smart Job Match',
      copy: 'View external matching jobs based on your profile.',
      className: 'reference-page-header'
    })}
    ${!profileComplete ? `
      <section class="panel matching-jobs-panel">
        <div class="matching-jobs-empty">
          <strong>Complete your job profile to get accurate job matches.</strong>
          <p>Save your preferred role, skills, experience, location, and work mode once to unlock external source matching.</p>
          <button class="button primary" data-route="profile" type="button">Complete Profile</button>
        </div>
      </section>
    ` : `
      <section class="panel matching-jobs-panel">
        <div class="panel-head">
          <div>
            <h2>External Matching Jobs</h2>
            <p>External redirect cards generated from your saved profile.</p>
          </div>
          <span class="status">External Redirect</span>
        </div>
        <div class="matching-jobs-grid external-source-grid">
          ${matches.length ? matches.map((item) => `
            <article class="matching-job-card external-source-card">
              <div class="matching-job-head">
                <div class="external-source-brand">
                  <div class="external-source-logo">${escapeHtml(buildInitials(item.sourceName || 'EX', 'EX'))}</div>
                  <div>
                    <h3>${escapeHtml(item.sourceName || 'External Source')}</h3>
                    <p>Match: ${escapeHtml(String(item.matchPercentage || 0))}%</p>
                  </div>
                </div>
                <span class="status">External Redirect</span>
              </div>
              <p class="matching-keyword">Keyword: ${escapeHtml(item.keyword || '-')}</p>
              <p class="muted">Location: ${escapeHtml(item.location || 'India')}</p>
              <div class="card-actions">
                <a class="button primary" href="${escapeHtml(item.redirectUrl)}" target="_blank" rel="noreferrer">View Matching Jobs</a>
              </div>
            </article>
          `).join('') : emptyState('No active sources available', 'Ask an admin to enable LinkedIn, Indeed, Naukri, or Foundit templates.')}
        </div>
      </section>
    `}
  `;
}

async function publicSmartJobMatchView() {
  const result = await api('/public/smart-job-match');
  const message = result.data || {};
  return `
    ${compactPageHeader({
      eyebrow: 'Smart Job Match',
      title: 'Smart Job Match',
      copy: 'External matching jobs are available for logged-in users.',
      className: 'reference-page-header'
    })}
    <section class="panel matching-jobs-panel">
      <div class="matching-jobs-empty">
        <div>
          <strong>${escapeHtml(message.title || 'Login required to view Smart Job Match.')}</strong>
          <p>${escapeHtml(message.message || 'Save your profile once and view matching jobs from external sources.')}</p>
        </div>
        <button class="button primary" data-route="login" type="button">${escapeHtml(message.buttonLabel || 'Login to Continue')}</button>
      </div>
    </section>
  `;
}

async function publicWalkinDrivesView() {
  const result = await api('/public/walkin-drives/teaser');
  const teaser = result.data || {};
  return `
    <section class="panel matching-jobs-panel">
      <div class="matching-jobs-empty">
        <strong>${escapeHtml(teaser.message || 'Login to view latest walk-in drives.')}</strong>
        <p>Walk-in drives are available for logged-in users only.</p>
        <button class="button primary" data-route="login" type="button">${escapeHtml(teaser.buttonLabel || 'Login')}</button>
      </div>
    </section>
  `;
}

async function walkinDrivesView() {
  const result = await api(`/user/walkin-drives${buildQueryString({ filter: state.walkinDashboardFilter })}`);
  const drives = (result.data || []).filter((drive) => {
    const search = normalizeOptimizerText(state.walkinFilters.search);
    const city = normalizeOptimizerText(state.walkinFilters.city);
    const haystack = normalizeOptimizerText([drive.company_name, drive.role_title, drive.city, drive.eligibility, drive.experience].join(' '));
    return (!search || haystack.includes(search))
      && (!city || normalizeOptimizerText(drive.city).includes(city));
  });
  const selected = drives.find((item) => item.id === state.selectedWalkinDriveId) || drives[0] || null;
  if (selected && !state.selectedWalkinDriveId) {
    state.selectedWalkinDriveId = selected.id;
  }

  return `
    ${compactPageHeader({
      eyebrow: 'Walk-in Drives',
      title: 'Walk-in Drives',
      copy: 'Browse approved private walk-in drives for today, tomorrow, this week, nearby cities, freshers, and experienced candidates.',
      className: 'reference-page-header',
      aside: `
        <form id="walkin-filters-form" class="reference-search-grid jobs-search-grid">
          <label class="reference-field"><span>Search</span><input class="field" name="search" placeholder="Company or role" value="${escapeHtml(state.walkinFilters.search)}" /></label>
          <label class="reference-field"><span>City</span><input class="field" name="city" placeholder="City" value="${escapeHtml(state.walkinFilters.city)}" /></label>
          <button class="button primary" type="submit">Search</button>
        </form>
      `
    })}
    <div class="pill-row matching-jobs-tabs">
      ${[
        ['today', 'Today'],
        ['tomorrow', 'Tomorrow'],
        ['this-week', 'This Week'],
        ['near-me', 'Near Me'],
        ['freshers', 'Freshers'],
        ['experienced', 'Experienced']
      ].map(([key, label]) => `<button class="activity-tab js-walkin-filter ${state.walkinDashboardFilter === key ? 'active' : ''}" data-filter="${key}" type="button">${label}</button>`).join('')}
    </div>
    <div class="market-layout private-market-layout jobs-reference-layout">
      <section class="market-list jobs-reference-list panel">
        <div class="panel-head">
          <h2>${formatCompactNumber(drives.length)} Walk-in Drives</h2>
          <span class="status">Approved</span>
        </div>
        ${drives.length ? drives.map((drive) => `
          <article class="job-card ${selected?.id === drive.id ? 'active' : ''}" data-private-walkin="${drive.id}">
            <div class="job-card-top">
              <div class="dashboard-job-brand">
                ${logoAvatar(drive.company_name || drive.role_title)}
                <div><h3>${escapeHtml(drive.company_name)}</h3><p class="company-line">${escapeHtml(drive.role_title || 'Walk-in Drive')}</p></div>
              </div>
              <span class="job-status ${walkinStatusTone(drive.status)}">${escapeHtml(drive.status || 'approved')}</span>
            </div>
            <div class="detail-meta-grid">
              <div><strong>Experience</strong><span>${escapeHtml(drive.experience || 'Open')}</span></div>
              <div><strong>City</strong><span>${escapeHtml(drive.city || 'Pending')}</span></div>
              <div><strong>Walk-in Date</strong><span>${escapeHtml(formatDate(drive.walkin_date))}</span></div>
              <div><strong>Reporting Time</strong><span>${escapeHtml(drive.reporting_time || 'Pending')}</span></div>
              <div><strong>Venue</strong><span>${escapeHtml(drive.venue || 'Pending')}</span></div>
            </div>
            <div class="pill-row">
              <span class="source-badge">${escapeHtml(drive.source_name || drive.source_type || 'MJOrbit')}</span>
              <span class="source-badge">${drive.is_verified ? 'Verified' : 'Pending Verification'}</span>
            </div>
            <div class="card-actions">
              <button class="button primary js-open-walkin-details" data-id="${drive.id}" type="button">View Details</button>
              <a class="button light" href="${escapeHtml(drive.official_source_url || '#')}" target="_blank" rel="noreferrer">Open Official Source</a>
            </div>
          </article>
        `).join('') : '<div class="empty panel">No walk-in drives available right now. Please check again later.</div>'}
      </section>
      <section class="market-preview panel reference-detail-panel">
        ${selected ? `
          <div class="preview-company">${escapeHtml(selected.company_name || 'Walk-in Drive')}</div>
          <h2>${escapeHtml(selected.role_title || 'Role')}</h2>
          <div class="detail-meta-grid">
            <div><strong>Experience</strong><span>${escapeHtml(selected.experience || 'Open')}</span></div>
            <div><strong>City</strong><span>${escapeHtml(selected.city || 'Pending')}</span></div>
            <div><strong>Date</strong><span>${escapeHtml(formatDate(selected.walkin_date))}</span></div>
            <div><strong>Reporting Time</strong><span>${escapeHtml(selected.reporting_time || 'Pending')}</span></div>
          </div>
          <p>${escapeHtml(selected.instructions || selected.eligibility || 'Walk-in instructions will appear here.')}</p>
          <div class="card-actions">
            <button class="button secondary js-open-walkin-details" data-id="${selected.id}" type="button">View Details</button>
            <a class="button primary" href="${escapeHtml(selected.official_source_url || '#')}" target="_blank" rel="noreferrer">Open Official Source</a>
          </div>
        ` : '<div class="empty">Select a walk-in drive.</div>'}
      </section>
    </div>
  `;
}

async function companyJobsView() {
  const [result, filterOptions, profileResult] = await Promise.all([
    api(`/company-jobs${buildQueryString({
      company: state.privateCompanyFilters.company,
      category: state.privateCompanyFilters.category,
      location: state.privateCompanyFilters.location,
      experience: state.privateCompanyFilters.experience,
      work_mode: state.privateCompanyFilters.work_mode
    })}`),
    api('/company-jobs/filter-options'),
    api('/profile')
  ]);
  const jobs = result.data;
  const filters = filterOptions.data || {};
  const profile = profileResult.data || state.user || {};
  const selected = jobs.find((item) => item.id === state.selectedCompanyJobId) || jobs[0] || null;
  if (selected && !state.selectedCompanyJobId) state.selectedCompanyJobId = selected.id;
  const selectedReport = buildJobIntelligenceReport(profile, selected);

  const topCompanies = Object.values(jobs.reduce((acc, job) => {
    const key = job.company_name || 'Company';
    if (!acc[key]) acc[key] = { name: key, count: 0, firstJobId: job.id };
    acc[key].count += 1;
    return acc;
  }, {})).slice(0, 6);

  return `
    ${compactPageHeader({
      eyebrow: 'Careers',
      title: 'Company Careers',
      copy: 'Browse imported company portals with the current apply links, filters, and match snapshot.',
      className: 'reference-page-header',
      aside: `
        <form id="private-company-filters-form" class="reference-search-grid company-search-grid">
          <label class="reference-field"><span>Search</span><input class="field" list="private-company-options" name="company" placeholder="Search company or job title" value="${escapeHtml(state.privateCompanyFilters.company || '')}" /></label>
          <label class="reference-field"><span>Industry</span><input class="field" list="private-category-options" name="category" placeholder="Industry" value="${escapeHtml(state.privateCompanyFilters.category || '')}" /></label>
          <label class="reference-field"><span>Location</span><input class="field" list="private-location-options" name="location" placeholder="Location" value="${escapeHtml(state.privateCompanyFilters.location || '')}" /></label>
          <button class="button primary" type="submit">Search</button>
        </form>
      `
    })}
    <section class="panel">
      <div class="panel-head">
        <h2>Top Companies Hiring</h2>
        <span class="status">${topCompanies.length} companies</span>
      </div>
      <div class="company-brand-grid">
        ${topCompanies.map((company, index) => `
          <button class="company-brand-card" data-private-company-job="${company.firstJobId}" type="button">
            ${logoAvatar(company.name, index % 2 === 0 ? 'indigo' : 'violet')}
            <strong>${escapeHtml(company.name)}</strong>
            <span>${company.count} Openings</span>
            <small>View Jobs</small>
          </button>
        `).join('') || emptyState('No company cards yet', 'Company cards will appear once imported jobs are available.')}
      </div>
      <datalist id="private-company-options">${(filters.companies || []).map((item) => `<option value="${item}"></option>`).join('')}</datalist>
      <datalist id="private-category-options">${(filters.categories || []).map((item) => `<option value="${item}"></option>`).join('')}</datalist>
      <datalist id="private-location-options">${(filters.locations || []).map((item) => `<option value="${item}"></option>`).join('')}</datalist>
      <datalist id="private-experience-options">${(filters.experienceLevels || []).map((item) => `<option value="${item}"></option>`).join('')}</datalist>
    </section>
    <div class="company-careers-grid">
      <section class="panel">
        <div class="panel-head">
          <h2>Latest Openings</h2>
          <span class="status">${jobs.length} active roles</span>
        </div>
        <div class="admin-table-wrap reference-table-wrap">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Job Title</th>
                <th>Company</th>
                <th>Location</th>
                <th>Experience</th>
                <th>Posted</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${jobs.length ? jobs.map((job) => `
                <tr class="${selected?.id === job.id ? 'reference-row-active' : ''}" data-private-company-job="${job.id}">
                  <td>${escapeHtml(job.job_title || 'Role')}</td>
                  <td>${escapeHtml(job.company_name || 'Company')}</td>
                  <td>${escapeHtml(job.location || 'Flexible')}</td>
                  <td>${escapeHtml(job.experience_level || job.experience || 'Open')}</td>
                  <td>${escapeHtml(formatRelativeTime(job.posted_date || job.updated_at || job.created_at))}</td>
                  <td><a class="button tiny primary" href="${job.apply_url}" target="_blank" rel="noreferrer">Apply</a></td>
                </tr>
              `).join('') : `<tr><td class="empty" colspan="6">No latest company career jobs found. Please check again later.</td></tr>`}
            </tbody>
          </table>
        </div>
      </section>
      <section class="market-preview panel reference-detail-panel">
        ${selected ? `
          <div class="preview-company">${selected.company_name}</div>
          <h2>${selected.job_title}</h2>
          <div class="detail-meta-grid">
            <div><strong>Location</strong><span>${escapeHtml(selected.location || 'Not specified')}</span></div>
            <div><strong>Experience</strong><span>${escapeHtml(selected.experience_level || selected.experience || 'Open')}</span></div>
            <div><strong>Work Mode</strong><span>${escapeHtml(selected.work_mode || 'Career Portal')}</span></div>
            <div><strong>Category</strong><span>${escapeHtml(selected.career_category || 'Company Careers')}</span></div>
          </div>
          <p>${escapeHtml(selected.job_description || 'No description yet.')}</p>
          <div class="pill-row">${formatSkills(selected.skills)}</div>
          ${selectedReport ? `
            <div class="preview-block">
              <h3>Candidate Match Snapshot</h3>
              <p>Match ${selectedReport.overallMatch}%</p>
              <p>Matched skills: ${selectedReport.matchedSkills.join(', ') || 'None identified'}</p>
              <p>Missing skills: ${selectedReport.missingSkills.join(', ') || 'None identified'}</p>
            </div>
          ` : ''}
          <div class="card-actions">
            <button class="button secondary js-private-save" data-type="company" data-id="${selected.id}" type="button">Save Job</button>
            <a class="button primary" href="${selected.apply_url}" target="_blank" rel="noreferrer">Apply Now</a>
          </div>
        ` : '<div class="empty">Select a job.</div>'}
      </section>
    </div>
  `;
}

async function freelanceProjectsView() {
  const result = await api('/freelance-projects');
  const projects = (result.data || []).filter((project) => {
    const q = normalizeOptimizerText(state.privateFreelanceFilters.q);
    const skills = normalizeOptimizerText(state.privateFreelanceFilters.skills);
    const budget = parseCurrencyAmount(state.privateFreelanceFilters.budget);
    const haystack = normalizeOptimizerText([project.project_title, project.description, project.source_name].join(' '));
    const skillMatch = !skills || normalizeOptimizerText(project.skills).includes(skills);
    const budgetMatch = !budget || parseCurrencyAmount(project.budget) >= budget;
    return (!q || haystack.includes(q)) && skillMatch && budgetMatch;
  });
  const selected = projects.find((item) => item.id === state.selectedProjectId) || projects[0] || null;
  if (selected && !state.selectedProjectId) state.selectedProjectId = selected.id;

  return `
    ${compactPageHeader({
      eyebrow: 'Freelance',
      title: 'Freelance Projects',
      copy: 'Search proposal-ready projects from the existing feed without changing save or proposal actions.',
      className: 'reference-page-header',
      aside: `
        <form id="private-freelance-filters-form" class="reference-search-grid freelance-search-grid">
          <label class="reference-field"><span>Search</span><input class="field" name="q" placeholder="Search projects by skill, title or keyword" value="${escapeHtml(state.privateFreelanceFilters.q)}" /></label>
          <label class="reference-field"><span>Skills</span><input class="field" name="skills" placeholder="Skills" value="${escapeHtml(state.privateFreelanceFilters.skills)}" /></label>
          <label class="reference-field"><span>Budget</span><input class="field" name="budget" placeholder="Budget" value="${escapeHtml(state.privateFreelanceFilters.budget)}" /></label>
          <button class="button secondary" type="submit">Filters</button>
        </form>
      `
    })}
    <div class="reference-card-grid">
      <section class="market-list freelance-reference-grid">
        ${projects.map((project) => `
          <article class="project-card ${selected?.id === project.id ? 'active' : ''}" data-private-project="${project.id}">
            <div class="project-card-top">
              <div>
                <div class="badge-row">
                  <span class="source-badge">${escapeHtml(project.source_name || project.source_type || 'Platform')}</span>
                  ${String(project.source_type || '').toLowerCase().includes('telegram') ? '<span class="status status-selected">Telegram</span>' : ''}
                </div>
                <h3>${escapeHtml(project.project_title)}</h3>
              </div>
              <div class="budget-badge">${escapeHtml(project.currency || 'INR')} ${escapeHtml(project.budget || 'TBD')}</div>
            </div>
            <p>${escapeHtml(previewSnippet(project.description, 'No description yet.'))}</p>
            <div class="pill-row">${formatSkills(project.skills)}</div>
            <div class="reference-job-actions">
              <small>${escapeHtml(formatRelativeTime(project.posted_date || project.created_at))}</small>
              <div class="card-actions">
                <button class="button secondary js-private-save" data-type="freelance" data-id="${project.id}" type="button">Save</button>
                <button class="button primary js-private-proposal" data-id="${project.id}" type="button">Apply Now</button>
              </div>
            </div>
          </article>
        `).join('')}
      </section>
      <section class="market-preview panel reference-detail-panel">
        ${selected ? `
          <div class="preview-company">${selected.source_name || 'Source'}</div>
          <h2>${selected.project_title}</h2>
          <div class="budget-badge large">${selected.currency || 'INR'} ${selected.budget || 'TBD'}</div>
          <p>${selected.description || 'No project description yet.'}</p>
          <div class="pill-row">${formatSkills(selected.skills)}</div>
          <div class="history-stack">
            <div class="history-row stacked">
              <strong>Posted Date</strong>
              <span>${formatDate(selected.posted_date)}</span>
            </div>
            <div class="history-row stacked">
              <strong>Source</strong>
              <span>${selected.source_name || selected.source_type || 'Freelance Source'}</span>
            </div>
            <div class="history-row stacked">
              <strong>Contact Link</strong>
              <span>${selected.contact_link ? `<a href="${selected.contact_link}" target="_blank" rel="noreferrer">Open contact/apply link</a>` : 'Not shared yet.'}</span>
            </div>
          </div>
          <div class="card-actions">
            <button class="button secondary js-private-save" data-type="freelance" data-id="${selected.id}" type="button">Save Project</button>
            <button class="button primary js-private-proposal" data-id="${selected.id}" type="button">Apply Now</button>
          </div>
        ` : '<div class="empty">Select a project.</div>'}
      </section>
    </div>
  `;
}

async function profileOptimizerView() {
  const [history, profileResult] = await Promise.all([api('/profile-optimizer'), api('/profile')]);
  const profile = profileResult.data || state.user || {};
  const latest = state.latestOptimizerResult || history.data[0] || null;
  if (latest && !state.latestOptimizerResult) {
    state.latestOptimizerResult = latest;
  }
  const report = buildOptimizerReport(latest);
  return `
    ${compactPageHeader({
      eyebrow: 'Career Optimizer',
      title: 'Career Optimizer',
      copy: 'Run the existing optimizer workflow with a cleaner ATS score summary, copy actions, and report downloads.',
      className: 'reference-page-header'
    })}
    <div class="optimizer-shell optimizer-reference-layout">
      <section class="panel optimizer-input-panel">
        <div class="panel-head">
          <h2>Score</h2>
          <span class="status">Input Workspace</span>
        </div>
        <form id="private-optimizer-form" class="form-stack">
          <label class="reference-field"><span>Upload Resume</span><textarea class="textarea" name="resume_text" placeholder="Paste resume text or profile summary"></textarea></label>
          <label class="reference-field"><span>Paste Job Description</span><textarea class="textarea" name="jd_text" placeholder="Paste job description here"></textarea></label>
          <label class="reference-field"><span>LinkedIn Profile URL / details</span><textarea class="textarea compact" name="linkedin_text" placeholder="${escapeHtml(profile.linkedin_url || 'LinkedIn profile details')}"></textarea></label>
          <label class="reference-field"><span>Naukri Profile URL / details</span><textarea class="textarea compact" name="naukri_text" placeholder="${escapeHtml(profile.naukri_url || 'Naukri profile details')}"></textarea></label>
          <button class="button primary" type="submit">Run Career Optimizer</button>
        </form>
      </section>
      <section class="panel optimizer-results-panel">
        ${latest ? renderOptimizerReport(report, 'ATS Candidate Screening Report') : emptyState('No report yet', 'Run the optimizer to see ATS score, match breakdown, resume suggestions, and profile updates.')}
      </section>
    </div>
  `;
}

async function recruiterEmailView() {
  const history = await api('/recruiter-email/history');
  const preview = state.emailPreview;
  return `
    ${compactPageHeader({
      eyebrow: 'Email',
      title: 'Email Assistant',
      copy: 'Generate recruiter-ready emails with the existing backend flow and a live preview panel.',
      className: 'reference-page-header'
    })}
    <div class="email-layout email-reference-layout">
      <section class="panel">
        <form id="private-email-form" class="form-stack">
          <label class="reference-field"><span>Email Topic</span><input class="field private-email-input" name="email_topic" placeholder="Job Application" /></label>
          <label class="reference-field"><span>Candidate Name</span><input class="field private-email-input" name="user_name" placeholder="Your Name" /></label>
          <label class="reference-field"><span>Candidate Email</span><input class="field private-email-input" name="candidate_email" placeholder="${escapeHtml(state.user?.email || 'manoj@example.com')}" /></label>
          <label class="reference-field"><span>Recruiter Email</span><input class="field private-email-input" name="recruiter_email" placeholder="recruiter@company.com" /></label>
          <label class="reference-field"><span>Target Role</span><input class="field private-email-input" name="current_role" placeholder="Product Manager" /></label>
          <label class="reference-field"><span>Writing Tone</span><select class="field private-email-input" name="tone"><option>Professional</option><option>Friendly</option><option>Concise</option></select></label>
          <input class="field private-email-input" name="phone" placeholder="Phone" />
          <input class="field private-email-input" name="experience" placeholder="Experience" />
          <textarea class="textarea private-email-input" name="jd_text" placeholder="Job description"></textarea>
          <textarea class="textarea private-email-input" name="resume_text" placeholder="Resume / profile summary"></textarea>
          <button class="button primary" type="submit">Generate Email</button>
        </form>
      </section>
      <section class="panel">
        <div class="email-preview-card">
          <div class="results-head"><h3>Email Preview</h3><span class="${getStatusClass(preview.status)}">${preview.status}</span></div>
          <div class="preview-meta"><strong>To:</strong> ${preview.recruiterEmail}</div>
          <div class="preview-meta"><strong>Subject:</strong> ${preview.subject}</div>
          <pre class="email-body">${preview.body}</pre>
          <div class="card-actions">
            <button class="button secondary" id="private-email-copy" type="button">Copy Email</button>
            <button class="button primary" id="private-email-download" type="button">Download Email</button>
          </div>
        </div>
        <div class="history-stack">
          ${history.data.map((item) => `<div class="history-row stacked"><strong>${item.subject}</strong><span>${item.recruiter_email}</span></div>`).join('')}
        </div>
      </section>
    </div>
  `;
}

async function myActivityView() {
  const [tracking, savedJobs, proposals, emailHistory, optimizerHistory] = await Promise.all([
    api('/my-applications'),
    api('/saved-jobs'),
    api('/admin/freelance-proposals'),
    api('/recruiter-email/history'),
    api('/profile-optimizer')
  ]);

  const applications = tracking.data;
  const saved = savedJobs.data;
  const myProposals = proposals.data.filter((item) => item.user_id === state.user?.id);

  return `
    ${compactPageHeader({
      eyebrow: 'Activity',
      title: 'My Activity',
      copy: 'Review applications, saved jobs, profile updates, and email history from one activity feed.',
      className: 'reference-page-header'
    })}
    <div class="activity-tabs reference-activity-tabs">
      ${activityTabs.map((tab) => `<button class="activity-tab ${state.activityTab === tab.key ? 'active' : ''}" data-activity-tab="${tab.key}" type="button">${tab.label}</button>`).join('')}
    </div>
    <div class="panel activity-panel">
      ${renderActivityTab({
        applications,
        companyAppliedJobs: applications.filter((item) => item.job_type === 'company'),
        savedJobs: saved,
        proposals: myProposals,
        emailHistory: emailHistory.data,
        optimizerHistory: optimizerHistory.data
      })}
    </div>
  `;
}

function renderActivityTab(data) {
  const combinedItems = [
    ...data.applications.map((item) => ({ icon: 'A', title: `Applied to ${item.recruiter_job_title || `${capitalizeStatus(item.job_type)} Job #${item.job_id}`}`, time: formatRelativeTime(item.created_at), status: capitalizeStatus(item.status) })),
    ...data.savedJobs.map((item) => ({ icon: 'S', title: `Saved ${capitalizeStatus(item.job_type)} job #${item.job_id}`, time: formatRelativeTime(item.created_at), status: 'Saved' })),
    ...data.emailHistory.map((item) => ({ icon: 'E', title: item.subject || 'Email drafted', time: formatRelativeTime(item.sent_at || item.created_at), status: item.recruiter_email })),
    ...data.optimizerHistory.map((item) => ({ icon: 'P', title: `ATS report generated (${item.ats_score || 'NA'}%)`, time: formatRelativeTime(item.created_at), status: 'Profile update' }))
  ].sort((a, b) => 0);

  const listView = (items, emptyLabel) => items.length ? `
    <div class="activity-feed-list">
      ${items.map((item) => `
        <article class="activity-feed-row">
          <span class="activity-feed-icon">${escapeHtml(item.icon)}</span>
          <div>
            <strong>${escapeHtml(item.title)}</strong>
            <p>${escapeHtml(item.status || '')}</p>
          </div>
          <small>${escapeHtml(item.time)}</small>
        </article>
      `).join('')}
    </div>
  ` : `<div class="empty">${emptyLabel}</div>`;

  switch (state.activityTab) {
    case 'applications':
      return listView(
        data.applications.map((item) => ({ icon: 'A', title: `Applied to ${item.recruiter_job_title || `${capitalizeStatus(item.job_type)} Job #${item.job_id}`}`, time: formatRelativeTime(item.created_at), status: capitalizeStatus(item.status) })),
        'No applications yet.'
      );
    case 'saved-jobs':
      return listView(
        data.savedJobs.map((item) => ({ icon: 'S', title: `Saved ${capitalizeStatus(item.job_type)} job #${item.job_id}`, time: formatRelativeTime(item.created_at), status: 'Saved job' })),
        'No saved jobs yet.'
      );
    case 'profile-updates':
      return listView(
        data.optimizerHistory.map((item) => ({ icon: 'P', title: `ATS report generated (${item.ats_score || 'NA'}%)`, time: formatRelativeTime(item.created_at), status: 'Career optimizer update' })),
        'No profile updates yet.'
      );
    case 'emails':
      return listView(
        data.emailHistory.map((item) => ({ icon: 'E', title: item.subject || 'Email generated', time: formatRelativeTime(item.sent_at || item.created_at), status: item.recruiter_email || 'Recruiter email' })),
        'No email history yet.'
      );
    case 'all-activity':
    default:
      return listView(combinedItems, 'No activity yet.');
  }
}

function adminStatCard(title, value, caption) {
  return `
    <div class="stat-card admin-stat-card">
      <span>${title}</span>
      <strong>${value}</strong>
      <small>${caption}</small>
    </div>
  `;
}

function adminKpiCard(title, value, caption, tone = 'blue', trend = 'â†— 100%') {
  return `
    <article class="admin-kpi-card admin-kpi-${tone}">
      <div class="admin-kpi-icon">
        <span>${title.charAt(0)}</span>
      </div>
      <div class="admin-kpi-copy">
        <strong>${value}</strong>
        <span>${title}</span>
        <small>${caption}</small>
      </div>
      <div class="admin-kpi-trend">${trend}</div>
    </article>
  `;
}

function tableCell(value, fallback = '-') {
  const text = String(value ?? '').trim();
  return text || fallback;
}

function buildAdminTable(columns, rows, emptyLabel, tableClassName = '') {
  return `
    <div class="admin-table-wrap ${tableClassName ? ` ${tableClassName}` : ''}">
      <table class="admin-table ${tableClassName}">
        <thead>
          <tr>${columns.map((column) => `<th>${column.label}</th>`).join('')}</tr>
        </thead>
        <tbody>
          ${rows.length ? rows.map((row) => `
            <tr>${columns.map((column) => `<td>${column.render ? column.render(row) : tableCell(row[column.key])}</td>`).join('')}</tr>
          `).join('') : `<tr><td class="empty" colspan="${columns.length}">${emptyLabel}</td></tr>`}
        </tbody>
      </table>
    </div>
  `;
}

function adminSectionHead(title, copy, actions = '') {
  return `
    <div class="page-head admin-page-head">
      <div>
        <h1>${title}</h1>
        <p>${copy}</p>
      </div>
      ${actions ? `<div class="page-head-actions">${actions}</div>` : ''}
    </div>
  `;
}

function adminSubnav(items) {
  return `
    <div class="pill-row admin-subnav">
      ${items.map((item) => `
        <button class="activity-tab ${state.route === item.key ? 'active' : ''}" data-route="${item.key}" type="button">${item.label}</button>
      `).join('')}
    </div>
  `;
}

function infoRows(items) {
  return `
    <div class="history-stack">
      ${items.map((item) => `
        <div class="history-row stacked">
          <strong>${item.label}</strong>
          <span>${item.value}</span>
        </div>
      `).join('')}
    </div>
  `;
}

async function adminExternalSourcesView() {
  const result = await api('/external-sources');
  const sources = result.data || [];
  const activeSources = sources.filter((item) => item.is_active).length;

  return `
    ${adminSectionHead('External Sources Management', 'Enable or disable redirect-only job source templates without scraping, storing, or copying external portal jobs.')}
    <div class="admin-metrics">
      ${adminStatCard('Total Sources', sources.length, 'Configured redirect templates')}
      ${adminStatCard('Active Sources', activeSources, 'Visible to signed-in users')}
      ${adminStatCard('Inactive Sources', sources.length - activeSources, 'Temporarily disabled templates')}
      ${adminStatCard('Country Coverage', [...new Set(sources.map((item) => item.country || 'India'))].length, 'Configured countries')}
    </div>
    <div class="admin-two-col admin-form-layout">
      <section class="panel">
        <h2>Create or Update External Source</h2>
        <form id="admin-external-source-form" class="form-stack">
          <input type="hidden" name="source_id" />
          <input class="field" name="name" placeholder="Source name" required />
          <input class="field" name="base_url_template" placeholder="Base search URL template" required />
          <input class="field" name="country" placeholder="Country" value="India" />
          <select class="field" name="is_active">
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
          <textarea class="textarea" name="notes" placeholder="Notes"></textarea>
          <button class="button primary" type="submit">Save External Source</button>
        </form>
      </section>
      <section class="panel">
        <h2>Usage Rules</h2>
        <div class="history-stack">
          <div class="history-row stacked"><strong>No scraping</strong><span>These templates only generate redirect search URLs for LinkedIn, Indeed, Naukri, and Foundit.</span></div>
          <div class="history-row stacked"><strong>No copied job data</strong><span>Users are always redirected to the original source in a new tab.</span></div>
          <div class="history-row stacked"><strong>Profile-driven search</strong><span>Preferred job role, skills, experience, location, and work mode shape the generated keyword.</span></div>
        </div>
      </section>
    </div>
    <section class="panel">
      ${buildAdminTable([
        { label: 'Source', key: 'name', render: (row) => `<div class="portal-name-cell"><strong>${escapeHtml(row.name || '-')}</strong><span>${escapeHtml(row.country || 'India')}</span></div>` },
        { label: 'Base Search URL', key: 'base_url_template', render: (row) => `<span class="portal-url">${escapeHtml(row.base_url_template || '-')}</span>` },
        { label: 'Status', key: 'is_active', render: (row) => `<span class="status ${row.is_active ? '' : 'warning'}">${row.is_active ? 'Active' : 'Inactive'}</span>` },
        { label: 'Notes', key: 'notes', render: (row) => previewSnippet(row.notes, '-') },
        {
          label: 'Actions',
          key: 'id',
          render: (row) => `
            <div class="portal-actions">
              <button class="icon-action-btn js-admin-edit-external-source" data-id="${row.id}" type="button" aria-label="Edit source" title="Edit source">${tableActionIcons.edit}</button>
              <button class="icon-action-btn danger js-admin-delete-external-source" data-id="${row.id}" type="button" aria-label="Delete source" title="Delete source">${tableActionIcons.delete}</button>
            </div>
          `
        }
      ], sources, 'No external sources configured yet.', 'company-portals-table')}
    </section>
  `;
}

async function adminWalkinDrivesView() {
  const statusMap = {
    pending: 'pending',
    approved: 'approved',
    rejected: 'rejected',
    expired: 'expired'
  };
  const [drivesResult, sourcesResult] = await Promise.all([
    api(`/admin/walkin-drives${buildQueryString({ status: statusMap[state.adminWalkinTab] || 'pending' })}`),
    api('/admin/walkin-import-sources')
  ]);
  const drives = drivesResult.data || [];
  const importSources = sourcesResult.data || [];
  const sourceTypes = sourcesResult.sourceTypes || [];
  const scanFrequency = sourcesResult.scanFrequency || '6 hours';
  const tabs = `
    <div class="pill-row admin-subnav">
      ${[
        ['pending', 'Pending Approval'],
        ['approved', 'Approved'],
        ['rejected', 'Rejected'],
        ['expired', 'Expired'],
        ['imported-sources', 'Auto Discovery Sources']
      ].map(([key, label]) => `<button class="activity-tab js-admin-walkin-tab ${state.adminWalkinTab === key ? 'active' : ''}" data-tab="${key}" type="button">${label}</button>`).join('')}
    </div>
  `;

  if (state.adminWalkinTab === 'imported-sources') {
    return `
      ${adminSectionHead('Walk-in Drives Management', 'Manage MJOrbit walk-in auto discovery sources. Discovered records stay pending until admin approval.', `<button class="button primary js-admin-sync-walkin-imports" type="button">Run Auto Discovery</button>`)}
      ${tabs}
      <div class="admin-two-col admin-form-layout">
        <section class="panel">
          <h2>Create or Update Auto Discovery Source</h2>
          <form id="admin-walkin-import-source-form" class="form-stack">
            <input type="hidden" name="source_id" />
            <input class="field" name="source_name" placeholder="Source Name" required />
            <input class="field" name="company_name" placeholder="Company" required />
            <input class="field" name="country" placeholder="Country" value="India" />
            <input class="field" name="source_url" placeholder="Approved public source URL" required />
            <select class="field" name="source_type">
              ${sourceTypes.map((item) => `<option value="${escapeHtml(item.value)}">${escapeHtml(item.label)}</option>`).join('')}
            </select>
            <input class="field" name="scan_frequency" placeholder="Scan Frequency" value="${escapeHtml(scanFrequency)}" />
            <select class="field" name="is_active">
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
            <textarea class="textarea" name="notes" placeholder="Notes"></textarea>
            <button class="button primary" type="submit">Save Auto Discovery Source</button>
          </form>
        </section>
        <section class="panel">
          <h2>Auto Discovery Guardrails</h2>
          <div class="history-stack">
            <div class="history-row stacked"><strong>Allowed inputs only</strong><span>Use only permitted public or official feeds. Restricted job portals must not be scraped here.</span></div>
            <div class="history-row stacked"><strong>Keyword based discovery</strong><span>MJOrbit scans for walk-in, hiring drive, direct interview, campus drive, job fair, and similar public signals every 6 hours.</span></div>
            <div class="history-row stacked"><strong>Pending by default</strong><span>Every discovered walk-in drive stays pending until an admin approves it.</span></div>
            <div class="history-row stacked"><strong>Original source preserved</strong><span>The official source URL is always retained for the final candidate handoff.</span></div>
          </div>
        </section>
      </div>
      <section class="panel">
        ${buildAdminTable([
          { label: 'Source Name', key: 'source_name' },
          { label: 'Company', key: 'company_name' },
          { label: 'Source Type', key: 'source_type_label', render: (row) => escapeHtml(row.source_type_label || row.source_type || '-') },
          { label: 'Country', key: 'country' },
          { label: 'URL', key: 'source_url', render: (row) => `<span class="portal-url">${escapeHtml(row.source_url || '-')}</span>` },
          { label: 'Status', key: 'last_scan_status', render: (row) => `<span class="status ${row.last_scan_status === 'success' ? 'success' : row.last_scan_status === 'failed' ? 'warning' : ''}">${escapeHtml(capitalizeStatus(row.last_scan_status || 'idle'))}</span>` },
          { label: 'Last Scan', key: 'last_scan_at', render: (row) => formatDate(row.last_scan_at) },
          { label: 'Last Imported', key: 'last_imported_at', render: (row) => formatDate(row.last_imported_at) },
          { label: 'Active/Inactive', key: 'is_active', render: (row) => `<span class="status ${row.is_active ? 'success' : 'warning'}">${row.is_active ? 'Active' : 'Inactive'}</span>` },
          { label: 'Actions', key: 'id', render: (row) => `<div class="portal-actions"><button class="icon-action-btn js-admin-edit-walkin-source" data-id="${row.id}" type="button">${tableActionIcons.edit}</button><button class="icon-action-btn danger js-admin-delete-walkin-source" data-id="${row.id}" type="button">${tableActionIcons.delete}</button></div>` }
        ], importSources, 'No walk-in auto discovery sources configured yet.', 'company-portals-table')}
      </section>
    `;
  }

  return `
      ${adminSectionHead('Walk-in Drives Management', 'Approve, reject, verify, edit, and expire walk-in drives without changing the existing jobs workflow.', `<button class="button secondary js-admin-add-walkin" type="button">Add Walk-in Drive</button><button class="button primary" data-route="admin-job-openings-jobs" type="button">Open Recruiter Jobs</button>`)}
    ${tabs}
    <section class="panel">
      ${buildAdminTable([
        { label: 'Company Name', key: 'company_name' },
        { label: 'Role', key: 'role_title' },
        { label: 'Experience', key: 'experience' },
        { label: 'City', key: 'city' },
        { label: 'Date', key: 'walkin_date', render: (row) => formatDate(row.walkin_date) },
        { label: 'Reporting Time', key: 'reporting_time', render: (row) => row.reporting_time || '-' },
        { label: 'Status', key: 'status', render: (row) => `<span class="status ${walkinStatusTone(row.status)}">${capitalizeStatus(row.status || 'pending')}</span>` },
        { label: 'Source', key: 'source_name', render: (row) => escapeHtml(row.source_name || row.source_type || '-') },
        { label: 'Verified', key: 'is_verified', render: (row) => row.is_verified ? 'Yes' : 'No' },
        {
          label: 'Actions',
          key: 'id',
          render: (row) => `
            <div class="table-actions">
              <button class="button tiny secondary js-admin-view-walkin" data-id="${row.id}" type="button">View</button>
              <button class="button tiny secondary js-admin-edit-walkin" data-id="${row.id}" type="button">Edit</button>
              ${row.status !== 'approved' ? `<button class="button tiny primary js-admin-approve-walkin" data-id="${row.id}" type="button">Approve</button>` : ''}
              ${row.status !== 'rejected' ? `<button class="button tiny danger js-admin-reject-walkin" data-id="${row.id}" type="button">Reject</button>` : ''}
              <button class="button tiny light js-admin-verify-walkin" data-id="${row.id}" data-verified="${row.is_verified ? 'false' : 'true'}" type="button">${row.is_verified ? 'Unverify' : 'Mark Verified'}</button>
              <button class="button tiny danger js-admin-delete-walkin" data-id="${row.id}" type="button">Delete</button>
            </div>
          `
        }
      ], drives, 'No walk-in drives available for this status.')}
    </section>
  `;
}

async function adminDashboardView() {
  const [overview, syncLogs, usersResult] = await Promise.all([
    api('/admin/dashboard-stats'),
    api('/admin/sync-logs?limit=12'),
    api('/admin/users')
  ]);
  const failedImports = syncLogs.data.filter((item) => item.status === 'failed').slice(0, 6);
  const duplicateSkips = syncLogs.data.filter((item) => /duplicate|skipped/i.test(item.message || '')).slice(0, 6);
  const counts = overview.data.counts;
  const recent = overview.data.recent;
  const users = usersResult.data || [];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 18 ? 'Good Afternoon' : 'Good Evening';
  const recruiterCount = users.filter((item) => String(item.role || '').toLowerCase().includes('recruiter')).length;
  const recentUsers = users.slice(0, 5);
  const applicationPercent = counts.totalApplications ? Math.round((recent.latestApplications.length / counts.totalApplications) * 100) : 0;

  return `
    <section class="panel dashboard-welcome-card admin-dashboard-welcome">
      <div class="dashboard-welcome-copy">
        <span class="compact-page-header-eyebrow">Admin Dashboard</span>
        <h1>${greeting}, ${escapeHtml(state.user?.name || 'Admin')}</h1>
        <p>Monitor platform growth, job flow, company careers imports, and application activity from one clean admin workspace.</p>
      </div>
      <div class="dashboard-progress-card admin-avatar-card">
        <div class="admin-avatar-badge">${escapeHtml(buildInitials(state.user?.name || 'Admin', 'AD'))}</div>
        <div>
          <strong>${escapeHtml(state.user?.name || 'Admin')}</strong>
          <p>Super Admin</p>
        </div>
      </div>
    </section>
    <div class="dashboard-reference-stats admin-dashboard-stats">
      ${[
        ['Total Users', counts.totalUsers, 'All platform users'],
        ['Total Recruiters', recruiterCount, 'Recruiter accounts'],
        ['Total Jobs', counts.totalJobOpenings, 'Recruiter job openings'],
        ['Total Applications', counts.totalApplications, 'Candidate applications'],
        ['Walk-in Drives', counts.totalWalkinDrives || 0, 'Submitted walk-in records'],
        ['Pending Walk-ins', counts.totalPendingWalkins || 0, 'Awaiting approval']
      ].map(([title, value, caption]) => `
        <article class="dashboard-stat-card">
          <span>${title}</span>
          <strong>${value}</strong>
          <small>${caption}</small>
        </article>
      `).join('')}
    </div>
    <div class="admin-dashboard-reference-grid">
      <section class="panel">
        <div class="panel-head">
          <h2>Applications Overview</h2>
          <span class="status">${applicationPercent}% recent</span>
        </div>
        <div class="admin-chart-card">
          <div class="admin-line-chart">
            ${recent.latestApplications.map((_item, index) => `<span style="--bar:${35 + (index * 10)}%"></span>`).join('') || '<span style="--bar:40%"></span><span style="--bar:54%"></span><span style="--bar:46%"></span>'}
          </div>
          <p class="muted">Recent application flow is shown relative to the total application volume already tracked by the existing backend.</p>
        </div>
      </section>
      <section class="panel">
        <div class="panel-head">
          <h2>Jobs Posted</h2>
          <span class="status">Live</span>
        </div>
        <div class="admin-donut-summary">
          ${buildScoreRing(counts.totalApplications ? Math.round((counts.totalJobOpenings / counts.totalApplications) * 100) : 0, 'Jobs')}
          <div class="history-stack">
            <div class="history-row stacked"><strong>Recruiter Jobs</strong><span>${counts.totalJobOpenings}</span></div>
            <div class="history-row stacked"><strong>Company Careers</strong><span>${counts.totalCompanyCareerJobs}</span></div>
            <div class="history-row stacked"><strong>Freelance Projects</strong><span>${counts.totalFreelanceProjects}</span></div>
          </div>
        </div>
      </section>
      <section class="panel">
        <div class="panel-head">
          <h2>Recent Registered Users</h2>
          <button class="text-link" data-route="admin-users" type="button">View all</button>
        </div>
        <div class="history-stack">
          ${recentUsers.map((item) => `
            <div class="history-row stacked">
              <strong>${escapeHtml(item.name || 'User')}</strong>
              <span>${escapeHtml(item.email || '')} • ${capitalizeStatus(item.role || 'user')}</span>
            </div>
          `).join('') || '<div class="empty">No users yet.</div>'}
        </div>
      </section>
      <section class="panel">
        <div class="panel-head">
          <h2>Recent Job Applications</h2>
          <button class="text-link" data-route="admin-applications" type="button">View all</button>
        </div>
        <div class="history-stack">
          ${recent.latestApplications.map((item) => `
            <div class="history-row stacked">
              <strong>${escapeHtml(item.recruiter_job_title || 'Job application')}</strong>
              <span>${escapeHtml(item.full_name || 'Candidate')} • ${capitalizeStatus(item.status)}</span>
            </div>
          `).join('') || '<div class="empty">No applications yet.</div>'}
        </div>
      </section>
    </div>
    <div class="admin-dashboard-reference-grid lower">
      <section class="panel">
        <div class="panel-head">
          <h2>Import Health</h2>
          <span class="status">${failedImports.length ? `${failedImports.length} failed` : 'Healthy'}</span>
        </div>
        <div class="history-stack">
          ${syncLogs.data.slice(0, 5).map((item) => `
            <div class="history-row stacked">
              <strong>${escapeHtml(item.source_type || item.entity_type || 'Import Run')}</strong>
              <span>${escapeHtml(capitalizeStatus(item.status || 'completed'))} • ${escapeHtml(previewSnippet(item.message || item.reason || 'No details available.', 'No details available.'))}</span>
            </div>
          `).join('') || '<div class="empty">No imports yet.</div>'}
        </div>
      </section>
      <section class="panel">
        <div class="panel-head">
          <h2>Platform Signals</h2>
          <span class="status">Live counts</span>
        </div>
        ${infoRows([
          { label: 'Failed Imports', value: String(counts.failedImports || 0) },
          { label: 'Duplicate Rejects', value: String(duplicateSkips.length) },
          { label: 'Login Required Portals', value: String(counts.loginRequiredPortals || 0) },
          { label: 'Emails Sent', value: String(counts.emailsSent || 0) },
          { label: 'External Sources', value: `${counts.totalActiveExternalSources || 0} active / ${counts.totalExternalSources || 0} total` }
        ])}
      </section>
    </div>
  `;
}
async function adminJobOpeningsView() {
  const [jobs, companyJobs, applications] = await Promise.all([api('/recruiter-jobs'), api('/company-jobs'), api('/admin/applications')]);
  const tabs = adminSubnav([
    { key: 'admin-job-openings', label: 'Overview' },
    { key: 'admin-job-openings-jobs', label: 'Recruiter Jobs' },
    { key: 'admin-job-openings-applications', label: 'Applications' }
  ]);

  if (state.route === 'admin-job-openings-applications') {
    return `
      ${adminSectionHead('Job Openings Management', 'Candidate applications, status handling, resume preview, and export all live inside the Job Openings section.', `<button class="button secondary js-admin-export-json" data-export="applications" type="button">Export Job Applications</button>`)}
      ${tabs}
      <section class="panel">
        ${buildAdminTable([
          { label: 'Candidate Name', key: 'full_name' },
          { label: 'Job Title', key: 'recruiter_job_title' },
          { label: 'Email', key: 'email' },
          { label: 'Phone', key: 'phone' },
          { label: 'Resume Preview', key: 'resume_file', render: (row) => row.resume_file ? `<a href="${row.resume_file}" target="_blank" rel="noreferrer">View Resume</a>` : (row.resume_text ? previewSnippet(row.resume_text, '-') : '-') },
          { label: 'Status', key: 'status', render: (row) => `<select class="field compact js-admin-application-status" data-id="${row.id}"><option ${row.status === 'New' ? 'selected' : ''}>New</option><option ${row.status === 'Interview Process' ? 'selected' : ''}>Interview Process</option><option ${row.status === 'Shortlisted' ? 'selected' : ''}>Shortlisted</option><option ${row.status === 'Selected' ? 'selected' : ''}>Selected</option><option ${row.status === 'Rejected' ? 'selected' : ''}>Rejected</option></select>` },
          { label: 'Applied Date', key: 'created_at', render: (row) => formatDate(row.created_at) }
        ], applications.data, 'No candidate applications yet.')}
      </section>
    `;
  }

  if (state.route === 'admin-job-openings') {
    const activeJobs = jobs.data.filter((item) => String(item.status).toLowerCase() === 'active').length;
    const pendingApplications = applications.data.filter((item) => String(item.status).toLowerCase() === 'new').length;
    return `
      ${adminSectionHead('Job Openings Management', 'Overview of recruiter-created jobs, candidate application flow, and quick actions for the hiring workspace.', `<button class="button primary" data-route="admin-job-openings-jobs" type="button">Open Recruiter Jobs</button>`)}
      ${tabs}
      <div class="admin-metrics">
        ${adminStatCard('Total Jobs', jobs.data.length, 'Recruiter-created openings')}
        ${adminStatCard('Active Jobs', activeJobs, 'Currently open jobs')}
        ${adminStatCard('Total Applications', applications.data.length, 'Candidate applications received')}
        ${adminStatCard('Pending Applications', pendingApplications, 'New applications awaiting review')}
      </div>
      <div class="admin-two-col">
        <section class="panel">
          <h2>Quick Actions</h2>
          <div class="history-stack">
            <div class="history-row stacked"><strong>Create recruiter job</strong><span>Use the Recruiter Jobs tab to add or edit openings without changing the existing form logic.</span></div>
            <div class="history-row stacked"><strong>Review applications</strong><span>Open the Applications tab for status updates, resume preview, and export actions.</span></div>
            <div class="history-row stacked"><strong>Check portal jobs</strong><span>Use the company filter in Recruiter Jobs when you need a combined admin view.</span></div>
          </div>
        </section>
        <section class="panel">
          <h2>Recent Job Openings</h2>
          ${buildAdminTable([
            { label: 'Job Title', key: 'title' },
            { label: 'Company', key: 'company_name' },
            { label: 'Location', key: 'location' },
            { label: 'Status', key: 'status' }
          ], jobs.data.slice(0, 6), 'No job openings yet.')}
        </section>
      </div>
    `;
  }

  return `
    ${adminSectionHead('Job Openings Management', 'Recruiter jobs tab with create, edit, delete, filters, and application visibility using the existing job logic.')}
    ${tabs}
    <div class="admin-two-col admin-form-layout">
      <section class="panel">
        <h2>Create or Update Job</h2>
        <form id="admin-job-form" class="form-stack">
          <input type="hidden" name="job_id" />
          <input type="hidden" name="walkin_drive_id" />
          <input class="field" name="title" placeholder="Job Title" required />
          <input class="field" name="company_name" placeholder="Company/Recruiter Name" required />
          <input class="field" name="job_type" placeholder="Job Type" />
          <input class="field" name="location" placeholder="Location" />
          <input class="field" name="experience" placeholder="Experience" />
          <input class="field" name="skills" placeholder="Skills" />
          <textarea class="textarea" name="description" placeholder="Job Description"></textarea>
          <label class="checkbox-row"><input type="checkbox" name="is_walkin_drive" id="job-is-walkin-drive" /> <span>Is this a Walk-in Drive?</span></label>
          <div id="job-walkin-fields" class="form-stack walkin-form-fields hidden">
            <input class="field" name="walkin_date" placeholder="Walk-in date" />
            <input class="field" name="reporting_time" placeholder="Reporting time" />
            <input class="field" name="venue" placeholder="Venue" />
            <input class="field" name="city" placeholder="City" />
            <input class="field" name="contact_person" placeholder="Contact person" />
            <select class="field" name="registration_required">
              <option value="false">Registration Required: No</option>
              <option value="true">Registration Required: Yes</option>
            </select>
            <input class="field" name="official_source_url" placeholder="Official source URL" />
            <textarea class="textarea" name="eligibility" placeholder="Eligibility"></textarea>
            <textarea class="textarea" name="documents_required" placeholder="Documents required"></textarea>
            <textarea class="textarea" name="instructions" placeholder="Instructions"></textarea>
          </div>
          <select class="field" name="status">
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <button class="button primary" type="submit">Save Job Opening</button>
        </form>
      </section>
      <section class="panel">
        <h2>Candidate Applications Snapshot</h2>
        ${buildAdminTable([
          { label: 'Candidate', key: 'full_name' },
          { label: 'Job', key: 'recruiter_job_title' },
          { label: 'Resume', key: 'resume_file', render: (row) => tableCell(row.resume_file || row.resume_text ? 'Available' : 'Not shared') },
          { label: 'Status', key: 'status' }
        ], applications.data.slice(0, 6), 'No candidate applications yet.')}
      </section>
    </div>
    <section class="panel">
      <div class="pill-row">
        <button class="activity-tab js-admin-jobs-filter ${state.adminJobsFilter === 'all' ? 'active' : ''}" data-filter="all" type="button">All Jobs</button>
        <button class="activity-tab js-admin-jobs-filter ${state.adminJobsFilter === 'own' ? 'active' : ''}" data-filter="own" type="button">Own Jobs</button>
        <button class="activity-tab js-admin-jobs-filter ${state.adminJobsFilter === 'company' ? 'active' : ''}" data-filter="company" type="button">Company Portal Jobs</button>
      </div>
      ${(state.adminJobsFilter === 'all' || state.adminJobsFilter === 'own') ? `
      <h2>Recruiter Job Openings</h2>
      ${buildAdminTable([
        { label: 'Job Title', key: 'title' },
        { label: 'Company/Recruiter', key: 'company_name' },
        { label: 'Job Type', key: 'job_type' },
        { label: 'Location', key: 'location' },
        { label: 'Experience', key: 'experience' },
        { label: 'Skills', key: 'skills' },
        { label: 'Status', key: 'status' },
        { label: 'Applications', key: 'id', render: (row) => applications.data.filter((item) => item.recruiter_job_id === row.id).length },
        { label: 'Actions', key: 'id', render: (row) => `<div class="table-actions"><button class="button tiny secondary js-admin-edit-job" data-id="${row.id}" type="button">Edit</button><button class="button tiny danger js-admin-delete-job" data-id="${row.id}" type="button">Delete</button></div>` }
      ], jobs.data, 'No recruiter jobs yet.')}
      ` : ''}
      ${(state.adminJobsFilter === 'all' || state.adminJobsFilter === 'company') ? `
      <h2>Company Portal Jobs</h2>
      ${buildAdminTable([
        { label: 'Company', key: 'company_name' },
        { label: 'Job Title', key: 'job_title' },
        { label: 'Location', key: 'location' },
        { label: 'Experience', key: 'experience' },
        { label: 'Skills', key: 'skills' },
        { label: 'Source Portal', key: 'source_url', render: (row) => previewSnippet(row.source_url, '-') },
        { label: 'Apply URL', key: 'apply_url', render: (row) => `<a href="${row.apply_url}" target="_blank" rel="noreferrer">Open</a>` },
        { label: 'Status', key: 'status' }
      ], companyJobs.data, 'No latest company career jobs found. Please check again later.')}
      ` : ''}
    </section>
  `;
}

async function adminCompanyCareersView() {
  const [jobs, sources, syncLogs, filterOptions] = await Promise.all([
    api(`/company-jobs${buildQueryString({
      company: state.adminCompanyFilters.company,
      category: state.adminCompanyFilters.category,
      location: state.adminCompanyFilters.location,
      experience: state.adminCompanyFilters.experience,
      work_mode: state.adminCompanyFilters.work_mode
    })}`),
    api('/admin/company-sources'),
    api('/admin/sync-logs?limit=8'),
    api('/company-jobs/filter-options')
  ]);
  const diagnostics = state.route === 'admin-company-careers-diagnostics'
    ? await api('/admin/company-sources/diagnostics')
    : { data: [] };
  const latestCompanyLog = syncLogs.data.find((item) => item.sync_type === 'company-careers');
  const companyLogs = syncLogs.data.filter((item) => item.sync_type === 'company-careers');
  const filters = filterOptions.data || {};
  const importHealthRows = sources.data.map((source) => ({
    company_name: source.company_name,
    portal_jobs_found: source?.import_debug?.portal_jobs_found || 0,
    jobs_imported: source?.import_debug?.jobs_imported || 0,
    jobs_displayed: source?.import_debug?.jobs_returned_to_frontend || Number(source?.total_jobs_fetched || 0),
    failed_reason: source?.import_debug?.failed_reason || ''
  }));
  const tabs = adminSubnav([
    { key: 'admin-company-careers', label: 'Overview' },
    { key: 'admin-company-careers-jobs', label: 'Jobs' },
    { key: 'admin-company-careers-portals', label: 'Company Portals' },
    { key: 'admin-company-careers-diagnostics', label: 'Diagnostics' },
    { key: 'admin-company-careers-imports', label: 'Imports' }
  ]);

  if (state.route === 'admin-company-careers-portals') {
    return `${adminSectionHead('Company Careers Management', 'Manage multiple company portals inside the Company Careers section.', `<button class="button primary js-admin-sync-company-sources" type="button">Run Company Portal Import</button>`)}${tabs}${await adminCompanyPortalsView()}`;
  }

  if (state.route === 'admin-company-careers-imports') {
    return `
      ${adminSectionHead('Company Careers Management', 'Review imported company jobs, duplicate handling, failed imports, and export-ready data under one section.', `<button class="button secondary js-admin-export-json" data-export="company-jobs" type="button">Export Company Jobs</button>`)}
      ${tabs}
      <section class="panel">
        <h2>Import Debug Report</h2>
        ${buildAdminTable([
          { label: 'Company', key: 'company_name' },
          { label: 'Portal Jobs Found', key: 'portal_jobs_found' },
          { label: 'Jobs After Parsing', key: 'jobs_after_parsing' },
          { label: 'India Jobs Found', key: 'india_jobs_found' },
          { label: 'Jobs After Validation', key: 'jobs_after_validation' },
          { label: 'Duplicates Skipped', key: 'duplicates_skipped' },
          { label: 'Jobs Imported', key: 'jobs_imported' },
          { label: 'Jobs Returned To Frontend', key: 'jobs_returned_to_frontend' },
          { label: 'Failed Reason', key: 'failed_reason', render: (row) => previewSnippet(row.failed_reason, '-') }
        ], sources.data.map((row) => ({
          company_name: row.company_name,
          portal_jobs_found: row.import_debug?.portal_jobs_found || 0,
          jobs_after_parsing: row.import_debug?.jobs_after_parsing || 0,
          india_jobs_found: row.import_debug?.india_jobs_found || 0,
          jobs_after_validation: row.import_debug?.jobs_after_validation || 0,
          duplicates_skipped: row.import_debug?.duplicates_skipped || 0,
          jobs_imported: row.import_debug?.jobs_imported || 0,
          jobs_returned_to_frontend: row.import_debug?.jobs_returned_to_frontend || row.total_jobs_fetched || 0,
          failed_reason: row.import_debug?.failed_reason || ''
        })), 'No company import debug data recorded yet.')}
      </section>
      <div class="admin-two-col">
        <section class="panel">
          <h2>Duplicate Company Jobs</h2>
          ${buildAdminTable([
            { label: 'Source', key: 'source_name' },
            { label: 'Message', key: 'message' },
            { label: 'Completed', key: 'completed_at', render: (row) => formatDate(row.completed_at) }
          ], companyLogs.filter((item) => /duplicate|refreshed/i.test(item.message || '')), 'No duplicate company jobs recorded yet.')}
        </section>
        <section class="panel">
          <h2>Failed Imports</h2>
          ${buildAdminTable([
            { label: 'Source', key: 'source_name' },
            { label: 'Message', key: 'message' },
            { label: 'Started', key: 'started_at', render: (row) => formatDate(row.started_at) }
          ], companyLogs.filter((item) => item.status === 'failed'), 'No failed company imports recorded.')}
        </section>
      </div>
      <section class="panel">
        <h2>Import Logs</h2>
        ${buildAdminTable([
          { label: 'Source Portal', key: 'source_name' },
          { label: 'Status', key: 'status' },
          { label: 'Message', key: 'message' },
          { label: 'Count', key: 'records_count' },
          { label: 'Completed', key: 'completed_at', render: (row) => formatDate(row.completed_at) }
        ], companyLogs, 'No company career imports recorded yet.')}
      </section>
    `;
  }

  if (state.route === 'admin-company-careers-diagnostics') {
    const diagnosticResult = state.adminCompanyDiagnosticsResult;
    return `
      ${adminSectionHead('Company Import Diagnostics', 'Inspect portal fetch counts, India filtering, validation, save-stage behavior, and extracted job previews without changing the current admin shell.', `<button class="button primary js-admin-sync-company-sources" type="button">Run Company Portal Import</button>`)}
      ${tabs}
      <section class="panel">
        <h2>Diagnostics Table</h2>
        ${buildAdminTable([
          { label: 'Company', key: 'company' },
          { label: 'Portal URL', key: 'portal_url', render: (row) => `<a href="${row.portal_url}" target="_blank" rel="noreferrer">${previewSnippet(row.portal_url, '-')}</a>` },
          { label: 'Jobs Found', key: 'jobs_found' },
          { label: 'Jobs Parsed', key: 'jobs_parsed' },
          { label: 'Jobs After India Filter', key: 'jobs_after_india_filter' },
          { label: 'Jobs After Validation', key: 'jobs_after_validation' },
          { label: 'Jobs Saved', key: 'jobs_saved' },
          { label: 'Jobs Displayed', key: 'jobs_displayed' },
          { label: 'Last Error', key: 'last_error', render: (row) => previewSnippet(row.last_error || row.reason, '-') },
          { label: 'Action', key: 'id', render: (row) => `<button class="button tiny secondary js-admin-test-company-import" data-id="${row.id}" type="button">Test Import</button>` }
        ], diagnostics.data, 'No company diagnostics recorded yet.')}
      </section>
      ${diagnosticResult ? `
      <div class="admin-two-col">
        <section class="panel">
          <h2>Test Import Summary</h2>
          ${infoRows([
            { label: 'Company', value: diagnosticResult.source.company_name || 'Company' },
            { label: 'Portal URL', value: previewSnippet(diagnosticResult.source.source_url, '-') },
            { label: 'First Page Jobs Found', value: String(diagnosticResult.first_page.jobs_found || 0) },
            { label: 'All Pages Jobs Found', value: String(diagnosticResult.all_pages.jobs_found || 0) },
            { label: 'Jobs Parsed', value: String(diagnosticResult.all_pages.jobs_parsed || 0) },
            { label: 'India Jobs', value: String(diagnosticResult.all_pages.jobs_after_india_filter || 0) },
            { label: 'Jobs After Validation', value: String(diagnosticResult.all_pages.jobs_after_validation || 0) },
            { label: 'Jobs After Duplicate Check', value: String(diagnosticResult.all_pages.jobs_after_duplicate_check || 0) },
            { label: 'Jobs Displayed', value: String(diagnosticResult.all_pages.jobs_displayed || 0) },
            { label: 'Reason', value: diagnosticResult.reason || 'Healthy import flow' }
          ])}
        </section>
        <section class="panel">
          <h2>Page Diagnostics</h2>
          ${buildAdminTable([
            { label: 'Page', key: 'pageNumber' },
            { label: 'Found', key: 'jobsFound' },
            { label: 'Parsed', key: 'jobsAfterParsing' },
            { label: 'India', key: 'jobsAfterIndiaFilter' },
            { label: 'Validated', key: 'jobsAfterValidation' },
            { label: 'Next Page', key: 'nextPageUrl', render: (row) => previewSnippet(row.nextPageUrl, '-') },
            { label: 'Error', key: 'error', render: (row) => previewSnippet(row.error, '-') }
          ], diagnosticResult.all_pages.pages || [], 'No per-page diagnostics available yet.')}
        </section>
      </div>
      <section class="panel">
        <h2>First 10 Extracted Jobs</h2>
        ${buildAdminTable([
          { label: 'Company', key: 'company_name' },
          { label: 'Job Title', key: 'job_title' },
          { label: 'Category', key: 'career_category' },
          { label: 'Sub Category', key: 'career_sub_category' },
          { label: 'Location', key: 'location' },
          { label: 'Experience', key: 'experience_level' },
          { label: 'Work Mode', key: 'work_mode' },
          { label: 'Apply', key: 'apply_url', render: (row) => `<a href="${row.apply_url}" target="_blank" rel="noreferrer">Open</a>` }
        ], diagnosticResult.extracted_jobs_preview || [], 'No extracted jobs returned from test import.')}
      </section>
      ` : ''}
    `;
  }

  if (state.route === 'admin-company-careers-jobs') {
    return `
      ${adminSectionHead('Company Careers Management', 'Collected company jobs with source visibility, import status, and apply links preserved from the current workflow.', `<button class="button secondary js-admin-cleanup-old-company-jobs" type="button">Cleanup Old Jobs</button><button class="button secondary js-admin-export-json" data-export="company-jobs" type="button">Export Company Jobs</button>`)}
      ${tabs}
      <form id="admin-company-filters-form" class="filters-grid admin-filters-row">
        <input class="field" list="admin-company-options" name="company" placeholder="Company" value="${state.adminCompanyFilters.company || ''}" />
        <input class="field" list="admin-category-options" name="category" placeholder="Category" value="${state.adminCompanyFilters.category || ''}" />
        <input class="field" list="admin-location-options" name="location" placeholder="Location" value="${state.adminCompanyFilters.location || ''}" />
        <input class="field" list="admin-experience-options" name="experience" placeholder="Experience" value="${state.adminCompanyFilters.experience || ''}" />
        <select class="field" name="work_mode">
          <option value="">Work Mode</option>
          <option value="Remote" ${state.adminCompanyFilters.work_mode === 'Remote' ? 'selected' : ''}>Remote</option>
          <option value="Hybrid" ${state.adminCompanyFilters.work_mode === 'Hybrid' ? 'selected' : ''}>Hybrid</option>
          <option value="Onsite" ${state.adminCompanyFilters.work_mode === 'Onsite' ? 'selected' : ''}>Onsite</option>
        </select>
        <button class="button secondary" type="submit">Apply Filters</button>
      </form>
      <datalist id="admin-company-options">${(filters.companies || []).map((item) => `<option value="${item}"></option>`).join('')}</datalist>
      <datalist id="admin-category-options">${(filters.categories || []).map((item) => `<option value="${item}"></option>`).join('')}</datalist>
      <datalist id="admin-location-options">${(filters.locations || []).map((item) => `<option value="${item}"></option>`).join('')}</datalist>
      <datalist id="admin-experience-options">${(filters.experienceLevels || []).map((item) => `<option value="${item}"></option>`).join('')}</datalist>
      <div class="filters-grid admin-filters-row">
        <div class="empty">Auto Sync: Every 6 hours</div>
        <div class="empty">Last Sync: ${formatDate(latestCompanyLog?.completed_at || sources.data[0]?.last_synced_at)}</div>
      </div>
      <section class="panel">
        ${buildAdminTable([
          { label: 'Job Title', key: 'job_title' },
          { label: 'Company', key: 'company_name' },
          { label: 'Category', key: 'career_category' },
          { label: 'Sub Category', key: 'career_sub_category' },
          { label: 'Location', key: 'location' },
          { label: 'Experience', key: 'experience_level' },
          { label: 'Work Mode', key: 'work_mode' },
          { label: 'Source', key: 'source_url', render: (row) => previewSnippet(row.source_url, '-') },
          { label: 'Status', key: 'status' },
          { label: 'Apply URL', key: 'apply_url', render: (row) => `<a href="${row.apply_url}" target="_blank" rel="noreferrer">Open</a>` }
        ], jobs.data, 'No latest company career jobs found. Please check again later.')}
      </section>
    `;
  }

  if (state.route === 'admin-company-careers') {
    const activePortals = sources.data.filter((item) => String(item.status).toLowerCase() === 'active').length;
    const loginRequiredPortals = sources.data.filter((item) => ['SIGN_IN_REQUIRED', 'SIGN_UP_REQUIRED'].includes(String(item.portal_access_status || ''))).length;
    const failedImports = companyLogs.filter((item) => item.status === 'failed').length;
    return `
      ${adminSectionHead('Company Careers Management', 'Overview of company portals, sync cadence, latest import visibility, and clean access to jobs, portals, and imports.', `<button class="button secondary js-admin-cleanup-old-company-jobs" type="button">Cleanup Old Jobs</button><button class="button secondary js-admin-clean-company-sources" type="button">Clean Bad Imports</button><button class="button primary js-admin-sync-company-sources" type="button">Run Sync Now</button>`)}
      ${tabs}
      <div class="admin-metrics">
        ${adminStatCard('Total Companies', sources.data.length, 'Configured company sources')}
        ${adminStatCard('Total India Jobs', jobs.data.length, 'Valid India jobs available')}
        ${adminStatCard('Total Active Jobs', jobs.data.length, 'Active visible company jobs')}
        ${adminStatCard('Total Imported Jobs', jobs.data.length, 'Imported company career jobs')}
        ${adminStatCard('Login Required Portals', loginRequiredPortals, 'Portals requiring access')}
        ${adminStatCard('Failed Imports', failedImports, 'Recent failed company imports')}
        ${adminStatCard('Active Portals', activePortals, 'Sources currently enabled')}
        ${adminStatCard('Last Sync', formatDate(latestCompanyLog?.completed_at || sources.data[0]?.last_synced_at), 'Latest company sync time')}
      </div>
      <div class="admin-two-col">
        <section class="panel">
          <h2>Latest Sync Status</h2>
          <div class="history-stack">
            <div class="history-row stacked"><strong>Auto Sync</strong><span>Every 6 hours</span></div>
            <div class="history-row stacked"><strong>Status</strong><span>${capitalizeStatus(latestCompanyLog?.status || 'pending')}</span></div>
            <div class="history-row stacked"><strong>Message</strong><span>${previewSnippet(latestCompanyLog?.message, 'No company portal sync has run yet.')}</span></div>
          </div>
        </section>
        <section class="panel">
          <h2>Latest Imported Jobs</h2>
          ${buildAdminTable([
            { label: 'Company', key: 'company_name' },
            { label: 'Job Title', key: 'job_title' },
            { label: 'Category', key: 'career_category' },
            { label: 'Sub Category', key: 'career_sub_category' },
            { label: 'Location', key: 'location' },
            { label: 'Experience', key: 'experience_level' },
            { label: 'Work Mode', key: 'work_mode' },
            { label: 'Apply', key: 'apply_url', render: (row) => `<a href="${row.apply_url}" target="_blank" rel="noreferrer">Apply</a>` }
          ], jobs.data.slice(0, 6), 'No latest company career jobs found. Please check again later.')}
        </section>
      </div>
      <section class="panel">
        <h2>Import Health</h2>
        ${buildAdminTable([
          { label: 'Company', key: 'company_name' },
          { label: 'Found', key: 'portal_jobs_found' },
          { label: 'Saved', key: 'jobs_imported' },
          { label: 'Displayed', key: 'jobs_displayed' },
          { label: 'Failed Reason', key: 'failed_reason', render: (row) => previewSnippet(row.failed_reason, '-') }
        ], importHealthRows, 'No import health data yet.')}
      </section>
    `;
  }

  return `
    ${adminSectionHead('Company Careers Management', 'Manage company portals with the existing import logic, field set, and source tracking flow intact.', `<button class="button secondary js-admin-cleanup-old-company-jobs" type="button">Cleanup Old Jobs</button><button class="button secondary js-admin-clean-company-sources" type="button">Clean Bad Imports</button><button class="button primary js-admin-sync-company-sources" type="button">Run Sync Now</button>`)}
    ${tabs}
    <div class="admin-two-col">
      <section class="panel">
        <h2>Collector Flow</h2>
        <div class="empty">Company Portal URL â†’ Collector â†’ Duplicate Check â†’ Database â†’ Company Careers UI</div>
      </section>
      <section class="panel">
        <h2>Latest Sync Status</h2>
        <div class="history-stack">
          <div class="history-row stacked">
            <strong>Automation cadence</strong>
            <span>Every 6 hours</span>
          </div>
          <div class="history-row stacked">
            <strong>Last synced</strong>
            <span>${formatDate(latestCompanyLog?.completed_at || sources.data[0]?.last_synced_at)}</span>
          </div>
          <div class="history-row stacked">
            <strong>Last message</strong>
            <span>${previewSnippet(latestCompanyLog?.message, 'No company portal sync has run yet.')}</span>
          </div>
        </div>
      </section>
    </div>
    <div class="admin-two-col admin-form-layout">
      <section class="panel">
        <h2>Add Company Career Job</h2>
        <form id="admin-company-job-form" class="form-stack">
          <input class="field" name="company_name" placeholder="Company Name" required />
          <input class="field" name="job_title" placeholder="Job Title" required />
          <input class="field" name="career_category" placeholder="Category" />
          <input class="field" name="career_sub_category" placeholder="Sub Category" />
          <input class="field" name="location" placeholder="Location" />
          <input class="field" name="experience_level" placeholder="Experience Level" />
          <input class="field" name="experience" placeholder="Experience" />
          <input class="field" name="skills" placeholder="Skills" />
          <textarea class="textarea" name="job_description" placeholder="Job Description"></textarea>
          <input class="field" name="apply_url" placeholder="Apply URL" required />
          <input class="field" name="source_url" placeholder="Source Portal URL" />
          <input class="field" name="employment_type" placeholder="Employment Type" />
          <input class="field" name="job_type" placeholder="Job Type" />
          <input class="field" name="work_mode" placeholder="Work Mode" />
          <button class="button primary" type="submit">Save Company Job</button>
        </form>
      </section>
      <section class="panel">
        <h2>Configured Company Portals</h2>
        ${buildAdminTable([
          { label: 'Company Name', key: 'company_name' },
          { label: 'Career Portal URL', key: 'source_url', render: (row) => `<a href="${row.source_url}" target="_blank" rel="noreferrer">${previewSnippet(row.source_url, '-')}</a>` },
          { label: 'Status', key: 'status' },
          { label: 'Portal Access', key: 'portal_access_label' },
          { label: 'Last Synced', key: 'last_synced_at', render: (row) => formatDate(row.last_synced_at) },
          { label: 'Total Jobs Imported', key: 'total_jobs_fetched' }
        ], sources.data, 'No company portals configured yet.')}
      </section>
    </div>
    <section class="panel">
      <h2>Company Career Jobs</h2>
      ${buildAdminTable([
        { label: 'Company Name', key: 'company_name' },
        { label: 'Job Title', key: 'job_title' },
        { label: 'Location', key: 'location' },
        { label: 'Experience', key: 'experience' },
        { label: 'Skills', key: 'skills' },
        { label: 'Apply URL', key: 'apply_url', render: (row) => `<a href="${row.apply_url}" target="_blank" rel="noreferrer">Open</a>` },
        { label: 'Source Portal', key: 'source_url', render: (row) => previewSnippet(row.source_url, '-') },
        { label: 'Posted Date', key: 'posted_date', render: (row) => formatDate(row.posted_date) },
        { label: 'Status', key: 'status' },
        { label: 'Last Checked', key: 'last_synced_at', render: (row) => formatDate(row.last_synced_at || row.updated_at) }
      ], jobs.data, 'No latest company career jobs found. Please check again later.')}
    </section>
  `;
}

async function adminCompanyPortalsView() {
  const result = await api('/admin/company-sources');
  return `
    <div class="content-grid admin-form-layout">
      <section class="panel">
        <h2>Add Portal</h2>
        <form id="admin-company-source-form" class="form-stack">
          <input type="hidden" name="source_id" />
          <input class="field" name="company_name" placeholder="Company Name" required />
          <input class="field" name="source_url" placeholder="Career Portal URL" required />
          <input class="field" name="portal_type" placeholder="Portal Type" value="custom_html" />
          <input class="field" name="parser_mode" placeholder="Source Type" value="paginated_jobs_page" />
          <input class="field" name="supported_countries" placeholder="Supported Countries" value="India" />
          <input class="field" name="supported_categories" placeholder="Supported Categories" />
          <select class="field" name="status">
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <button class="button primary" type="submit">Save Portal</button>
        </form>
      </section>
      <section class="panel">
        <h2>Portal Status</h2>
        ${infoRows([
          { label: 'Configured Portals', value: String(result.data.length) },
          { label: 'Active Portals', value: String(result.data.filter((item) => item.status === 'active').length) },
          { label: 'Sync Frequency', value: 'Every 6 hours' }
        ])}
      </section>
      <section class="panel full-width-section">
        <div class="panel-head">
          <h2>Company Portals List</h2>
          <span class="status">${result.data.length} portals</span>
        </div>
        ${buildAdminTable([
          {
            label: 'Company',
            key: 'company_name',
            render: (row) => `<div class="portal-name-cell"><strong>${row.company_name || 'Company Portal'}</strong><span>${escapeHtml(row.portal_type || 'Career portal')}</span></div>`
          },
          {
            label: 'Source URL',
            key: 'source_url',
            render: (row) => row.source_url ? `<a class="portal-url" href="${row.source_url}" target="_blank" rel="noreferrer" title="${row.source_url}">${previewSnippet(row.source_url, '-')}</a>` : '-'
          },
          {
            label: 'Active',
            key: 'status',
            render: (row) => `<span class="${getStatusClass(row.status)} portal-status">${row.status === 'active' ? 'Yes' : 'No'}</span>`
          },
          {
            label: 'Last Sync',
            key: 'last_synced_at',
            render: (row) => formatDate(row.last_synced_at)
          },
          {
            label: 'Jobs Imported',
            key: 'total_jobs_fetched',
            render: (row) => String(row.total_jobs_fetched || 0)
          },
          {
            label: 'Error Message',
            key: 'error_message',
            render: (row) => previewSnippet(row.error_message || row.import_debug?.no_jobs_message || '', row.total_jobs_fetched ? '-' : 'No jobs imported yet. Check source URL or run Sync Now.')
          },
          {
            label: 'Actions',
            key: 'id',
            render: (row) => `
              <div class="portal-actions">
                <button class="button tiny secondary js-admin-sync-company-source" data-id="${row.id}" data-company="${escapeHtml(row.company_name || 'Company')}" type="button">Sync Now</button>
                <button class="button tiny light js-admin-view-company-source-jobs" data-company="${escapeHtml(row.company_name || '')}" type="button">View Jobs</button>
                <button class="button tiny secondary js-admin-edit-company-source" data-id="${row.id}" type="button">Edit Source</button>
              </div>
            `
          },
        ], result.data, 'No company portals added yet.', 'company-portals-table')}
      </section>
    </div>
  `;
}

async function adminFreelanceProjectsView() {
  const [projects, proposals, telegramSources, syncLogs] = await Promise.all([
    api('/freelance-projects'),
    api('/admin/freelance-proposals'),
    api('/admin/telegram-sources'),
    api('/admin/sync-logs?limit=8')
  ]);
  const latestTelegramLog = syncLogs.data.find((item) => item.sync_type === 'telegram-projects');
  const telegramLogs = syncLogs.data.filter((item) => item.sync_type === 'telegram-projects');
  const tabs = adminSubnav([
    { key: 'admin-freelance-projects', label: 'Overview' },
    { key: 'admin-freelance-projects-projects', label: 'Projects' },
    { key: 'admin-freelance-projects-telegram-channels', label: 'Telegram Channels' },
    { key: 'admin-freelance-projects-proposals', label: 'Proposals' }
  ]);

  if (state.route === 'admin-freelance-projects-telegram-channels') {
    return `${adminSectionHead('Freelance Projects Management', 'Manage Telegram channels under the Freelance Projects section.', `<button class="button primary js-admin-sync-telegram-sources" type="button">Run Telegram Import</button>`)}${tabs}${await adminTelegramChannelsView()}`;
  }

  if (state.route === 'admin-freelance-projects-proposals') {
    return `
      ${adminSectionHead('Freelance Projects Management', 'Freelancer proposals now live inside the Freelance Projects section.', `<button class="button secondary js-admin-export-json" data-export="proposals" type="button">Export Proposals</button>`)}
      ${tabs}
      ${await adminProposalsView()}
    `;
  }

  if (state.route === 'admin-freelance-projects-projects') {
    return `
      ${adminSectionHead('Freelance Projects Management', 'Imported project listing with source visibility, budget, skills, contact links, and existing sync logic preserved.', `<button class="button secondary js-admin-export-json" data-export="freelance-projects" type="button">Export Freelance Projects</button>`)}
      ${tabs}
      <div class="filters-grid admin-filters-row">
        <input class="field" placeholder="Search project title, skill, source..." />
        <input class="field" placeholder="Source filter" />
        <input class="field" placeholder="Status filter" />
        <div class="empty">Telegram every 6 hours</div>
        <div class="empty">Last Sync: ${formatDate(latestTelegramLog?.completed_at || telegramSources.data[0]?.last_synced_at)}</div>
      </div>
      <section class="panel">
        ${buildAdminTable([
          { label: 'Project Title', key: 'project_title' },
          { label: 'Source Channel', key: 'source_name' },
          { label: 'Skills', key: 'skills' },
          { label: 'Budget', key: 'budget', render: (row) => `${row.currency || 'INR'} ${row.budget || 'TBD'}` },
          { label: 'Posted Date', key: 'posted_date', render: (row) => formatDate(row.posted_date) },
          { label: 'View Details', key: 'id', render: (row) => `<button class="button tiny light js-public-project-open" data-id="${row.id}" type="button">View Details</button>` },
          { label: 'Open Telegram Source', key: 'original_message_url', render: (row) => row.original_message_url ? `<a href="${row.original_message_url}" target="_blank" rel="noreferrer">Open</a>` : (row.contact_link ? `<a href="${row.contact_link}" target="_blank" rel="noreferrer">Open</a>` : '-') },
          { label: 'Status', key: 'status' }
        ], projects.data, 'No freelance projects yet.')}
      </section>
    `;
  }

  if (state.route === 'admin-freelance-projects') {
    const activeProjects = projects.data.filter((item) => String(item.status).toLowerCase() === 'published').length;
    return `
      ${adminSectionHead('Freelance Projects Management', 'Overview of imported projects, source health, proposal tracking, and automation status across freelance feeds.', `<button class="button primary js-admin-sync-telegram-sources" type="button">Run Telegram Sync Now</button>`)}
      ${tabs}
      <div class="admin-metrics">
        ${adminStatCard('Total Projects', projects.data.length, 'Imported project records')}
        ${adminStatCard('Active Projects', activeProjects, 'Published project listings')}
        ${adminStatCard('Telegram Channels', telegramSources.data.length, 'Configured Telegram sources')}
        ${adminStatCard('Proposals Sent', proposals.data.length, 'Freelancer proposals submitted')}
      </div>
      <div class="admin-two-col">
        <section class="panel">
          <h2>Latest Sync Status</h2>
          <div class="history-stack">
            <div class="history-row stacked"><strong>Telegram tracking</strong><span>Every 6 hours</span></div>
            <div class="history-row stacked"><strong>Other platforms</strong><span>Every 6 hours</span></div>
            <div class="history-row stacked"><strong>Last message</strong><span>${previewSnippet(latestTelegramLog?.message, 'No Telegram sync has run yet.')}</span></div>
          </div>
        </section>
        <section class="panel">
          <h2>Latest Imported Projects</h2>
          ${buildAdminTable([
            { label: 'Project Title', key: 'project_title' },
            { label: 'Source', key: 'source_name' },
            { label: 'Budget', key: 'budget', render: (row) => `${row.currency || 'INR'} ${row.budget || 'TBD'}` },
            { label: 'Status', key: 'status' }
          ], projects.data.slice(0, 6), 'No imported projects yet.')}
        </section>
      </div>
    `;
  }

  return `
    ${adminSectionHead('Freelance Projects Management', 'Manage channels with the current Telegram retrieval flow and edit source records without changing the existing backend behavior.', `<button class="button primary js-admin-sync-telegram-sources" type="button">Run Telegram Sync Now</button>`)}
    ${tabs}
    <div class="admin-two-col">
      <section class="panel">
        <h2>Importer Flow</h2>
        <div class="empty">Telegram Channel â†’ Importer â†’ Parser â†’ Duplicate Check â†’ Quality Rules â†’ Database â†’ Freelance Projects UI</div>
      </section>
      <section class="panel">
        <h2>Latest Sync Status</h2>
        <div class="history-stack">
          <div class="history-row stacked">
            <strong>Automation cadence</strong>
            <span>Every 6 hours</span>
          </div>
          <div class="history-row stacked">
            <strong>Last synced</strong>
            <span>${formatDate(latestTelegramLog?.completed_at || telegramSources.data[0]?.last_synced_at)}</span>
          </div>
          <div class="history-row stacked">
            <strong>Last message</strong>
            <span>${previewSnippet(latestTelegramLog?.message, 'No Telegram sync has run yet.')}</span>
          </div>
        </div>
      </section>
    </div>
    <div class="admin-two-col admin-form-layout">
      <section class="panel">
        <h2>Add Freelance Project</h2>
        <form id="admin-freelance-project-form" class="form-stack">
          <input class="field" name="project_title" placeholder="Project Title" required />
          <input class="field" name="budget" placeholder="Budget" />
          <input class="field" name="skills" placeholder="Skills" />
          <input class="field" name="source_name" placeholder="Source" />
          <input class="field" name="contact_link" placeholder="Contact Link" />
          <input class="field" name="posted_date" placeholder="Posted Date" />
          <select class="field" name="status">
            <option value="published">Published</option>
            <option value="hidden">Hidden</option>
          </select>
          <textarea class="textarea" name="description" placeholder="Project Description"></textarea>
          <button class="button primary" type="submit">Save Freelance Project</button>
        </form>
      </section>
      <section class="panel">
        <h2>Latest Proposals</h2>
        ${buildAdminTable([
          { label: 'Freelancer Name', key: 'name' },
          { label: 'Project Title', key: 'project_title' },
          { label: 'Email', key: 'email' },
          { label: 'Status', key: 'status' }
        ], proposals.data.slice(0, 6), 'No proposals yet.')}
      </section>
    </div>
    <section class="panel">
      <h2>Freelance Projects</h2>
      ${buildAdminTable([
        { label: 'Project Title', key: 'project_title' },
        { label: 'Budget', key: 'budget', render: (row) => `${row.currency || 'INR'} ${row.budget || 'TBD'}` },
        { label: 'Skills', key: 'skills' },
        { label: 'Source Channel', key: 'source_name' },
        { label: 'Original Telegram URL', key: 'original_message_url', render: (row) => row.original_message_url ? `<a href="${row.original_message_url}" target="_blank" rel="noreferrer">Open</a>` : previewSnippet(row.source_link, '-') },
        { label: 'Contact Link', key: 'contact_link', render: (row) => row.contact_link ? `<a href="${row.contact_link}" target="_blank" rel="noreferrer">Open</a>` : '-' },
        { label: 'Posted Date', key: 'posted_date', render: (row) => formatDate(row.posted_date) },
        { label: 'Status', key: 'status' }
      ], projects.data, 'No freelance projects yet.')}
    </section>
    <div class="admin-two-col">
      <section class="panel">
        <h2>Duplicate Projects</h2>
        ${buildAdminTable([
          { label: 'Channel', key: 'source_name' },
          { label: 'Message', key: 'message' },
          { label: 'Completed', key: 'completed_at', render: (row) => formatDate(row.completed_at) }
        ], telegramLogs.filter((item) => /duplicate|skipped/i.test(item.message || '')), 'No duplicate freelance projects recorded yet.')}
      </section>
      <section class="panel">
        <h2>Rejected Projects</h2>
        ${buildAdminTable([
          { label: 'Channel', key: 'source_name' },
          { label: 'Message', key: 'message' },
          { label: 'Completed', key: 'completed_at', render: (row) => formatDate(row.completed_at) }
        ], telegramLogs.filter((item) => /rejected/i.test(item.message || '')), 'No rejected projects recorded yet.')}
      </section>
    </div>
  `;
}

async function adminTelegramChannelsView() {
  const result = await api('/admin/telegram-sources');
  return `
    <div class="content-grid admin-form-layout">
      <section class="panel">
        <h2>Add Channel</h2>
        <form id="admin-telegram-source-form" class="form-stack">
          <input type="hidden" name="telegram_source_id" />
          <input class="field" name="channel_name" placeholder="Channel Name" required />
          <input class="field" name="channel_ref" placeholder="Channel Username/Link" required />
          <select class="field" name="status">
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <button class="button primary" type="submit">Save Channel</button>
        </form>
      </section>
      <section class="panel">
        <h2>Tracking Status</h2>
        ${infoRows([
          { label: 'Configured Channels', value: String(result.data.length) },
          { label: 'Active Channels', value: String(result.data.filter((item) => item.status === 'active').length) },
          { label: 'Automation', value: 'Telegram every 6 hours' }
        ])}
      </section>
      <section class="panel full-width-section">
        <div class="panel-head">
          <h2>Telegram Channels</h2>
          <span class="status">${result.data.length} channels</span>
        </div>
        ${buildAdminTable([
          { label: 'Channel Name', key: 'channel_name' },
          { label: 'Channel URL', key: 'channel_ref', render: (row) => row.channel_ref ? `<a class="portal-url" href="${row.channel_ref}" target="_blank" rel="noreferrer">${previewSnippet(row.channel_ref, '-')}</a>` : '-' },
          { label: 'Active', key: 'status', render: (row) => `<span class="${getStatusClass(row.status)}">${row.status === 'active' ? 'Yes' : 'No'}</span>` },
          { label: 'Last Sync', key: 'last_synced_at', render: (row) => formatDate(row.last_synced_at) },
          { label: 'Projects Imported', key: 'total_projects_fetched', render: (row) => String(row.total_projects_fetched || 0) },
          { label: 'Error Message', key: 'last_error_message', render: (row) => previewSnippet(row.last_error_message, '-') },
          {
            label: 'Actions',
            key: 'id',
            render: (row) => `
              <div class="portal-actions">
                <button class="button tiny secondary js-admin-sync-telegram-source" data-id="${row.id}" data-channel="${escapeHtml(row.channel_name || 'Channel')}" type="button">Sync Now</button>
                <button class="button tiny secondary js-admin-edit-telegram-source" data-id="${row.id}" type="button">Edit</button>
                <button class="button tiny danger js-admin-delete-telegram-source" data-id="${row.id}" type="button">Disable</button>
              </div>
            `
          }
        ], result.data, 'No Telegram channels added yet.', 'company-portals-table')}
      </section>
    </div>
  `;
}

async function adminApplicationsView() {
  const result = await api('/admin/applications');
  return `
    ${adminSectionHead('Candidate Applications', 'Searchable application visibility with status management, resume preview, date context, and export support.', `<button class="button secondary js-admin-export-json" data-export="applications" type="button">Export Excel</button>`)}
    <div class="filters-grid">
      <input class="field" placeholder="Search candidates, jobs, emails..." />
      <input class="field" placeholder="Status Filter" />
      <input class="field" placeholder="From Date" />
      <input class="field" placeholder="To Date" />
      <div class="empty">Resume preview stays scrollable where resume text exists.</div>
    </div>
    <section class="panel">
      ${buildAdminTable([
        { label: 'Candidate Name', key: 'full_name' },
        { label: 'Job Title', key: 'recruiter_job_title' },
        { label: 'Applied Job', key: 'company_name' },
        { label: 'Email', key: 'email' },
        { label: 'Phone', key: 'phone' },
        { label: 'Experience', key: 'experience' },
        { label: 'Resume Preview', key: 'resume_file', render: (row) => row.resume_file ? `<a href="${row.resume_file}" target="_blank" rel="noreferrer">Download Resume</a>` : (row.resume_text ? `<div class="resume-preview-box">${previewSnippet(row.resume_text, '-')}</div>` : '-') },
        { label: 'Status', key: 'status', render: (row) => `<select class="field compact js-admin-application-status" data-id="${row.id}"><option ${row.status === 'New' ? 'selected' : ''}>New</option><option ${row.status === 'Interview Process' ? 'selected' : ''}>Interview Process</option><option ${row.status === 'Shortlisted' ? 'selected' : ''}>Shortlisted</option><option ${row.status === 'Selected' ? 'selected' : ''}>Selected</option><option ${row.status === 'Rejected' ? 'selected' : ''}>Rejected</option></select>` },
        { label: 'Notes', key: 'cover_note', render: (row) => previewSnippet(row.cover_note, '-') },
        { label: 'Applied Date', key: 'created_at', render: (row) => formatDate(row.created_at) }
      ], result.data, 'No candidate applications yet.')}
    </section>
  `;
}

async function adminUsersView() {
  const result = await api('/admin/users');
  const users = (result.data || []).filter((user) => {
    const q = normalizeOptimizerText(state.adminUserSearch);
    return !q || normalizeOptimizerText([user.name, user.email, user.role].join(' ')).includes(q);
  });
  return `
    ${adminSectionHead('Admin - Users', 'Search and review user accounts while keeping the current admin data flow untouched.', `<button class="button secondary js-admin-export-json" data-export="users" type="button">Export Excel</button>`)}
    <section class="panel">
      <div class="panel-head panel-head-with-tools">
        <div class="search-shell table-search-shell">
          <span class="search-icon">${headerIcons.search}</span>
          <input class="header-search" id="admin-users-search" placeholder="Search users by name or email" value="${escapeHtml(state.adminUserSearch)}" />
        </div>
        <button class="button light" type="button">Filters</button>
      </div>
      ${buildAdminTable([
        { label: 'Name', key: 'name', render: (row) => `<div class="user-table-name">${logoAvatar(row.name || row.email || 'User', 'slate')}<div><strong>${escapeHtml(row.name || 'User')}</strong></div></div>` },
        { label: 'Email', key: 'email' },
        { label: 'Role', key: 'role', render: (row) => capitalizeStatus(row.role || 'user') },
        { label: 'Status', key: 'status', render: () => `<span class="status status-selected">Active</span>` },
        { label: 'Joined On', key: 'created_at', render: (row) => formatDate(row.created_at) },
        { label: 'Action', key: 'id', render: () => `<button class="icon-action-btn" type="button" aria-label="User action" title="User action">⋯</button>` }
      ], users, 'No users found yet.')}
    </section>
  `;
}

async function adminProposalsView() {
  const result = await api('/admin/freelance-proposals');
  return `
    <section class="panel">
      ${buildAdminTable([
        { label: 'Freelancer Name', key: 'name' },
        { label: 'Project Title', key: 'project_title' },
        { label: 'Email', key: 'email' },
        { label: 'Expected Budget', key: 'expected_budget' },
        { label: 'Delivery Time', key: 'delivery_time' },
        { label: 'Status', key: 'status', render: (row) => `<select class="field compact js-admin-proposal-status" data-id="${row.id}"><option ${row.status === 'submitted' ? 'selected' : ''}>submitted</option><option ${row.status === 'reviewed' ? 'selected' : ''}>reviewed</option><option ${row.status === 'accepted' ? 'selected' : ''}>accepted</option><option ${row.status === 'rejected' ? 'selected' : ''}>rejected</option></select>` },
        { label: 'Submitted Date', key: 'created_at', render: (row) => formatDate(row.created_at) }
      ], result.data, 'No freelance proposals yet.')}
    </section>
  `;
}

async function adminReportsView() {
  const [overview, syncLogs] = await Promise.all([
    api('/admin/dashboard-stats'),
    api('/admin/sync-logs?limit=20')
  ]);
  const counts = overview.data.counts;

  return `
    ${adminSectionHead('Reports', 'Use report filters conceptually across company jobs, freelance projects, applications, proposals, users, email history, and optimizer history.', `<button class="button primary js-admin-export-json" data-export="reports-summary" type="button">Export Summary</button>`)}
    <div class="admin-metrics admin-dashboard-grid">
      ${adminStatCard('Users', counts.totalUsers, 'All users')}
      ${adminStatCard('Applications', counts.totalApplications, 'Candidate applications')}
      ${adminStatCard('Proposals', counts.totalProposals, 'Freelance proposals')}
      ${adminStatCard('Company Jobs', counts.totalCompanyCareerJobs, 'Company jobs')}
      ${adminStatCard('Freelance Projects', counts.totalFreelanceProjects, 'Freelance projects')}
      ${adminStatCard('Telegram Channels', counts.totalTelegramChannels, 'Configured channels')}
      ${adminStatCard('Company Portals', counts.totalCompanyPortals, 'Configured portals')}
      ${adminStatCard('AI Providers Active', counts.activeAiProviders, 'Configured providers')}
      ${adminStatCard('Failed Imports', counts.failedImports, 'Sync failures')}
    </div>
    <section class="panel">
      <h2>Filters</h2>
      <div class="filters-grid">
        <input class="field" placeholder="From Date" />
        <input class="field" placeholder="To Date" />
        <input class="field" placeholder="Job Type" />
        <input class="field" placeholder="Status" />
        <input class="field" placeholder="Source" />
      </div>
    </section>
    <section class="panel export-grid">
      <button class="button secondary js-admin-export-json" data-export="company-jobs" type="button">Company Jobs</button>
      <button class="button secondary js-admin-export-json" data-export="freelance-projects" type="button">Freelance Projects</button>
      <button class="button secondary js-admin-export-json" data-export="applications" type="button">Applications</button>
      <button class="button secondary js-admin-export-json" data-export="proposals" type="button">Proposals</button>
      <button class="button secondary js-admin-export-json" data-export="users" type="button">Users</button>
    </section>
    <section class="panel">
      <h2>Sync Status Logs</h2>
      ${buildAdminTable([
        { label: 'Sync Type', key: 'sync_type' },
        { label: 'Source', key: 'source_name' },
        { label: 'Status', key: 'status' },
        { label: 'Message', key: 'message' },
        { label: 'Count', key: 'records_count' },
        { label: 'Started', key: 'started_at', render: (row) => formatDate(row.started_at) },
        { label: 'Completed', key: 'completed_at', render: (row) => formatDate(row.completed_at) }
      ], syncLogs.data, 'No sync logs recorded yet.')}
    </section>
  `;
}

async function adminAiIntegrationView() {
  const result = await api('/admin/ai-providers');
  return `
    ${adminSectionHead('AI Integration', 'Add or update Groq and Gemini keys securely. Career Optimizer and Email Assistant will prefer active provider assignments, otherwise existing fallback logic stays in place.')}
    <div class="admin-two-col admin-form-layout">
      <section class="panel">
        <h2>Provider Configuration</h2>
        <form id="admin-ai-provider-form" class="form-stack">
          <select class="field" name="provider_name" required>
            <option value="groq">Groq</option>
            <option value="gemini">Gemini</option>
            <option value="openai">OpenAI</option>
          </select>
          <div class="password-field">
            <input class="field" id="admin-ai-key-input" name="api_key" type="password" placeholder="API Key" />
            <button class="button secondary tiny" id="admin-ai-toggle-key" type="button">Show</button>
          </div>
          <select class="field" name="status">
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <div class="admin-checklist">
            <label><input type="checkbox" name="usage_for" value="Career Optimizer" checked /> Career Optimizer</label>
            <label><input type="checkbox" name="usage_for" value="Email Assistant" /> Email Assistant</label>
            <label><input type="checkbox" name="usage_for" value="Resume Analyzer" /> Resume Analyzer</label>
            <label><input type="checkbox" name="usage_for" value="Candidate Matching" /> Candidate Matching</label>
          </div>
          <div class="table-actions">
            <button class="button secondary" id="admin-ai-test-btn" type="button">Test Connection</button>
            <button class="button primary" type="submit">Save</button>
          </div>
        </form>
      </section>
      <section class="panel ai-provider-usage-panel">
        <h2>Active Provider Usage</h2>
        ${buildAdminTable([
          { label: 'Provider Name', key: 'provider_name' },
          { label: 'Masked Key', key: 'masked_key' },
          { label: 'Status', key: 'status' },
          {
            label: 'Usage For',
            key: 'usage_for',
            render: (row) => Array.isArray(row.usage_for) && row.usage_for.length
              ? `<div class="usage-chip-list">${row.usage_for.map((item) => `<span class="usage-chip">${item}</span>`).join('')}</div>`
              : '-'
          },
          { label: 'Updated', key: 'updated_at', render: (row) => formatDate(row.updated_at) }
        ], result.data, 'No AI providers configured yet.', 'ai-provider-table')}
      </section>
    </div>
  `;
}

async function adminSettingsView() {
  return `
    ${adminSectionHead('Settings', 'Admin settings remain protected and separate from the normal user workspace settings.')}
    <div class="admin-two-col">
      <section class="panel">${await profileView()}</section>
      <section class="panel">${changePasswordView()}</section>
    </div>
  `;
}

async function adminView() {
  return adminDashboardView();
}

async function notificationsView() {
  const result = await api('/notifications');
  const head = state.route === 'admin-notifications'
    ? adminSectionHead('Notifications', 'Admin notification visibility stays in the separate admin layout.')
    : pageHead('Notifications', 'Your notifications');
  return `${head}${result.data.map((item) => `<div class="panel"><strong>${item.title}</strong><p>${item.message}</p></div>`).join('') || '<div class="empty">No notifications yet.</div>'}`;
}

async function helpCenterView() {
  const result = await api('/help-center');
  return `
    ${state.route === 'admin-help'
      ? adminSectionHead('Help Center', 'Support requests for the admin workspace and platform operations.')
      : pageHead('Help Center', 'Support requests')}
    <div class="split">
      <section class="panel">
        <form id="help-form" class="form-stack">
          <input class="field" name="subject" placeholder="Subject" />
          <textarea class="textarea" name="message" placeholder="How can we help?"></textarea>
          <button class="button primary" type="submit">Submit Help Request</button>
        </form>
      </section>
      <section class="panel">
        ${result.data.map((item) => `<div class="history-row stacked"><strong>${item.subject}</strong><span>${item.message}</span></div>`).join('') || '<div class="empty">No help requests yet.</div>'}
      </section>
    </div>
  `;
}

async function profileView() {
  const result = await api('/profile');
  const profile = result.data || {};
  return `
    ${compactPageHeader({
      eyebrow: 'Profile',
      title: 'My Profile',
      copy: 'Manage your signed-in profile, job matching inputs, and career links in one clean workspace.',
      className: 'management-header'
    })}
    ${buildProfileSummaryCard(profile, {
      action: '<span class="status">Signed-in profile</span>',
      caption: 'This profile is reused across the dashboard, company-career match panel, optimizer, and recruiter outreach.'
    })}
    <div class="profile-workspace-grid">
      <section class="panel profile-page-card">
        <form id="profile-form" class="form-stack profile-form-grid">
          <input class="field" name="name" value="${profile.name || ''}" placeholder="Full name" required />
          <input class="field" name="email" value="${profile.email || ''}" placeholder="Email" disabled />
          <input class="field" name="phone" value="${profile.phone || ''}" placeholder="Phone" required />
          <input class="field" name="current_role" value="${profile.current_role || ''}" placeholder="Current role" />
          <input class="field" name="preferred_job_role" value="${profile.preferred_job_role || ''}" placeholder="Preferred job role" />
          <input class="field" name="experience" value="${profile.experience || ''}" placeholder="Experience" />
          <input class="field" name="skills" value="${profile.skills || ''}" placeholder="Skills (comma separated)" required />
          <input class="field" name="preferred_location" value="${profile.preferred_location || ''}" placeholder="Preferred location" />
          <input class="field" name="current_location" value="${profile.current_location || ''}" placeholder="Current location" />
          <input class="field" name="work_mode" value="${profile.work_mode || ''}" placeholder="Work mode" />
          <input class="field" name="expected_salary" value="${profile.expected_salary || ''}" placeholder="Expected salary" />
          <input class="field" name="notice_period" value="${profile.notice_period || ''}" placeholder="Notice period" />
          <input class="field" name="preferred_job_type" value="${profile.preferred_job_type || ''}" placeholder="Preferred job type" />
          <input class="field" name="linkedin_url" value="${profile.linkedin_url || ''}" placeholder="LinkedIn URL" />
          <input class="field" name="naukri_url" value="${profile.naukri_url || ''}" placeholder="Naukri URL" />
          <input class="field" name="resume_url" value="${profile.resume_url || ''}" placeholder="Resume URL" required />
          <input class="field" name="avatar_url" value="${profile.avatar_url || ''}" placeholder="Profile photo URL" />
          <textarea class="textarea profile-bio-field" name="bio" placeholder="Professional summary / bio">${profile.bio || ''}</textarea>
          <button class="button primary" type="submit">Update Profile</button>
        </form>
      </section>
      ${renderJobIntelligencePanel(profile, {
        job_title: profile.current_role || 'Your target role',
        job_description: [profile.bio, profile.skills, profile.preferred_job_type, profile.preferred_location].filter(Boolean).join('\n'),
        skills: profile.skills || '',
        work_mode: profile.preferred_job_type || ''
      }, 'LinkedIn + Naukri Assistant')}
    </div>
  `;
}

function changePasswordView() {
  return `${pageHead('Change Password', 'Route available from Settings')}${'<div class="panel"><div class="empty">Password change endpoint is not available in the current backend.</div></div>'}`;
}

async function pageContent() {
  const resolved = resolveRoute();
  state.route = resolved.key;

  if (state.route === 'login') {
    return loginView();
  }
  if (state.route === 'register') {
    return registerView();
  }

  switch (state.route) {
    case 'public-home':
      return publicHomeView();
    case 'public-jobs':
      return publicJobsView();
    case 'public-walkin-drives':
      return publicWalkinDrivesView();
    case 'public-smart-job-match':
      return publicSmartJobMatchView();
    case 'public-company-careers':
      return publicCompanyCareersView(resolved.detailId);
    case 'public-freelance':
      return publicFreelanceView(resolved.detailId);
    case 'public-career-optimizer':
      return publicCareerOptimizerView();
    case 'public-email-assistant':
      return publicEmailAssistantView();
    case 'dashboard':
      return dashboardViewModern();
    case 'recruiter-jobs':
      return recruiterJobsView();
    case 'smart-job-match':
      return smartJobMatchView();
    case 'walkin-drives':
      return walkinDrivesView();
    case 'company-jobs':
      return companyJobsView();
    case 'freelance-projects':
      return freelanceProjectsView();
    case 'profile-optimizer':
      return profileOptimizerView();
    case 'recruiter-email':
      return recruiterEmailView();
    case 'my-activity':
      return myActivityView();
    case 'admin':
      return adminView();
    case 'admin-job-openings':
    case 'admin-job-openings-jobs':
    case 'admin-job-openings-applications':
      return adminJobOpeningsView();
    case 'admin-walkin-drives':
      return adminWalkinDrivesView();
    case 'admin-company-careers':
    case 'admin-company-careers-jobs':
    case 'admin-company-careers-portals':
    case 'admin-company-careers-diagnostics':
    case 'admin-company-careers-imports':
      return adminCompanyCareersView();
    case 'admin-freelance-projects':
    case 'admin-freelance-projects-projects':
    case 'admin-freelance-projects-telegram-channels':
    case 'admin-freelance-projects-proposals':
      return adminFreelanceProjectsView();
    case 'admin-applications':
      return adminApplicationsView();
    case 'admin-users':
      return adminUsersView();
    case 'admin-external-sources':
      return adminExternalSourcesView();
    case 'admin-ai-integration':
      return adminAiIntegrationView();
    case 'admin-help':
      return helpCenterView();
    case 'admin-reports':
      return adminReportsView();
    case 'admin-settings':
      return adminSettingsView();
    case 'notifications':
      return notificationsView();
    case 'help-center':
      return helpCenterView();
    case 'profile':
      return profileView();
    case 'change-password':
      return changePasswordView();
    default:
      return '<div class="empty">Page not found.</div>';
  }
}

async function render() {
  const root = document.getElementById('app');
  const publicMode = isPublicPath();
  document.body.classList.toggle('theme-dark', state.themeMode === 'dark');

  if (!publicMode && !state.token && !['/', '/register'].includes(currentPath())) {
    state.route = 'login';
    root.innerHTML = loginView();
    bindAll();
    return;
  }

  if (!publicMode && state.token && !state.user) {
    await loadUser();
  }

  try {
    const content = await pageContent();
    root.innerHTML = ['login', 'register'].includes(state.route) ? `${content}${overlayView()}` : shellView(content);
    document.title = state.route.startsWith('public')
      ? `MJOrbit - ${publicRoutes[state.route]?.label || 'Public'}`
      : `MJOrbit - ${(adminRoutes[state.route] || privateRoutes[state.route] || authRoutes[state.route] || { label: 'Login' }).label}`;
    bindAll();
  } catch (error) {
    state.message = { type: 'error', text: error.message };
    root.innerHTML = shellView('<div class="empty">Unable to load page data.</div>');
    bindAll();
  }
}

function bindModal() {
  document.getElementById('modal-dismiss')?.addEventListener('click', closeModal);
  document.getElementById('modal-close')?.addEventListener('click', (event) => {
    if (event.target.id === 'modal-close') {
      closeModal();
    }
  });

  document.getElementById('public-apply-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const jobId = event.target.dataset.jobId;
    const payload = formDataObject(event.target);
    payload.candidate_session_id = state.publicSessionId;
    await withPending('Submitting application...', async () => {
      await api(`/public/recruiter-jobs/${jobId}/apply`, { method: 'POST', body: JSON.stringify(payload) });
      state.modal = null;
      setToast('success', `Thank you ${payload.full_name || 'Candidate'}, your application was submitted successfully.`);
    });
  });

  document.getElementById('public-career-profile-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const payload = formDataObject(event.target);
    payload.candidate_session_id = state.publicSessionId;
    await withPending('Saving career profile...', async () => {
      const result = await api('/public/company-career-profile', { method: 'POST', body: JSON.stringify(payload) });
      state.publicCandidateProfile = result.data;
      saveJson(PUBLIC_PROFILE_KEY, result.data);
      state.modal = null;
      setToast('success', 'Career profile saved successfully.');
    });
  });

  document.getElementById('public-freelancer-profile-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const payload = formDataObject(event.target);
    payload.candidate_session_id = state.publicSessionId;
    await withPending('Saving freelancer profile...', async () => {
      const result = await api('/public/freelancer-profile', { method: 'POST', body: JSON.stringify(payload) });
      state.publicFreelancerProfile = result.data;
      saveJson(PUBLIC_FREELANCER_KEY, result.data);
      state.modal = null;
      setToast('success', 'Freelancer profile saved successfully.');
    });
  });

  document.getElementById('public-proposal-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const projectId = event.target.dataset.projectId;
    const payload = formDataObject(event.target);
    payload.candidate_session_id = state.publicSessionId;
    await withPending('Submitting proposal...', async () => {
      await api(`/public/freelance-projects/${projectId}/proposals`, { method: 'POST', body: JSON.stringify(payload) });
      state.modal = null;
      setToast('success', 'Freelance proposal submitted successfully.');
    });
  });

  document.getElementById('admin-walkin-drive-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const id = String(event.target.dataset.id || '').trim();
    const method = id ? 'PUT' : 'POST';
    const path = id ? `/admin/walkin-drives/${id}` : '/admin/walkin-drives';
    await api(path, { method, body: JSON.stringify(formDataObject(event.target)) });
    state.modal = null;
    setToast('success', id ? 'Walk-in drive updated successfully.' : 'Walk-in drive created successfully.');
    render();
  });
}

function bindAll() {
  bindModal();

  document.querySelectorAll('[data-overlay-close]').forEach((button) => {
    button.addEventListener('click', () => {
      state.overlay = null;
      render();
    });
  });
  document.querySelectorAll('[data-toast-close]').forEach((button) => {
    button.addEventListener('click', () => {
      state.toast = null;
      render();
    });
  });
  document.querySelectorAll('[data-password-toggle]').forEach((button) => {
    button.addEventListener('click', () => {
      const form = document.getElementById(button.dataset.passwordToggle);
      if (!form) {
        return;
      }
      const passwordFields = form.querySelectorAll('input[type="password"], input[type="text"][name="password"], input[type="text"][name="confirm_password"]');
      const nextType = [...passwordFields].some((field) => field.type === 'password') ? 'text' : 'password';
      passwordFields.forEach((field) => {
        field.type = nextType;
      });
      button.textContent = nextType === 'password' ? 'Show' : 'Hide';
    });
  });

  document.getElementById('login-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    await withPending('Signing you in...', async () => {
      const result = await api('/auth/login', { method: 'POST', body: JSON.stringify(formDataObject(event.target)) });
      state.token = result.token;
      state.user = result.user;
      localStorage.setItem('mjorbit_token', result.token);
      setToast('success', 'Login successful.');
      navigateTo('dashboard', { replace: true });
    });
  });

  document.getElementById('register-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const payload = formDataObject(event.target);
    const missing = requireFields(payload, ['name', 'email', 'phone', 'password', 'confirm_password', 'skills', 'resume_url']);
    if (missing.length) {
      setToast('warning', 'Please complete the required registration fields before creating the account.');
      return;
    }
    await withPending('Creating your MJOrbit account...', async () => {
      if (payload.role === 'recruiter') {
        payload.role = 'candidate';
      }
      const result = await api('/auth/register', { method: 'POST', body: JSON.stringify(payload) });
      state.token = result.token;
      state.user = result.user;
      localStorage.setItem('mjorbit_token', result.token);
      setToast('success', 'Registration successful.');
      navigateTo('dashboard', { replace: true });
    });
  });

  document.querySelectorAll('[data-route]').forEach((button) => {
    button.addEventListener('click', () => navigateTo(button.dataset.route));
  });

  document.querySelectorAll('[data-public-route]').forEach((button) => {
    button.addEventListener('click', () => {
      const routeKey = button.dataset.publicRoute;
      navigateTo(routeKey, { path: publicRoutes[routeKey].path });
    });
  });

  document.querySelectorAll('.js-matching-tab').forEach((button) => {
    button.addEventListener('click', () => {
      state.matchingJobsTab = button.dataset.tab || 'mjorbit';
      render();
    });
  });

  document.querySelectorAll('.js-walkin-filter').forEach((button) => {
    button.addEventListener('click', () => {
      state.walkinDashboardFilter = button.dataset.filter || 'today';
      render();
    });
  });

  document.querySelectorAll('.js-admin-walkin-tab').forEach((button) => {
    button.addEventListener('click', () => {
      state.adminWalkinTab = button.dataset.tab || 'pending';
      render();
    });
  });

  document.getElementById('public-menu-btn')?.addEventListener('click', () => {
    state.publicMenuOpen = !state.publicMenuOpen;
    render();
  });
  document.getElementById('public-header-backdrop')?.addEventListener('click', () => {
    state.publicMenuOpen = false;
    render();
  });

  document.getElementById('mobile-menu-btn')?.addEventListener('click', () => {
    state.mobileSidebarOpen = !state.mobileSidebarOpen;
    render();
  });
  document.querySelectorAll('.js-header-sidebar-toggle, .js-sidebar-collapse-toggle').forEach((button) => {
    button.addEventListener('click', () => {
      state.sidebarCollapsed = !state.sidebarCollapsed;
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(state.sidebarCollapsed));
      render();
    });
  });
  document.querySelectorAll('.js-mobile-sidebar-close').forEach((button) => {
    button.addEventListener('click', () => {
      state.mobileSidebarOpen = false;
      render();
    });
  });
  document.getElementById('sidebar-backdrop')?.addEventListener('click', () => {
    state.mobileSidebarOpen = false;
    render();
  });
  document.getElementById('settings-btn')?.addEventListener('click', () => {
    state.settingsOpen = !state.settingsOpen;
    render();
  });
  document.getElementById('logout-btn')?.addEventListener('click', logout);
  document.getElementById('profile-menu-btn')?.addEventListener('click', () => navigateTo(isAdminSection() ? 'admin-settings' : 'profile'));
  document.getElementById('settings-menu-btn')?.addEventListener('click', () => navigateTo(isAdminSection() ? 'admin-settings' : 'profile'));
  document.getElementById('notifications-btn')?.addEventListener('click', () => navigateTo('notifications'));
  document.getElementById('theme-btn')?.addEventListener('click', () => {
    state.themeMode = state.themeMode === 'dark' ? 'light' : 'dark';
    localStorage.setItem('mjorbit_theme_mode', state.themeMode);
    render();
  });
  document.getElementById('global-search-input')?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      const query = event.target.value.toLowerCase();
      if (query.includes('company')) navigateTo('company-jobs');
      else if (query.includes('freelance')) navigateTo('freelance-projects');
      else if (query.includes('email')) navigateTo('recruiter-email');
      else navigateTo('recruiter-jobs');
    }
  });
  document.getElementById('public-global-search')?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      const query = event.target.value.toLowerCase();
      if (query.includes('company')) navigateTo('public-company-careers', { path: '/public/company-careers' });
      else if (query.includes('freelance')) navigateTo('public-freelance', { path: '/public/freelance' });
      else if (query.includes('optimizer')) navigateTo('public-career-optimizer', { path: '/public/career-optimizer' });
      else if (query.includes('email')) navigateTo('public-email-assistant', { path: '/public/email-assistant' });
      else navigateTo('public-jobs', { path: '/public/jobs' });
    }
  });
  document.getElementById('public-home-search-btn')?.addEventListener('click', () => {
    state.publicRecruiterFilters.q = document.getElementById('public-home-keyword')?.value.trim() || '';
    state.publicRecruiterFilters.location = document.getElementById('public-home-location')?.value.trim() || '';
    navigateTo('public-jobs', { path: '/public/jobs' });
  });
  document.getElementById('public-home-keyword')?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      document.getElementById('public-home-search-btn')?.click();
    }
  });
  document.getElementById('public-home-location')?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      document.getElementById('public-home-search-btn')?.click();
    }
  });
  document.getElementById('public-jobs-filter-btn')?.addEventListener('click', () => {
    state.publicRecruiterFilters = {
      q: document.getElementById('public-jobs-search')?.value.trim() || '',
      location: document.getElementById('public-jobs-location')?.value.trim() || '',
      experience: document.getElementById('public-jobs-experience')?.value.trim() || '',
      job_type: document.getElementById('public-jobs-type')?.value.trim() || '',
      skills: document.getElementById('public-jobs-skills')?.value.trim() || ''
    };
    render();
  });
  document.getElementById('public-jobs-reset-btn')?.addEventListener('click', () => {
    state.publicRecruiterFilters = { q: '', location: '', experience: '', job_type: '', skills: '' };
    render();
  });

  document.querySelectorAll('[data-public-recruiter-job]').forEach((card) => {
    card.addEventListener('click', () => {
      state.selectedRecruiterJobId = Number(card.dataset.publicRecruiterJob);
      render();
    });
  });
  document.querySelectorAll('[data-public-company-job]').forEach((card) => {
    card.addEventListener('click', () => {
      const id = Number(card.dataset.publicCompanyJob);
      state.selectedCompanyJobId = id;
      window.history.pushState({}, '', `/public/company-careers/${id}`);
      render();
    });
  });
  document.querySelectorAll('[data-public-project]').forEach((card) => {
    card.addEventListener('click', () => {
      const id = Number(card.dataset.publicProject);
      state.selectedProjectId = id;
      window.history.pushState({}, '', `/public/freelance/${id}`);
      render();
    });
  });
  document.querySelectorAll('.js-public-project-open').forEach((button) => {
    button.addEventListener('click', () => {
      const id = Number(button.dataset.id);
      state.selectedProjectId = id;
      window.history.pushState({}, '', `/public/freelance/${id}`);
      render();
    });
  });

  document.querySelectorAll('.js-public-apply').forEach((button) => {
    button.addEventListener('click', async () => {
      const jobId = Number(button.dataset.jobId);
      const result = await api(`/public/recruiter-jobs/${jobId}`);
      openModal('Apply for Job Opening', buildApplicationModal(result.data));
    });
  });
  document.getElementById('open-career-profile-btn')?.addEventListener('click', () => openModal('Save My Career Profile', buildCareerProfileModal(state.publicCandidateProfile || {})));
  document.getElementById('open-freelancer-profile-btn')?.addEventListener('click', () => openModal('Save Freelancer Profile', buildFreelancerProfileModal(state.publicFreelancerProfile || {})));

  document.querySelectorAll('.js-public-proposal').forEach((button) => {
    button.addEventListener('click', async () => {
      const id = Number(button.dataset.id);
      const result = await api(`/public/freelance-projects/${id}`);
      openModal('Submit Proposal', buildProposalModal(result.data));
    });
  });

  document.querySelectorAll('.js-public-save').forEach((button) => {
    button.addEventListener('click', () => {
      const type = button.dataset.type;
      const id = Number(button.dataset.id);
      const current = state.publicSaved[type] || [];
      state.publicSaved[type] = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
      saveJson(PUBLIC_SAVED_KEY, state.publicSaved);
      render();
    });
  });

  document.getElementById('admin-job-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const payload = formDataObject(event.target);
    const jobId = payload.job_id ? Number(payload.job_id) : null;
    const walkinDriveId = payload.walkin_drive_id ? Number(payload.walkin_drive_id) : null;
    const isWalkinDrive = payload.is_walkin_drive === 'on';
    delete payload.job_id;
    delete payload.walkin_drive_id;
    delete payload.is_walkin_drive;
    await api(jobId ? `/recruiter-jobs/${jobId}` : '/recruiter-jobs', {
      method: jobId ? 'PUT' : 'POST',
      body: JSON.stringify(payload)
    });
    if (isWalkinDrive) {
      const jobsResult = await api('/recruiter-jobs');
      const savedJob = jobId
        ? jobsResult.data.find((item) => item.id === jobId)
        : jobsResult.data.find((item) => item.title === payload.title && item.company_name === payload.company_name);
      await api(walkinDriveId ? `/recruiter/walkin-drives/${walkinDriveId}` : '/recruiter/walkin-drives', {
        method: walkinDriveId ? 'PUT' : 'POST',
        body: JSON.stringify({
          job_id: savedJob?.id || jobId,
          company_name: payload.company_name,
          role_title: payload.title,
          experience: payload.experience,
          walkin_date: payload.walkin_date,
          reporting_time: payload.reporting_time,
          venue: payload.venue,
          city: payload.city || payload.location,
          contact_person: payload.contact_person,
          registration_required: payload.registration_required,
          official_source_url: payload.official_source_url,
          eligibility: payload.eligibility,
          documents_required: payload.documents_required,
          instructions: payload.instructions,
          source_type: 'recruiter',
          source_name: 'Recruiter Submission'
        })
      });
    }
    setMessage('success', jobId ? 'Job opening updated.' : 'Job opening created.');
    navigateTo('admin-job-openings', { replace: true });
  });

  document.querySelectorAll('.js-admin-edit-job').forEach((button) => {
    button.addEventListener('click', async () => {
      const [result, walkinResult] = await Promise.all([api('/recruiter-jobs'), api('/admin/walkin-drives?status=all')]);
      const job = result.data.find((item) => item.id === Number(button.dataset.id));
      const walkin = walkinResult.data.find((item) => Number(item.job_id) === Number(button.dataset.id));
      const form = document.getElementById('admin-job-form');
      if (!job || !form) {
        return;
      }
      form.job_id.value = job.id;
      form.walkin_drive_id.value = walkin?.id || '';
      form.title.value = job.title || '';
      form.company_name.value = job.company_name || '';
      form.job_type.value = job.job_type || '';
      form.location.value = job.location || '';
      form.experience.value = job.experience || '';
      form.skills.value = job.skills || '';
      form.description.value = job.description || '';
      form.status.value = job.status || 'active';
      if (form.is_walkin_drive) form.is_walkin_drive.checked = Boolean(walkin);
      form.walkin_date.value = walkin?.walkin_date ? String(walkin.walkin_date).slice(0, 10) : '';
      form.reporting_time.value = walkin?.reporting_time || '';
      form.venue.value = walkin?.venue || '';
      form.city.value = walkin?.city || '';
      form.contact_person.value = walkin?.contact_person || '';
      form.registration_required.value = walkin?.registration_required ? 'true' : 'false';
      form.official_source_url.value = walkin?.official_source_url || '';
      form.eligibility.value = walkin?.eligibility || '';
      form.documents_required.value = walkin?.documents_required || '';
      form.instructions.value = walkin?.instructions || '';
      document.getElementById('job-walkin-fields')?.classList.toggle('hidden', !walkin);
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  document.querySelectorAll('.js-admin-delete-job').forEach((button) => {
    button.addEventListener('click', async () => {
      await api(`/recruiter-jobs/${button.dataset.id}`, { method: 'DELETE' });
      setMessage('success', 'Job opening deleted.');
      navigateTo('admin-job-openings', { replace: true });
    });
  });

  document.querySelectorAll('.js-admin-jobs-filter').forEach((button) => {
    button.addEventListener('click', () => {
      state.adminJobsFilter = button.dataset.filter || 'all';
      render();
    });
  });

  document.getElementById('admin-company-job-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    await api('/company-jobs', { method: 'POST', body: JSON.stringify(formDataObject(event.target)) });
    setMessage('success', 'Company career job saved.');
    navigateTo('admin-company-careers', { replace: true });
  });

  document.getElementById('admin-company-source-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const payload = formDataObject(event.target);
    const sourceId = payload.source_id ? Number(payload.source_id) : null;
    delete payload.source_id;
    await api(sourceId ? `/admin/company-sources/${sourceId}` : '/admin/company-sources', {
      method: sourceId ? 'PUT' : 'POST',
      body: JSON.stringify(payload)
    });
    setMessage('success', sourceId ? 'Company portal updated.' : 'Company portal saved.');
    navigateTo('admin-company-careers-portals', { replace: true });
  });

  document.querySelectorAll('.js-admin-sync-company-sources').forEach((button) => {
    button.addEventListener('click', async () => {
      const result = await api('/admin/company-sources/sync', { method: 'POST' });
      setMessage('success', result.message || 'Company portals synced.');
      render();
    });
  });

  document.querySelectorAll('.js-admin-sync-company-source').forEach((button) => {
    button.addEventListener('click', async () => {
      const result = await api(`/admin/company-sources/${button.dataset.id}/sync`, { method: 'POST' });
      setMessage(result.data?.totalInserted > 0 ? 'success' : 'error', result.message || `${button.dataset.company || 'Company'} sync finished.`);
      render();
    });
  });

  document.querySelectorAll('.js-admin-clean-company-sources').forEach((button) => {
    button.addEventListener('click', async () => {
      const result = await api('/admin/company-sources/cleanup', { method: 'POST' });
      setMessage('success', result.message || 'Imported company jobs cleaned.');
      render();
    });
  });

  document.querySelectorAll('.js-admin-cleanup-old-company-jobs').forEach((button) => {
    button.addEventListener('click', async () => {
      await withPending('Please wait, loading company career cleanup...', async () => {
        const result = await api('/admin/company-careers/cleanup-old-jobs', { method: 'DELETE' });
        setMessage('success', result.message || 'Old company career jobs removed successfully.');
        render();
      });
    });
  });

  document.querySelectorAll('.js-admin-test-company-import').forEach((button) => {
    button.addEventListener('click', async () => {
      const result = await api(`/admin/company-sources/${button.dataset.id}/test-import`, { method: 'POST' });
      state.adminCompanyDiagnosticsResult = result.data || null;
      setMessage('success', `${result.data?.source?.company_name || 'Company'} diagnostics refreshed.`);
      render();
    });
  });

  document.querySelectorAll('.js-admin-edit-company-source').forEach((button) => {
    button.addEventListener('click', async () => {
      const result = await api('/admin/company-sources');
      const source = result.data.find((item) => item.id === Number(button.dataset.id));
      const form = document.getElementById('admin-company-source-form');
      if (!source || !form) {
        return;
      }
      form.source_id.value = source.id;
      form.company_name.value = source.company_name || '';
      form.source_url.value = source.source_url || '';
      form.portal_type.value = source.portal_type || 'custom_html';
      form.parser_mode.value = source.parser_mode || 'paginated_jobs_page';
      form.supported_countries.value = source.supported_countries || 'India';
      form.supported_categories.value = source.supported_categories || '';
      form.status.value = source.status || 'active';
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  document.querySelectorAll('.js-admin-view-company-source-jobs').forEach((button) => {
    button.addEventListener('click', async () => {
      state.adminCompanyFilters.company = button.dataset.company || '';
      navigateTo('admin-company-careers-jobs', { replace: true });
    });
  });

  document.getElementById('admin-external-source-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const payload = formDataObject(event.target);
    const sourceId = payload.source_id ? Number(payload.source_id) : null;
    delete payload.source_id;
    await api(sourceId ? `/admin/external-sources/${sourceId}` : '/admin/external-sources', {
      method: sourceId ? 'PUT' : 'POST',
      body: JSON.stringify(payload)
    });
    setMessage('success', sourceId ? 'External source updated.' : 'External source saved.');
    navigateTo('admin-external-sources', { replace: true });
  });

  document.querySelectorAll('.js-admin-edit-external-source').forEach((button) => {
    button.addEventListener('click', async () => {
      const result = await api('/external-sources');
      const source = result.data.find((item) => item.id === Number(button.dataset.id));
      const form = document.getElementById('admin-external-source-form');
      if (!source || !form) {
        return;
      }
      form.source_id.value = source.id;
      form.name.value = source.name || '';
      form.base_url_template.value = source.base_url_template || '';
      form.country.value = source.country || 'India';
      form.is_active.value = source.is_active ? 'true' : 'false';
      form.notes.value = source.notes || '';
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  document.querySelectorAll('.js-admin-delete-external-source').forEach((button) => {
    button.addEventListener('click', async () => {
      await api(`/admin/external-sources/${button.dataset.id}`, { method: 'DELETE' });
      setMessage('success', 'External source deleted.');
      navigateTo('admin-external-sources', { replace: true });
    });
  });

  document.getElementById('admin-freelance-project-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    await api('/freelance-projects', { method: 'POST', body: JSON.stringify(formDataObject(event.target)) });
    setMessage('success', 'Freelance project saved.');
    navigateTo('admin-freelance-projects', { replace: true });
  });

  document.getElementById('admin-telegram-source-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const payload = formDataObject(event.target);
    const sourceId = payload.telegram_source_id ? Number(payload.telegram_source_id) : null;
    delete payload.telegram_source_id;
    await api(sourceId ? `/admin/telegram-sources/${sourceId}` : '/admin/telegram-sources', {
      method: sourceId ? 'PUT' : 'POST',
      body: JSON.stringify(payload)
    });
    setMessage('success', sourceId ? 'Telegram channel updated.' : 'Telegram channel saved.');
    navigateTo('admin-freelance-projects-telegram-channels', { replace: true });
  });

  document.querySelectorAll('.js-admin-sync-telegram-sources').forEach((button) => {
    button.addEventListener('click', async () => {
      const result = await api('/admin/telegram-sources/sync', { method: 'POST' });
      setMessage('success', result.message || 'Telegram channels synced.');
      render();
    });
  });

  document.querySelectorAll('.js-admin-sync-telegram-source').forEach((button) => {
    button.addEventListener('click', async () => {
      const result = await api(`/admin/telegram-sources/${button.dataset.id}/sync`, { method: 'POST' });
      setMessage(result.data?.status === 'failed' ? 'error' : 'success', result.message || `${button.dataset.channel || 'Telegram channel'} sync finished.`);
      render();
    });
  });

  document.querySelectorAll('.js-admin-edit-telegram-source').forEach((button) => {
    button.addEventListener('click', async () => {
      const result = await api('/admin/telegram-sources');
      const source = result.data.find((item) => item.id === Number(button.dataset.id));
      const form = document.getElementById('admin-telegram-source-form');
      if (!source || !form) {
        return;
      }
      form.telegram_source_id.value = source.id;
      form.channel_name.value = source.channel_name || '';
      form.channel_ref.value = source.channel_ref || '';
      form.status.value = source.status || 'active';
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  document.querySelectorAll('.js-admin-delete-telegram-source').forEach((button) => {
    button.addEventListener('click', async () => {
      const result = await api('/admin/telegram-sources');
      const source = result.data.find((item) => item.id === Number(button.dataset.id));
      if (!source) {
        return;
      }
      await api(`/admin/telegram-sources/${button.dataset.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          channel_name: source.channel_name,
          channel_ref: source.channel_ref,
          status: 'inactive'
        })
      });
      setMessage('success', 'Telegram channel disabled.');
      render();
    });
  });

  document.querySelectorAll('.js-admin-application-status').forEach((select) => {
    select.addEventListener('change', async () => {
      await api(`/admin/applications/${select.dataset.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: select.value })
      });
      setMessage('success', 'Application status updated.');
    });
  });

  document.querySelectorAll('.js-admin-proposal-status').forEach((select) => {
    select.addEventListener('change', async () => {
      await api(`/admin/freelance-proposals/${select.dataset.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: select.value })
      });
      setMessage('success', 'Proposal status updated.');
    });
  });

  document.querySelectorAll('.js-admin-export-json').forEach((button) => {
    button.addEventListener('click', async () => {
      const exportKey = button.dataset.export;
      const dataMap = {
        'company-jobs': () => api('/company-jobs'),
        'freelance-projects': () => api('/freelance-projects'),
        applications: () => api('/admin/applications'),
        proposals: () => api('/admin/freelance-proposals'),
        users: () => api('/admin/users'),
        'reports-summary': async () => {
          const [users, applications, proposals, careers, freelancers] = await Promise.all([
            api('/admin/users'),
            api('/admin/applications'),
            api('/admin/freelance-proposals'),
            api('/admin/candidate-career-profiles'),
            api('/admin/freelancer-profiles')
          ]);
          return {
            success: true,
            data: {
              users: users.data,
              applications: applications.data,
              proposals: proposals.data,
              candidateProfiles: careers.data,
              freelancerProfiles: freelancers.data
            }
          };
        }
      };
      if (!dataMap[exportKey]) {
        return;
      }
      const result = await dataMap[exportKey]();
      downloadJsonFile(`${exportKey}.json`, result.data);
    });
  });

  document.getElementById('admin-ai-provider-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const payload = formDataObject(event.target);
    payload.usage_for = Array.from(event.target.querySelectorAll('input[name="usage_for"]:checked')).map((input) => input.value);
    await withPending('Saving AI provider configuration...', async () => {
      await api('/admin/ai-providers', { method: 'POST', body: JSON.stringify(payload) });
      setMessage('success', 'AI provider configuration saved.');
      navigateTo('admin-ai-integration', { replace: true });
    });
  });

  document.getElementById('admin-ai-test-btn')?.addEventListener('click', async () => {
    const form = document.getElementById('admin-ai-provider-form');
    if (!form) {
      return;
    }
    const payload = formDataObject(form);
    const usageFor = Array.from(form.querySelectorAll('input[name="usage_for"]:checked')).map((input) => input.value);
    await withPending('Testing AI provider connection...', async () => {
      await api('/admin/ai-providers/test', {
        method: 'POST',
        body: JSON.stringify({
          provider_name: payload.provider_name,
          api_key: payload.api_key,
          usage_for: usageFor
        })
      });
      setMessage('success', 'AI provider test connection passed.');
    });
  });

  document.getElementById('admin-ai-toggle-key')?.addEventListener('click', () => {
    const input = document.getElementById('admin-ai-key-input');
    const button = document.getElementById('admin-ai-toggle-key');
    if (!input || !button) {
      return;
    }
    input.type = input.type === 'password' ? 'text' : 'password';
    button.textContent = input.type === 'password' ? 'Show' : 'Hide';
  });

  document.querySelectorAll('.js-public-company-mark').forEach((button) => {
    button.addEventListener('click', () => {
      const id = Number(button.dataset.id);
      if (!state.publicCompanyApplied.includes(id)) {
        state.publicCompanyApplied.push(id);
        saveJson(PUBLIC_COMPANY_APPLIED_KEY, state.publicCompanyApplied);
      }
      setToast('success', 'Marked as applied.');
    });
  });

  document.getElementById('public-optimizer-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const payload = formDataObject(event.target);
    payload.candidate_session_id = state.publicSessionId;
    try {
      await withPending('Please wait...', async () => {
        const result = await api('/public/profile-optimizer/run', { method: 'POST', body: JSON.stringify(payload) });
        state.optimizerTab = 'match-analysis';
        state.latestOptimizerResult = result.data;
        setMessage('success', 'Career optimizer completed successfully.');
        render();
      });
    } catch (error) {
      setMessage('error', error.message || 'Unable to run the career optimizer right now. Please try again.');
      render();
    }
  });

  document.querySelectorAll('[data-optimizer-tab]').forEach((button) => {
    button.addEventListener('click', () => {
      state.optimizerTab = button.dataset.optimizerTab || 'match-analysis';
      render();
    });
  });
  document.querySelectorAll('[data-job-insight-tab]').forEach((button) => {
    button.addEventListener('click', () => {
      state.jobInsightTab = button.dataset.jobInsightTab || 'resume-match';
      render();
    });
  });

  document.querySelectorAll('.js-optimizer-rerun').forEach((button) => {
    button.addEventListener('click', () => {
      document.querySelector('#public-optimizer-form, #private-optimizer-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  document.getElementById('public-optimizer-header-run')?.addEventListener('click', () => {
    document.getElementById('public-optimizer-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  document.querySelectorAll('.js-optimizer-download-suggestions').forEach((button) => {
    button.addEventListener('click', () => {
      withPending('Preparing optimizer download...', async () => {
        downloadTextFile('mjorbit-optimizer-report.txt', decodeURIComponent(button.dataset.report || ''));
        setMessage('success', 'Optimizer report downloaded.');
      });
    });
  });

  document.querySelectorAll('.js-optimizer-print').forEach((button) => {
    button.addEventListener('click', () => {
      const report = buildOptimizerReport(state.latestOptimizerResult);
      if (!report) {
        return;
      }
      const printWindow = window.open('', '_blank', 'width=1100,height=800');
      if (!printWindow) {
        setMessage('error', 'Allow pop-ups to download the match report PDF.');
        return;
      }
      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>MJOrbit ATS Match Report</title>
            <style>
              body { font-family: Inter, Arial, sans-serif; padding: 28px; color: #0f172a; }
              h1, h2, h3 { margin: 0 0 12px; }
              .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin: 18px 0; }
              .card { border: 1px solid #dbe4ef; border-radius: 16px; padding: 16px; }
              .score { font-size: 34px; font-weight: 800; color: #1d4ed8; }
              ul { padding-left: 20px; }
              p, li { line-height: 1.55; }
            </style>
          </head>
          <body>
            <h1>MJOrbit ATS Match Report</h1>
            <p>Generated on ${escapeHtml(formatDate(report.result.created_at || new Date().toISOString()))}</p>
            <div class="grid">
              <div class="card"><h3>Overall Match Score</h3><div class="score">${report.overallMatch}%</div><p>${escapeHtml(report.selectionStatus)}</p></div>
              <div class="card"><h3>Final Recommendation</h3><p>${escapeHtml(report.finalRecommendation)}</p></div>
            </div>
            <div class="grid">
              <div class="card"><h3>Matched Skills</h3><p>${escapeHtml(report.matchedSkills.join(', ') || 'None identified')}</p></div>
              <div class="card"><h3>Missing Skills</h3><p>${escapeHtml(report.missingSkills.join(', ') || 'None identified')}</p></div>
            </div>
            <div class="card">
              <h3>Improvement Plan</h3>
              <ul>${report.improvementPlan.map((step) => `<li><strong>${escapeHtml(step.title)}:</strong> ${escapeHtml(step.detail)}</li>`).join('')}</ul>
            </div>
            <div class="card">
              <h3>LinkedIn Update</h3>
              <p>${formatOptimizerMultiline(report.linkedinCopy)}</p>
            </div>
            <div class="card">
              <h3>Naukri Update</h3>
              <p>${formatOptimizerMultiline(report.naukriCopy)}</p>
            </div>
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
    });
  });

  document.querySelectorAll('.js-public-optimizer-download-report').forEach((button) => {
    button.addEventListener('click', () => {
      withPending('Preparing match report...', async () => {
        downloadTextFile('mjorbit-match-report.txt', decodeURIComponent(button.dataset.report || ''));
        setMessage('success', 'Match report downloaded.');
      });
    });
  });

  document.querySelectorAll('.js-copy').forEach((button) => {
    button.addEventListener('click', async () => {
      await navigator.clipboard.writeText(decodeURIComponent(button.dataset.copy || ''));
      setToast('success', 'Copied to clipboard.');
    });
  });

  const publicEmailForm = document.getElementById('public-email-form');
  if (publicEmailForm) {
    publicEmailForm.querySelectorAll('.public-email-input').forEach((field) => {
      field.addEventListener('input', () => {
        state.publicEmailResult = buildEmailPreview(formDataObject(publicEmailForm));
      });
    });
    document.querySelectorAll('[data-public-tone]').forEach((button) => {
      button.addEventListener('click', () => {
        state.publicEmailTone = button.dataset.publicTone || 'Professional';
        const toneInput = publicEmailForm.querySelector('input[name="tone"]');
        if (toneInput) {
          toneInput.value = state.publicEmailTone;
        }
        state.publicEmailResult = buildEmailPreview(formDataObject(publicEmailForm));
        document.querySelectorAll('[data-public-tone]').forEach((chip) => {
          chip.classList.toggle('active', chip.dataset.publicTone === state.publicEmailTone);
        });
      });
    });
    document.getElementById('public-email-draft')?.addEventListener('click', async () => {
      const payload = formDataObject(publicEmailForm);
      payload.candidate_session_id = state.publicSessionId;
      payload.send_email = false;
      payload.tone = state.publicEmailTone;
      try {
        await withPending('Please wait...', async () => {
          const result = await api('/public/email-assistant/generate', { method: 'POST', body: JSON.stringify(payload) });
          state.publicEmailResult = {
            recruiterEmail: result.data.recruiter_email,
            subject: result.preview.subject,
            body: result.preview.body,
            followUpEmail: result.preview.follow_up_email,
            status: capitalizeStatus(result.transport.status)
          };
          setMessage('success', 'Email generated successfully.');
          render();
        });
      } catch (error) {
        setMessage('error', error.message || 'Unable to generate the email right now. Please try again.');
        render();
      }
    });
    document.getElementById('public-email-download')?.addEventListener('click', () => {
      const currentPreview = state.publicEmailResult || buildEmailPreview(formDataObject(publicEmailForm));
      downloadTextFile('mjorbit-email-preview.txt', [
        `To: ${currentPreview.recruiterEmail}`,
        `Subject: ${currentPreview.subject}`,
        '',
        currentPreview.body || ''
      ].join('\n'));
      setMessage('success', 'Email downloaded.');
    });
    document.getElementById('public-email-reset')?.addEventListener('click', () => {
      publicEmailForm.reset();
      state.publicEmailTone = 'Professional';
      state.publicEmailResult = buildEmailPreview({});
      setMessage('success', 'Email form reset.');
      render();
    });
    document.getElementById('public-email-header-generate')?.addEventListener('click', () => {
      const topic = document.getElementById('public-email-header-topic')?.value.trim() || '';
      const role = document.getElementById('public-email-header-role')?.value.trim() || '';
      const recruiter = document.getElementById('public-email-header-recruiter')?.value.trim() || '';
      const tone = document.getElementById('public-email-header-tone')?.value.trim() || '';
      const topicInput = publicEmailForm.querySelector('input[name="email_topic"]');
      const roleInput = publicEmailForm.querySelector('input[name="current_role"]');
      const recruiterInput = publicEmailForm.querySelector('input[name="recruiter_email"]');
      if (topicInput && topic) topicInput.value = topic;
      if (roleInput && role) roleInput.value = role;
      if (recruiterInput && recruiter) recruiterInput.value = recruiter;
      if (tone) {
        state.publicEmailTone = tone;
        const toneInput = publicEmailForm.querySelector('input[name="tone"]');
        if (toneInput) toneInput.value = tone;
      }
      publicEmailForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  document.getElementById('private-optimizer-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    await withPending('Running career optimizer...', async () => {
      const result = await api('/profile-optimizer/run', { method: 'POST', body: JSON.stringify(formDataObject(event.target)) });
      state.optimizerTab = 'match-analysis';
      state.latestOptimizerResult = result.data;
      setMessage('success', 'Optimizer completed successfully.');
      render();
    });
  });

  const privateEmailForm = document.getElementById('private-email-form');
  if (privateEmailForm) {
    privateEmailForm.querySelectorAll('.private-email-input').forEach((field) => {
      field.addEventListener('input', () => {
        state.emailPreview = buildEmailPreview(formDataObject(privateEmailForm));
        render();
      });
    });
    privateEmailForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      await withPending('Generating email...', async () => {
        const result = await api('/recruiter-email/generate', { method: 'POST', body: JSON.stringify(formDataObject(event.target)) });
        state.emailPreview = {
          recruiterEmail: result.data.recruiter_email,
          subject: result.preview.subject,
          body: result.preview.body,
          status: capitalizeStatus(result.transport.status)
        };
        setMessage('success', result.transport.message);
      });
    });
    document.getElementById('private-email-copy')?.addEventListener('click', async () => {
      await navigator.clipboard.writeText([
        `To: ${state.emailPreview.recruiterEmail}`,
        `Subject: ${state.emailPreview.subject}`,
        '',
        state.emailPreview.body || ''
      ].join('\n'));
      setToast('success', 'Email copied to clipboard.');
    });
    document.getElementById('private-email-download')?.addEventListener('click', () => {
      withPending('Downloading document...', async () => {
        downloadTextFile('mjorbit-private-email.txt', [
          `To: ${state.emailPreview.recruiterEmail}`,
          `Subject: ${state.emailPreview.subject}`,
          '',
          state.emailPreview.body || ''
        ].join('\n'));
        setMessage('success', 'Email downloaded.');
      });
    });
  }

  document.getElementById('private-jobs-filters-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    state.privateJobFilters = { ...state.privateJobFilters, ...formDataObject(event.target) };
    render();
  });

  document.getElementById('walkin-filters-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    state.walkinFilters = { ...state.walkinFilters, ...formDataObject(event.target) };
    render();
  });

  document.querySelectorAll('[data-private-recruiter-job]').forEach((card) => {
    card.addEventListener('click', () => {
      state.selectedRecruiterJobId = Number(card.dataset.privateRecruiterJob);
      render();
    });
  });
  document.querySelectorAll('[data-private-company-job]').forEach((card) => {
    card.addEventListener('click', () => {
      state.selectedCompanyJobId = Number(card.dataset.privateCompanyJob);
      render();
    });
  });
  document.querySelectorAll('[data-private-walkin]').forEach((card) => {
    card.addEventListener('click', () => {
      state.selectedWalkinDriveId = Number(card.dataset.privateWalkin);
      render();
    });
  });

  document.getElementById('private-company-filters-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    state.privateCompanyFilters = { ...state.privateCompanyFilters, ...formDataObject(event.target) };
    render();
  });

  document.getElementById('private-freelance-filters-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    state.privateFreelanceFilters = { ...state.privateFreelanceFilters, ...formDataObject(event.target) };
    render();
  });

  document.getElementById('public-company-filters-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    state.publicCompanyFilters = { ...state.publicCompanyFilters, ...formDataObject(event.target) };
    render();
  });

  document.getElementById('admin-company-filters-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    state.adminCompanyFilters = { ...state.adminCompanyFilters, ...formDataObject(event.target) };
    render();
  });
  document.querySelectorAll('[data-private-project]').forEach((card) => {
    card.addEventListener('click', () => {
      state.selectedProjectId = Number(card.dataset.privateProject);
      render();
    });
  });
  document.querySelectorAll('.js-private-save').forEach((button) => {
    button.addEventListener('click', () => setMessage('success', 'Use the logged-in save flow from your account activity.'));
  });
  document.querySelectorAll('.js-private-apply').forEach((button) => {
    button.addEventListener('click', async () => {
      await api('/job-tracking/mark-applied', { method: 'POST', body: JSON.stringify({ job_type: 'recruiter', job_id: Number(button.dataset.jobId) }) });
      setMessage('success', 'Application tracked.');
    });
  });
  document.querySelectorAll('.js-open-walkin-details').forEach((button) => {
    button.addEventListener('click', async () => {
      const id = Number(button.dataset.id);
      const result = await api(`/user/walkin-drives/${id}`);
      if (result.data) {
        openModal('Walk-in Drive Details', walkinDriveDetailsModal(result.data));
      }
    });
  });
  document.getElementById('job-is-walkin-drive')?.addEventListener('change', (event) => {
    document.getElementById('job-walkin-fields')?.classList.toggle('hidden', !event.target.checked);
  });
  document.querySelectorAll('.js-admin-view-walkin').forEach((button) => {
    button.addEventListener('click', async () => {
      const result = await api('/admin/walkin-drives?status=all');
      const drive = result.data.find((item) => item.id === Number(button.dataset.id));
      if (drive) {
        openModal('Walk-in Drive Details', walkinDriveDetailsModal(drive));
      }
    });
  });
  document.querySelectorAll('.js-admin-edit-walkin').forEach((button) => {
    button.addEventListener('click', async () => {
      const result = await api('/admin/walkin-drives?status=all');
      const drive = result.data.find((item) => item.id === Number(button.dataset.id));
      if (drive) {
        openModal('Edit Walk-in Drive', walkinDriveAdminForm(drive));
      }
    });
  });
  document.querySelectorAll('.js-admin-add-walkin').forEach((button) => {
    button.addEventListener('click', () => {
      openModal('Add Walk-in Drive', walkinDriveAdminForm({
        source_type: 'admin',
        source_name: 'MJOrbit Admin',
        status: 'approved',
        is_verified: true
      }));
    });
  });
  document.querySelectorAll('.js-admin-approve-walkin').forEach((button) => {
    button.addEventListener('click', async () => {
      await api(`/admin/walkin-drives/${button.dataset.id}/approve`, { method: 'PUT' });
      setMessage('success', 'Walk-in drive approved.');
      render();
    });
  });
  document.querySelectorAll('.js-admin-reject-walkin').forEach((button) => {
    button.addEventListener('click', async () => {
      await api(`/admin/walkin-drives/${button.dataset.id}/reject`, { method: 'PUT' });
      setMessage('success', 'Walk-in drive rejected.');
      render();
    });
  });
  document.querySelectorAll('.js-admin-verify-walkin').forEach((button) => {
    button.addEventListener('click', async () => {
      const all = await api('/admin/walkin-drives?status=all');
      const drive = all.data.find((item) => item.id === Number(button.dataset.id));
      if (!drive) {
        return;
      }
      await api(`/admin/walkin-drives/${drive.id}`, {
        method: 'PUT',
        body: JSON.stringify({ ...drive, is_verified: button.dataset.verified === 'true' })
      });
      setMessage('success', 'Walk-in verification updated.');
      render();
    });
  });
  document.querySelectorAll('.js-admin-delete-walkin').forEach((button) => {
    button.addEventListener('click', async () => {
      await api(`/admin/walkin-drives/${button.dataset.id}`, { method: 'DELETE' });
      setMessage('success', 'Walk-in drive deleted.');
      render();
    });
  });
  document.getElementById('admin-walkin-import-source-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const payload = formDataObject(event.target);
    const sourceId = payload.source_id ? Number(payload.source_id) : null;
    delete payload.source_id;
    await api(sourceId ? `/admin/walkin-import-sources/${sourceId}` : '/admin/walkin-import-sources', {
      method: sourceId ? 'PUT' : 'POST',
      body: JSON.stringify(payload)
    });
    setMessage('success', sourceId ? 'Walk-in auto discovery source updated.' : 'Walk-in auto discovery source saved.');
    render();
  });
  document.querySelectorAll('.js-admin-edit-walkin-source').forEach((button) => {
    button.addEventListener('click', async () => {
      const result = await api('/admin/walkin-import-sources');
      const source = result.data.find((item) => item.id === Number(button.dataset.id));
      const form = document.getElementById('admin-walkin-import-source-form');
      if (!source || !form) {
        return;
      }
      form.source_id.value = source.id;
      form.source_name.value = source.source_name || '';
      form.company_name.value = source.company_name || '';
      form.country.value = source.country || 'India';
      form.source_url.value = source.source_url || '';
      form.source_type.value = source.source_type || 'event_page';
      form.scan_frequency.value = source.scan_frequency || '6 hours';
      form.is_active.value = source.is_active ? 'true' : 'false';
      form.notes.value = source.notes || '';
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
  document.querySelectorAll('.js-admin-delete-walkin-source').forEach((button) => {
    button.addEventListener('click', async () => {
      await api(`/admin/walkin-import-sources/${button.dataset.id}`, { method: 'DELETE' });
      setMessage('success', 'Walk-in auto discovery source deleted.');
      render();
    });
  });
  document.querySelectorAll('.js-admin-sync-walkin-imports').forEach((button) => {
    button.addEventListener('click', async () => {
      const result = await api('/admin/walkin-import-sources/sync', { method: 'POST' });
      setMessage('success', result.message || 'Walk-in auto discovery completed.');
      render();
    });
  });
  document.querySelectorAll('.js-private-proposal').forEach((button) => {
    button.addEventListener('click', async () => {
      await api('/freelance-proposals', { method: 'POST', body: JSON.stringify({ project_id: Number(button.dataset.id), proposal_text: 'Interested in this project and ready to discuss scope.', delivery_time: 'Flexible' }) });
      setMessage('success', 'Proposal submitted successfully.');
    });
  });

  document.querySelectorAll('[data-activity-tab]').forEach((button) => {
    button.addEventListener('click', () => {
      state.activityTab = button.dataset.activityTab;
      render();
    });
  });

  document.getElementById('admin-users-search')?.addEventListener('input', (event) => {
    state.adminUserSearch = event.target.value;
    render();
  });

  document.getElementById('help-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    await api('/help-center', { method: 'POST', body: JSON.stringify(formDataObject(event.target)) });
    setMessage('success', 'Help request submitted.');
  });

  document.getElementById('profile-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const payload = formDataObject(event.target);
    const missing = requireFields(payload, ['name', 'phone', 'skills', 'resume_url']);
    if (missing.length) {
      setToast('warning', 'Name, phone, skills, and resume URL are required to keep matching accurate.');
      return;
    }
    await withPending('Saving profile updates...', async () => {
      const result = await api('/profile', { method: 'PUT', body: JSON.stringify(payload) });
      state.user = { ...(state.user || {}), ...(result.data || {}) };
      setToast('success', 'Profile updated successfully.');
    });
  });
}

async function init() {
  window.addEventListener('popstate', render);
  await render();
}

init();

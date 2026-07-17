import axios from 'axios';

import { clearSession, getToken, saveSession } from './authSession';
import { getApiRootUrl } from './runtime';
import { beginRequestLoading, endRequestLoading } from './loadingState';
import { showErrorToast } from './toast';

const API = axios.create({
  baseURL: getApiRootUrl()
});

function getDownloadFilename(headers, fallbackFileName) {
  const disposition = headers?.['content-disposition'] || headers?.['Content-Disposition'] || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  return match?.[1] || fallbackFileName;
}

function downloadBlobResponse(response, fallbackFileName, type) {
  const blob = new Blob([response.data], { type });
  const downloadUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = downloadUrl;
  link.download = getDownloadFilename(response.headers, fallbackFileName);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(downloadUrl);
}

API.interceptors.request.use((config) => {
  if (!config?.meta?.skipGlobalLoading) {
    beginRequestLoading(config?.meta?.loadingMessage || '');
  }

  const token = getToken();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
}, (error) => {
  endRequestLoading();
  return Promise.reject(error);
});

API.interceptors.response.use(
  (response) => {
    if (!response?.config?.meta?.skipGlobalLoading) {
      endRequestLoading();
    }

    return response;
  },
  (error) => {
    if (!error?.config?.meta?.skipGlobalLoading) {
      endRequestLoading();
    }

    if (error?.response?.status === 401) {
      clearSession();
    }

    if (!error?.config?.meta?.skipErrorToast) {
      showErrorToast('Unable to complete request');
    }

    if (!error?.config?.meta?.suppressConsoleError) {
      // eslint-disable-next-line no-console
      console.error('API request failed:', error);
    }

    return Promise.reject(error);
  }
);

export const adminLogin = async (payload) => {
  const response = await API.post('/auth/admin-login', payload);
  saveSession(response.data);
  return response;
};
export const registerAccount = (formData) =>
  API.post('/auth/register', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });

export const requestPassword = (payload) => API.post('/auth/request-password', payload);
export const logout = () => API.post('/auth/logout', null, {
  meta: { loadingMessage: 'Please wait...' }
});
export const getSessionProfile = () => API.get('/auth/me', {
  meta: { loadingMessage: 'Loading profile...' }
});
export const changePassword = (payload) => API.post('/auth/change-password', payload);
export const updateAdminProfile = (payload) => API.put('/auth/profile', payload);
export const updateAuthenticatedProfile = (formData) =>
  API.put('/auth/profile', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    meta: { loadingMessage: 'Updating profile...' }
  });

export const getAdminDashboard = () => API.get('/admin/dashboard', {
  meta: { loadingMessage: 'Loading dashboard...' }
});
export const getMjOrbitDashboard = () => API.get('/dashboard', {
  meta: { loadingMessage: 'Loading dashboard...' }
});
export const getAdminJobs = () => API.get('/admin/jobs', {
  meta: { loadingMessage: 'Loading jobs...' }
});
export const createJob = (payload) => API.post('/admin/jobs', payload, {
  meta: { loadingMessage: 'Saving changes...' }
});
export const updateJob = (id, payload) => API.put(`/admin/jobs/${id}`, payload, {
  meta: { loadingMessage: 'Saving changes...' }
});
export const deleteJob = (id) => API.delete(`/admin/jobs/${id}`, {
  meta: { loadingMessage: 'Saving changes...' }
});
export const getJobRoles = () => API.get('/job-roles');
export const createJobRole = (payload) => API.post('/job-roles', payload);

export const getAdminProfiles = (params = {}) => API.get('/admin/profiles', {
  params,
  meta: { loadingMessage: 'Loading applications...' }
});
export const getAdminProfileById = (id) => API.get(`/admin/profiles/${id}`);
export const updateAdminProfileResume = (id, formData) =>
  API.put(`/admin/profiles/${id}/resume`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
export const updateAdminProfileStatus = (id, status) =>
  API.patch(`/admin/profiles/${id}/status`, { status });
export const deleteAdminProfileRecord = (id) => API.delete(`/admin/profiles/${id}`);
export const exportAdminProfilesCsv = async (params = {}) => {
  const response = await API.get('/admin/profiles/export-csv', {
    params,
    responseType: 'blob',
    meta: { loadingMessage: 'Exporting Excel...' }
  });

  downloadBlobResponse(response, 'admin-profiles.csv', 'text/csv;charset=utf-8;');
};
export const exportAdminProfilesExcel = async (params = {}) => {
  const response = await API.get('/admin/profiles/export-excel', {
    params,
    responseType: 'blob',
    meta: { loadingMessage: 'Exporting Excel...' }
  });

  downloadBlobResponse(
    response,
    'admin-profiles.xlsx',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
};
export const getNotifications = (params = {}, config = {}) => API.get('/notifications', {
  ...config,
  params
});
export const getUnreadNotificationsCount = () => API.get('/notifications/unread-count', {
  meta: { skipGlobalLoading: true }
});
export const getNotificationRecipients = () => API.get('/notifications/recipients');
export const sendNotification = (payload) => API.post('/notifications', payload);
export const markNotificationRead = (id) => API.patch(`/notifications/${id}/read`);
export const markAllNotificationsRead = () => API.patch('/notifications/mark-all-read');
export const deleteNotification = (id) => API.delete(`/notifications/${id}`);
export const clearReadNotifications = () => API.delete('/notifications/clear-read');
export const globalSearch = (q) => API.get('/search/global', {
  params: { q },
  meta: { skipGlobalLoading: true }
});
export const getHelpRequests = () => API.get('/help-requests');
export const createHelpRequest = (payload) => API.post('/help-requests', payload);
export const updateHelpRequestStatus = (id, status) =>
  API.patch(`/help-requests/${id}/status`, { status });

export const getSuperAdminDashboard = () => API.get('/super-admin/dashboard', {
  meta: { loadingMessage: 'Loading dashboard...' }
});
export const getSuperAdminsList = () => API.get('/super-admin/admins');
export const createAdminAccount = (payload) => API.post('/super-admin/admins', payload);
export const updateAdminAccount = (id, payload) => API.put(`/super-admin/admins/${id}`, payload);
export const updateAdminRole = (id, role) => API.patch(`/admins/${id}/role`, { role });
export const resetAdminPassword = (id) => API.post(`/super-admin/admins/${id}/reset-password`);
export const getSuperAdminJobs = () => API.get('/super-admin/jobs');
export const getSuperAdminProfiles = () => API.get('/super-admin/profiles', {
  meta: { loadingMessage: 'Loading applications...' }
});
export const exportSuperAdminProfilesExcel = async (params = {}) => {
  const response = await API.get('/super-admin/profiles/export-excel', {
    params,
    responseType: 'blob',
    meta: { loadingMessage: 'Exporting Excel...' }
  });

  downloadBlobResponse(
    response,
    'mjorbit-all-profiles.xlsx',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
};
export const getSuperAdminProfileById = (id) => API.get(`/super-admin/profiles/${id}`);
export const updateSuperAdminProfileResume = (id, formData) =>
  API.put(`/super-admin/profiles/${id}/resume`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
export const updateSuperAdminProfileStatus = (id, status) =>
  API.patch(`/super-admin/profiles/${id}/status`, { status });
export const deleteSuperAdminProfile = (id) => API.delete(`/super-admin/profiles/${id}`);
export const getSuperAdminAds = () => API.get('/super-admin/ads');
export const createSuperAdminAd = (formData) =>
  API.post('/super-admin/ads', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
export const deleteSuperAdminAd = (id) => API.delete(`/super-admin/ads/${id}`);
export const getPasswordRequests = () => API.get('/super-admin/password-requests');
export const resolvePasswordRequest = (id) => API.put(`/super-admin/password-requests/${id}/resolve`);

export const getPublicJob = (slug) => API.get(`/public/jobs/${slug}`);
export const getPublicJobById = (id) => API.get(`/public/jobs/by-id/${id}`);
export const getPublicJobs = () => API.get('/public/jobs', {
  meta: { skipGlobalLoading: true, skipErrorToast: true, suppressConsoleError: true }
});
export const getPublicJobRoles = () => API.get('/public/job-roles');
export const getPublicAds = (page) => API.get('/public/ads', { params: { page } });
export const getPublicJobsByRole = (roleName) =>
  API.get(`/public/jobs/by-role/${encodeURIComponent(roleName)}`, {
    meta: { skipGlobalLoading: true, skipErrorToast: true, suppressConsoleError: true }
  });
export const submitPublicApplication = (slug, formData) =>
  API.post(`/public/jobs/${slug}/apply`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
export const submitPublicApplicationById = (id, formData) =>
  API.post(`/public/jobs/by-id/${id}/apply`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });

export const getCompanyJobs = (params = {}) => API.get('/company-jobs', {
  params,
  meta: { skipErrorToast: true, suppressConsoleError: true }
});
export const getCompanyJobById = (id) => API.get(`/company-jobs/${id}`);
export const getMjOrbitAdminOverview = () => API.get('/admin/overview');
export const getCompanyPortals = () => API.get('/admin/company-portals');
export const createCompanyPortal = (payload) => API.post('/admin/company-portals', payload, {
  meta: { loadingMessage: 'Saving changes...' }
});
export const updateCompanyPortal = (id, payload) => API.put(`/admin/company-portals/${id}`, payload, {
  meta: { loadingMessage: 'Saving changes...' }
});
export const deleteCompanyPortal = (id) => API.delete(`/admin/company-portals/${id}`, {
  meta: { loadingMessage: 'Saving changes...' }
});
export const runCompanyPortalImport = (id) =>
  API.post(id ? `/admin/company-portals/${id}/import` : '/admin/company-portals/import', null, {
    meta: { loadingMessage: 'Syncing company careers...' }
  });
export const getAdminCompanyJobs = () => API.get('/admin/company-jobs');
export const createAdminCompanyJob = (payload) => API.post('/admin/company-jobs', payload);
export const updateAdminCompanyJob = (id, payload) => API.put(`/admin/company-jobs/${id}`, payload);
export const deleteAdminCompanyJob = (id) => API.delete(`/admin/company-jobs/${id}`);
export const collectAdminCompanyJobs = () => API.post('/admin/company-jobs/collect');
export const cleanupImportedCompanyJobs = () => API.post('/admin/company-jobs/cleanup-imports');

export const getFreelanceProjects = () => API.get('/freelance-projects', {
  meta: { loadingMessage: 'Fetching freelance projects...', skipErrorToast: true, suppressConsoleError: true }
});
export const getFreelanceProjectById = (id) => API.get(`/freelance-projects/${id}`);
export const getTelegramChannels = () => API.get('/admin/telegram-channels');
export const createTelegramChannel = (payload) => API.post('/admin/telegram-channels', payload);
export const updateTelegramChannel = (id, payload) => API.put(`/admin/telegram-channels/${id}`, payload);
export const deleteTelegramChannel = (id) => API.delete(`/admin/telegram-channels/${id}`);
export const runTelegramChannelImport = (id) =>
  API.post(id ? `/admin/telegram-channels/${id}/import` : '/admin/telegram-channels/import');
export const getAdminFreelanceProjects = () => API.get('/admin/freelance-projects');
export const createAdminFreelanceProject = (payload) => API.post('/admin/freelance-projects', payload);
export const updateAdminFreelanceProject = (id, payload) => API.put(`/admin/freelance-projects/${id}`, payload);
export const deleteAdminFreelanceProject = (id) => API.delete(`/admin/freelance-projects/${id}`);
export const importTelegramProjects = () => API.post('/admin/freelance/import-telegram');
export const importTelegramText = (payload) => API.post('/admin/freelance/import-telegram-text', payload);
export const submitFreelanceProposal = (payload) => API.post('/freelance-proposals', payload);
export const getAdminApplications = (params = {}) => API.get('/admin/applications', {
  params,
  meta: { loadingMessage: 'Loading applications...' }
});
export const updateAdminApplicationStatus = (id, status) => API.patch(`/admin/applications/${id}/status`, { status });
export const getAdminProposals = (params = {}) => API.get('/admin/proposals', { params });
export const updateAdminProposalStatus = (id, status) => API.patch(`/admin/proposals/${id}/status`, { status });

export const toggleSavedJob = (payload) => API.post('/saved-jobs', payload);
export const getSavedJobs = () => API.get('/saved-jobs');
export const getJobTracking = () => API.get('/job-tracking');
export const markJobTracking = (payload) => API.post('/job-tracking', payload);

export const getProfileOptimizerRuns = () => API.get('/profile-optimizer');
export const runProfileOptimizer = (payload) => API.post('/profile-optimizer', payload);
export const getProfileOptimizerRun = (id) => API.get(`/profile-optimizer/${id}`);
export const downloadProfileOptimizerResume = async (id) => {
  const response = await API.get(`/profile-optimizer/${id}/download/docx`, {
    responseType: 'blob',
    meta: { loadingMessage: 'Downloading document...' }
  });
  downloadBlobResponse(
    response,
    'optimized_resume.docx',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  );
};
export const downloadProfileOptimizerReportPdf = async (id) => {
  const response = await API.get(`/profile-optimizer/${id}/report.pdf`, {
    responseType: 'blob',
    meta: { loadingMessage: 'Downloading document...' }
  });
  downloadBlobResponse(response, 'match_report.pdf', 'application/pdf');
};

export const createRecruiterEmail = (payload) => API.post('/recruiter-email', payload);
export const getRecruiterEmailHistory = () => API.get('/recruiter-email/history');

export const getReportsSummary = (params = {}) => API.get('/reports', { params });
export const getExportRecords = (type, params = {}) => API.get('/export', { params: { type, ...params } });
export const getAiIntegrationProviders = () => API.get('/admin/ai-providers');
export const saveAiIntegrationProvider = (payload) => API.post('/admin/ai-providers', payload, {
  meta: { loadingMessage: 'Saving changes...' }
});
export const testAiIntegrationProvider = (payload) => API.post('/admin/ai-providers/test', payload, {
  meta: { loadingMessage: 'Testing AI key...' }
});

export default API;

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import AdminLayout from './components/AdminLayout';
import AdminPanelRoute from './components/AdminPanelRoute';
import Layout from './components/Layout';
import { LoadingProvider } from './components/LoadingProvider';
import ProtectedRoute from './components/ProtectedRoute';
import { ToastProvider } from './components/ToastProvider';
import AllUsers from './pages/admin/AllUsers';
import AdminProfile from './pages/admin/AdminProfile';
import CreateJob from './pages/admin/CreateJob';
import Dashboard from './pages/admin/Dashboard';
import Jobs from './pages/admin/Jobs';
import ProfileView from './pages/admin/ProfileView';
import CreateLink from './pages/admin/createLink';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import AdminCompanyJobsPage from './pages/mjorbit/AdminCompanyJobsPage';
import AdminFreelanceProjectsPage from './pages/mjorbit/AdminFreelanceProjectsPage';
import CompanyJobDetailPage from './pages/mjorbit/CompanyJobDetailPage';
import CompanyJobsPage from './pages/mjorbit/CompanyJobsPage';
import FreelanceProjectDetailPage from './pages/mjorbit/FreelanceProjectDetailPage';
import FreelanceProjectsPage from './pages/mjorbit/FreelanceProjectsPage';
import MyApplicationsPage from './pages/mjorbit/MyApplicationsPage';
import OrbitDashboard from './pages/mjorbit/OrbitDashboard';
import ProfileOptimizerPage from './pages/mjorbit/ProfileOptimizerPage';
import UserProfile from './pages/mjorbit/UserProfile';
import ProfileOptimizerResultPage from './pages/mjorbit/ProfileOptimizerResultPage';
import RecruiterEmailHistoryPage from './pages/mjorbit/RecruiterEmailHistoryPage';
import RecruiterEmailPage from './pages/mjorbit/RecruiterEmailPage';
import ReportsPage from './pages/mjorbit/ReportsPage';
import SavedJobsPage from './pages/mjorbit/SavedJobsPage';
import AdminApplicationsPage from './pages/mjorbit/admin/AdminApplicationsPage';
import AdminCompanyCareersPage from './pages/mjorbit/admin/AdminCompanyCareersPage';
import AdminCompanyPortalsPage from './pages/mjorbit/admin/AdminCompanyPortalsPage';
import AdminDashboardPage from './pages/mjorbit/admin/AdminDashboardPage';
import AdminFreelanceProjectsHubPage from './pages/mjorbit/admin/AdminFreelanceProjectsHubPage';
import AdminFreelancerProfilesPage from './pages/mjorbit/admin/AdminFreelancerProfilesPage';
import AdminJobOpeningsPage from './pages/mjorbit/admin/AdminJobOpeningsPage';
import AdminProposalsPage from './pages/mjorbit/admin/AdminProposalsPage';
import AdminReportsHubPage from './pages/mjorbit/admin/AdminReportsHubPage';
import AdminTelegramChannelsPage from './pages/mjorbit/admin/AdminTelegramChannelsPage';
import CandidateForm from './pages/public/candidateForm';
import HomePublic from './pages/public/HomePublic';
import JobsPublic from './pages/public/JobsPublic';
import Success from './pages/public/Success';
import HelpCenterPage from './pages/shared/HelpCenterPage';
import NotificationsPage from './pages/shared/NotificationsPage';

import CompanyCareersPublic from './pages/public/CompanyCareersPublic';
import FreelanceProjectsPublic from './pages/public/FreelanceProjectsPublic';
import CareerOptimizerPublic from './pages/public/CareerOptimizerPublic';
import EmailAssistantPublic from './pages/public/EmailAssistantPublic';
import CareerOptimizerResultPublic from './pages/public/CareerOptimizerResultPublic';
import EmailAssistantHistoryPublic from './pages/public/EmailAssistantHistoryPublic';


import SettingsPage from './pages/settings/Settings';
import AdminsPage from './pages/super-admin/Admins';
import AdsManagement from './pages/super-admin/AdsManagement';
import SuperAdminDashboard from './pages/super-admin/Dashboard';
import SuperAdminJobs from './pages/super-admin/Jobs';
import SuperAdminProfiles from './pages/super-admin/Profiles';
import { getCurrentAdmin, getDashboardRoute, isAuthenticated } from './services/authSession';

function RouteRedirect({ to }) {
  return <Navigate replace to={to} />;
}

function AdminPanelRootRedirect() {
  const admin = getCurrentAdmin();

  if (!isAuthenticated() || !admin) {
    return <Navigate replace to="/login" />;
  }

  return <Navigate replace to={getDashboardRoute(admin)} />;
}

function AdminAwareRoute({ superAdminElement, adminElement = null, adminRedirectTo = '/dashboard' }) {
  const admin = getCurrentAdmin();

  if (!isAuthenticated() || !admin) {
    return <Navigate replace to="/login" />;
  }

  if (admin.role === 'super_admin') {
    return (
      <AdminPanelRoute>
        <AdminLayout>{superAdminElement}</AdminLayout>
      </AdminPanelRoute>
    );
  }

  if (adminElement) {
    return adminElement;
  }

  return <Navigate replace to={admin.role === 'super_admin' ? adminRedirectTo : getDashboardRoute(admin)} />;
}

function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
      <LoadingProvider>
        <Routes>
        <Route element={<HomePublic />} path="/" />

        <Route element={<Login />} path="/login" />
        <Route element={<Register />} path="/register" />
        <Route element={<JobsPublic />} path="/jobs" />
        <Route element={<JobsPublic />} path="/jobs/roles/:roleName" />
        <Route element={<JobsPublic />} path="/apply/jobs" />
        <Route element={<CandidateForm />} path="/jobs/:slug" />
        <Route element={<CandidateForm />} path="/apply" />
        <Route element={<Success />} path="/success" />

        <Route element={<CompanyCareersPublic />} path="/company-careers" />
        <Route element={<FreelanceProjectsPublic />} path="/freelance-projects" />
        <Route element={<CareerOptimizerPublic />} path="/career-optimizer" />
        <Route element={<EmailAssistantPublic />} path="/email-assistant" />
        <Route element={<CareerOptimizerResultPublic />} path="/career-optimizer/results/:id" />
        <Route element={<EmailAssistantHistoryPublic />} path="/email-assistant/history" />

        <Route

          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin']}>
              <Layout>
                <OrbitDashboard />
              </Layout>
            </ProtectedRoute>
          }
          path="/dashboard"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['user']}>
              <Layout>
                <OrbitDashboard />
              </Layout>
            </ProtectedRoute>
          }
          path="/user/dashboard"
        />
        <Route element={<AdminPanelRootRedirect />} path="/admin" />
        <Route element={<AdminAwareRoute adminElement={<ProtectedRoute allowRoles={['admin', 'super_admin']}><Navigate replace to="/dashboard" /></ProtectedRoute>} superAdminElement={<AdminDashboardPage />} />} path="/admin/dashboard" />
        <Route element={<AdminAwareRoute adminElement={<ProtectedRoute allowRoles={['admin', 'super_admin']}><Navigate replace to="/recruiter-jobs" /></ProtectedRoute>} superAdminElement={<AdminJobOpeningsPage />} />} path="/admin/job-openings" />
        <Route element={<AdminAwareRoute superAdminElement={<AdminCompanyCareersPage />} />} path="/admin/company-careers" />
        <Route element={<AdminAwareRoute superAdminElement={<AdminCompanyPortalsPage />} />} path="/admin/company-portals" />
        <Route element={<AdminAwareRoute superAdminElement={<AdminFreelanceProjectsHubPage />} />} path="/admin/freelance-projects" />
        <Route element={<AdminAwareRoute superAdminElement={<AdminTelegramChannelsPage />} />} path="/admin/telegram-channels" />
        <Route element={<AdminAwareRoute superAdminElement={<AdminApplicationsPage />} />} path="/admin/applications" />
        <Route element={<AdminAwareRoute superAdminElement={<AdminProposalsPage />} />} path="/admin/proposals" />
        <Route element={<AdminAwareRoute superAdminElement={<AllUsers />} adminElement={<ProtectedRoute allowRoles={['admin', 'super_admin']}><Layout><AllUsers /></Layout></ProtectedRoute>} />} path="/admin/candidate-profiles" />
        <Route element={<AdminAwareRoute superAdminElement={<AdminFreelancerProfilesPage />} />} path="/admin/freelancer-profiles" />
        <Route element={<AdminAwareRoute superAdminElement={<AdminReportsHubPage />} />} path="/admin/reports" />
        <Route element={<AdminAwareRoute superAdminElement={<AdminReportsHubPage exportOnly />} />} path="/admin/export" />
        <Route element={<AdminAwareRoute superAdminElement={<HelpCenterPage />} />} path="/admin/help-center" />
        <Route element={<ProtectedRoute allowRoles={['admin', 'super_admin']}><RouteRedirect to="/recruiter-jobs" /></ProtectedRoute>} path="/applications" />
        <Route element={<ProtectedRoute allowRoles={['admin', 'super_admin']}><RouteRedirect to="/recruiter-jobs" /></ProtectedRoute>} path="/manage-jobs" />
        <Route element={<ProtectedRoute allowRoles={['admin', 'super_admin']}><RouteRedirect to="/create-job" /></ProtectedRoute>} path="/recruiter-jobs/create" />
        <Route
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin']}>
              <Layout>
                <Jobs />
              </Layout>
            </ProtectedRoute>
          }
          path="/recruiter-jobs"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin']}>
              <Layout>
                <CreateJob />
              </Layout>
            </ProtectedRoute>
          }
          path="/create-job"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin', 'user']}>
              <Layout>
                <CompanyJobsPage />
              </Layout>
            </ProtectedRoute>
          }
          path="/company-jobs"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin']}>
              <Layout>
                <CompanyJobDetailPage />
              </Layout>
            </ProtectedRoute>
          }
          path="/company-jobs/:id"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin', 'user']}>
              <Layout>
                <FreelanceProjectsPage />
              </Layout>
            </ProtectedRoute>
          }
          path="/workspace/freelance-projects"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin']}>
              <Layout>
                <FreelanceProjectDetailPage />
              </Layout>
            </ProtectedRoute>
          }
          path="/freelance-projects/:id"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin', 'user']}>
              <Layout>
                <SavedJobsPage />
              </Layout>
            </ProtectedRoute>
          }
          path="/saved-jobs"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin', 'user']}>
              <Layout>
                <MyApplicationsPage />
              </Layout>
            </ProtectedRoute>
          }
          path="/my-applications"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin', 'user']}>
              <Layout>
                <ProfileOptimizerPage />
              </Layout>
            </ProtectedRoute>
          }
          path="/profile-optimizer"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin', 'user']}>
              <Layout>
                <ProfileOptimizerResultPage />
              </Layout>
            </ProtectedRoute>
          }
          path="/profile-optimizer/results/:id"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin', 'user']}>
              <Layout>
                <RecruiterEmailPage />
              </Layout>
            </ProtectedRoute>
          }
          path="/recruiter-email"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin', 'user']}>
              <Layout>
                <RecruiterEmailHistoryPage />
              </Layout>
            </ProtectedRoute>
          }
          path="/recruiter-email/history"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin', 'user']}>
              <Layout>
                <UserProfile />
              </Layout>
            </ProtectedRoute>
          }
          path="/profile"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin']}>
              <Layout>
                <AllUsers />
              </Layout>
            </ProtectedRoute>
          }
          path="/admin/profiles"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin']}>
              <RouteRedirect to="/admin/profiles" />
            </ProtectedRoute>
          }
          path="/admin/candidates"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin']}>
              <Layout>
                <ProfileView />
              </Layout>
            </ProtectedRoute>
          }
          path="/admin/profiles/:id"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin']}>
              <RouteRedirect to="/admin/profiles" />
            </ProtectedRoute>
          }
          path="/admin/candidates/:id"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin']}>
              <Layout>
                <CreateLink />
              </Layout>
            </ProtectedRoute>
          }
          path="/create-link"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin']}>
              <Layout>
                <Jobs />
              </Layout>
            </ProtectedRoute>
          }
          path="/admin/jobs"
        />
        <Route element={<AdminAwareRoute superAdminElement={<AdminCompanyCareersPage />} adminElement={<ProtectedRoute allowRoles={['admin', 'super_admin']}><Navigate replace to="/company-jobs" /></ProtectedRoute>} />} path="/admin/company-jobs" />
        <Route element={<AdminAwareRoute superAdminElement={<AdminCompanyCareersPage />} adminElement={<ProtectedRoute allowRoles={['admin', 'super_admin']}><Navigate replace to="/company-jobs" /></ProtectedRoute>} />} path="/admin/company-jobs/add" />
        <Route element={<AdminAwareRoute superAdminElement={<AdminCompanyCareersPage />} adminElement={<ProtectedRoute allowRoles={['admin', 'super_admin']}><Navigate replace to="/company-jobs" /></ProtectedRoute>} />} path="/admin/company-jobs/edit/:id" />
        <Route element={<AdminAwareRoute superAdminElement={<AllUsers />} adminElement={<ProtectedRoute allowRoles={['admin', 'super_admin']}><Layout><AllUsers /></Layout></ProtectedRoute>} />} path="/admin/users" />
        <Route element={<AdminAwareRoute superAdminElement={<AdminsPage />} adminRedirectTo="/dashboard" />} path="/admin/recruiters" />
        <Route
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin']}>
              <RouteRedirect to="/admin/jobs" />
            </ProtectedRoute>
          }
          path="/admin/jobs/:id"
        />
        <Route
          path="/admin/create-job"
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin']}>
              <RouteRedirect to="/admin/jobs/create" />
            </ProtectedRoute>
          }
        />
        <Route
          element={
            <ProtectedRoute allowedRoles={['admin', 'super_admin']}>
              <Layout>
                <CreateJob />
              </Layout>
            </ProtectedRoute>
          }
          path="/admin/jobs/create"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin']}>
              <RouteRedirect to="/admin/jobs/create" />
            </ProtectedRoute>
          }
          path="/jobs/create"
        />
        <Route element={<AdminAwareRoute superAdminElement={<SettingsPage />} adminElement={<ProtectedRoute allowRoles={['admin', 'super_admin']}><Layout><SettingsPage /></Layout></ProtectedRoute>} />} path="/admin/settings" />
        <Route
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin', 'user']}>
              <Layout>
                <AdminProfile />
              </Layout>
            </ProtectedRoute>
          }
          path="/admin/profile"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin', 'user']}>
              <Layout>
                <HelpCenterPage />
              </Layout>
            </ProtectedRoute>
          }
          path="/help-center"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['admin', 'super_admin', 'user']}>
              <Layout>
                <NotificationsPage />
              </Layout>
            </ProtectedRoute>
          }
          path="/notifications"
        />
        <Route element={<AdminAwareRoute superAdminElement={<NotificationsPage />} adminElement={<ProtectedRoute allowRoles={['admin', 'super_admin']}><Layout><NotificationsPage /></Layout></ProtectedRoute>} />} path="/admin/notifications" />

        <Route
          element={
            <ProtectedRoute allowRoles={['super_admin']}>
              <Layout>
                <SuperAdminDashboard />
              </Layout>
            </ProtectedRoute>
          }
          path="/super-admin/dashboard"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['super_admin']}>
              <RouteRedirect to="/super-admin/dashboard" />
            </ProtectedRoute>
          }
          path="/super-admin/workspace"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['super_admin']}>
              <RouteRedirect to="/super-admin/dashboard" />
            </ProtectedRoute>
          }
          path="/super-admin/admin-dashboard"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['super_admin']}>
              <RouteRedirect to="/admin/jobs/create" />
            </ProtectedRoute>
          }
          path="/super-admin/create-job"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['super_admin']}>
              <RouteRedirect to="/admin/jobs/create" />
            </ProtectedRoute>
          }
          path="/super-admin/jobs/create"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['super_admin']}>
              <Layout>
                <Jobs />
              </Layout>
            </ProtectedRoute>
          }
          path="/super-admin/saved-jobs"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['super_admin']}>
              <Layout>
                <Jobs />
              </Layout>
            </ProtectedRoute>
          }
          path="/super-admin/my-jobs"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['super_admin']}>
              <Layout>
                <CreateLink />
              </Layout>
            </ProtectedRoute>
          }
          path="/super-admin/public-links"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['super_admin']}>
              <Layout>
                <AllUsers />
              </Layout>
            </ProtectedRoute>
          }
          path="/super-admin/candidates"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['super_admin']}>
              <Layout>
                <ProfileView />
              </Layout>
            </ProtectedRoute>
          }
          path="/super-admin/candidates/:id"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['super_admin']}>
              <Layout>
                <NotificationsPage />
              </Layout>
            </ProtectedRoute>
          }
          path="/super-admin/notifications"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['super_admin']}>
              <Layout>
                <AdminsPage />
              </Layout>
            </ProtectedRoute>
          }
          path="/super-admin/admins"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['super_admin']}>
              <Layout>
                <AdsManagement />
              </Layout>
            </ProtectedRoute>
          }
          path="/super-admin/ads"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['super_admin']}>
              <Layout>
                <SuperAdminJobs />
              </Layout>
            </ProtectedRoute>
          }
          path="/super-admin/jobs"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['super_admin']}>
              <Layout>
                <SuperAdminProfiles />
              </Layout>
            </ProtectedRoute>
          }
          path="/super-admin/profiles"
        />
        <Route
          element={
            <ProtectedRoute allowRoles={['super_admin']}>
              <Layout>
                <SettingsPage />
              </Layout>
            </ProtectedRoute>
          }
          path="/super-admin/settings"
        />
        </Routes>
      </LoadingProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;

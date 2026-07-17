import JobManagementPanel from '../../components/JobManagementPanel';
import { useLoading } from '../../components/LoadingProvider';
import { getCurrentAdmin, getDashboardRoute } from '../../services/authSession';

export default function CreateJob() {
  const { navigateWithLoading } = useLoading();
  const currentAdmin = getCurrentAdmin();
  const isSuperAdmin = currentAdmin?.role === 'super_admin';
  const dashboardRoute = getDashboardRoute(currentAdmin);
  const profilesRoute = isSuperAdmin ? '/super-admin/candidates' : '/admin/profiles';

  return (
    <div className="dashboard-shell premium-jobs-shell">
      <div className="jobs-page-topbar">
        <button className="back-link-btn" onClick={() => navigateWithLoading(dashboardRoute)} type="button">
          ← Back to Dashboard
        </button>
      </div>

      <div className="dashboard-heading-row jobs-heading-block">
        <div>
          <div className="workspace-heading">{isSuperAdmin ? 'Super Admin Workspace' : 'Recruiter Workspace'}</div>
          <h1 className="dashboard-page-title">{isSuperAdmin ? 'Super Admin Job Workspace' : 'Recruiter Job Workspace'}</h1>
          <p className="dashboard-page-copy mb-0">
            Create job posts with secure public apply links that only expose the selected vacancy.
          </p>
        </div>
      </div>

      <JobManagementPanel profilesRoute={profilesRoute} />
    </div>
  );
}

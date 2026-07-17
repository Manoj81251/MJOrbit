import JobManagementPanel from '../../../components/JobManagementPanel';

export default function AdminJobOpeningsPage() {
  return (
    <div className="dashboard-shell">
      <div>
        <div className="workspace-heading">Recruiter Type Flow</div>
        <p className="dashboard-page-copy mb-0">
          Manage recruiter job openings with the existing MJOrbit-style create, edit, delete, applications, status, resume preview, and public-link flow.
        </p>
      </div>
      <JobManagementPanel profilesRoute="/admin/candidate-profiles" />
    </div>
  );
}

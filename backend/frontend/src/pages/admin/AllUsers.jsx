import { FileText } from 'lucide-react';

import CandidateProfilesPanel from '../../components/CandidateProfilesPanel';
import { exportAdminProfilesCsv, getSuperAdminProfiles } from '../../services/api';
import { getCurrentAdmin } from '../../services/authSession';
import { downloadCsv } from '../../services/exportExcel';

export default function AllUsers() {
  const isSuperAdmin = getCurrentAdmin()?.role === 'super_admin';

  const handleExport = async () => {
    if (isSuperAdmin) {
      const response = await getSuperAdminProfiles();
      downloadCsv({
        rows: response.data || [],
        fileName: 'profiletrackhub-all-profiles.csv'
      });
      return;
    }

    await exportAdminProfilesCsv();
  };

  return (
    <div className="dashboard-shell dashboard-shell-reference">
      <div className="dashboard-heading-row">
        <div>
          <div className="workspace-heading">Candidate Workspace</div>
          <h1 className="dashboard-page-title">All Users</h1>
          <p className="dashboard-page-copy mb-0">
            Review candidate applications, update statuses, and export profile data from one place.
          </p>
        </div>

        <div className="dashboard-actions">
          <button className="dashboard-action-btn white" onClick={handleExport} type="button">
            <FileText size={16} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <CandidateProfilesPanel />
    </div>
  );
}

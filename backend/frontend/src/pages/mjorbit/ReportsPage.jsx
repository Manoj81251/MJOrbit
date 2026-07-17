import { useEffect, useState } from 'react';

import { getExportRecords, getReportsSummary } from '../../services/api';

export default function ReportsPage() {
  const [summary, setSummary] = useState(null);
  const [exportType, setExportType] = useState('company_jobs');
  const [exportResult, setExportResult] = useState(null);

  useEffect(() => {
    getReportsSummary().then((response) => setSummary(response.data)).catch(() => setSummary(null));
  }, []);

  return (
    <div className="d-grid gap-4">
      <div className="reference-table-card">
        <h1 className="dashboard-page-title">Reports</h1>
        {summary ? (
          <div className="reference-stats-grid dashboard-stats-grid dashboard-stats-grid-wide">
            {Object.entries(summary).map(([key, value]) => (
              <div className="reference-stat-card" key={key}>
                <div className="reference-stat-body">
                  <div className="reference-stat-label">{key.replace(/_/g, ' ')}</div>
                  <div className="reference-stat-value">{value}</div>
                </div>
              </div>
            ))}
          </div>
        ) : <p className="text-muted mb-0">Unable to load reports summary.</p>}
      </div>
      <div className="reference-table-card d-grid gap-3">
        <h5 className="section-title mb-0">Export Records</h5>
        <select className="form-select form-select-base" value={exportType} onChange={(event) => setExportType(event.target.value)}>
          <option value="recruiter_jobs">Recruiter Jobs</option>
          <option value="company_jobs">Company Jobs</option>
          <option value="freelance_projects">Freelance Projects</option>
          <option value="profile_optimizer_runs">Profile Optimizer Runs</option>
          <option value="recruiter_emails">Recruiter Emails</option>
          <option value="applications">Applications</option>
        </select>
        <button className="dashboard-action-btn primary justify-content-center" onClick={() => getExportRecords(exportType).then((response) => setExportResult(response.data))} type="button">Preview Export</button>
        {exportResult ? <pre className="mb-0" style={{ whiteSpace: 'pre-wrap' }}>{JSON.stringify(exportResult, null, 2)}</pre> : null}
      </div>
    </div>
  );
}

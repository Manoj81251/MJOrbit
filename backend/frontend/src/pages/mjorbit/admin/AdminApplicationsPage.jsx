import { Download } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { getAdminApplications, updateAdminApplicationStatus } from '../../../services/api';
import { downloadWorkbook } from '../../../services/exportExcel';

export default function AdminApplicationsPage() {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');

  const load = () => getAdminApplications({ search, status }).then((response) => setRows(response.data || []));

  useEffect(() => {
    load().catch(() => setRows([]));
  }, []);

  const filteredRows = useMemo(() => rows, [rows]);

  return (
    <div className="dashboard-shell">
      <div className="dashboard-heading-row">
        <div>
          <div className="workspace-heading">Candidate Applications</div>
          <p className="dashboard-page-copy mb-0">
            View resumes, update application status, and export candidate applications to Excel.
          </p>
        </div>
        <div className="dashboard-actions">
          <button className="dashboard-action-btn white" onClick={load} type="button">Refresh</button>
          <button className="dashboard-action-btn primary" onClick={() => downloadWorkbook({ rows: filteredRows, sheetName: 'Applications', fileName: 'mjorbit-applications.xlsx' })} type="button">
            <Download size={16} />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      <div className="reference-table-card">
        <div className="notifications-toolbar mb-3">
          <div className="notification-search">
            <input placeholder="Search candidate, email, phone, or job title" type="text" value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>
          <select className="form-select form-select-base" style={{ maxWidth: 220 }} value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">All Statuses</option>
            <option value="New">New</option>
            <option value="Interview Process">Interview Process</option>
            <option value="Shortlisted">Shortlisted</option>
            <option value="Selected">Selected</option>
            <option value="Rejected">Rejected</option>
          </select>
          <button className="dashboard-action-btn white" onClick={load} type="button">Apply Filters</button>
        </div>

        <div className="table-responsive">
          <table className="table reference-table align-middle mb-0">
            <thead>
              <tr>
                <th>Candidate Name</th>
                <th>Job Title</th>
                <th>Job Type</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Resume</th>
                <th>Status</th>
                <th>Applied Date</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row) => (
                <tr key={row.id}>
                  <td>{row.candidate_name}</td>
                  <td>{row.job_title}</td>
                  <td>{row.job_role || '-'}</td>
                  <td>{row.email || '-'}</td>
                  <td>{row.phone || '-'}</td>
                  <td>{row.resume_preview_url || row.resume_url ? <a href={row.resume_preview_url || row.resume_url} rel="noreferrer" target="_blank">View Resume</a> : '-'}</td>
                  <td>
                    <select className="form-select form-select-base" value={row.status || 'New'} onChange={(event) => updateAdminApplicationStatus(row.id, event.target.value).then(load)}>
                      <option value="New">New</option>
                      <option value="Interview Process">Interview Process</option>
                      <option value="Shortlisted">Shortlisted</option>
                      <option value="Selected">Selected</option>
                      <option value="Rejected">Rejected</option>
                    </select>
                  </td>
                  <td>{row.applied_date ? new Date(row.applied_date).toLocaleString() : '-'}</td>
                </tr>
              ))}
              {!filteredRows.length ? <tr><td className="text-center text-muted py-4" colSpan="8">No applications found.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

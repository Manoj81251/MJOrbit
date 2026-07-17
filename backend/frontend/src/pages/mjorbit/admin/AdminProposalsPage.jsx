import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';

import { getAdminProposals, updateAdminProposalStatus } from '../../../services/api';
import { downloadWorkbook } from '../../../services/exportExcel';

export default function AdminProposalsPage() {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');

  const load = () => getAdminProposals({ search }).then((response) => setRows(response.data || []));

  useEffect(() => {
    load().catch(() => setRows([]));
  }, []);

  return (
    <div className="dashboard-shell">
      <div className="dashboard-heading-row">
        <div>
          <div className="workspace-heading">Freelance Proposals</div>
          <p className="dashboard-page-copy mb-0">
            Track proposal submissions, expected budgets, delivery time, and proposal status.
          </p>
        </div>
        <div className="dashboard-actions">
          <button className="dashboard-action-btn white" onClick={load} type="button">Refresh</button>
          <button className="dashboard-action-btn primary" onClick={() => downloadWorkbook({ rows, sheetName: 'Proposals', fileName: 'mjorbit-proposals.xlsx' })} type="button">
            <Download size={16} />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      <div className="reference-table-card">
        <div className="notification-search mb-3">
          <input placeholder="Search freelancer, project, or email" type="text" value={search} onChange={(event) => setSearch(event.target.value)} />
          <button className="dashboard-action-btn white" onClick={load} type="button">Search</button>
        </div>
        <div className="table-responsive">
          <table className="table reference-table align-middle mb-0">
            <thead>
              <tr>
                <th>Freelancer Name</th>
                <th>Project Title</th>
                <th>Email</th>
                <th>Expected Budget</th>
                <th>Delivery Time</th>
                <th>Status</th>
                <th>Submitted Date</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.freelancer_name || '-'}</td>
                  <td>{row.project_title || '-'}</td>
                  <td>{row.email || '-'}</td>
                  <td>{row.expected_budget || '-'}</td>
                  <td>{row.delivery_time || '-'}</td>
                  <td>
                    <select className="form-select form-select-base" value={row.status || 'submitted'} onChange={(event) => updateAdminProposalStatus(row.id, event.target.value).then(load)}>
                      <option value="submitted">Submitted</option>
                      <option value="reviewed">Reviewed</option>
                      <option value="accepted">Accepted</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </td>
                  <td>{row.submitted_date ? new Date(row.submitted_date).toLocaleString() : '-'}</td>
                </tr>
              ))}
              {!rows.length ? <tr><td className="text-center text-muted py-4" colSpan="7">No proposals found.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

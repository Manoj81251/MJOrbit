import { useEffect, useMemo, useState } from 'react';

import { getAdminProposals } from '../../../services/api';

export default function AdminFreelancerProfilesPage() {
  const [rows, setRows] = useState([]);

  useEffect(() => {
    getAdminProposals()
      .then((response) => setRows(response.data || []))
      .catch(() => setRows([]));
  }, []);

  const freelancers = useMemo(() => {
    const map = new Map();

    rows.forEach((row) => {
      const key = row.email || row.freelancer_name || row.id;
      const current = map.get(key) || {
        freelancer_name: row.freelancer_name || 'Unknown Freelancer',
        email: row.email || '-',
        proposals: 0,
        latest_project: row.project_title || '-',
        latest_status: row.status || '-'
      };

      current.proposals += 1;
      current.latest_project = row.project_title || current.latest_project;
      current.latest_status = row.status || current.latest_status;
      map.set(key, current);
    });

    return Array.from(map.values());
  }, [rows]);

  return (
    <div className="reference-table-card">
      <div className="saved-jobs-head mb-3">
        <div>
          <div className="workspace-heading">Freelancer Profiles</div>
          <p className="section-copy mb-0">
            View freelancer-level activity derived from proposal submissions inside the MJOrbit admin panel.
          </p>
        </div>
      </div>
      <div className="table-responsive">
        <table className="table reference-table align-middle mb-0">
          <thead>
            <tr>
              <th>Freelancer Name</th>
              <th>Email</th>
              <th>Total Proposals</th>
              <th>Latest Project</th>
              <th>Latest Status</th>
            </tr>
          </thead>
          <tbody>
            {freelancers.map((row, index) => (
              <tr key={`${row.email}-${index}`}>
                <td>{row.freelancer_name}</td>
                <td>{row.email}</td>
                <td>{row.proposals}</td>
                <td>{row.latest_project}</td>
                <td>{row.latest_status}</td>
              </tr>
            ))}
            {!freelancers.length ? <tr><td className="text-center text-muted py-4" colSpan="5">No freelancer profiles yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

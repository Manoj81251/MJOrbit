import { useEffect, useState } from 'react';

import { getSavedJobs } from '../../services/api';

export default function SavedJobsPage() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    getSavedJobs().then((response) => setItems(response.data || [])).catch(() => setItems([]));
  }, []);

  return (
    <div className="reference-table-card">
      <h1 className="dashboard-page-title">Saved Jobs</h1>
      <div className="table-responsive">
        <table className="table reference-table align-middle mb-0">
          <thead><tr><th>Type</th><th>Title</th><th>Saved</th></tr></thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>{item.job_type}</td>
                <td>{item.job_title || item.project_title || item.company_name || 'Saved item'}</td>
                <td>{new Date(item.created_at).toLocaleString()}</td>
              </tr>
            ))}
            {!items.length ? <tr><td className="text-center text-muted py-4" colSpan="3">No saved jobs yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

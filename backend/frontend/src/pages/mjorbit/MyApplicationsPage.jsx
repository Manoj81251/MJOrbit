import { useEffect, useState } from 'react';

import { getJobTracking } from '../../services/api';

export default function MyApplicationsPage() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    getJobTracking().then((response) => setItems(response.data || [])).catch(() => setItems([]));
  }, []);

  return (
    <div className="reference-table-card">
      <h1 className="dashboard-page-title">My Applications</h1>
      <div className="table-responsive">
        <table className="table reference-table align-middle mb-0">
          <thead><tr><th>Type</th><th>Title</th><th>Status</th><th>Updated</th></tr></thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>{item.job_type}</td>
                <td>{item.job_title || item.project_title || item.company_name || 'Tracked item'}</td>
                <td>{item.status}</td>
                <td>{new Date(item.updated_at || item.created_at).toLocaleString()}</td>
              </tr>
            ))}
            {!items.length ? <tr><td className="text-center text-muted py-4" colSpan="4">No applications tracked yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

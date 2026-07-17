import { useEffect, useState } from 'react';

import { getRecruiterEmailHistory } from '../../services/api';

export default function RecruiterEmailHistoryPage() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    getRecruiterEmailHistory().then((response) => setItems(response.data || [])).catch(() => setItems([]));
  }, []);

  return (
    <div className="reference-table-card">
      <h1 className="dashboard-page-title">Recruiter Email History</h1>
      <div className="table-responsive">
        <table className="table reference-table align-middle mb-0">
          <thead><tr><th>Email</th><th>Subject</th><th>Status</th><th>Created</th></tr></thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>{item.recruiter_email}</td>
                <td>{item.subject}</td>
                <td>{item.status}</td>
                <td>{new Date(item.created_at).toLocaleString()}</td>
              </tr>
            ))}
            {!items.length ? <tr><td className="text-center text-muted py-4" colSpan="4">No recruiter emails yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

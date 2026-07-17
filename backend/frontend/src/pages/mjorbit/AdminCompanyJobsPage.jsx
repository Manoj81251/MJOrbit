import { useEffect, useState } from 'react';

import CompactPageHeader from '../../components/CompactPageHeader';
import { collectAdminCompanyJobs, createAdminCompanyJob, deleteAdminCompanyJob, getAdminCompanyJobs } from '../../services/api';

const initialForm = {
  company_name: '',
  job_title: '',
  location: '',
  experience: '',
  skills: '',
  job_description: '',
  apply_url: '',
  source_url: '',
  company_logo: '',
  job_type: '',
  work_mode: '',
  posted_date: '',
  status: 'active'
};

export default function AdminCompanyJobsPage() {
  const [jobs, setJobs] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [message, setMessage] = useState('');

  const loadJobs = () => getAdminCompanyJobs().then((response) => setJobs(response.data || []));

  useEffect(() => {
    loadJobs().catch(() => setJobs([]));
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    await createAdminCompanyJob(form);
    setForm(initialForm);
    setMessage('Company job saved successfully.');
    await loadJobs();
  };

  return (
    <div className="dashboard-shell">
      <CompactPageHeader
        kicker="Admin Workspace"
        title="Job Opening Management"
        subtitle="Manage recruiter-posted jobs and track applications without oversized banners."
      />

      <div className="row g-4">
      <div className="col-12 col-xl-5">
        <form className="reference-table-card d-grid gap-3" onSubmit={handleSubmit}>
          <h5 className="section-title mb-0">Add Company Job</h5>
          {Object.keys(initialForm).map((key) => (
            <input
              className="form-control form-input"
              key={key}
              placeholder={key.replace(/_/g, ' ')}
              value={form[key]}
              onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
            />
          ))}
          <button className="dashboard-action-btn primary justify-content-center" type="submit">Save Company Job</button>
          <button className="dashboard-action-btn white justify-content-center" onClick={() => collectAdminCompanyJobs().then(() => setMessage('Collector endpoint executed.'))} type="button">Run Collector</button>
          {message ? <div className="alert alert-success mb-0">{message}</div> : null}
        </form>
      </div>
      <div className="col-12 col-xl-7">
        <div className="reference-table-card">
          <h5 className="section-title mb-3">Managed Company Jobs</h5>
          <div className="table-responsive">
            <table className="table reference-table align-middle mb-0">
              <thead><tr><th>Company</th><th>Job</th><th>Status</th><th /></tr></thead>
              <tbody>
                {jobs.map((job) => (
                  <tr key={job.id}>
                    <td>{job.company_name}</td>
                    <td>{job.job_title}</td>
                    <td>{job.status}</td>
                    <td className="text-end"><button className="btn btn-sm btn-outline-danger" onClick={() => deleteAdminCompanyJob(job.id).then(loadJobs)} type="button">Delete</button></td>
                  </tr>
                ))}
                {!jobs.length ? <tr><td className="text-center text-muted py-4" colSpan="4">No company jobs yet.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}

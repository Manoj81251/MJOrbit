import { useEffect, useState } from 'react';

import CompactPageHeader from '../../components/CompactPageHeader';
import { createAdminFreelanceProject, deleteAdminFreelanceProject, getAdminFreelanceProjects, importTelegramProjects, importTelegramText } from '../../services/api';

const initialForm = {
  project_title: '',
  description: '',
  budget: '',
  currency: 'INR',
  skills: '',
  source_type: 'manual',
  source_name: '',
  source_link: '',
  contact_link: '',
  work_mode: 'Remote',
  duration: '',
  posted_date: '',
  status: 'published'
};

export default function AdminFreelanceProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [telegramText, setTelegramText] = useState('');

  const loadProjects = () => getAdminFreelanceProjects().then((response) => setProjects(response.data || []));

  useEffect(() => {
    loadProjects().catch(() => setProjects([]));
  }, []);

  return (
    <div className="dashboard-shell">
      <CompactPageHeader
        kicker="Admin Workspace"
        title="Freelance Projects Management"
        subtitle="Manage freelance projects, Telegram imports, and proposals in a compact workspace."
      />

      <div className="row g-4">
      <div className="col-12 col-xl-5">
        <form className="reference-table-card d-grid gap-3" onSubmit={(event) => {
          event.preventDefault();
          createAdminFreelanceProject(form).then(() => {
            setForm(initialForm);
            loadProjects();
          });
        }}>
          <h5 className="section-title mb-0">Add Freelance Project</h5>
          {Object.keys(initialForm).map((key) => (
            <input className="form-control form-input" key={key} placeholder={key.replace(/_/g, ' ')} value={form[key]} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))} />
          ))}
          <button className="dashboard-action-btn primary justify-content-center" type="submit">Save Project</button>
          <button className="dashboard-action-btn white justify-content-center" onClick={() => importTelegramProjects()} type="button">Run Telegram Import</button>
          <textarea className="form-control form-input" placeholder="Paste Telegram raw text" rows="5" value={telegramText} onChange={(event) => setTelegramText(event.target.value)} />
          <button className="dashboard-action-btn white justify-content-center" onClick={() => importTelegramText({ rawText: telegramText, sourceName: 'Manual Telegram Import' }).then(loadProjects)} type="button">Import Telegram Text</button>
        </form>
      </div>
      <div className="col-12 col-xl-7">
        <div className="reference-table-card">
          <h5 className="section-title mb-3">Managed Freelance Projects</h5>
          <div className="table-responsive">
            <table className="table reference-table align-middle mb-0">
              <thead><tr><th>Project</th><th>Budget</th><th>Status</th><th /></tr></thead>
              <tbody>
                {projects.map((project) => (
                  <tr key={project.id}>
                    <td>{project.project_title}</td>
                    <td>{project.currency} {project.budget || 'TBD'}</td>
                    <td>{project.status}</td>
                    <td className="text-end"><button className="btn btn-sm btn-outline-danger" onClick={() => deleteAdminFreelanceProject(project.id).then(loadProjects)} type="button">Delete</button></td>
                  </tr>
                ))}
                {!projects.length ? <tr><td className="text-center text-muted py-4" colSpan="4">No freelance projects yet.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}

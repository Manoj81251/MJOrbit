import { Download, Pencil, Plus, RefreshCcw, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import {
  createAdminFreelanceProject,
  deleteAdminFreelanceProject,
  getAdminFreelanceProjects,
  importTelegramText,
  updateAdminFreelanceProject
} from '../../../services/api';
import { downloadWorkbook } from '../../../services/exportExcel';

const initialForm = {
  project_title: '',
  description: '',
  budget: '',
  currency: 'INR',
  skills: '',
  source_type: 'manual',
  source_name: '',
  source_link: '',
  telegram_channel_name: '',
  contact_link: '',
  work_mode: 'Remote',
  duration: '',
  posted_date: '',
  status: 'published'
};

export default function AdminFreelanceProjectsHubPage() {
  const [projects, setProjects] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [telegramText, setTelegramText] = useState('');
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');

  const load = () => getAdminFreelanceProjects().then((response) => setProjects(response.data || []));

  useEffect(() => {
    load().catch(() => setProjects([]));
  }, []);

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) {
      return projects;
    }

    return projects.filter((project) => [project.project_title, project.skills, project.source_name, project.telegram_channel_name].some((value) => String(value || '').toLowerCase().includes(query)));
  }, [projects, search]);

  return (
    <div className="dashboard-shell">
      <div className="dashboard-heading-row">
        <div>
          <div className="workspace-heading">Telegram Channel to Importer to Parser to Duplicate Check to Quality Rules to Database</div>
          <p className="dashboard-page-copy mb-0">
            Manage freelance project records, import Telegram content manually, and keep project tables searchable and export-ready.
          </p>
        </div>
        <div className="dashboard-actions">
          <button className="dashboard-action-btn primary" onClick={() => downloadWorkbook({ rows: filteredProjects, sheetName: 'Freelance Projects', fileName: 'mjorbit-freelance-projects.xlsx' })} type="button">
            <Download size={16} />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {message ? <div className="inline-toast success">{message}</div> : null}

      <div className="admin-panel-grid">
        <form className="reference-table-card d-grid gap-3" onSubmit={(event) => {
          event.preventDefault();
          const action = editingId ? updateAdminFreelanceProject(editingId, form) : createAdminFreelanceProject(form);
          action.then(() => {
            setEditingId(null);
            setForm(initialForm);
            setMessage(editingId ? 'Freelance project updated successfully.' : 'Freelance project saved successfully.');
            load();
          });
        }}>
          <h5 className="section-title mb-0">{editingId ? 'Edit Freelance Project' : 'Add Freelance Project'}</h5>
          {Object.keys(initialForm).map((key) => (
            key === 'description'
              ? <textarea className="form-control form-textarea" key={key} placeholder={key.replace(/_/g, ' ')} value={form[key]} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))} />
              : <input className="form-control form-input" key={key} placeholder={key.replace(/_/g, ' ')} value={form[key]} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))} />
          ))}
          <button className="dashboard-action-btn primary justify-content-center" type="submit">
            <Plus size={16} />
            <span>{editingId ? 'Update Project' : 'Save Project'}</span>
          </button>
          <textarea className="form-control form-textarea" placeholder="Paste Telegram raw text" rows="5" value={telegramText} onChange={(event) => setTelegramText(event.target.value)} />
          <button className="dashboard-action-btn white justify-content-center" onClick={() => importTelegramText({ rawText: telegramText, sourceName: form.telegram_channel_name || 'Manual Telegram Import' }).then(() => {
            setTelegramText('');
            setMessage('Telegram project imported successfully.');
            load();
          })} type="button">
            <RefreshCcw size={16} />
            <span>Import Telegram Text</span>
          </button>
        </form>

        <div className="reference-table-card">
          <div className="saved-jobs-head mb-3">
            <div>
              <h5 className="section-title mb-1">Freelance Projects</h5>
              <p className="section-copy mb-0">Display project title, budget, skills, source, Telegram channel, contact link, posted date, and status.</p>
            </div>
            <div className="admin-table-search">
              <input placeholder="Search freelance projects" type="text" value={search} onChange={(event) => setSearch(event.target.value)} />
            </div>
          </div>
          <div className="table-responsive">
            <table className="table reference-table align-middle mb-0">
              <thead>
                <tr>
                  <th>Project Title</th>
                  <th>Budget</th>
                  <th>Skills</th>
                  <th>Source</th>
                  <th>Telegram Channel</th>
                  <th>Contact Link</th>
                  <th>Posted Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProjects.map((project) => (
                  <tr key={project.id}>
                    <td>{project.project_title}</td>
                    <td>{project.currency} {project.budget || 'TBD'}</td>
                    <td>{project.skills || '-'}</td>
                    <td>
                      <div className="d-grid gap-1">
                        <span>{project.display_source_name || project.source_name || project.source_type}</span>
                        <small className="text-muted">{project.source_badge || project.source_type}</small>
                      </div>
                    </td>
                    <td>{project.telegram_channel_name || '-'}</td>
                    <td>{project.contact_link ? <a href={project.contact_link} rel="noreferrer" target="_blank">Open</a> : '-'}</td>
                    <td>{project.posted_date || '-'}</td>
                    <td>{project.status}</td>
                    <td>
                      <div className="table-action-row">
                        <button className="table-icon-action edit" onClick={() => {
                          setEditingId(project.id);
                          setForm({
                            project_title: project.project_title || '',
                            description: project.description || '',
                            budget: project.budget || '',
                            currency: project.currency || 'INR',
                            skills: project.skills || '',
                            source_type: project.source_type || 'manual',
                            source_name: project.source_name || '',
                            source_link: project.source_link || '',
                            telegram_channel_name: project.telegram_channel_name || '',
                            contact_link: project.contact_link || '',
                            work_mode: project.work_mode || 'Remote',
                            duration: project.duration || '',
                            posted_date: project.posted_date || '',
                            status: project.status || 'published'
                          });
                        }} type="button"><Pencil size={15} /></button>
                        <button className="table-icon-action delete" onClick={() => deleteAdminFreelanceProject(project.id).then(load)} type="button"><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!filteredProjects.length ? <tr><td className="text-center text-muted py-4" colSpan="9">No freelance projects imported yet. Add a project manually or paste Telegram text to create the first record.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

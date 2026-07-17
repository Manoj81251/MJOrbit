import { Building2, Download, Pencil, Plus, RefreshCcw, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import {
  cleanupImportedCompanyJobs,
  createAdminCompanyJob,
  deleteAdminCompanyJob,
  getAdminCompanyJobs,
  getCompanyPortals,
  runCompanyPortalImport,
  updateAdminCompanyJob
} from '../../../services/api';
import { downloadWorkbook } from '../../../services/exportExcel';

const initialForm = {
  company_name: '',
  job_title: '',
  location: '',
  experience: '',
  skills: '',
  job_description: '',
  apply_url: '',
  source_url: '',
  portal_id: '',
  source_portal: '',
  company_logo: '',
  job_type: '',
  work_mode: '',
  posted_date: '',
  status: 'active'
};

export default function AdminCompanyCareersPage() {
  const [jobs, setJobs] = useState([]);
  const [portals, setPortals] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');
  const [importSummary, setImportSummary] = useState(null);

  const load = async () => {
    const [jobsResponse, portalsResponse] = await Promise.all([
      getAdminCompanyJobs(),
      getCompanyPortals()
    ]);
    setJobs(jobsResponse.data || []);
    setPortals(portalsResponse.data || []);
  };

  useEffect(() => {
    load().catch(() => {
      setJobs([]);
      setPortals([]);
    });
  }, []);

  const filteredJobs = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) {
      return jobs;
    }

    return jobs.filter((job) => [job.company_name, job.job_title, job.source_portal, job.location].some((value) => String(value || '').toLowerCase().includes(query)));
  }, [jobs, search]);

  const jobCount = filteredJobs.length;
  const portalCount = portals.length;
  const activePortalCount = portals.filter((portal) => portal.status === 'active').length;
  const accessAlerts = portals.filter((portal) => String(portal.portal_access_status || '').match(/sign in|required|sign up|required/i)).length;

  const handleSubmit = async (event) => {
    event.preventDefault();
    const payload = {
      ...form,
      portal_id: form.portal_id || null,
      source_portal: form.source_portal || portals.find((portal) => String(portal.id) === String(form.portal_id))?.company_name || form.company_name
    };

    if (editingId) {
      await updateAdminCompanyJob(editingId, payload);
      setMessage('Company career job updated successfully.');
    } else {
      await createAdminCompanyJob(payload);
      setMessage('Company career job created successfully.');
    }

    setEditingId(null);
    setForm(initialForm);
    await load();
  };

  const handleImport = async () => {
    try {
      const response = await runCompanyPortalImport();
      const accessStatus = response.data?.portalAccessLabel
        || response.data?.results?.find((item) => item.portalAccessStatus && item.portalAccessStatus !== 'PUBLIC_JOBS_AVAILABLE')?.portalAccessLabel
        || response.data?.results?.find((item) => item.portalAccessStatus && item.portalAccessStatus !== 'PUBLIC_JOBS_AVAILABLE')?.portalAccessStatus
        || '';
      const summary = response.data?.message || 'Company portal import completed.';
      setImportSummary(response.data || null);
      setMessage(accessStatus ? `${summary} ${accessStatus}.` : summary);
      await load();
    } catch (_error) {
      setMessage('Company portal import failed.');
      setImportSummary(null);
    }
  };

  const handleCleanup = async () => {
    try {
      const response = await cleanupImportedCompanyJobs();
      setMessage(response.data?.message || 'Imported company jobs cleanup completed.');
      await load();
    } catch (_error) {
      setMessage('Imported company jobs cleanup failed.');
    }
  };

  return (
    <div className="dashboard-shell compact-admin-shell">
      <div className="dashboard-heading-row compact-admin-heading">
        <div>
          <div className="workspace-heading">Company Careers</div>
          <h2 className="dashboard-page-title mb-1">Compact India-only company job workspace</h2>
          <p className="dashboard-page-copy mb-0">
            Review imported company jobs, portal access status, and sync activity without the oversized banner layout.
          </p>
        </div>
        <div className="dashboard-actions">
          <button className="dashboard-action-btn white" onClick={handleCleanup} type="button">
            <Trash2 size={16} />
            <span>Clean Bad Imports</span>
          </button>
          <button className="dashboard-action-btn white" onClick={handleImport} type="button">
            <RefreshCcw size={16} />
            <span>Run Import Now</span>
          </button>
          <button className="dashboard-action-btn primary" onClick={() => downloadWorkbook({ rows: filteredJobs, sheetName: 'Company Careers', fileName: 'mjorbit-company-careers.xlsx' })} type="button">
            <Download size={16} />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {message ? <div className="inline-toast success">{message}</div> : null}
      {importSummary ? (
        <div className="compact-admin-summary-row">
          <div className="table-summary-pill">Fetched {importSummary.totalFetched || 0}</div>
          <div className="table-summary-pill">Valid India jobs {importSummary.totalIndiaJobs || 0}</div>
          <div className="table-summary-pill">Imported {importSummary.totalInserted || 0}</div>
          <div className="table-summary-pill">Skipped duplicates {importSummary.totalSkippedDuplicates || 0}</div>
          <div className="table-summary-pill">Skipped non-India {importSummary.totalSkippedNonIndia || 0}</div>
          <div className="table-summary-pill">Skipped invalid title {importSummary.totalSkippedInvalidTitle || 0}</div>
          <div className="table-summary-pill">Skipped sign-in required {importSummary.totalSkippedSignInRequired || 0}</div>
          <div className="table-summary-pill">Skipped location unknown {importSummary.totalSkippedLocationUnknown || 0}</div>
        </div>
      ) : null}

      <div className="compact-admin-summary-row">
        <div className="table-summary-pill">Jobs {jobCount}</div>
        <div className="table-summary-pill">Portals {portalCount}</div>
        <div className="table-summary-pill">Active portals {activePortalCount}</div>
        <div className="table-summary-pill">Access alerts {accessAlerts}</div>
        <div className="status-pill status-selected">India Only</div>
      </div>

      <div className="admin-panel-grid compact-admin-grid">
        <form className="reference-table-card d-grid gap-3 compact-admin-card compact-form-card" onSubmit={handleSubmit}>
          <div className="section-title-row">
            <h5 className="section-title mb-0">{editingId ? 'Edit Company Career Job' : 'Add Company Career Job'}</h5>
            <span className="status-pill status-interview">Manual Entry</span>
          </div>
          <input className="form-control form-input" placeholder="Company Name" value={form.company_name} onChange={(event) => setForm((current) => ({ ...current, company_name: event.target.value }))} />
          <input className="form-control form-input" placeholder="Job Title" value={form.job_title} onChange={(event) => setForm((current) => ({ ...current, job_title: event.target.value }))} />
          <input className="form-control form-input" placeholder="Location" value={form.location} onChange={(event) => setForm((current) => ({ ...current, location: event.target.value }))} />
          <input className="form-control form-input" placeholder="Experience" value={form.experience} onChange={(event) => setForm((current) => ({ ...current, experience: event.target.value }))} />
          <input className="form-control form-input" placeholder="Skills" value={form.skills} onChange={(event) => setForm((current) => ({ ...current, skills: event.target.value }))} />
          <textarea className="form-control form-textarea" placeholder="Job Description" value={form.job_description} onChange={(event) => setForm((current) => ({ ...current, job_description: event.target.value }))} />
          <input className="form-control form-input" placeholder="Apply URL" value={form.apply_url} onChange={(event) => setForm((current) => ({ ...current, apply_url: event.target.value }))} />
          <input className="form-control form-input" placeholder="Source Portal URL" value={form.source_url} onChange={(event) => setForm((current) => ({ ...current, source_url: event.target.value }))} />
          <select className="form-select form-select-base" value={form.portal_id} onChange={(event) => setForm((current) => ({ ...current, portal_id: event.target.value, source_portal: portals.find((portal) => String(portal.id) === event.target.value)?.company_name || current.source_portal }))}>
            <option value="">Select Company Portal</option>
            {portals.map((portal) => <option key={portal.id} value={portal.id}>{portal.company_name}</option>)}
          </select>
          <input className="form-control form-input" placeholder="Source Portal" value={form.source_portal} onChange={(event) => setForm((current) => ({ ...current, source_portal: event.target.value }))} />
          <input className="form-control form-input" placeholder="Company Logo URL" value={form.company_logo} onChange={(event) => setForm((current) => ({ ...current, company_logo: event.target.value }))} />
          <input className="form-control form-input" placeholder="Job Type" value={form.job_type} onChange={(event) => setForm((current) => ({ ...current, job_type: event.target.value }))} />
          <input className="form-control form-input" placeholder="Work Mode" value={form.work_mode} onChange={(event) => setForm((current) => ({ ...current, work_mode: event.target.value }))} />
          <input className="form-control form-input" type="date" value={form.posted_date} onChange={(event) => setForm((current) => ({ ...current, posted_date: event.target.value }))} />
          <select className="form-select form-select-base" value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}>
            <option value="active">Active</option>
            <option value="expired">Expired</option>
            <option value="hidden">Hidden</option>
          </select>
          <div className="dashboard-actions">
            <button className="dashboard-action-btn white" onClick={() => {
              setEditingId(null);
              setForm(initialForm);
            }} type="button">Reset</button>
            <button className="dashboard-action-btn primary" type="submit">
              <Plus size={16} />
              <span>{editingId ? 'Update Job' : 'Add Job'}</span>
            </button>
          </div>
        </form>

        <div className="reference-table-card compact-admin-card compact-table-card">
          <div className="saved-jobs-head mb-3">
            <div>
              <div className="d-flex align-items-center gap-2 mb-1">
                <h5 className="section-title mb-0">Imported Company Career Jobs</h5>
                <span className="status-pill status-selected">India Only</span>
              </div>
              <p className="section-copy mb-0">Flow: Company Portal URL to Collector to Duplicate Check to Database to Company Careers UI.</p>
            </div>
            <div className="admin-table-search">
              <Building2 size={16} />
              <input placeholder="Search company jobs" type="text" value={search} onChange={(event) => setSearch(event.target.value)} />
            </div>
          </div>
          <div className="table-responsive">
            <table className="table reference-table table-sm align-middle mb-0">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Job Title</th>
                  <th>Location</th>
                  <th>Experience</th>
                  <th>Skills</th>
                  <th>Apply URL</th>
                  <th>Source Portal</th>
                  <th>Posted</th>
                  <th>Status</th>
                  <th>Last Checked</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredJobs.map((job) => (
                  <tr key={job.id}>
                    <td>{job.company_name}</td>
                    <td>{job.job_title}</td>
                    <td>{job.location || '-'}</td>
                    <td>{job.experience || '-'}</td>
                    <td>{job.skills || '-'}</td>
                    <td><a href={job.apply_url} rel="noreferrer" target="_blank">Open</a></td>
                    <td>{job.source_portal || '-'}</td>
                    <td>{job.posted_date || '-'}</td>
                    <td>{job.status}</td>
                    <td>{job.last_checked_at ? new Date(job.last_checked_at).toLocaleString() : '-'}</td>
                    <td>
                      <div className="table-action-row">
                        <button className="table-icon-action edit" onClick={() => {
                          setEditingId(job.id);
                          setForm({
                            company_name: job.company_name || '',
                            job_title: job.job_title || '',
                            location: job.location || '',
                            experience: job.experience || '',
                            skills: job.skills || '',
                            job_description: job.job_description || '',
                            apply_url: job.apply_url || '',
                            source_url: job.source_url || '',
                            portal_id: job.portal_id || '',
                            source_portal: job.source_portal || '',
                            company_logo: job.company_logo || '',
                            job_type: job.job_type || '',
                            work_mode: job.work_mode || '',
                            posted_date: job.posted_date || '',
                            status: job.status || 'active'
                          });
                        }} type="button"><Pencil size={15} /></button>
                        <button className="table-icon-action delete" onClick={() => deleteAdminCompanyJob(job.id).then(load)} type="button"><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!filteredJobs.length ? <tr><td className="text-center text-muted py-4" colSpan="11">No company career jobs found.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

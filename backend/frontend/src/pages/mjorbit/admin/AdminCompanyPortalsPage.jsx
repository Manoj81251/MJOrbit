import { Building2, Download, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import { useLoading } from '../../../components/LoadingProvider';
import { useToast } from '../../../components/ToastProvider';
import { createCompanyPortal, deleteCompanyPortal, getCompanyPortals, runCompanyPortalImport, updateCompanyPortal } from '../../../services/api';
import { downloadWorkbook } from '../../../services/exportExcel';

const initialForm = {
  company_name: '',
  portal_url: '',
  status: 'active',
  fetch_frequency: 'Daily'
};

function getPortalInitials(name) {
  const value = String(name || '').trim();

  if (!value) {
    return 'C';
  }

  return value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

function getPortalLogo(row) {
  return row.company_logo || row.logo_url || row.logo || '';
}

function getPortalAccessBadgeStyle(status = '') {
  const normalized = String(status || '').trim().toLowerCase();

  if (normalized.includes('public_jobs_available') || normalized.includes('public')) {
    return { backgroundColor: '#ecfdf5', color: '#047857', border: '1px solid #bbf7d0' };
  }

  if (normalized.includes('sign_in_required') || normalized.includes('sign in')) {
    return { backgroundColor: '#fff7ed', color: '#c2410c', border: '1px solid #fed7aa' };
  }

  if (normalized.includes('sign_up_required') || normalized.includes('sign up')) {
    return { backgroundColor: '#fef3c7', color: '#b45309', border: '1px solid #fde68a' };
  }

  if (normalized.includes('import_failed') || normalized.includes('failed')) {
    return { backgroundColor: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' };
  }

  if (normalized.includes('no_jobs_found') || normalized.includes('no jobs')) {
    return { backgroundColor: '#f1f5f9', color: '#475569', border: '1px solid #e2e8f0' };
  }

  return { backgroundColor: '#f8fafc', color: '#334155', border: '1px solid #e2e8f0' };
}

export default function AdminCompanyPortalsPage() {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState('');
  const [importSummary, setImportSummary] = useState(null);
  const { runWithLoading } = useLoading();
  const { showErrorToast, showSuccessToast } = useToast();

  useEffect(() => {
    document.title = 'MJOrbit Admin | Company Careers Management';
  }, []);

  const load = async () => {
    const response = await getCompanyPortals();
    setRows(response.data || []);
  };

  const activeCount = rows.filter((row) => row.status === 'active').length;
  const accessNeededCount = rows.filter((row) => String(row.portal_access_status || '').match(/sign in|required|sign up|required/i)).length;
  const publicCount = rows.filter((row) => String(row.portal_access_status || '').toLowerCase().includes('public')).length;

  const handleImport = async (id) => {
    try {
      const response = await runWithLoading(() => runCompanyPortalImport(id), 'Syncing company careers...');
      const importStatus = response.data?.portalAccessLabel || response.data?.results?.[0]?.portalAccessLabel || response.data?.results?.[0]?.portalAccessStatus || '';
      const summary = response.data?.message || 'Company portal import completed.';
      setImportSummary(response.data || null);
      setMessage(importStatus && importStatus !== 'Public Jobs Available' ? `${summary} ${importStatus}.` : summary);
      await load();
      showSuccessToast('Completed successfully');
    } catch (_error) {
      setMessage('Company portal import failed.');
      setImportSummary(null);
      showErrorToast('Unable to complete request');
    }
  };

  useEffect(() => {
    load().catch(() => setRows([]));
  }, []);

  return (
    <div className="dashboard-shell compact-admin-shell">
      <div className="dashboard-heading-row compact-admin-heading">
        <div>
          <div className="workspace-heading">Company Portals</div>
          <h2 className="dashboard-page-title mb-1">Compact portal access and sync table</h2>
          <p className="dashboard-page-copy mb-0">
            Track portal access, last sync time, and India-only imports in a tighter admin layout.
          </p>
        </div>
        <div className="dashboard-actions">
          <button className="dashboard-action-btn white" onClick={() => handleImport()} type="button">
            <RefreshCw size={16} />
            <span>Run Import Now</span>
          </button>
          <button className="dashboard-action-btn primary" onClick={() => downloadWorkbook({ rows, sheetName: 'Company Portals', fileName: 'mjorbit-company-portals.xlsx' })} type="button">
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
        <div className="table-summary-pill">Portals {rows.length}</div>
        <div className="table-summary-pill">Active {activeCount}</div>
        <div className="table-summary-pill">Public jobs {publicCount}</div>
        <div className="table-summary-pill">Access required {accessNeededCount}</div>
      </div>

      <div className="admin-panel-grid compact-admin-grid">
        <form className="reference-table-card d-grid gap-3 compact-admin-card compact-form-card" onSubmit={async (event) => {
          event.preventDefault();
          try {
            await runWithLoading(
              () => (editingId ? updateCompanyPortal(editingId, form) : createCompanyPortal(form)),
              'Saving changes...'
            );
            setForm(initialForm);
            setEditingId(null);
            await load();
            showSuccessToast('Completed successfully');
          } catch (_error) {
            showErrorToast('Unable to complete request');
          }
        }}>
          <div className="section-title-row">
            <h5 className="section-title mb-0">{editingId ? 'Edit Portal' : 'Add Portal'}</h5>
            <span className="status-pill status-selected">India Only</span>
          </div>
          <input className="form-control form-input" placeholder="Company Name" value={form.company_name} onChange={(event) => setForm((current) => ({ ...current, company_name: event.target.value }))} />
          <input className="form-control form-input" placeholder="Career Portal URL" value={form.portal_url} onChange={(event) => setForm((current) => ({ ...current, portal_url: event.target.value }))} />
          <select className="form-select form-select-base" value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <input className="form-control form-input" placeholder="Fetch Frequency" value={form.fetch_frequency} onChange={(event) => setForm((current) => ({ ...current, fetch_frequency: event.target.value }))} />
          <div className="dashboard-actions">
            <button className="dashboard-action-btn white" onClick={() => {
              setEditingId(null);
              setForm(initialForm);
            }} type="button">Reset</button>
            <button className="dashboard-action-btn primary" type="submit">
              <Plus size={16} />
              <span>{editingId ? 'Update Portal' : 'Add Portal'}</span>
            </button>
          </div>
        </form>

        <div className="reference-table-card compact-admin-card compact-table-card">
          <div className="table-responsive">
            <table className="table reference-table portal-table table-sm align-middle mb-0">
              <thead>
                <tr>
                  <th>Company Logo</th>
                  <th>Company Name</th>
                  <th>Portal URL</th>
                  <th>Status</th>
                  <th>Portal Access</th>
                  <th>Fetch Frequency</th>
                  <th>Last Synced</th>
                  <th>Total Jobs Imported</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div className="portal-avatar" title={row.company_name}>
                        {getPortalLogo(row) ? (
                          <img alt={row.company_name || 'Company portal'} src={getPortalLogo(row)} />
                        ) : (
                          <span>{getPortalInitials(row.company_name)}</span>
                        )}
                      </div>
                    </td>
                    <td className="fw-semibold portal-name-cell">{row.company_name}</td>
                    <td className="portal-url-cell">
                      {row.portal_url ? (
                        <a href={row.portal_url} rel="noreferrer" target="_blank" title={row.portal_url}>
                          {row.portal_url}
                        </a>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td>
                      <span className={`status-pill ${row.status === 'active' ? 'status-selected' : 'status-interview'}`}>
                        {row.status}
                      </span>
                    </td>
                    <td>
                      <span
                        className="status-pill"
                        style={getPortalAccessBadgeStyle(row.portal_access_status)}
                        title={row.portal_access_message || row.portal_access_label || row.portal_access_status || ''}
                      >
                        {row.portal_access_label || row.portal_access_status || 'Unknown'}
                      </span>
                    </td>
                    <td>{row.fetch_frequency || '-'}</td>
                    <td>{row.last_synced_at ? new Date(row.last_synced_at).toLocaleString() : '-'}</td>
                    <td>{row.total_jobs_imported || 0}</td>
                    <td>
                      <div className="table-action-row portal-action-row">
                        <button aria-label={`Sync ${row.company_name}`} className="table-icon-action" onClick={() => handleImport(row.id)} title="Sync portal" type="button">
                          <RefreshCw size={15} />
                        </button>
                        <button aria-label={`Edit ${row.company_name}`} className="table-icon-action edit" onClick={() => {
                          setEditingId(row.id);
                          setForm({
                            company_name: row.company_name || '',
                            portal_url: row.portal_url || '',
                            status: row.status || 'active',
                            fetch_frequency: row.fetch_frequency || 'Daily'
                          });
                        }} title="Edit portal" type="button">
                          <Pencil size={15} />
                        </button>
                        <button aria-label={`Delete ${row.company_name}`} className="table-icon-action delete" onClick={async () => {
                          try {
                            await runWithLoading(() => deleteCompanyPortal(row.id), 'Saving changes...');
                            await load();
                            showSuccessToast('Completed successfully');
                          } catch (_error) {
                            showErrorToast('Unable to complete request');
                          }
                        }} title="Delete portal" type="button">
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!rows.length ? <tr><td className="text-center text-muted py-4" colSpan="9">No company portals yet.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

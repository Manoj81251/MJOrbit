import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';

import { getExportRecords, getReportsSummary } from '../../../services/api';
import { downloadWorkbook } from '../../../services/exportExcel';

const EXPORT_OPTIONS = [
  { value: 'company_jobs', label: 'Company Jobs' },
  { value: 'freelance_projects', label: 'Freelance Projects' },
  { value: 'applications', label: 'Applications' },
  { value: 'proposals', label: 'Proposals' },
  { value: 'users', label: 'Users' },
  { value: 'email_history', label: 'Email History' },
  { value: 'optimizer_history', label: 'Optimizer History' }
];

export default function AdminReportsHubPage({ exportOnly = false }) {
  const [summary, setSummary] = useState(null);
  const [exportType, setExportType] = useState('company_jobs');
  const [exportRows, setExportRows] = useState([]);
  const [filters, setFilters] = useState({
    fromDate: '',
    toDate: '',
    jobType: '',
    status: '',
    source: ''
  });

  const loadSummary = () => getReportsSummary(filters).then((response) => setSummary(response.data));

  useEffect(() => {
    loadSummary().catch(() => setSummary(null));
  }, []);

  const handlePreview = async () => {
    const response = await getExportRecords(exportType, filters);
    setExportRows(response.data?.rows || []);
  };

  return (
    <div className="dashboard-shell">
      {!exportOnly ? (
        <div className="reference-table-card">
          <h5 className="section-title mb-3">Reports Summary</h5>
          {summary ? (
            <div className="reference-stats-grid dashboard-stats-grid dashboard-stats-grid-wide">
              {Object.entries(summary).map(([key, value]) => (
                <div className="reference-stat-card" key={key}>
                  <div className="reference-stat-body">
                    <div className="reference-stat-label">{key.replace(/_/g, ' ')}</div>
                    <div className="reference-stat-value">{value}</div>
                  </div>
                </div>
              ))}
            </div>
          ) : <p className="text-muted mb-0">Unable to load reports summary.</p>}
        </div>
      ) : null}

      <div className="reference-table-card d-grid gap-3">
        <h5 className="section-title mb-0">{exportOnly ? 'Export Excel' : 'Report Filters and Export'}</h5>
        <div className="row g-3">
          <div className="col-12 col-md-6 col-xl-3">
            <label className="reference-label">From Date</label>
            <input className="form-control form-input" type="date" value={filters.fromDate} onChange={(event) => setFilters((current) => ({ ...current, fromDate: event.target.value }))} />
          </div>
          <div className="col-12 col-md-6 col-xl-3">
            <label className="reference-label">To Date</label>
            <input className="form-control form-input" type="date" value={filters.toDate} onChange={(event) => setFilters((current) => ({ ...current, toDate: event.target.value }))} />
          </div>
          <div className="col-12 col-md-6 col-xl-2">
            <label className="reference-label">Job Type</label>
            <input className="form-control form-input" value={filters.jobType} onChange={(event) => setFilters((current) => ({ ...current, jobType: event.target.value }))} />
          </div>
          <div className="col-12 col-md-6 col-xl-2">
            <label className="reference-label">Status</label>
            <input className="form-control form-input" value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))} />
          </div>
          <div className="col-12 col-md-6 col-xl-2">
            <label className="reference-label">Source</label>
            <input className="form-control form-input" value={filters.source} onChange={(event) => setFilters((current) => ({ ...current, source: event.target.value }))} />
          </div>
        </div>

        <select className="form-select form-select-base" value={exportType} onChange={(event) => setExportType(event.target.value)}>
          {EXPORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>

        <div className="dashboard-actions">
          <button className="dashboard-action-btn white" onClick={loadSummary} type="button">Refresh Summary</button>
          <button className="dashboard-action-btn primary" onClick={handlePreview} type="button">Preview Export</button>
          <button className="dashboard-action-btn success" onClick={() => downloadWorkbook({ rows: exportRows, sheetName: exportType, fileName: `mjorbit-${exportType}.xlsx` })} type="button">
            <Download size={16} />
            <span>Export Excel</span>
          </button>
        </div>

        {exportRows.length ? <pre className="admin-export-preview mb-0">{JSON.stringify(exportRows.slice(0, 20), null, 2)}</pre> : null}
      </div>
    </div>
  );
}

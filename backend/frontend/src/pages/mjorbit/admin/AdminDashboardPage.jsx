import {
  Briefcase,
  Building2,
  CheckCircle2,
  FileText,
  Mail,
  Rocket,
  TriangleAlert,
  WandSparkles
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { APP_NAME } from '../../../config/brand';
import { getMjOrbitAdminOverview } from '../../../services/api';
import { getCurrentAdmin } from '../../../services/authSession';

const KPI_CARDS = [
  { key: 'jobOpenings', label: 'Job Openings', icon: Briefcase, accent: 'blue', trend: '100%' },
  { key: 'applications', label: 'Applications', icon: FileText, accent: 'green', trend: '100%' },
  { key: 'companyCareers', label: 'Company Careers', icon: Building2, accent: 'orange', trend: '100%' },
  { key: 'freelanceProjects', label: 'Freelance Projects', icon: Rocket, accent: 'pink', trend: '100%' },
  { key: 'emailsSent', label: 'Emails Sent', icon: Mail, accent: 'yellow', trend: '0%' },
  { key: 'aiProvidersActive', label: 'AI Providers Active', icon: WandSparkles, accent: 'purple', trend: '0%' },
  { key: 'failedImports', label: 'Failed Imports', icon: TriangleAlert, accent: 'red', trend: '0%' }
];

function formatDateTime(value) {
  if (!value) {
    return '-';
  }

  return new Date(value).toLocaleString();
}

function formatShortDate(value) {
  if (!value) {
    return '-';
  }

  return new Date(value).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

function buildTimeline(data) {
  const items = [
    ...(data.latestCompanyPortalJobs || []).slice(0, 2).map((row) => ({
      id: `career-${row.id}`,
      title: 'Company career imported',
      meta: `${row.company_name || 'Company'} - ${row.job_title || 'Job'}`,
      time: row.last_checked_at,
      accent: 'purple'
    })),
    ...(data.latestApplications || []).slice(0, 2).map((row) => ({
      id: `application-${row.id}`,
      title: 'New application received',
      meta: `${row.job_title || 'Role'} - ${row.candidate_name || 'Candidate'}`,
      time: row.applied_date,
      accent: 'green'
    })),
    ...(data.latestTelegramProjects || []).slice(0, 1).map((row) => ({
      id: `telegram-${row.id}`,
      title: 'Freelance project synced',
      meta: `${row.project_title || 'Project'} - ${row.telegram_channel_name || 'Channel'}`,
      time: row.updated_at,
      accent: 'orange'
    })),
    ...(data.latestProposals || []).slice(0, 1).map((row) => ({
      id: `proposal-${row.id}`,
      title: 'Proposal submitted',
      meta: `${row.project_title || 'Project'} - ${row.freelancer_name || 'Freelancer'}`,
      time: row.submitted_date,
      accent: 'blue'
    }))
  ];

  return items
    .filter((item) => item.time)
    .sort((left, right) => new Date(right.time).getTime() - new Date(left.time).getTime())
    .slice(0, 4);
}

export default function AdminDashboardPage() {
  const admin = getCurrentAdmin();
  const [data, setData] = useState({
    counts: {},
    latestApplications: [],
    latestProposals: [],
    latestTelegramProjects: [],
    latestCompanyPortalJobs: [],
    failedImports: [],
    duplicateJobsRejected: []
  });

  useEffect(() => {
    document.title = `${APP_NAME} Admin Dashboard`;
    getMjOrbitAdminOverview()
      .then((response) => setData(response.data || {}))
      .catch(() => setData({
        counts: {},
        latestApplications: [],
        latestProposals: [],
        latestTelegramProjects: [],
        latestCompanyPortalJobs: [],
        failedImports: [],
        duplicateJobsRejected: []
      }));
  }, []);

  const summary = useMemo(() => ({
    jobOpenings: data.counts?.total_job_openings || 0,
    applications: data.counts?.total_applications || 0,
    companyCareers: data.counts?.total_company_career_jobs || 0,
    freelanceProjects: data.counts?.total_freelance_projects || 0,
    emailsSent: data.counts?.emails_sent || 0,
    aiProvidersActive: data.counts?.active_ai_providers || data.counts?.ai_providers_active || 0,
    failedImports: data.failedImports?.length || 0
  }), [data]);

  const timeline = useMemo(() => buildTimeline(data), [data]);
  const syncItems = useMemo(() => ([
    {
      id: 'company-careers',
      label: 'Company Careers',
      sublabel: `Last synced: ${formatDateTime(data.latestCompanyPortalJobs?.[0]?.last_checked_at)}`,
      status: 'Up to date',
      accent: 'green'
    },
    {
      id: 'freelance-projects',
      label: 'Freelance Projects',
      sublabel: `Last synced: ${formatDateTime(data.latestTelegramProjects?.[0]?.updated_at)}`,
      status: 'Up to date',
      accent: 'purple'
    },
    {
      id: 'candidate-applications',
      label: 'Candidate Applications',
      sublabel: `Last synced: ${formatDateTime(data.latestApplications?.[0]?.applied_date)}`,
      status: 'Up to date',
      accent: 'yellow'
    },
    {
      id: 'ai-providers',
      label: 'AI Providers',
      sublabel: summary.aiProvidersActive ? `${summary.aiProvidersActive} active providers` : 'No active providers',
      status: summary.aiProvidersActive ? 'Active' : 'Inactive',
      accent: 'red'
    }
  ]), [data, summary.aiProvidersActive]);

  return (
    <div className="admin-dashboard-reference">
      <div className="admin-kpi-grid">
        {KPI_CARDS.map((card) => {
          const Icon = card.icon;

          return (
            <div className={`admin-kpi-card accent-${card.accent}`} key={card.key}>
              <div className={`admin-kpi-icon accent-${card.accent}`}>
                <Icon size={22} />
              </div>

              <div className="admin-kpi-content">
                <div className="admin-kpi-value">{summary[card.key]}</div>
                <div className="admin-kpi-label">{card.label}</div>
                <div className={`admin-kpi-trend accent-${card.accent}`}>{card.trend}</div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="admin-dashboard-stack">
        <section className="reference-table-card admin-dashboard-card">
          <div className="admin-dashboard-card-head">
            <div>
              <h5 className="section-title mb-1">Recent Applications</h5>
              <p className="section-copy mb-0">Latest candidate activity from recruiter job openings.</p>
            </div>
            <span className="admin-table-link">View all</span>
          </div>

          <div className="table-responsive">
            <table className="table reference-table align-middle mb-0">
              <thead>
                <tr>
                  <th>Candidate</th>
                  <th>Job Title</th>
                  <th>Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(data.latestApplications || []).slice(0, 5).map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div className="admin-person-cell">
                        <div className="admin-person-avatar">
                          {(row.candidate_name || 'C').slice(0, 1).toUpperCase()}
                        </div>
                        <div>
                          <div className="fw-semibold">{row.candidate_name || 'Candidate'}</div>
                          <small>{row.email || 'No email'}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="dashboard-job-title-cell">
                        <div className="fw-semibold">{row.job_title || '-'}</div>
                        <small>{row.job_role || '-'}</small>
                      </div>
                    </td>
                    <td>{formatShortDate(row.applied_date)}</td>
                    <td>
                      <span className="status-pill status-selected">{row.status || 'Open'}</span>
                    </td>
                  </tr>
                ))}
                {!(data.latestApplications || []).length ? (
                  <tr>
                    <td className="text-center text-muted py-4" colSpan="4">No recent applications.</td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>

        <section className="reference-table-card admin-dashboard-card">
          <div className="admin-dashboard-card-head">
            <div>
              <h5 className="section-title mb-1">Latest Job Openings</h5>
              <p className="section-copy mb-0">Current jobs collected from company careers and recruiter workflows.</p>
            </div>
            <span className="admin-table-link">View all</span>
          </div>

          <div className="table-responsive">
            <table className="table reference-table align-middle mb-0">
              <thead>
                <tr>
                  <th>Job Title</th>
                  <th>Company</th>
                  <th>Applications</th>
                  <th>Date Posted</th>
                </tr>
              </thead>
              <tbody>
                {(data.latestCompanyPortalJobs || []).slice(0, 5).map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div className="dashboard-job-title-cell">
                        <div className="fw-semibold">{row.job_title || '-'}</div>
                        <small>{row.source_portal || row.source_kind || 'MJOrbit'}</small>
                      </div>
                    </td>
                    <td>{row.company_name || '-'}</td>
                    <td>{row.applications_count || 0}</td>
                    <td>{formatShortDate(row.posted_date || row.last_checked_at)}</td>
                  </tr>
                ))}
                {!(data.latestCompanyPortalJobs || []).length ? (
                  <tr>
                    <td className="text-center text-muted py-4" colSpan="4">No latest job openings.</td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="admin-dashboard-split">
        <section className="reference-table-card admin-dashboard-card">
          <div className="admin-dashboard-card-head">
            <div>
              <h5 className="section-title mb-1">Activity Timeline</h5>
              <p className="section-copy mb-0">Key admin events from jobs, imports, applications, and proposals.</p>
            </div>
            <span className="admin-table-link">View all</span>
          </div>

          <div className="admin-timeline-list">
            {timeline.map((item) => (
              <div className="admin-timeline-item" key={item.id}>
                <div className={`admin-timeline-dot accent-${item.accent}`}>
                  <CheckCircle2 size={16} />
                </div>
                <div className="admin-timeline-copy">
                  <strong>{item.title}</strong>
                  <p>{item.meta}</p>
                </div>
                <small>{formatDateTime(item.time)}</small>
              </div>
            ))}
            {!timeline.length ? <div className="text-muted">No recent activity yet.</div> : null}
          </div>
        </section>

        <section className="reference-table-card admin-dashboard-card">
          <div className="admin-dashboard-card-head">
            <div>
              <h5 className="section-title mb-1">Sync Status</h5>
              <p className="section-copy mb-0">Snapshot of import health and provider availability.</p>
            </div>
          </div>

          <div className="admin-sync-list">
            {syncItems.map((item) => (
              <div className="admin-sync-item" key={item.id}>
                <div className={`admin-sync-icon accent-${item.accent}`}>
                  <CheckCircle2 size={16} />
                </div>
                <div className="admin-sync-copy">
                  <strong>{item.label}</strong>
                  <p>{item.sublabel}</p>
                </div>
                <span className={`status-pill admin-sync-pill accent-${item.accent}`}>{item.status}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="reference-table-card admin-dashboard-card">
        <div className="admin-dashboard-card-head">
          <div>
            <h5 className="section-title mb-1">Operational Notes</h5>
            <p className="section-copy mb-0">Live overview for {admin?.name || 'your admin account'} using the existing MJOrbit admin APIs.</p>
          </div>
        </div>
        <div className="admin-notes-grid">
          <div className="admin-note-chip">Duplicate jobs rejected: {data.duplicateJobsRejected?.length || 0}</div>
          <div className="admin-note-chip">Failed imports tracked: {data.failedImports?.length || 0}</div>
          <div className="admin-note-chip">Latest proposals: {data.latestProposals?.length || 0}</div>
          <div className="admin-note-chip">Latest telegram projects: {data.latestTelegramProjects?.length || 0}</div>
        </div>
      </section>
    </div>
  );
}

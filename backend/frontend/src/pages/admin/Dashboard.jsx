import {
  BriefcaseBusiness,
  FileSpreadsheet,
  FileText,
  ExternalLink,
  HelpCircle,
  Link2,
  Plus,
  Star,
  UserRound,
  Users
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import AdsShowcase from '../../components/AdsShowcase';
import CandidateProfilesPanel from '../../components/CandidateProfilesPanel';
import ExportDateRangeModal from '../../components/ExportDateRangeModal';
import { APP_NAME } from '../../config/brand';
import { useLoading } from '../../components/LoadingProvider';
import {
  exportAdminProfilesCsv,
  exportAdminProfilesExcel,
  getAdminDashboard,
  getPublicAds
} from '../../services/api';
import { getCurrentAdmin } from '../../services/authSession';

export default function Dashboard() {
  const { navigateWithLoading, runWithLoading } = useLoading();
  const currentAdmin = getCurrentAdmin();
  const isSuperAdmin = currentAdmin?.role === 'super_admin';
  const createJobRoute = '/admin/jobs/create';
  const profilesRoute = isSuperAdmin ? '/super-admin/candidates' : '/admin/profiles';
  const [dashboard, setDashboard] = useState({
    counts: {
      total_profiles: 0,
      active_jobs: 0,
      shortlisted_profiles: 0,
      interview_profiles: 0
    }
  });
  const [ads, setAds] = useState([]);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);

  useEffect(() => {
    document.title = isSuperAdmin ? `${APP_NAME} Super Admin Dashboard` : `${APP_NAME} Recruiter Dashboard`;

    async function loadDashboard() {
      const response = await getAdminDashboard();
      setDashboard(response.data);
    }

    loadDashboard();
  }, [isSuperAdmin]);

  useEffect(() => {
    async function loadAds() {
      if (isSuperAdmin) {
        setAds([]);
        return;
      }

      const response = await getPublicAds('recruiter_dashboard');
      setAds(response.data || []);
    }

    loadAds();
  }, [isSuperAdmin]);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    const name = currentAdmin?.name?.trim() || 'Recruiter';

    if (hour < 12) {
      return `Good morning, ${name}`;
    }

    if (hour < 17) {
      return `Good afternoon, ${name}`;
    }

    return `Good evening, ${name}`;
  }, [currentAdmin?.name]);

  const cards = useMemo(
    () => [
      {
        label: 'Total Candidates',
        value: dashboard.counts.total_profiles || 0,
        helper: 'View all candidates',
        icon: Users,
        tone: 'blue',
        onClick: () => navigateWithLoading(profilesRoute)
      },
      {
        label: 'Active Jobs',
        value: dashboard.counts.active_jobs || 0,
        helper: 'View all jobs',
        icon: BriefcaseBusiness,
        tone: 'green',
        onClick: () => navigateWithLoading('/admin/jobs')
      },
      {
        label: 'Shortlisted',
        value: dashboard.counts.shortlisted_profiles || 0,
        helper: 'View shortlisted',
        icon: Star,
        tone: 'amber',
        onClick: () => navigateWithLoading(`${profilesRoute}?status=Shortlisted`)
      },
      {
        label: 'Interview Process',
        value: dashboard.counts.interview_profiles || 0,
        helper: 'View in process',
        icon: UserRound,
        tone: 'purple',
        onClick: () => navigateWithLoading(`${profilesRoute}?status=Interview%20Process`)
      },
      {
        label: 'Help Requests',
        value: dashboard.counts.total_help_requests || 0,
        helper: 'Open help center',
        icon: HelpCircle,
        tone: 'blue',
        onClick: () => navigateWithLoading('/help-center')
      }
    ],
    [dashboard.counts, navigateWithLoading, profilesRoute]
  );

  return (
    <div className="dashboard-shell dashboard-shell-reference">
      <div className="dashboard-heading-row reference-heading-row">
        <div>
          {isSuperAdmin ? <div className="workspace-heading">My Workspace</div> : null}
          <h1 className="dashboard-page-title">{isSuperAdmin ? `${APP_NAME} Workspace` : `${APP_NAME} Recruiter Hub`}</h1>
          <p className="dashboard-page-copy mb-0">
            {isSuperAdmin
              ? 'Track applicants and launch the public jobs page from one place.'
              : greeting}
          </p>
        </div>

        <div className="dashboard-actions">
          <button className="dashboard-action-btn primary" onClick={() => navigateWithLoading(createJobRoute)} type="button">
            <Plus size={16} />
            <span>Add Job</span>
          </button>
          <button className="dashboard-action-btn white" onClick={() => runWithLoading(() => exportAdminProfilesCsv(), 'Exporting Excel...')} type="button">
            <FileText size={16} />
            <span>Export CSV</span>
          </button>
          <button className="dashboard-action-btn white" onClick={() => setExportModalOpen(true)} type="button">
            <FileSpreadsheet size={16} />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      <div className="reference-stats-grid dashboard-stats-grid dashboard-stats-grid-wide">
        {cards.map((card) => {
          const Icon = card.icon;

          return (
            <button className={`reference-stat-card stat-button premium-stat-card tone-border-${card.tone}`} key={card.label} onClick={card.onClick} type="button">
              <div className={`reference-stat-icon tone-${card.tone}`}>
                <Icon size={24} />
              </div>
              <div className="reference-stat-body">
                <div className="reference-stat-label">{card.label}</div>
                <div className="reference-stat-value">{card.value}</div>
                <div className={`reference-stat-helper helper-${card.tone}`}>
                  {card.helper}
                  <span className="reference-stat-arrow">›</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <button className="dashboard-public-link-card" onClick={() => navigateWithLoading('/jobs')} type="button">
        <div className="dashboard-public-link-copy">
          <div className="dashboard-public-link-title">
            <Link2 size={18} />
            <span>Public Jobs Link</span>
          </div>
          <div className="dashboard-public-link-url">/jobs</div>
          <p className="dashboard-public-link-text mb-0">
            Open the live public jobs page where users can see all active vacancies and apply.
          </p>
        </div>
        <div className="dashboard-public-link-open">
          <ExternalLink size={16} />
          <span>Open Public Jobs</span>
        </div>
      </button>

      <CandidateProfilesPanel />

      {!isSuperAdmin ? <AdsShowcase ads={ads} title="Active Campaigns" /> : null}

      <ExportDateRangeModal
        open={exportModalOpen}
        onClose={() => !exportingExcel && setExportModalOpen(false)}
        onConfirm={async (dateRange) => {
          try {
            setExportingExcel(true);
            await runWithLoading(() => exportAdminProfilesExcel(dateRange), 'Exporting Excel...');
            setExportModalOpen(false);
          } finally {
            setExportingExcel(false);
          }
        }}
        submitting={exportingExcel}
        title="Export Profiles Excel"
      />
    </div>
  );
}

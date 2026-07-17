import { BriefcaseBusiness, Edit, FileText, FolderHeart, Mail, Rocket, Search, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import ProfileIntelligencePanel from '../../components/ProfileIntelligencePanel';
import { APP_NAME, APP_TAGLINE } from '../../config/brand';
import { getCompanyJobs, getFreelanceProjects, getMjOrbitDashboard, getSessionProfile } from '../../services/api';
import { getCurrentAdmin } from '../../services/authSession';
import { useLoading } from '../../components/LoadingProvider';

const CARD_CONFIG = [
  { key: 'recruiter_jobs', title: 'Job Openings', route: '/recruiter-jobs', icon: BriefcaseBusiness, description: 'Recruiter-posted roles for your workspace.' },
  { key: 'company_jobs', title: 'Company Portals', route: '/company-jobs', icon: Search, description: 'Curated jobs from direct company career portals.' },
  { key: 'freelance_projects', title: 'Freelance Jobs', route: '/workspace/freelance-projects', icon: Rocket, description: 'Remote and project-based work from tracked sources.' },
  { key: 'saved_jobs', title: 'Saved Jobs', route: '/saved-jobs', icon: FolderHeart, description: 'Jobs and projects you bookmarked.' },
  { key: 'my_applications', title: 'Applications', route: '/my-applications', icon: Mail, description: 'Track applied and shortlisted roles.' }
];

const DASHBOARD_TABS = [
  ['overview', 'Overview'],
  ['company', 'Company Portals'],
  ['freelance', 'Freelance Jobs'],
  ['optimizer', 'Career Optimizer'],
  ['applications', 'Applications'],
  ['profile', 'Profile']
];

function completionPercent(profile) {
  const keys = ['name', 'email', 'phone', 'current_role', 'experience', 'skills', 'preferred_location', 'preferred_job_type', 'linkedin_url', 'naukri_url', 'resume_url'];
  const filled = keys.filter((key) => String(profile?.[key] || '').trim()).length;
  return Math.round((filled / keys.length) * 100);
}

export default function OrbitDashboard() {
  const { navigateWithLoading } = useLoading();
  const [dashboard, setDashboard] = useState({ counts: {} });
  const [profile, setProfile] = useState(null);
  const [companyJobs, setCompanyJobs] = useState([]);
  const [freelanceJobs, setFreelanceJobs] = useState([]);
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedJob, setSelectedJob] = useState(null);

  useEffect(() => {
    const currentAccount = getCurrentAdmin();
    document.title = currentAccount?.role === 'user' ? `${APP_NAME} User Dashboard` : `${APP_NAME} Recruiter Dashboard`;
    getMjOrbitDashboard().then((response) => setDashboard(response.data || { counts: {} })).catch(() => setDashboard({ counts: {} }));
    getSessionProfile().then((response) => setProfile(response.data?.admin || response.data?.user || null)).catch(() => setProfile(null));
    getCompanyJobs().then((response) => setCompanyJobs(response.data || [])).catch(() => setCompanyJobs([]));
    getFreelanceProjects().then((response) => setFreelanceJobs(response.data || [])).catch(() => setFreelanceJobs([]));
  }, []);

  const cards = useMemo(
    () => CARD_CONFIG.map((item) => ({ ...item, value: dashboard.counts?.[item.key] || 0 })),
    [dashboard.counts]
  );

  const topCompanyJobs = companyJobs.slice(0, 4);
  const topFreelanceJobs = freelanceJobs.slice(0, 4);
  const profileCompletion = completionPercent(profile);
  const recentItems = activeTab === 'freelance' ? topFreelanceJobs : topCompanyJobs;

  return (
    <div className="dashboard-shell">
      <div className="dashboard-heading-row">
        <div>
          <div className="workspace-heading">{APP_NAME}</div>
          <h1 className="dashboard-page-title">Welcome, {profile?.name || 'User'}</h1>
          <p className="dashboard-page-copy mb-0">{APP_TAGLINE}</p>
        </div>
        <div className="dashboard-actions">
          <button className="dashboard-action-btn primary" onClick={() => navigateWithLoading('/profile-optimizer')} type="button">Run Career Optimizer</button>
          <button className="dashboard-action-btn white" onClick={() => navigateWithLoading('/company-jobs')} type="button">View Company Jobs</button>
          <button className="dashboard-action-btn white" onClick={() => navigateWithLoading('/workspace/freelance-projects')} type="button">View Freelance Projects</button>
        </div>
      </div>

      <div className="optimizer-results-top">
        <div className="reference-table-card optimizer-score-card">
          <span className="optimizer-score-label">Profile Completion</span>
          <div className="optimizer-score-value">{profileCompletion}%</div>
          <p className="section-copy mb-0">Resume status: {profile?.resume_url ? 'Uploaded' : 'Missing'}</p>
        </div>
        <div className="reference-table-card optimizer-summary-card">
          <div className="optimizer-summary-grid">
            <div><strong>Current Role</strong><span>{profile?.current_role || 'Add role'}</span></div>
            <div><strong>Skills</strong><span>{profile?.skills ? profile.skills.split(',').length : 0}</span></div>
            <div><strong>Preferred Location</strong><span>{profile?.preferred_location || 'Add location'}</span></div>
            <div><strong>Preferred Job Type</strong><span>{profile?.preferred_job_type || 'Add type'}</span></div>
          </div>
        </div>
      </div>

      <div className="optimizer-tab-row">
        {DASHBOARD_TABS.map(([key, label]) => (
          <button className={`optimizer-tab-btn ${activeTab === key ? 'active' : ''}`} key={key} onClick={() => setActiveTab(key)} type="button">{label}</button>
        ))}
      </div>

      <div className="orbit-dashboard-grid">
        <div className="orbit-dashboard-main">
          <div className="reference-stats-grid dashboard-stats-grid dashboard-stats-grid-wide">
            {cards.map((card) => {
              const Icon = card.icon;
              return (
                <button className="reference-stat-card stat-button premium-stat-card" key={card.key} onClick={() => navigateWithLoading(card.route)} type="button">
                  <div className="reference-stat-icon tone-blue">
                    <Icon size={24} />
                  </div>
                  <div className="reference-stat-body">
                    <div className="reference-stat-label">{card.title}</div>
                    <div className="reference-stat-value">{card.value}</div>
                    <div className="reference-stat-helper helper-blue">{card.description}</div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="reference-table-card">
            <div className="saved-jobs-head">
              <div>
                <h5 className="section-title mb-1">
                  {activeTab === 'company' ? 'Company Portal Jobs' :
                    activeTab === 'freelance' ? 'Freelance Jobs' :
                      activeTab === 'applications' ? 'Recent Applications' :
                        activeTab === 'profile' ? 'Profile Summary' :
                          activeTab === 'optimizer' ? 'Career Optimizer' : 'Overview'}
                </h5>
                <p className="section-copy mb-0">Select a job to update the right-side intelligence panel for this signed-in user.</p>
              </div>
            </div>

            {activeTab === 'profile' ? (
              <div className="orbit-profile-section">
                <div className="orbit-profile-header">
                  <div className="orbit-profile-info">
                    <div className="orbit-profile-avatar">
                      {profile?.photo_url ? <img alt={profile.name} src={profile.photo_url} /> : <FileText size={24} />}
                    </div>
                    <div>
                      <h5>{profile?.name || 'User'}</h5>
                      <p className="mb-0">{profile?.email || 'No email added'}</p>
                      <p className="mb-0 text-muted text-sm">{profile?.current_role || 'No role added'}</p>
                    </div>
                  </div>
                  <button className="dashboard-action-btn white" onClick={() => navigateWithLoading('/profile')} type="button">
                    <Edit size={16} />
                    <span>Edit Profile</span>
                  </button>
                </div>
                
                <div className="orbit-profile-grid">
                  {[
                    ['Phone', profile?.phone],
                    ['Current Role', profile?.current_role],
                    ['Experience', profile?.experience],
                    ['Skills', profile?.skills ? `${profile.skills.split(',').length} skills` : 'Add skills'],
                    ['Preferred Location', profile?.preferred_location],
                    ['Preferred Job Type', profile?.preferred_job_type],
                    ['LinkedIn', profile?.linkedin_url ? 'Added' : 'Add link'],
                    ['Naukri', profile?.naukri_url ? 'Added' : 'Add link'],
                    ['Resume', profile?.resume_url ? 'Uploaded' : 'Not uploaded']
                  ].map(([label, value]) => (
                    <div className="profile-detail-card" key={label}>
                      <span className="profile-detail-label">{label}</span>
                      <span className="profile-detail-value">{value || 'Not added'}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {activeTab !== 'profile' ? (
              <div className="orbit-job-list">
                {(activeTab === 'freelance' ? topFreelanceJobs : recentItems).map((job) => (
                  <button className={`orbit-job-card ${selectedJob?.id === job.id ? 'active' : ''}`} key={job.id} onClick={() => setSelectedJob(job)} type="button">
                    <div>
                      <strong>{job.job_title || job.project_title}</strong>
                      <p className="mb-0 text-muted">{job.company_name || job.display_source_name || job.location || 'MJOrbit opportunity'}</p>
                    </div>
                    <span className="job-role-chip">{job.work_mode || job.experience || 'Open'}</span>
                  </button>
                ))}
                {!recentItems.length ? <div className="text-muted">No items available yet.</div> : null}
              </div>
            ) : null}
          </div>
        </div>

        <ProfileIntelligencePanel profile={profile} selectedJob={selectedJob} onRunOptimizer={() => navigateWithLoading('/profile-optimizer')} />
      </div>
    </div>
  );
}

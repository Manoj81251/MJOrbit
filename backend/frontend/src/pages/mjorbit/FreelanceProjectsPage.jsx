import { Bookmark, SendHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import CompactPageHeader from '../../components/CompactPageHeader';
import { useLoading } from '../../components/LoadingProvider';
import ProfileIntelligencePanel from '../../components/ProfileIntelligencePanel';
import { useToast } from '../../components/ToastProvider';
import { APP_NAME } from '../../config/brand';
import { getFreelanceProjects, getSessionProfile, submitFreelanceProposal, toggleSavedJob } from '../../services/api';

export default function FreelanceProjectsPage() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [profile, setProfile] = useState(null);
  const [selectedProject, setSelectedProject] = useState(null);
  const [message, setMessage] = useState('');
  const { runWithLoading } = useLoading();
  const { showErrorToast, showSuccessToast } = useToast();

  useEffect(() => {
    getFreelanceProjects().then((response) => setProjects(response.data || [])).catch(() => setProjects([]));
    getSessionProfile().then((response) => setProfile(response.data?.admin || response.data?.user || null)).catch(() => setProfile(null));
  }, []);

  const handleSaveProject = async (projectId) => {
    try {
      await runWithLoading(() => toggleSavedJob({ jobType: 'freelance', jobId: projectId }), 'Saving changes...');
      setMessage('Saved project updated.');
      showSuccessToast('Completed successfully');
    } catch (_error) {
      showErrorToast('Unable to complete request');
    }
  };

  const handleSubmitProposal = async (projectId) => {
    try {
      await runWithLoading(
        () => submitFreelanceProposal({ projectId, proposalText: 'Interested in discussing this project.', deliveryTime: 'Flexible' }),
        'Fetching freelance projects...'
      );
      setMessage('Proposal submitted successfully.');
      showSuccessToast('Completed successfully');
    } catch (_error) {
      showErrorToast('Unable to complete request');
    }
  };

  return (
    <div className="dashboard-shell">
      <CompactPageHeader
        kicker={APP_NAME}
        title="Freelance Projects"
        subtitle="Find remote projects from Telegram and other sources, review budgets, and submit proposals faster."
      />

      {message ? <div className="alert alert-success">{message}</div> : null}
      
      <div className="company-jobs-layout">
        <div className="col-12 col-xl-8">
          <div className="d-grid gap-3">
            {projects.map((project) => (
              <div
                className={`reference-table-card ${selectedProject?.id === project.id ? 'selected-job-card' : ''}`}
                key={project.id}
                onClick={() => setSelectedProject(project)}
                role="button"
                tabIndex={0}
              >
                <div className="compact-project-row">
                  <div className="compact-project-copy">
                    <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                      <h5 className="mb-0">{project.project_title}</h5>
                      <span className="job-vacancy-pill">{project.currency} {project.budget || 'TBD'}</span>
                      <span className="job-role-chip source">{project.display_source_name || project.source_badge || 'Manual'}</span>
                      {project.display_channel_name ? <span className="job-role-chip">{project.display_channel_name}</span> : null}
                    </div>
                    <p className="section-copy mb-2">{project.description}</p>
                    <div className="d-flex flex-wrap gap-2">
                      <span className="job-role-chip">{project.work_mode || 'Remote'}</span>
                      {(project.skills || []).map((skill) => <span className="job-role-chip" key={skill}>{skill}</span>)}
                    </div>
                    <div className="d-flex flex-wrap gap-3 mt-3 text-muted small">
                      <span>Posted: {project.posted_date || 'Not available'}</span>
                      <span>Source: {project.display_source_name || project.source_badge || 'Manual'}</span>
                      {project.contact_link ? <a href={project.contact_link} rel="noreferrer" target="_blank">Apply Link</a> : <span>Apply link unavailable</span>}
                    </div>
                  </div>
                  <div className="compact-project-actions">
                    <Link className="dashboard-action-btn white justify-content-center" to={`/freelance-projects/${project.id}`}>Preview</Link>
                    <button className="dashboard-action-btn white" onClick={(e) => { e.stopPropagation(); handleSaveProject(project.id); }} type="button"><Bookmark size={16} /><span>Save Project</span></button>
                    <button className="dashboard-action-btn primary" onClick={(e) => { e.stopPropagation(); handleSubmitProposal(project.id); }} type="button"><SendHorizontal size={16} /><span>Submit Proposal</span></button>
                  </div>
                </div>
              </div>
            ))}
            {!projects.length ? <div className="reference-table-card text-muted">No freelance projects available.</div> : null}
          </div>
        </div>
        <ProfileIntelligencePanel profile={profile} selectedJob={selectedProject} onRunOptimizer={() => navigate('/profile-optimizer')} />
      </div>
    </div>
  );
}

import { Bookmark, Building2, ExternalLink, MapPin } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import CompactPageHeader from '../../components/CompactPageHeader';
import { useLoading } from '../../components/LoadingProvider';
import ProfileIntelligencePanel from '../../components/ProfileIntelligencePanel';
import { useToast } from '../../components/ToastProvider';
import { APP_NAME } from '../../config/brand';
import { getCompanyJobs, getSessionProfile, markJobTracking, toggleSavedJob } from '../../services/api';

export default function CompanyJobsPage() {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState([]);
  const [filters, setFilters] = useState({ company: '', location: '', skills: '' });
  const [message, setMessage] = useState('');
  const [profile, setProfile] = useState(null);
  const [selectedJob, setSelectedJob] = useState(null);
  const { runWithLoading } = useLoading();
  const { showErrorToast, showSuccessToast } = useToast();

  useEffect(() => {
    document.title = `${APP_NAME} Company Jobs`;
    getCompanyJobs().then((response) => setJobs(response.data || [])).catch(() => setJobs([]));
    getSessionProfile().then((response) => setProfile(response.data?.admin || response.data?.user || null)).catch(() => setProfile(null));
  }, []);

  const filteredJobs = useMemo(() => jobs.filter((job) => {
    const companyMatch = !filters.company || job.company_name?.toLowerCase().includes(filters.company.toLowerCase());
    const locationMatch = !filters.location || job.location?.toLowerCase().includes(filters.location.toLowerCase());
    const skillsMatch = !filters.skills || job.skills.join(', ').toLowerCase().includes(filters.skills.toLowerCase());
    return companyMatch && locationMatch && skillsMatch;
  }), [filters, jobs]);

  const handleSave = async (jobId) => {
    try {
      await runWithLoading(() => toggleSavedJob({ jobType: 'company', jobId }), 'Saving changes...');
      setMessage('Saved jobs updated successfully.');
      showSuccessToast('Completed successfully');
    } catch (_error) {
      showErrorToast('Unable to complete request');
    }
  };

  const handleApplied = async (jobId) => {
    try {
      await runWithLoading(() => markJobTracking({ jobType: 'company', jobId, status: 'applied' }), 'Loading applications...');
      setMessage('Applied tracking updated successfully.');
      showSuccessToast('Completed successfully');
    } catch (_error) {
      showErrorToast('Unable to complete request');
    }
  };

  return (
    <div className="dashboard-shell">
      <CompactPageHeader
        kicker={APP_NAME}
        title="Company Careers"
        subtitle="Explore official company portals and imported openings."
      />

      {message ? <div className="alert alert-success">{message}</div> : null}

      <div className="company-jobs-layout">
        <div className="col-12 col-xl-3">
          <div className="reference-table-card h-100">
            <h5 className="section-title mb-3">Filters</h5>
            <div className="d-grid gap-3">
              <input className="form-control form-input" placeholder="Company" value={filters.company} onChange={(event) => setFilters((current) => ({ ...current, company: event.target.value }))} />
              <input className="form-control form-input" placeholder="Location" value={filters.location} onChange={(event) => setFilters((current) => ({ ...current, location: event.target.value }))} />
              <input className="form-control form-input" placeholder="Skills" value={filters.skills} onChange={(event) => setFilters((current) => ({ ...current, skills: event.target.value }))} />
            </div>
          </div>
        </div>
        <div className="col-12 col-xl-6">
          <div className="d-grid gap-3">
            {filteredJobs.map((job) => (
              <div className={`reference-table-card ${selectedJob?.id === job.id ? 'selected-job-card' : ''}`} key={job.id} onClick={() => setSelectedJob(job)} role="button" tabIndex={0}>
                <div className="d-flex flex-column flex-lg-row justify-content-between gap-3">
                  <div>
                    <div className="d-flex align-items-center gap-2 mb-2">
                      <Building2 size={18} />
                      <strong>{job.company_name}</strong>
                    </div>
                    <h5 className="mb-1">{job.job_title}</h5>
                    <div className="text-muted d-flex align-items-center gap-2 mb-2">
                      <MapPin size={14} />
                      <span>{job.location || 'Location not specified'}</span>
                    </div>
                    <div className="d-flex flex-wrap gap-2 mb-3">
                      {job.skills.map((skill) => <span className="job-role-chip" key={skill}>{skill}</span>)}
                    </div>
                    <p className="section-copy mb-0">{job.job_description || 'No description added yet.'}</p>
                  </div>
                  <div className="d-grid gap-2 align-self-start" style={{ minWidth: 220 }}>
                    <Link className="dashboard-action-btn white justify-content-center" to={`/company-jobs/${job.id}`}>Preview</Link>
                    <button className="dashboard-action-btn white" onClick={() => handleSave(job.id)} type="button"><Bookmark size={16} /><span>Save Job</span></button>
                    <a className="dashboard-action-btn primary text-decoration-none justify-content-center" href={job.apply_url} rel="noreferrer" target="_blank"><ExternalLink size={16} /><span>Apply Now</span></a>
                    <button className="dashboard-action-btn success" onClick={() => handleApplied(job.id)} type="button">Mark as Applied</button>
                  </div>
                </div>
              </div>
            ))}
            {!filteredJobs.length ? <div className="reference-table-card text-muted">No company jobs found.</div> : null}
          </div>
        </div>
        <ProfileIntelligencePanel profile={profile} selectedJob={selectedJob} onRunOptimizer={() => navigate('/profile-optimizer')} />
      </div>
    </div>
  );
}

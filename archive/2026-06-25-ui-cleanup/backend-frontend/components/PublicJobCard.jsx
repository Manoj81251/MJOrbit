import { ArrowUpRight, Bookmark, Briefcase, MapPin } from 'lucide-react';

function normalizeSkills(skills) {
  if (Array.isArray(skills)) {
    return skills.filter(Boolean);
  }

  if (typeof skills === 'string') {
    return skills.split(',').map((item) => item.trim()).filter(Boolean);
  }

  return [];
}

export default function PublicJobCard({ job, onApply, onSave, onDetails, variant = 'stack' }) {
  const companyName = job.company_name || job.company || 'Company';
  const skills = normalizeSkills(job.skills).slice(0, 5);
  const isRow = variant === 'row';

  return (
    <article className={`public-portal-card public-job-card-v2 ${isRow ? 'row' : ''}`}>
      <div className="public-portal-card-head">
        <div className="public-portal-brand">
          <div className="public-portal-brand-logo">{companyName.slice(0, 2).toUpperCase()}</div>
          <div>
            <h3>{job.job_title || job.title || 'Job Opening'}</h3>
            <p>{companyName}</p>
          </div>
        </div>
        <div className="public-job-card-side-top">
          {job.salary ? <strong className="public-job-salary">{job.salary}</strong> : null}
          <span className="public-job-status">{job.featured || String(job.status || '').toLowerCase() === 'featured' ? 'Featured' : (job.status || 'Open')}</span>
        </div>
      </div>

      <div className="public-portal-meta">
        <span><MapPin size={14} /> {job.location || 'Location flexible'}</span>
        <span><Briefcase size={14} /> {job.experience || 'Experience open'}</span>
        <span>{job.job_type || job.work_mode || job.work_preference || 'Full Time'}</span>
      </div>

      <p className="public-portal-description">
        {job.job_description || job.description || 'Role details will appear here using the existing job feed.'}
      </p>

      <div className="public-tag-row">
        {skills.length ? skills.map((skill) => (
          <span className="public-skill-tag" key={skill}>{skill}</span>
        )) : <span className="public-skill-tag">General</span>}
      </div>

      <div className="public-portal-actions">
        <button className="public-card-button primary" onClick={() => onApply?.(job)} type="button">Apply Now</button>
        <button aria-label="Save job" className="public-card-icon-button" onClick={() => onSave?.(job)} type="button">
          <Bookmark size={17} />
        </button>
        <button aria-label="View details" className="public-card-icon-button" onClick={() => onDetails?.(job)} type="button">
          <ArrowUpRight size={17} />
        </button>
      </div>
    </article>
  );
}

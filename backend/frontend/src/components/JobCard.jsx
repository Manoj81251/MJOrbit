import { ArrowUpRight, Bookmark, MapPin, Sparkles } from 'lucide-react';

function normalizeSkills(skills) {
  if (Array.isArray(skills)) {
    return skills.filter(Boolean);
  }

  if (typeof skills === 'string') {
    return skills.split(',').map((item) => item.trim()).filter(Boolean);
  }

  return [];
}

export default function JobCard({ job, onApply, onSave, onDetails }) {
  const skills = normalizeSkills(job.skills).slice(0, 5);
  const companyName = job.company_name || job.company || 'Company';

  return (
    <article className="public-job-card">
      <div className="public-job-card-top">
        <div className="public-job-card-brand">
          <div className="public-job-card-logo">
            {companyName.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h3>{job.job_title || job.title || 'Job Opening'}</h3>
            <p>{companyName}</p>
          </div>
        </div>
        <span className="public-job-status">{job.status || 'Active'}</span>
      </div>

      <div className="public-job-meta-row">
        <span><MapPin size={14} /> {job.location || 'Location flexible'}</span>
        <span>{job.experience || 'Experience not specified'}</span>
        <span>{job.job_type || job.work_mode || job.work_preference || 'Full time'}</span>
      </div>

      <div className="public-tag-row">
        {skills.length ? skills.map((skill) => (
          <span className="public-skill-tag" key={skill}>{skill}</span>
        )) : <span className="public-skill-tag">General</span>}
      </div>

      <div className="public-job-card-actions">
        <button className="public-card-button primary" onClick={() => onApply?.(job)} type="button">
          Apply
        </button>
        <button aria-label="Save job" className="public-card-icon-button" onClick={() => onSave?.(job)} type="button">
          <Bookmark size={17} />
        </button>
        <button aria-label="View details" className="public-card-icon-button" onClick={() => onDetails?.(job)} type="button">
          <ArrowUpRight size={17} />
        </button>
      </div>

      {job.skills && !skills.length ? (
        <div className="public-job-note">
          <Sparkles size={14} />
          <span>Profile-based matching supported</span>
        </div>
      ) : null}
    </article>
  );
}

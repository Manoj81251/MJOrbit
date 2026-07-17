import { ArrowUpRight, Bookmark, CalendarClock, IndianRupee, SendHorizontal } from 'lucide-react';

function normalizeSkills(skills) {
  if (Array.isArray(skills)) {
    return skills.filter(Boolean);
  }

  if (typeof skills === 'string') {
    return skills.split(',').map((item) => item.trim()).filter(Boolean);
  }

  return [];
}

export default function PublicProjectCard({ project, onApply, onSave, onDetails }) {
  const skills = normalizeSkills(project.skills).slice(0, 6);
  const source = project.display_source_name || project.source_name || project.source || (project.telegram_channel_name ? 'Telegram' : 'Source');
  const budget = project.budget ? `${project.currency || 'INR'} ${project.budget}` : 'Budget on request';

  return (
    <article className="public-portal-card public-project-card-v2">
      <div className="public-portal-card-head">
        <div>
          <span className={`public-source-pill ${String(source).toLowerCase().includes('telegram') ? 'telegram' : ''}`}>
            {String(source).toLowerCase().includes('telegram') ? 'Telegram' : source}
          </span>
          <h3>{project.project_title || project.title || 'Freelance Project'}</h3>
          <p>{project.telegram_channel_name || project.display_channel_name || project.source_link || 'Remote opportunity'}</p>
        </div>
        <div className="public-project-budget-badge">
          <IndianRupee size={14} />
          <span>{budget}</span>
        </div>
      </div>

      <p className="public-portal-description">
        {project.description || 'This project is available from the tracked freelance feed.'}
      </p>

      <div className="public-tag-row">
        {skills.length ? skills.map((skill) => (
          <span className="public-skill-tag" key={skill}>{skill}</span>
        )) : <span className="public-skill-tag">General</span>}
      </div>

      <div className="public-portal-meta">
        <span><CalendarClock size={14} /> {project.posted_date || project.created_at || 'Recently added'}</span>
      </div>

      <div className="public-portal-actions">
        <button className="public-card-button primary" onClick={() => onApply?.(project)} type="button">Submit Proposal</button>
        <button aria-label="Save project" className="public-card-icon-button" onClick={() => onSave?.(project)} type="button">
          <Bookmark size={17} />
        </button>
        <button aria-label="Project details" className="public-card-icon-button" onClick={() => onDetails?.(project)} type="button">
          {project.apply_url ? <ArrowUpRight size={17} /> : <SendHorizontal size={17} />}
        </button>
      </div>
    </article>
  );
}

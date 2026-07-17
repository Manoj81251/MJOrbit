import { ArrowUpRight, Bookmark, CalendarClock, SendHorizontal } from 'lucide-react';

function normalizeSkills(skills) {
  if (Array.isArray(skills)) {
    return skills.filter(Boolean);
  }

  if (typeof skills === 'string') {
    return skills.split(',').map((item) => item.trim()).filter(Boolean);
  }

  return [];
}

export default function ProjectCard({ project, onApply, onSave, onDetails }) {
  const skills = normalizeSkills(project.skills).slice(0, 6);
  const source = project.display_source_name || project.source_name || project.source || (project.telegram_channel_name ? 'Telegram' : 'Source');
  const budget = project.budget ? `${project.currency || 'INR'} ${project.budget}` : 'Budget on request';

  return (
    <article className="public-project-card">
      <div className="public-project-head">
        <div>
          <div className={`public-source-pill ${String(source).toLowerCase().includes('telegram') ? 'telegram' : ''}`}>
            {String(source).toLowerCase().includes('telegram') ? 'Telegram' : source}
          </div>
          <h3>{project.project_title || project.title || 'Freelance Project'}</h3>
          <p>{project.telegram_channel_name || project.display_channel_name || project.source_link || 'Remote opportunity'}</p>
        </div>
        <div className="public-project-budget">{budget}</div>
      </div>

      <div className="public-tag-row">
        {skills.length ? skills.map((skill) => (
          <span className="public-skill-tag" key={skill}>{skill}</span>
        )) : <span className="public-skill-tag">General</span>}
      </div>

      <div className="public-project-foot">
        <span><CalendarClock size={14} /> {project.posted_date || project.created_at || 'Recently added'}</span>
      </div>

      <div className="public-job-card-actions">
        <button className="public-card-button primary" onClick={() => onApply?.(project)} type="button">
          Submit Proposal
        </button>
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

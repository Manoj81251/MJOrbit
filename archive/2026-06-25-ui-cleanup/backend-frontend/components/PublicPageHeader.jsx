import { CalendarDays, Sparkles } from 'lucide-react';

export default function PublicPageHeader({
  eyebrow,
  title,
  subtitle,
  actions = null,
  stats = [],
  aside = null,
  children = null
}) {
  return (
    <section className="public-page-header">
      <div className="public-page-header-copy">
        {eyebrow ? (
          <div className="public-hero-eyebrow">
            <Sparkles size={14} />
            <span>{eyebrow}</span>
          </div>
        ) : null}

        <div className="public-page-header-text">
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>

        {actions ? <div className="public-page-header-actions">{actions}</div> : null}
        {children}
      </div>

      <div className="public-page-header-aside">
        {aside ? aside : stats.length ? (
          <div className="public-page-header-stats">
            {stats.map((stat) => (
              <article className={`public-page-stat-card ${stat.tone || 'indigo'}`} key={stat.label}>
                <span>{stat.label}</span>
                <strong>{stat.value}</strong>
                <small>{stat.copy}</small>
              </article>
            ))}
          </div>
        ) : (
          <div className="public-page-header-date">
            <CalendarDays size={16} />
            <span>Phase 1 Public Experience</span>
          </div>
        )}
      </div>
    </section>
  );
}

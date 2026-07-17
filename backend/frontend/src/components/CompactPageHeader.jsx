export default function CompactPageHeader({
  kicker,
  title,
  subtitle,
  actions = null,
  className = '',
  children = null
}) {
  return (
    <section className={`page-intro-card compact-page-header ${className}`.trim()}>
      <div className="compact-page-header-copy">
        {kicker ? <div className="workspace-heading compact-page-header-kicker">{kicker}</div> : null}
        <h1 className="compact-page-header-title">{title}</h1>
        {subtitle ? <p className="compact-page-header-subtitle mb-0">{subtitle}</p> : null}
      </div>

      {actions ? <div className="compact-page-header-actions">{actions}</div> : null}
      {children}
    </section>
  );
}

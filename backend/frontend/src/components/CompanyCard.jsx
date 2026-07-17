import { ArrowUpRight, Building2, Clock3, Globe } from 'lucide-react';

function formatPortalUrl(value) {
  if (!value) {
    return 'Portal unavailable';
  }

  return value.replace(/^https?:\/\//, '').replace(/\/$/, '');
}

export default function CompanyCard({ company, onView }) {
  return (
    <article className="company-portal-card">
      <div className="company-portal-head">
        <div className="company-portal-logo">
          {company.logo ? company.logo : String(company.name || 'C').slice(0, 2).toUpperCase()}
        </div>
        <div>
          <h3>{company.name}</h3>
          <p>{company.open_jobs_count || company.openings || 0} openings</p>
        </div>
      </div>

      <div className="company-portal-meta">
        <span><Globe size={14} /> {formatPortalUrl(company.portal_url)}</span>
        <span><Clock3 size={14} /> {company.last_synced || 'Recently synced'}</span>
        <span><Building2 size={14} /> {company.sync_frequency || company.frequency || 'Daily'}</span>
      </div>

      <button className="public-card-cta" onClick={() => onView?.(company)} type="button">
        <span>View careers</span>
        <ArrowUpRight size={16} />
      </button>
    </article>
  );
}

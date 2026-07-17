import { Building2, ChevronRight, MapPin, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import PublicCompanyCard from '../../components/PublicCompanyCard';
import PublicLayout from '../../components/PublicLayout';
import PublicPageHeader from '../../components/PublicPageHeader';
import { getCompanyJobs } from '../../services/api';

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

export default function PublicCompanyCareersPage() {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState([]);
  const [filters, setFilters] = useState({
    search: '',
    location: '',
    industry: ''
  });

  useEffect(() => {
    document.title = 'MJOrbit | Company Careers';
    getCompanyJobs().then((response) => setJobs(asArray(response.data))).catch(() => setJobs([]));
  }, []);

  const companies = useMemo(() => {
    const grouped = new Map();

    jobs.forEach((job) => {
      const name = job.company_name || 'Company';
      const current = grouped.get(name) || {
        name,
        open_jobs_count: 0,
        portal_url: job.portal_url || job.source_url || '',
        last_synced: job.last_checked_at || job.last_synced_at || 'Recently synced',
        sync_frequency: job.fetch_frequency || 'Daily'
      };
      current.open_jobs_count += 1;
      grouped.set(name, current);
    });

    return Array.from(grouped.values()).slice(0, 6);
  }, [jobs]);

  const filteredJobs = useMemo(() => jobs.filter((job) => (
    (!filters.search.trim() || [job.company_name, job.job_title].some((value) => String(value || '').toLowerCase().includes(filters.search.trim().toLowerCase()))) &&
    (!filters.location.trim() || String(job.location || '').toLowerCase().includes(filters.location.trim().toLowerCase())) &&
    (!filters.industry.trim() || String(job.job_role || job.department || '').toLowerCase().includes(filters.industry.trim().toLowerCase()))
  )), [filters, jobs]);

  return (
    <PublicLayout>
      <PublicPageHeader
        aside={(
          <div className="public-reference-visual company">
            <div className="public-building-stack">
              <div className="public-building-card one" />
              <div className="public-building-card two" />
              <div className="public-building-card three" />
            </div>
          </div>
        )}
        eyebrow="Company Careers"
        subtitle="Discover opportunities from top companies and track their latest job openings."
        title="Explore Company Careers"
      >
        <div className="public-reference-searchbar company">
          <div className="public-search-field"><Search size={18} /><input onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))} placeholder="Search company or job title" value={filters.search} /></div>
          <div className="public-search-field compact"><MapPin size={18} /><input onChange={(event) => setFilters((current) => ({ ...current, location: event.target.value }))} placeholder="Location" value={filters.location} /></div>
          <div className="public-search-field compact"><Building2 size={18} /><input onChange={(event) => setFilters((current) => ({ ...current, industry: event.target.value }))} placeholder="Industry" value={filters.industry} /></div>
          <button className="public-search-submit" type="button">Search</button>
        </div>
      </PublicPageHeader>

      <section className="public-page-section">
        <div className="public-section-caption-row">
          <h2>Top Companies Hiring</h2>
          <button className="public-text-link" onClick={() => navigate('/company-careers')} type="button">View all companies <ChevronRight size={14} /></button>
        </div>
        <div className="public-company-grid reference">
          {companies.map((company) => (
            <PublicCompanyCard key={company.name} company={company} onView={() => navigate('/company-careers')} />
          ))}
        </div>
      </section>

      <section className="public-page-section">
        <div className="public-section-caption-row">
          <h2>Recently Updated Company Jobs</h2>
          <button className="public-text-link" onClick={() => navigate('/company-careers')} type="button">View all jobs <ChevronRight size={14} /></button>
        </div>

        <div className="public-company-table-shell">
          <div className="public-company-table-header">
            <span>Job Title</span>
            <span>Company</span>
            <span>Location</span>
            <span>Experience</span>
            <span>Job Type</span>
            <span>Posted</span>
            <span>Action</span>
          </div>

          <div className="public-company-table-body">
            {filteredJobs.slice(0, 8).map((job) => (
              <div className="public-company-table-row" key={job.id}>
                <strong>{job.job_title || 'Job opening'}</strong>
                <span>{job.company_name || 'Company'}</span>
                <span>{job.location || 'Remote'}</span>
                <span>{job.experience || 'Open'}</span>
                <span>{job.job_type || 'Full Time'}</span>
                <span>{job.updated_at ? 'Recently' : 'New'}</span>
                <button className="public-table-action" onClick={() => navigate(job.public_slug ? `/jobs/${job.public_slug}` : `/apply?jobId=${job.id}`)} type="button">Apply Now</button>
              </div>
            ))}
            {!filteredJobs.length ? <div className="public-empty-card">No company career jobs found.</div> : null}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

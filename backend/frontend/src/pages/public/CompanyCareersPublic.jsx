import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import CompanyCard from '../../components/CompanyCard';
import PublicHero from '../../components/PublicHero';
import PublicLayout from '../../components/PublicLayout';
import { getCompanyJobs } from '../../services/api';

function normalizeSkills(skills) {
  if (Array.isArray(skills)) {
    return skills.filter(Boolean);
  }

  if (typeof skills === 'string') {
    return skills.split(',').map((item) => item.trim()).filter(Boolean);
  }

  return [];
}

export default function CompanyCareersPublic() {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState([]);
  const [filters, setFilters] = useState({
    search: '',
    location: '',
    experience: '',
    skills: ''
  });

  useEffect(() => {
    document.title = 'MJOrbit | Company Careers';
    getCompanyJobs().then((response) => setJobs(response.data || [])).catch(() => setJobs([]));
  }, []);

  const companies = useMemo(() => {
    const grouped = new Map();

    jobs.forEach((job) => {
      const name = job.company_name || 'Company';
      const current = grouped.get(name) || {
        name,
        logo: name.slice(0, 2).toUpperCase(),
        open_jobs_count: 0,
        portal_url: job.portal_url || job.source_url || '',
        last_synced: job.last_checked_at || job.last_synced_at || 'Recently synced',
        sync_frequency: job.fetch_frequency || 'Daily'
      };

      current.open_jobs_count += 1;
      grouped.set(name, current);
    });

    return Array.from(grouped.values()).slice(0, 8);
  }, [jobs]);

  const filteredJobs = useMemo(() => jobs.filter((job) => {
    const jobSkills = normalizeSkills(job.skills).join(', ').toLowerCase();
    return (
      (!filters.search || [job.company_name, job.job_title].some((value) => String(value || '').toLowerCase().includes(filters.search.toLowerCase()))) &&
      (!filters.location || String(job.location || '').toLowerCase().includes(filters.location.toLowerCase())) &&
      (!filters.experience || String(job.experience || '').toLowerCase().includes(filters.experience.toLowerCase())) &&
      (!filters.skills || jobSkills.includes(filters.skills.toLowerCase()))
    );
  }), [filters, jobs]);

  return (
    <PublicLayout>
      <PublicHero
        compact
        eyebrow="Company Careers"
        subtitle="Browse curated company portals and imported jobs from top companies."
        title="Explore official company careers in one place."
      />

      <section className="public-section-block">
        <div className="public-inline-filters">
          {['search', 'location', 'experience', 'skills'].map((field) => (
            <label className="public-inline-field" key={field}>
              <span>{field === 'search' ? 'Search company/job title' : field.charAt(0).toUpperCase() + field.slice(1)}</span>
              <input
                onChange={(event) => setFilters((current) => ({ ...current, [field]: event.target.value }))}
                placeholder={field === 'search' ? 'Google, QA Engineer' : field === 'location' ? 'Bangalore' : field === 'experience' ? '3+ years' : 'React, Java'}
                value={filters[field]}
              />
            </label>
          ))}
        </div>

        <div className="public-company-grid">
          {companies.map((company) => (
            <CompanyCard key={company.name} company={company} onView={() => navigate('/company-careers')} />
          ))}
        </div>
      </section>

      <section className="public-section-block">
        <div className="public-block-head">
          <div>
            <h2>Imported Company Jobs</h2>
            <p>Compact cards using the existing company-career job feed.</p>
          </div>
        </div>

        <div className="public-company-job-table">
          {filteredJobs.slice(0, 16).map((job) => (
            <div className="public-company-job-row" key={job.id}>
              <div>
                <strong>{job.job_title || 'Job opening'}</strong>
                <p>{job.company_name || 'Company'} | {job.location || 'Location flexible'} | {job.experience || 'Experience not specified'}</p>
              </div>
              <div className="public-company-job-actions">
                <span className="public-source-pill">{job.source_portal || 'Company Portal'}</span>
                <button className="public-card-button primary" onClick={() => navigate(job.public_slug ? `/jobs/${job.public_slug}` : `/apply?jobId=${job.id}`)} type="button">
                  {job.public_slug ? 'View' : 'Apply'}
                </button>
              </div>
            </div>
          ))}
          {!filteredJobs.length ? <div className="public-empty-card">No company career jobs found.</div> : null}
        </div>
      </section>
    </PublicLayout>
  );
}

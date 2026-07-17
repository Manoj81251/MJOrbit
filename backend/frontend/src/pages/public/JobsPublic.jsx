import { Briefcase, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import JobCard from '../../components/JobCard';
import PublicHero from '../../components/PublicHero';
import PublicLayout from '../../components/PublicLayout';
import { getPublicJobs, getPublicJobsByRole, toggleSavedJob } from '../../services/api';

function normalizeSkills(skills) {
  if (Array.isArray(skills)) {
    return skills.filter(Boolean);
  }

  if (typeof skills === 'string') {
    return skills.split(',').map((item) => item.trim()).filter(Boolean);
  }

  return [];
}

export default function JobsPublic() {
  const navigate = useNavigate();
  const { roleName } = useParams();
  const [searchParams] = useSearchParams();
  const selectedRole = roleName ? decodeURIComponent(roleName) : '';
  const [jobs, setJobs] = useState([]);
  const [keyword, setKeyword] = useState(searchParams.get('q') || '');
  const [filters, setFilters] = useState({
    location: searchParams.get('location') || '',
    experience: '',
    jobType: '',
    skills: ''
  });

  useEffect(() => {
    document.title = selectedRole ? `MJOrbit | ${selectedRole} Jobs` : 'MJOrbit | Find Jobs';

    const request = selectedRole ? getPublicJobsByRole(selectedRole) : getPublicJobs();
    request.then((response) => setJobs(response.data || [])).catch(() => setJobs([]));
  }, [selectedRole]);

  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      const jobSkills = normalizeSkills(job.skills);
      const matchesKeyword = !keyword.trim() || [job.job_title, job.company_name, job.job_description, job.job_role]
        .some((value) => String(value || '').toLowerCase().includes(keyword.trim().toLowerCase()));
      const matchesLocation = !filters.location.trim() || String(job.location || '').toLowerCase().includes(filters.location.trim().toLowerCase());
      const matchesExperience = !filters.experience.trim() || String(job.experience || '').toLowerCase().includes(filters.experience.trim().toLowerCase());
      const matchesJobType = !filters.jobType.trim() || String(job.job_type || job.work_mode || job.work_preference || '').toLowerCase().includes(filters.jobType.trim().toLowerCase());
      const matchesSkills = !filters.skills.trim() || jobSkills.join(', ').toLowerCase().includes(filters.skills.trim().toLowerCase());

      return matchesKeyword && matchesLocation && matchesExperience && matchesJobType && matchesSkills;
    });
  }, [filters, jobs, keyword]);

  return (
    <PublicLayout>
      <PublicHero
        compact
        eyebrow="Find Jobs"
        subtitle="Search open roles, filter by skills, and apply faster."
        title={selectedRole ? `Find ${selectedRole} jobs that match your profile.` : 'Find recruiter-posted jobs that match your profile.'}
      >
        <div className="public-hero-filter-strip">
          <div className="public-filter-chip">{filteredJobs.length} live jobs</div>
          {selectedRole ? <div className="public-filter-chip">{selectedRole}</div> : null}
        </div>
      </PublicHero>

      <section className="public-two-column-layout">
        <aside className="public-filter-card">
          <div className="public-block-head compact">
            <div>
              <h2>Search Filters</h2>
              <p>Refine jobs by title, location, experience, type, and skills.</p>
            </div>
          </div>

          <label className="public-field">
            <span>Keyword</span>
            <div className="public-field-input">
              <Search size={16} />
              <input onChange={(event) => setKeyword(event.target.value)} placeholder="Frontend Developer" value={keyword} />
            </div>
          </label>

          <label className="public-field">
            <span>Location</span>
            <input onChange={(event) => setFilters((current) => ({ ...current, location: event.target.value }))} placeholder="Bangalore, India" value={filters.location} />
          </label>

          <label className="public-field">
            <span>Experience</span>
            <input onChange={(event) => setFilters((current) => ({ ...current, experience: event.target.value }))} placeholder="3+ years" value={filters.experience} />
          </label>

          <label className="public-field">
            <span>Job Type</span>
            <input onChange={(event) => setFilters((current) => ({ ...current, jobType: event.target.value }))} placeholder="Full Time / Remote" value={filters.jobType} />
          </label>

          <label className="public-field">
            <span>Skills</span>
            <input onChange={(event) => setFilters((current) => ({ ...current, skills: event.target.value }))} placeholder="React, Node.js" value={filters.skills} />
          </label>

          <div className="public-filter-actions">
            <button className="public-card-button primary" type="button">Apply Filters</button>
            <button
              className="public-card-button secondary"
              onClick={() => {
                setKeyword('');
                setFilters({ location: '', experience: '', jobType: '', skills: '' });
              }}
              type="button"
            >
              Clear
            </button>
          </div>
        </aside>

        <div className="public-results-column">
          <div className="public-results-head">
            <div>
              <h2>{selectedRole ? `${selectedRole} Jobs` : 'Job Openings'}</h2>
              <p>Compact, recruiter-posted roles designed to stay visible above the fold.</p>
            </div>
            <div className="public-results-count">
              <Briefcase size={16} />
              <span>{filteredJobs.length} results</span>
            </div>
          </div>

          <div className="public-job-grid">
            {filteredJobs.map((job) => (
              <JobCard
                job={job}
                key={job.id}
                onApply={(item) => navigate(`/apply?jobId=${item.id}`)}
                onDetails={(item) => navigate(`/apply?jobId=${item.id}`)}
                onSave={(item) => toggleSavedJob({ jobType: 'recruiter', jobId: item.id }).catch(() => undefined)}
              />
            ))}
          </div>

          {!filteredJobs.length ? <div className="public-empty-card">No jobs found for the current filters.</div> : null}
        </div>
      </section>
    </PublicLayout>
  );
}

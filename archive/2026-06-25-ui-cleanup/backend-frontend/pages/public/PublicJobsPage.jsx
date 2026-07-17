import {
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Filter,
  MapPin,
  Search,
  SlidersHorizontal
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import PublicJobCard from '../../components/PublicJobCard';
import PublicLayout from '../../components/PublicLayout';
import PublicPageHeader from '../../components/PublicPageHeader';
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

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function getCountForFilter(items, predicate) {
  return items.filter(predicate).length;
}

export default function PublicJobsPage() {
  const navigate = useNavigate();
  const { roleName } = useParams();
  const [searchParams] = useSearchParams();
  const selectedRole = roleName ? decodeURIComponent(roleName) : '';
  const [jobs, setJobs] = useState([]);
  const [sortBy, setSortBy] = useState('latest');
  const [filters, setFilters] = useState({
    keyword: searchParams.get('q') || '',
    location: searchParams.get('location') || '',
    experience: '',
    jobType: '',
    skills: ''
  });

  useEffect(() => {
    document.title = selectedRole ? `MJOrbit | ${selectedRole} Jobs` : 'MJOrbit | Find Jobs';

    const request = selectedRole ? getPublicJobsByRole(selectedRole) : getPublicJobs();
    request.then((response) => setJobs(asArray(response.data))).catch(() => setJobs([]));
  }, [selectedRole]);

  const filteredJobs = useMemo(() => {
    const nextJobs = jobs.filter((job) => {
      const jobSkills = normalizeSkills(job.skills);
      const matchesKeyword = !filters.keyword.trim() || [job.job_title, job.company_name, job.job_description, job.job_role]
        .some((value) => String(value || '').toLowerCase().includes(filters.keyword.trim().toLowerCase()));
      const matchesLocation = !filters.location.trim() || String(job.location || '').toLowerCase().includes(filters.location.trim().toLowerCase());
      const matchesExperience = !filters.experience.trim() || String(job.experience || '').toLowerCase().includes(filters.experience.trim().toLowerCase());
      const matchesJobType = !filters.jobType.trim() || String(job.job_type || job.work_mode || job.work_preference || '').toLowerCase().includes(filters.jobType.trim().toLowerCase());
      const matchesSkills = !filters.skills.trim() || jobSkills.join(', ').toLowerCase().includes(filters.skills.trim().toLowerCase());

      return matchesKeyword && matchesLocation && matchesExperience && matchesJobType && matchesSkills;
    });

    if (sortBy === 'salary') {
      return [...nextJobs].sort((left, right) => String(right.salary || '').localeCompare(String(left.salary || '')));
    }

    if (sortBy === 'company') {
      return [...nextJobs].sort((left, right) => String(left.company_name || '').localeCompare(String(right.company_name || '')));
    }

    return [...nextJobs].sort((left, right) => new Date(right.updated_at || right.created_at || 0) - new Date(left.updated_at || left.created_at || 0));
  }, [filters, jobs, sortBy]);

  const experienceCounts = useMemo(() => ([
    { label: 'Fresher (0-1 yrs)', count: getCountForFilter(jobs, (job) => /0|1|fresher/i.test(String(job.experience || ''))) },
    { label: 'Entry Level (1-3 yrs)', count: getCountForFilter(jobs, (job) => /1|2|3/i.test(String(job.experience || ''))) },
    { label: 'Mid Level (3-6 yrs)', count: getCountForFilter(jobs, (job) => /3|4|5|6/i.test(String(job.experience || ''))) },
    { label: 'Senior Level (6+ yrs)', count: getCountForFilter(jobs, (job) => /6|7|8|9|\+|senior/i.test(String(job.experience || ''))) }
  ]), [jobs]);

  const jobTypeCounts = useMemo(() => ([
    { label: 'Full Time', count: getCountForFilter(jobs, (job) => /full/i.test(String(job.job_type || job.work_mode || ''))) },
    { label: 'Part Time', count: getCountForFilter(jobs, (job) => /part/i.test(String(job.job_type || job.work_mode || ''))) },
    { label: 'Contract', count: getCountForFilter(jobs, (job) => /contract/i.test(String(job.job_type || job.work_mode || ''))) },
    { label: 'Internship', count: getCountForFilter(jobs, (job) => /intern/i.test(String(job.job_type || job.work_mode || ''))) }
  ]), [jobs]);

  const skillPills = useMemo(() => {
    const pool = new Set();
    jobs.forEach((job) => normalizeSkills(job.skills).forEach((skill) => pool.add(skill)));
    return Array.from(pool).slice(0, 8);
  }, [jobs]);

  return (
    <PublicLayout>
      <PublicPageHeader
        aside={(
          <div className="public-reference-visual jobs">
            <div className="public-reference-blob" />
            <div className="public-reference-briefcase">
              <div className="public-reference-briefcase-handle" />
              <div className="public-reference-briefcase-body">
                <div className="public-reference-briefcase-lock" />
              </div>
            </div>
          </div>
        )}
        eyebrow="Find Jobs"
        subtitle="Discover the best remote and on-site jobs from top companies around the world."
        title="Find Your Dream Job"
      >
        <div className="public-reference-searchbar">
          <div className="public-search-field"><Search size={18} /><input onChange={(event) => setFilters((current) => ({ ...current, keyword: event.target.value }))} placeholder="Job title, keywords or company" value={filters.keyword} /></div>
          <div className="public-search-field compact"><MapPin size={18} /><input onChange={(event) => setFilters((current) => ({ ...current, location: event.target.value }))} placeholder="Location" value={filters.location} /></div>
          <div className="public-search-field compact"><Briefcase size={18} /><input onChange={(event) => setFilters((current) => ({ ...current, experience: event.target.value }))} placeholder="Experience" value={filters.experience} /></div>
          <div className="public-search-field compact"><SlidersHorizontal size={18} /><input onChange={(event) => setFilters((current) => ({ ...current, jobType: event.target.value }))} placeholder="Job Type" value={filters.jobType} /></div>
          <button className="public-search-submit" type="button">Search Jobs</button>
        </div>
      </PublicPageHeader>

      <section className="public-jobs-reference-layout">
        <aside className="public-reference-sidebar">
          <div className="public-reference-sidebar-head">
            <div><Filter size={16} /> <span>Filters</span></div>
            <button className="public-text-link" onClick={() => setFilters({ keyword: '', location: '', experience: '', jobType: '', skills: '' })} type="button">Reset</button>
          </div>

          <div className="public-filter-group">
            <h3>Experience Level</h3>
            {experienceCounts.map((item) => (
              <label className="public-filter-check" key={item.label}>
                <input checked={filters.experience === item.label} onChange={() => setFilters((current) => ({ ...current, experience: current.experience === item.label ? '' : item.label }))} type="checkbox" />
                <span>{item.label}</span>
                <small>{item.count.toLocaleString()}</small>
              </label>
            ))}
          </div>

          <div className="public-filter-group">
            <h3>Job Type</h3>
            {jobTypeCounts.map((item) => (
              <label className="public-filter-check" key={item.label}>
                <input checked={filters.jobType === item.label} onChange={() => setFilters((current) => ({ ...current, jobType: current.jobType === item.label ? '' : item.label }))} type="checkbox" />
                <span>{item.label}</span>
                <small>{item.count.toLocaleString()}</small>
              </label>
            ))}
          </div>

          <div className="public-filter-group">
            <h3>Salary Range</h3>
            <div className="public-range-shell">
              <div className="public-range-line" />
              <div className="public-range-knob left" />
              <div className="public-range-knob right" />
            </div>
            <div className="public-range-values">
              <span>$0</span>
              <span>$200K+</span>
            </div>
          </div>

          <div className="public-filter-group">
            <h3>Skills</h3>
            <div className="public-inline-field">
              <span className="sr-only">Skills</span>
              <input onChange={(event) => setFilters((current) => ({ ...current, skills: event.target.value }))} placeholder="Search skills" value={filters.skills} />
            </div>
            <div className="public-skill-cloud">
              {skillPills.map((skill) => (
                <button className={`public-skill-cloud-pill ${filters.skills === skill ? 'active' : ''}`} key={skill} onClick={() => setFilters((current) => ({ ...current, skills: current.skills === skill ? '' : skill }))} type="button">{skill}</button>
              ))}
            </div>
          </div>
        </aside>

        <div className="public-reference-results">
          <div className="public-reference-results-head">
            <div className="public-results-count text-left">
              <span>{filteredJobs.length.toLocaleString()} Jobs Found</span>
            </div>
            <label className="public-sort-shell">
              <span>Sort by:</span>
              <select onChange={(event) => setSortBy(event.target.value)} value={sortBy}>
                <option value="latest">Latest</option>
                <option value="company">Company</option>
                <option value="salary">Salary</option>
              </select>
            </label>
          </div>

          <div className="public-reference-job-list">
            {filteredJobs.map((job) => (
              <PublicJobCard
                job={job}
                key={job.id}
                onApply={(item) => navigate(`/apply?jobId=${item.id}`)}
                onDetails={(item) => navigate(`/apply?jobId=${item.id}`)}
                onSave={(item) => toggleSavedJob({ jobType: 'recruiter', jobId: item.id }).catch(() => undefined)}
                variant="row"
              />
            ))}
          </div>

          {!filteredJobs.length ? <div className="public-empty-card">No jobs found for the current filters.</div> : null}

          <div className="public-pagination-bar">
            <button className="public-pagination-btn" type="button"><ChevronLeft size={16} /></button>
            <button className="public-pagination-btn active" type="button">1</button>
            <button className="public-pagination-btn" type="button">2</button>
            <button className="public-pagination-btn" type="button">3</button>
            <button className="public-pagination-btn" type="button">4</button>
            <button className="public-pagination-btn" type="button">5</button>
            <button className="public-pagination-btn" type="button">50</button>
            <button className="public-pagination-btn" type="button"><ChevronRight size={16} /></button>
          </div>
        </div>
      </section>

      <section className="public-bottom-stats-grid">
        <article className="public-bottom-stat-card"><strong>10K+</strong><span>Active Jobs</span></article>
        <article className="public-bottom-stat-card"><strong>500+</strong><span>Top Companies</span></article>
        <article className="public-bottom-stat-card"><strong>95%</strong><span>Success Rate</span></article>
        <article className="public-bottom-stat-card"><strong>24/7</strong><span>Support</span></article>
      </section>
    </PublicLayout>
  );
}

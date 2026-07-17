import { Briefcase, Building2, Mail, Rocket, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import FeatureCard from '../../components/FeatureCard';
import JobCard from '../../components/JobCard';
import PublicHero from '../../components/PublicHero';
import PublicLayout from '../../components/PublicLayout';
import { getCompanyJobs, getPublicJobs } from '../../services/api';

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

export default function HomePublic() {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState([]);
  const [companyJobs, setCompanyJobs] = useState([]);

  useEffect(() => {
    document.title = 'MJOrbit | Find Jobs, Company Careers, Freelance Projects';

    getPublicJobs().then((response) => setJobs(asArray(response.data))).catch(() => setJobs([]));
    getCompanyJobs().then((response) => setCompanyJobs(asArray(response.data))).catch(() => setCompanyJobs([]));
  }, []);

  const featureCards = useMemo(() => ([
    { icon: Briefcase, title: 'Job Openings', subtitle: 'Explore thousands of job opportunities', link: '/jobs', badge: 'Live' },
    { icon: Building2, title: 'Company Careers', subtitle: 'Find jobs at your dream companies', link: '/company-careers', badge: 'Curated' },
    { icon: Rocket, title: 'Freelance Projects', subtitle: 'Discover remote freelance projects', link: '/freelance-projects', badge: 'Remote' },
    { icon: Sparkles, title: 'Career Optimizer', subtitle: 'Improve your profile and get better jobs', link: '/career-optimizer', badge: 'ATS' },
    { icon: Mail, title: 'Email Assistant', subtitle: 'AI-powered email writing assistant', link: '/email-assistant', badge: 'AI' }
  ]), []);

  const featuredJobs = useMemo(() => jobs.slice(0, 3), [jobs]);
  const topCompanies = useMemo(() => {
    const counts = new Map();

    companyJobs.forEach((job) => {
      const name = job.company_name || 'Company';
      counts.set(name, (counts.get(name) || 0) + 1);
    });

    return Array.from(counts.entries())
      .sort((left, right) => right[1] - left[1])
      .slice(0, 5)
      .map(([name, openings]) => ({
        name,
        openings,
        logo: name.slice(0, 2).toUpperCase()
      }));
  }, [companyJobs]);

  return (
    <PublicLayout>
      <PublicHero
        highlightedText="Land a Job"
        searchProps={{
          onSearch: ({ query, location }) => {
            const params = new URLSearchParams();
            if (query) {
              params.set('q', query);
            }
            if (location) {
              params.set('location', location);
            }
            navigate(`/jobs${params.toString() ? `?${params.toString()}` : ''}`);
          }
        }}
        subtitle="Explore jobs, company careers, freelance projects, and AI career tools from one workspace."
        title="Helping you Land a Job and Live your Dreams."
      />

      <section className="public-section-block">
        <div className="public-feature-grid">
          {featureCards.map((card) => (
            <FeatureCard
              badge={card.badge}
              icon={card.icon}
              key={card.title}
              link={card.link}
              subtitle={card.subtitle}
              title={card.title}
            />
          ))}
        </div>
      </section>

      <section className="public-home-grid">
        <div className="public-home-main-card">
          <div className="public-block-head">
            <div>
              <h2>Featured Jobs</h2>
              <p>Latest recruiter-posted jobs with fast apply flow.</p>
            </div>
            <button className="public-text-link" onClick={() => navigate('/jobs')} type="button">
              View all jobs
            </button>
          </div>

          <div className="public-job-stack">
            {featuredJobs.map((job) => (
              <JobCard
                job={job}
                key={job.id}
                onApply={(item) => navigate(`/apply?jobId=${item.id}`)}
                onDetails={(item) => navigate(`/apply?jobId=${item.id}`)}
              />
            ))}
            {!featuredJobs.length ? <div className="public-empty-card">Loading jobs...</div> : null}
          </div>
        </div>

        <div className="public-home-side-card">
          <div className="public-block-head">
            <div>
              <h2>Top Companies Hiring</h2>
              <p>Explore company demand from the imported careers feed.</p>
            </div>
            <button className="public-text-link" onClick={() => navigate('/company-careers')} type="button">
              View all
            </button>
          </div>

          <div className="public-company-list">
            {topCompanies.map((company) => (
              <button className="public-company-list-item" key={company.name} onClick={() => navigate('/company-careers')} type="button">
                <div className="public-company-list-logo">{company.logo}</div>
                <div>
                  <strong>{company.name}</strong>
                  <span>{company.openings}+ openings</span>
                </div>
              </button>
            ))}
            {!topCompanies.length ? <div className="public-empty-card">Loading companies...</div> : null}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

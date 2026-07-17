import { IndianRupee, Search, Send, Wrench } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import PublicLayout from '../../components/PublicLayout';
import PublicPageHeader from '../../components/PublicPageHeader';
import PublicProjectCard from '../../components/PublicProjectCard';
import { getFreelanceProjects, submitFreelanceProposal, toggleSavedJob } from '../../services/api';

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

const CATEGORY_PILLS = ['All', 'Design', 'Development', 'Writing', 'Marketing', 'Admin Support', 'Data Science'];

export default function PublicFreelanceProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [filters, setFilters] = useState({ search: '', source: '', skills: '', budget: '', category: 'All', projectType: '', experience: '' });

  useEffect(() => {
    document.title = 'MJOrbit | Freelance Projects';
    getFreelanceProjects().then((response) => setProjects(asArray(response.data))).catch(() => setProjects([]));
  }, []);

  const filteredProjects = useMemo(() => projects.filter((project) => {
    const source = project.display_source_name || project.source_name || project.source || (project.telegram_channel_name ? 'Telegram' : '');
    const skills = normalizeSkills(project.skills).join(', ').toLowerCase();
    const title = String(project.project_title || project.title || '').toLowerCase();
    const inferredCategory = title.includes('design') ? 'Design'
      : title.includes('data') ? 'Data Science'
        : title.includes('market') ? 'Marketing'
          : title.includes('admin') ? 'Admin Support'
            : title.includes('write') ? 'Writing'
              : 'Development';

    return (
      (!filters.search.trim() || [project.project_title, source, project.telegram_channel_name].some((value) => String(value || '').toLowerCase().includes(filters.search.trim().toLowerCase()))) &&
      (!filters.source.trim() || String(source || '').toLowerCase().includes(filters.source.trim().toLowerCase())) &&
      (!filters.skills.trim() || skills.includes(filters.skills.trim().toLowerCase())) &&
      (!filters.budget.trim() || String(project.budget || '').toLowerCase().includes(filters.budget.trim().toLowerCase())) &&
      (filters.category === 'All' || inferredCategory === filters.category)
    );
  }), [filters, projects]);

  const infoCards = [
    { title: 'Daily New Projects', copy: 'Updated every hour' },
    { title: 'Verified Sources', copy: 'Trusted channels only' },
    { title: 'Secure Payments', copy: 'Safe & secure' },
    { title: '24/7 Support', copy: "We're here to help" }
  ];

  return (
    <PublicLayout>
      <PublicPageHeader
        aside={(
          <div className="public-reference-visual freelance">
            <div className="public-worker-illustration">
              <div className="public-worker-avatar" />
              <div className="public-worker-laptop" />
              <div className="public-worker-card one" />
              <div className="public-worker-card two" />
            </div>
          </div>
        )}
        eyebrow="Freelance Projects"
        subtitle="Discover remote freelance projects from Telegram channels and other platforms."
        title="Find Freelance Projects"
      >
        <div className="public-reference-searchbar freelance">
          <div className="public-search-field"><Search size={18} /><input onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))} placeholder="Search project title or skills" value={filters.search} /></div>
          <div className="public-search-field compact"><Send size={18} /><input onChange={(event) => setFilters((current) => ({ ...current, source: event.target.value }))} placeholder="Source / Platform" value={filters.source} /></div>
          <div className="public-search-field compact"><Wrench size={18} /><input onChange={(event) => setFilters((current) => ({ ...current, skills: event.target.value }))} placeholder="Skills" value={filters.skills} /></div>
          <div className="public-search-field compact"><IndianRupee size={18} /><input onChange={(event) => setFilters((current) => ({ ...current, budget: event.target.value }))} placeholder="Budget" value={filters.budget} /></div>
          <button className="public-search-submit" type="button">Apply Filters</button>
        </div>
      </PublicPageHeader>

      <section className="public-page-section">
        <div className="public-category-pill-row">
          {CATEGORY_PILLS.map((pill) => (
            <button className={`public-category-pill ${filters.category === pill ? 'active' : ''}`} key={pill} onClick={() => setFilters((current) => ({ ...current, category: pill }))} type="button">{pill}</button>
          ))}
        </div>
      </section>

      <section className="public-freelance-reference-layout">
        <div className="public-project-grid reference">
          {filteredProjects.map((project) => (
            <PublicProjectCard
              key={project.id}
              onApply={(item) => submitFreelanceProposal({ projectId: item.id, proposalText: 'Interested in this freelance opportunity.', deliveryTime: 'Flexible' }).catch(() => undefined)}
              onDetails={(item) => {
                if (item.apply_url) {
                  window.open(item.apply_url, '_blank', 'noopener,noreferrer');
                }
              }}
              onSave={(item) => toggleSavedJob({ jobType: 'freelance', jobId: item.id }).catch(() => undefined)}
              project={project}
            />
          ))}
          {!filteredProjects.length ? <div className="public-empty-card">No freelance projects found.</div> : null}
        </div>

        <aside className="public-reference-sidebar right">
          <div className="public-filter-group">
            <h3>Budget</h3>
            <input className="public-field-input plain" onChange={(event) => setFilters((current) => ({ ...current, budget: event.target.value }))} placeholder="Budget range" value={filters.budget} />
          </div>
          <div className="public-filter-group">
            <h3>Project Type</h3>
            <input className="public-field-input plain" onChange={(event) => setFilters((current) => ({ ...current, projectType: event.target.value }))} placeholder="One-time / Ongoing" value={filters.projectType} />
          </div>
          <div className="public-filter-group">
            <h3>Experience Level</h3>
            <input className="public-field-input plain" onChange={(event) => setFilters((current) => ({ ...current, experience: event.target.value }))} placeholder="Junior / Senior" value={filters.experience} />
          </div>
          <button className="public-card-button primary wide" type="button">Apply Filters</button>
        </aside>
      </section>

      <section className="public-bottom-info-grid">
        {infoCards.map((card) => (
          <article className="public-bottom-info-card" key={card.title}>
            <strong>{card.title}</strong>
            <span>{card.copy}</span>
          </article>
        ))}
      </section>
    </PublicLayout>
  );
}

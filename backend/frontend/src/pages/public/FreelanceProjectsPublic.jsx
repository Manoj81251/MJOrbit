import { useEffect, useMemo, useState } from 'react';

import ProjectCard from '../../components/ProjectCard';
import PublicHero from '../../components/PublicHero';
import PublicLayout from '../../components/PublicLayout';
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

export default function FreelanceProjectsPublic() {
  const [projects, setProjects] = useState([]);
  const [filters, setFilters] = useState({
    search: '',
    skills: '',
    budget: '',
    source: ''
  });

  useEffect(() => {
    document.title = 'MJOrbit | Freelance Projects';
    getFreelanceProjects().then((response) => setProjects(response.data || [])).catch(() => setProjects([]));
  }, []);

  const filteredProjects = useMemo(() => projects.filter((project) => {
    const source = project.display_source_name || project.source_name || project.source || (project.telegram_channel_name ? 'Telegram' : '');
    const skills = normalizeSkills(project.skills).join(', ').toLowerCase();
    return (
      (!filters.search || [project.project_title, source, project.telegram_channel_name].some((value) => String(value || '').toLowerCase().includes(filters.search.toLowerCase()))) &&
      (!filters.skills || skills.includes(filters.skills.toLowerCase())) &&
      (!filters.budget || String(project.budget || '').toLowerCase().includes(filters.budget.toLowerCase())) &&
      (!filters.source || String(source || '').toLowerCase().includes(filters.source.toLowerCase()))
    );
  }), [filters, projects]);

  return (
    <PublicLayout>
      <PublicHero
        compact
        eyebrow="Freelance Projects"
        subtitle="Track projects from Telegram and other sources, save opportunities, and submit proposals."
        title="Find remote freelance projects from one workspace."
      />

      <section className="public-section-block">
        <div className="public-inline-filters">
          <label className="public-inline-field">
            <span>Search project/source</span>
            <input onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))} placeholder="Telegram, design system" value={filters.search} />
          </label>
          <label className="public-inline-field">
            <span>Skills</span>
            <input onChange={(event) => setFilters((current) => ({ ...current, skills: event.target.value }))} placeholder="React, Figma" value={filters.skills} />
          </label>
          <label className="public-inline-field">
            <span>Budget</span>
            <input onChange={(event) => setFilters((current) => ({ ...current, budget: event.target.value }))} placeholder="5000" value={filters.budget} />
          </label>
          <label className="public-inline-field">
            <span>Platform/source</span>
            <input onChange={(event) => setFilters((current) => ({ ...current, source: event.target.value }))} placeholder="Telegram" value={filters.source} />
          </label>
        </div>

        <div className="public-project-grid">
          {filteredProjects.map((project) => (
            <ProjectCard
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
        </div>

        {!filteredProjects.length ? <div className="public-empty-card">No freelance projects found.</div> : null}
      </section>
    </PublicLayout>
  );
}

import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';

import { getFreelanceProjectById, submitFreelanceProposal, toggleSavedJob } from '../../services/api';

export default function FreelanceProjectDetailPage() {
  const { id } = useParams();
  const [project, setProject] = useState(null);

  useEffect(() => {
    getFreelanceProjectById(id).then((response) => setProject(response.data)).catch(() => setProject(null));
  }, [id]);

  if (!project) {
    return <div className="reference-table-card">Freelance project not found.</div>;
  }

  return (
    <div className="reference-table-card">
      <h1 className="dashboard-page-title">{project.project_title}</h1>
      <p className="dashboard-page-copy">{project.work_mode || 'Remote'} • {project.currency} {project.budget || 'TBD'}</p>
      <p>{project.description}</p>
      <div className="d-flex flex-wrap gap-2">
        <button className="dashboard-action-btn white" onClick={() => toggleSavedJob({ jobType: 'freelance', jobId: project.id })} type="button">Save Project</button>
        <button className="dashboard-action-btn primary" onClick={() => submitFreelanceProposal({ projectId: project.id, proposalText: 'Interested in this freelance opportunity.' })} type="button">Submit Proposal</button>
      </div>
    </div>
  );
}

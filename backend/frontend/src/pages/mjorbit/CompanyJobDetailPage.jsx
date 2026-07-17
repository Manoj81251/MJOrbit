import { ExternalLink } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';

import { APP_NAME } from '../../config/brand';
import { getCompanyJobById, markJobTracking, toggleSavedJob } from '../../services/api';

export default function CompanyJobDetailPage() {
  const { id } = useParams();
  const [job, setJob] = useState(null);

  useEffect(() => {
    document.title = `${APP_NAME} Company Job`;
    getCompanyJobById(id).then((response) => setJob(response.data)).catch(() => setJob(null));
  }, [id]);

  if (!job) {
    return <div className="reference-table-card">Company job not found.</div>;
  }

  return (
    <div className="reference-table-card">
      <h1 className="dashboard-page-title">{job.job_title}</h1>
      <p className="dashboard-page-copy">{job.company_name} • {job.location || 'Remote / Flexible'}</p>
      <div className="d-flex flex-wrap gap-2 mb-3">
        {job.skills.map((skill) => <span className="job-role-chip" key={skill}>{skill}</span>)}
      </div>
      <p>{job.job_description || 'No description available.'}</p>
      <div className="d-flex flex-wrap gap-2">
        <button className="dashboard-action-btn white" onClick={() => toggleSavedJob({ jobType: 'company', jobId: job.id })} type="button">Save Job</button>
        <button className="dashboard-action-btn success" onClick={() => markJobTracking({ jobType: 'company', jobId: job.id, status: 'applied' })} type="button">Mark as Applied</button>
        <a className="dashboard-action-btn primary text-decoration-none" href={job.apply_url} rel="noreferrer" target="_blank"><ExternalLink size={16} /><span>Apply Now</span></a>
      </div>
    </div>
  );
}

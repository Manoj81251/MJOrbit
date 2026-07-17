import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import OptimizerPanel from '../../components/OptimizerPanel';
import PublicHero from '../../components/PublicHero';
import PublicLayout from '../../components/PublicLayout';
import { useLoading } from '../../components/LoadingProvider';
import { useToast } from '../../components/ToastProvider';
import { runProfileOptimizer } from '../../services/api';

export default function CareerOptimizerPublic() {
  const navigate = useNavigate();
  const { runWithLoading } = useLoading();
  const { showErrorToast } = useToast();
  const [form, setForm] = useState({
    resume_text: '',
    jd_text: '',
    linkedin_text: '',
    naukri_text: ''
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);

    try {
      const response = await runWithLoading(() => runProfileOptimizer(form), 'Running career optimizer...');
      navigate(`/career-optimizer/results/${response.data.id}`);
    } catch (_error) {
      showErrorToast('Error: this action is not working right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <PublicHero
        compact
        eyebrow="Career Optimizer"
        subtitle="Upload your resume and JD to get ATS score, LinkedIn updates, Naukri updates, and a downloadable optimized resume."
        title="Optimize your resume for better job matches."
      />

      <section className="public-section-block">
        <OptimizerPanel />

        <div className="public-workbench-grid">
          <form className="public-glass-panel" onSubmit={handleSubmit}>
            <div className="public-block-head compact">
              <div>
                <h2>Profile Inputs</h2>
                <p>Upload/paste your resume details and target role context.</p>
              </div>
            </div>

            <div className="public-form-grid two-column">
              <label className="public-field">
                <span>Upload / paste resume text</span>
                <textarea onChange={(event) => setForm((current) => ({ ...current, resume_text: event.target.value }))} rows={8} value={form.resume_text} />
              </label>
              <label className="public-field">
                <span>Paste Job Description</span>
                <textarea onChange={(event) => setForm((current) => ({ ...current, jd_text: event.target.value }))} rows={8} value={form.jd_text} />
              </label>
              <label className="public-field">
                <span>Paste LinkedIn profile text</span>
                <textarea onChange={(event) => setForm((current) => ({ ...current, linkedin_text: event.target.value }))} rows={6} value={form.linkedin_text} />
              </label>
              <label className="public-field">
                <span>Paste Naukri profile text</span>
                <textarea onChange={(event) => setForm((current) => ({ ...current, naukri_text: event.target.value }))} rows={6} value={form.naukri_text} />
              </label>
            </div>

            <div className="public-panel-actions">
              <button className="public-card-button primary wide" disabled={submitting} type="submit">
                <Sparkles size={17} />
                <span>{submitting ? 'Running Career Optimizer...' : 'Run Career Optimizer'}</span>
              </button>
            </div>
          </form>

          <div className="public-glass-panel">
            <div className="public-block-head compact">
              <div>
                <h2>Results You Will Get</h2>
                <p>Structured match analysis and copy-ready profile updates.</p>
              </div>
            </div>

            <div className="public-feature-list">
              <div className="public-feature-list-item">Overall ATS Match Score</div>
              <div className="public-feature-list-item">Selection Status and Skills Match</div>
              <div className="public-feature-list-item">Missing Skills and Keyword Coverage</div>
              <div className="public-feature-list-item">Optimized Resume Preview</div>
              <div className="public-feature-list-item">LinkedIn and Naukri Updates</div>
              <div className="public-feature-list-item">Downloadable DOCX and PDF output</div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

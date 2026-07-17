import { Download, FileText, RefreshCw, Search, Sparkles } from 'lucide-react';
import { useState } from 'react';
import OptimizerPanel from '../../components/OptimizerPanel';
import PublicLayout from '../../components/PublicLayout';
import PublicPageHeader from '../../components/PublicPageHeader';
import { useLoading } from '../../components/LoadingProvider';
import { useToast } from '../../components/ToastProvider';
import { runProfileOptimizer } from '../../services/api';

export default function PublicCareerOptimizerPage() {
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
      window.location.assign(`/career-optimizer/results/${response.data.id}`);
    } catch (_error) {
      showErrorToast('Error: this action is not working right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <PublicPageHeader
        actions={(
          <div className="public-page-header-actions">
            <button className="public-card-button secondary" onClick={() => setForm({ resume_text: '', jd_text: '', linkedin_text: '', naukri_text: '' })} type="button">
              Reset Inputs
            </button>
          </div>
        )}
        eyebrow="Career Optimizer"
        stats={[
          { label: 'ATS Match', value: '90%+', copy: 'Target when genuine resume content supports it', tone: 'indigo' },
          { label: 'LinkedIn', value: 'Ready', copy: 'Copy-friendly profile upgrade suggestions', tone: 'lavender' },
          { label: 'Naukri', value: 'Ready', copy: 'Headline, summary and skills optimization', tone: 'mint' }
        ]}
        subtitle="Upload your resume and JD to get ATS score, LinkedIn updates, Naukri updates, and a downloadable optimized resume."
        title="Optimize your resume for better job matches."
      />

      <section className="public-page-section">
        <OptimizerPanel />
      </section>

      <section className="public-workbench-grid optimizer-modern-grid">
        <form className="public-glass-panel public-form-panel" onSubmit={handleSubmit}>
          <div className="public-block-head compact">
            <div>
              <h2>Profile Inputs</h2>
              <p>Paste your resume, target JD, LinkedIn profile, and Naukri profile.</p>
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

        <div className="public-results-stack">
          <div className="public-glass-panel">
            <div className="public-block-head compact">
              <div>
                <h2>Results You Will Get</h2>
                <p>Keep the original resume structure where possible while improving matching quality.</p>
              </div>
            </div>

            <div className="public-feature-list">
              <div className="public-feature-list-item"><FileText size={16} /> Overall ATS Match Score</div>
              <div className="public-feature-list-item"><Search size={16} /> Selection Status and Skills Match</div>
              <div className="public-feature-list-item"><Sparkles size={16} /> Missing Skills and Keyword Coverage</div>
              <div className="public-feature-list-item"><Download size={16} /> Downloadable DOCX and PDF output</div>
            </div>
          </div>

          <div className="public-glass-panel">
            <div className="public-block-head compact">
              <div>
                <h2>Mandatory Actions</h2>
                <p>The result page keeps the download and rerun workflow unchanged.</p>
              </div>
            </div>

            <div className="public-feature-list">
              <div className="public-feature-list-item">Download Optimized Resume DOCX</div>
              <div className="public-feature-list-item">Download Match Report PDF</div>
              <div className="public-feature-list-item">Copy Optimized Resume Text</div>
              <div className="public-feature-list-item"><RefreshCw size={16} /> Re-run Optimizer</div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

import { FileText, Layers3, Sparkles, Target, Upload } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import CompactPageHeader from '../../components/CompactPageHeader';
import { useLoading } from '../../components/LoadingProvider';
import ProfileIntelligencePanel from '../../components/ProfileIntelligencePanel';
import { useToast } from '../../components/ToastProvider';
import { APP_NAME } from '../../config/brand';
import { getSessionProfile, runProfileOptimizer } from '../../services/api';

const STEP_ITEMS = [
  { key: 'resume', label: 'Resume', icon: FileText, copy: 'Upload or paste your current resume.' },
  { key: 'jd', label: 'Job Description', icon: Target, copy: 'Paste the exact JD you want to match.' },
  { key: 'profiles', label: 'Profile Inputs', icon: Layers3, copy: 'Add LinkedIn and Naukri details for better profile updates.' },
  { key: 'results', label: 'Results', icon: Sparkles, copy: 'Review ATS score, updates, and optimized resume output.' }
];

export default function ProfileOptimizerPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ resume_text: '', jd_text: '', linkedin_text: '', naukri_text: '' });
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [profile, setProfile] = useState(null);
  const { runWithLoading } = useLoading();
  const { showErrorToast } = useToast();

  useEffect(() => {
    document.title = `${APP_NAME} Career Optimizer`;
    getSessionProfile().then((response) => setProfile(response.data?.admin || response.data?.user || null)).catch(() => setProfile(null));
  }, []);

  const selectedJob = useMemo(() => ({
    id: 'optimizer-jd',
    job_title: form.jd_text.split('\n')[0] || 'Selected Job Description',
    skills: form.jd_text
  }), [form.jd_text]);

  const handleResumeUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    if (!file.type.startsWith('text/') && !/\.(txt|md|json)$/i.test(file.name)) {
      setNotice('Paste resume text after upload for PDF or DOCX files. Text files are auto-filled.');
      return;
    }

    const text = await file.text();
    setForm((current) => ({ ...current, resume_text: text }));
    setNotice(`Loaded ${file.name} into the resume text area.`);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setNotice('');
    try {
      const response = await runWithLoading(() => runProfileOptimizer(form), 'Optimizing resume...');
      navigate(`/profile-optimizer/results/${response.data.id}`);
    } catch (_error) {
      showErrorToast('Unable to complete request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dashboard-shell optimizer-page-shell">
      <CompactPageHeader
        kicker={APP_NAME}
        title="Career Optimizer"
        subtitle="Upload your resume and JD to get ATS score, JD match analysis, LinkedIn and Naukri updates, and an optimized resume download."
      />

      <div className="optimizer-step-grid">
        {STEP_ITEMS.map((item, index) => {
          const Icon = item.icon;
          return (
            <div className="optimizer-step-card" key={item.key}>
              <div className="optimizer-step-index">0{index + 1}</div>
              <div className="optimizer-step-icon"><Icon size={18} /></div>
              <div>
                <div className="optimizer-step-label">{item.label}</div>
                <p className="optimizer-step-copy mb-0">{item.copy}</p>
              </div>
            </div>
          );
        })}
      </div>

      {notice ? <div className="inline-toast success">{notice}</div> : null}

      <div className="optimizer-workbench optimizer-workbench-wide">
        <form className="reference-table-card optimizer-form-card" onSubmit={handleSubmit}>
          <div className="optimizer-input-panel">
            <div className="optimizer-section-heading">
              <h5 className="section-title mb-1">Inputs</h5>
              <p className="section-copy mb-0">Keep your original resume structure in the text area. Add profile notes only if they are genuine.</p>
            </div>

            <div className="optimizer-upload-strip">
              <label className="dashboard-action-btn white mb-0" htmlFor="resume-upload">
                <Upload size={16} />
                <span>Upload Resume Text</span>
              </label>
              <input hidden id="resume-upload" onChange={handleResumeUpload} type="file" />
              <span className="optimizer-upload-note">TXT/MD auto-fill supported</span>
            </div>

            <div className="optimizer-input-grid">
              <label className="optimizer-field-block">
                <span className="reference-label">Resume</span>
                <textarea className="form-control form-input optimizer-textarea large" placeholder="Paste your current resume text here" rows="10" value={form.resume_text} onChange={(event) => setForm((current) => ({ ...current, resume_text: event.target.value }))} />
              </label>
              <label className="optimizer-field-block">
                <span className="reference-label">Job Description</span>
                <textarea className="form-control form-input optimizer-textarea large" placeholder="Paste the target job description here" rows="10" value={form.jd_text} onChange={(event) => setForm((current) => ({ ...current, jd_text: event.target.value }))} />
              </label>
              <label className="optimizer-field-block">
                <span className="reference-label">LinkedIn Profile Notes</span>
                <textarea className="form-control form-input optimizer-textarea" placeholder="Paste LinkedIn headline, about, and experience notes" rows="6" value={form.linkedin_text} onChange={(event) => setForm((current) => ({ ...current, linkedin_text: event.target.value }))} />
              </label>
              <label className="optimizer-field-block">
                <span className="reference-label">Naukri Profile Notes</span>
                <textarea className="form-control form-input optimizer-textarea" placeholder="Paste Naukri profile summary, headline, and skills notes" rows="6" value={form.naukri_text} onChange={(event) => setForm((current) => ({ ...current, naukri_text: event.target.value }))} />
              </label>
            </div>

            <button className="dashboard-action-btn primary justify-content-center" disabled={submitting} type="submit">
              <Sparkles size={16} />
              <span>{submitting ? 'Analyzing...' : 'Analyze Profile'}</span>
            </button>
          </div>
        </form>

        <div className="reference-table-card optimizer-side-summary">
          <div className="optimizer-section-heading">
            <h5 className="section-title mb-1">What You Will Get</h5>
            <p className="section-copy mb-0">Useful outputs instead of generic text.</p>
          </div>
          <div className="optimizer-summary-list">
            <div className="optimizer-summary-item"><strong>ATS Match Score</strong><span>Weighted match score based on skills, keywords, responsibilities, and experience.</span></div>
            <div className="optimizer-summary-item"><strong>LinkedIn Update</strong><span>Copy-ready headline, about section, skills, and experience bullet guidance.</span></div>
            <div className="optimizer-summary-item"><strong>Naukri Update</strong><span>Resume headline, summary, skills, and recruiter-search friendly profile fields.</span></div>
            <div className="optimizer-summary-item"><strong>Optimized Resume</strong><span>Download a DOCX version and a PDF match report after analysis.</span></div>
          </div>
        </div>

        <ProfileIntelligencePanel profile={profile} selectedJob={selectedJob} />
      </div>
    </div>
  );
}

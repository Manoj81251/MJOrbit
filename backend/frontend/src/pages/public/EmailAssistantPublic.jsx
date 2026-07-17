import { Download, RotateCcw, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import EmailPreviewCard from '../../components/EmailPreviewCard';
import PublicHero from '../../components/PublicHero';
import PublicLayout from '../../components/PublicLayout';
import { useLoading } from '../../components/LoadingProvider';
import { useToast } from '../../components/ToastProvider';
import { createRecruiterEmail } from '../../services/api';

const INITIAL_FORM = {
  recruiter_email: '',
  user_name: '',
  user_email: '',
  phone: '',
  current_role: '',
  experience: '',
  jd_text: '',
  linkedin_text: '',
  email_type: 'Application',
  send_now: false
};

export default function EmailAssistantPublic() {
  const navigate = useNavigate();
  const { runWithLoading } = useLoading();
  const { showErrorToast } = useToast();
  const [form, setForm] = useState(INITIAL_FORM);
  const [preview, setPreview] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const handleGenerate = async (event) => {
    event.preventDefault();
    setIsGenerating(true);

    try {
      const response = await runWithLoading(() => createRecruiterEmail(form), 'Generating email...');
      setPreview(response.data?.preview || null);
    } catch (_error) {
      showErrorToast('Error: this action is not working right now.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <PublicLayout>
      <PublicHero
        compact
        eyebrow="Email Assistant"
        subtitle="Create polished recruiter emails, follow-ups, and application messages in seconds."
        title="Generate recruiter outreach emails faster."
      />

      <section className="public-section-block">
        <div className="public-workbench-grid">
          <form className="public-glass-panel" onSubmit={handleGenerate}>
            <div className="public-block-head compact">
              <div>
                <h2>Email Inputs</h2>
                <p>Create outreach, referral, application, or follow-up drafts.</p>
              </div>
            </div>

            <div className="public-form-grid two-column">
              <label className="public-field">
                <span>Candidate Name</span>
                <input onChange={(event) => setForm((current) => ({ ...current, user_name: event.target.value }))} value={form.user_name} />
              </label>
              <label className="public-field">
                <span>Candidate Email</span>
                <input onChange={(event) => setForm((current) => ({ ...current, user_email: event.target.value }))} value={form.user_email} />
              </label>
              <label className="public-field">
                <span>Recruiter Email</span>
                <input onChange={(event) => setForm((current) => ({ ...current, recruiter_email: event.target.value }))} value={form.recruiter_email} />
              </label>
              <label className="public-field">
                <span>Phone</span>
                <input onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))} value={form.phone} />
              </label>
              <label className="public-field">
                <span>Current Role</span>
                <input onChange={(event) => setForm((current) => ({ ...current, current_role: event.target.value }))} value={form.current_role} />
              </label>
              <label className="public-field">
                <span>Experience</span>
                <input onChange={(event) => setForm((current) => ({ ...current, experience: event.target.value }))} value={form.experience} />
              </label>
              <label className="public-field">
                <span>Email Type</span>
                <select onChange={(event) => setForm((current) => ({ ...current, email_type: event.target.value }))} value={form.email_type}>
                  <option value="Application">Application</option>
                  <option value="Follow-up">Follow-up</option>
                  <option value="Referral">Referral</option>
                  <option value="Recruiter outreach">Recruiter outreach</option>
                </select>
              </label>
              <label className="public-field span-2">
                <span>Paste JD / Job Description</span>
                <textarea onChange={(event) => setForm((current) => ({ ...current, jd_text: event.target.value }))} rows={6} value={form.jd_text} />
              </label>
              <label className="public-field span-2">
                <span>Paste LinkedIn details</span>
                <textarea onChange={(event) => setForm((current) => ({ ...current, linkedin_text: event.target.value }))} rows={5} value={form.linkedin_text} />
              </label>
            </div>

            <div className="public-panel-actions">
              <button className="public-card-button primary" disabled={isGenerating} type="submit">
                <Sparkles size={16} />
                <span>{isGenerating ? 'Generating email...' : 'Generate Email'}</span>
              </button>
              <button className="public-card-button secondary" onClick={() => setForm(INITIAL_FORM)} type="button">
                <RotateCcw size={16} />
                <span>Reset</span>
              </button>
              <button className="public-card-button secondary" onClick={() => navigate('/email-assistant/history')} type="button">
                <Download size={16} />
                <span>History</span>
              </button>
            </div>
          </form>

          <EmailPreviewCard
            isGenerating={isGenerating}
            onCopyText={() => navigator.clipboard.writeText(preview?.body || '')}
            onDownload={() => {
              const blob = new Blob([preview?.body || ''], { type: 'text/plain;charset=utf-8' });
              const url = URL.createObjectURL(blob);
              const anchor = document.createElement('a');
              anchor.href = url;
              anchor.download = 'recruiter-email.txt';
              document.body.appendChild(anchor);
              anchor.click();
              anchor.remove();
              URL.revokeObjectURL(url);
            }}
            preview={preview}
          />
        </div>
      </section>
    </PublicLayout>
  );
}

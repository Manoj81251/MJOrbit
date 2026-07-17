import { Clipboard, Download, RotateCcw, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import EmailPreviewCard from '../../components/EmailPreviewCard';
import PublicLayout from '../../components/PublicLayout';
import PublicPageHeader from '../../components/PublicPageHeader';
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

export default function PublicEmailAssistantPage() {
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
      <PublicPageHeader
        eyebrow="Email Assistant"
        stats={[
          { label: 'Draft Types', value: '4', copy: 'Application, follow-up, referral, outreach', tone: 'indigo' },
          { label: 'Preview', value: 'Live', copy: 'Professional draft updates on generation', tone: 'lavender' },
          { label: 'Actions', value: 'Copy + Download', copy: 'Keep the existing email workflow intact', tone: 'mint' }
        ]}
        subtitle="Create polished recruiter emails, follow-ups, and application messages in seconds."
        title="Generate recruiter outreach emails faster."
      />

      <section className="public-workbench-grid email-modern-grid">
        <form className="public-glass-panel public-form-panel" onSubmit={handleGenerate}>
          <div className="public-block-head compact">
            <div>
              <h2>Email Inputs</h2>
              <p>Provide your candidate details, recruiter details, role context, and target JD.</p>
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

        <div className="public-results-stack">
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

          <div className="public-glass-panel">
            <div className="public-block-head compact">
              <div>
                <h2>Available Actions</h2>
                <p>Keep the current behavior while presenting it in the new glass workbench layout.</p>
              </div>
            </div>

            <div className="public-feature-list">
              <div className="public-feature-list-item"><Sparkles size={16} /> Generate Email</div>
              <div className="public-feature-list-item"><Clipboard size={16} /> Copy Email</div>
              <div className="public-feature-list-item"><Download size={16} /> Download Email</div>
              <div className="public-feature-list-item"><RotateCcw size={16} /> Reset Form</div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

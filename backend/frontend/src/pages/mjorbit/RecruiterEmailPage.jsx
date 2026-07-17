import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import CompactPageHeader from '../../components/CompactPageHeader';
import { APP_NAME } from '../../config/brand';
import { createRecruiterEmail } from '../../services/api';

export default function RecruiterEmailPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    recruiter_email: '',
    user_name: '',
    phone: '',
    current_role: '',
    experience: '',
    jd_text: '',
    resume_text: '',
    send_now: false
  });
  const [preview, setPreview] = useState(null);

  return (
    <div className="dashboard-shell">
      <CompactPageHeader
        kicker={APP_NAME}
        title="Email Assistant"
        subtitle="Generate recruiter outreach and follow-up emails."
      />

      <div className="row g-4">
        <div className="col-12 col-xl-6">
          <form className="reference-table-card d-grid gap-3" onSubmit={async (event) => {
            event.preventDefault();
            const response = await createRecruiterEmail(form);
            setPreview(response.data.preview);
            navigate('/recruiter-email/history');
          }}>
            {Object.keys(form).map((key) => (
              key === 'send_now' ? (
                <label className="form-check" key={key}>
                  <input checked={form[key]} className="form-check-input" onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.checked }))} type="checkbox" />
                  <span className="form-check-label">Send now if SMTP is configured</span>
                </label>
              ) : key.includes('text') || key === 'experience' ? (
                <textarea className="form-control form-input" key={key} placeholder={key.replace(/_/g, ' ')} rows="4" value={form[key]} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))} />
              ) : (
                <input className="form-control form-input" key={key} placeholder={key.replace(/_/g, ' ')} value={form[key]} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))} />
              )
            ))}
            <button className="dashboard-action-btn primary justify-content-center" type="submit">Generate Email</button>
          </form>
        </div>
        <div className="col-12 col-xl-6">
          <div className="reference-table-card h-100">
            <h5 className="section-title mb-3">Email Preview</h5>
            {preview ? (
              <>
                <strong>{preview.subject}</strong>
                <pre className="mt-3 mb-0" style={{ whiteSpace: 'pre-wrap' }}>{preview.body}</pre>
              </>
            ) : (
              <p className="text-muted mb-0">Generate a draft to preview the email body here.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

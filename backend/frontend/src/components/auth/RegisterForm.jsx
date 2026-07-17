import { Eye, EyeOff, FileText, UserPlus2 } from 'lucide-react';
import { useState } from 'react';

export default function RegisterForm({ form, loading, onChange, onSubmit }) {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  return (
    <form className="row g-3 mt-1" onSubmit={onSubmit}>
      <div className="col-md-6">
        <label className="apply-field-label">Full name</label>
        <input className="form-control form-input" placeholder="Enter your full name" value={form.name} onChange={(event) => onChange('name', event.target.value)} />
      </div>
      <div className="col-md-6">
        <label className="apply-field-label">Email</label>
        <input className="form-control form-input" placeholder="Enter your email" type="email" value={form.email} onChange={(event) => onChange('email', event.target.value)} />
      </div>
      <div className="col-md-6">
        <label className="apply-field-label">Phone</label>
        <input className="form-control form-input" placeholder="Enter your phone number" value={form.phone} onChange={(event) => onChange('phone', event.target.value)} />
      </div>
      <div className="col-md-6">
        <label className="apply-field-label">Current role</label>
        <input className="form-control form-input" placeholder="Current role or target role" value={form.current_role} onChange={(event) => onChange('current_role', event.target.value)} />
      </div>
      <div className="col-md-6">
        <label className="apply-field-label">Account role</label>
        <select className="form-select form-select-base" value={form.role} onChange={(event) => onChange('role', event.target.value)}>
          <option value="user">Candidate / User</option>
          <option disabled value="admin">Recruiter (admin approval required)</option>
        </select>
      </div>
      <div className="col-md-6">
        <label className="apply-field-label">Password</label>
        <div className="ai-provider-key-wrap">
          <input className="form-control form-input" placeholder="Create password" type={showPassword ? 'text' : 'password'} value={form.password} onChange={(event) => onChange('password', event.target.value)} />
          <button className="dashboard-action-btn white ai-provider-key-toggle" onClick={() => setShowPassword((current) => !current)} type="button">
            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
      </div>
      <div className="col-md-6">
        <label className="apply-field-label">Confirm password</label>
        <div className="ai-provider-key-wrap">
          <input className="form-control form-input" placeholder="Confirm password" type={showConfirmPassword ? 'text' : 'password'} value={form.confirm_password} onChange={(event) => onChange('confirm_password', event.target.value)} />
          <button className="dashboard-action-btn white ai-provider-key-toggle" onClick={() => setShowConfirmPassword((current) => !current)} type="button">
            {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
      </div>
      <div className="col-md-6">
        <label className="apply-field-label">Skills</label>
        <input className="form-control form-input" placeholder="React, SQL, QA, Selenium..." value={form.skills} onChange={(event) => onChange('skills', event.target.value)} />
      </div>
      <div className="col-md-6">
        <label className="apply-field-label">Experience</label>
        <input className="form-control form-input" placeholder="2 years" value={form.experience} onChange={(event) => onChange('experience', event.target.value)} />
      </div>
      <div className="col-md-6">
        <label className="apply-field-label">Preferred location</label>
        <input className="form-control form-input" placeholder="Hyderabad / Remote" value={form.preferred_location} onChange={(event) => onChange('preferred_location', event.target.value)} />
      </div>
      <div className="col-md-6">
        <label className="apply-field-label">Preferred job type</label>
        <input className="form-control form-input" placeholder="Full-time / Remote / Contract" value={form.preferred_job_type} onChange={(event) => onChange('preferred_job_type', event.target.value)} />
      </div>
      <div className="col-md-6">
        <label className="apply-field-label">LinkedIn URL</label>
        <input className="form-control form-input" placeholder="https://linkedin.com/in/your-profile" value={form.linkedin_url} onChange={(event) => onChange('linkedin_url', event.target.value)} />
      </div>
      <div className="col-md-6">
        <label className="apply-field-label">Naukri URL</label>
        <input className="form-control form-input" placeholder="Optional profile URL" value={form.naukri_url} onChange={(event) => onChange('naukri_url', event.target.value)} />
      </div>
      <div className="col-12">
        <label className="apply-field-label">Resume upload</label>
        <label className="dashboard-action-btn white justify-content-center w-100">
          <FileText size={16} />
          <span>{form.resume ? form.resume.name : 'Upload Resume (optional now, required for apply/optimizer later)'}</span>
          <input hidden accept=".pdf,.doc,.docx" onChange={(event) => onChange('resume', event.target.files?.[0] || null)} type="file" />
        </label>
      </div>
      <div className="col-12 d-grid gap-3">
        <button className="apply-submit-btn" disabled={loading} type="submit">
          <UserPlus2 size={16} />
          <span>{loading ? 'Please wait, creating your account...' : 'Create Account'}</span>
        </button>
      </div>
    </form>
  );
}

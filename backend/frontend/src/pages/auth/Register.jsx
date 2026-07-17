import { Navigate, Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';

import AppFooter from '../../components/AppFooter';
import RegisterForm from '../../components/auth/RegisterForm';
import { APP_NAME, APP_TAGLINE } from '../../config/brand';
import { useLoading } from '../../components/LoadingProvider';
import { useToast } from '../../components/ToastProvider';
import { registerAccount } from '../../services/authService';
import { getCurrentAdmin, getDashboardRoute, isAuthenticated } from '../../services/authSession';

export default function Register() {
  const navigate = useNavigate();
  const { runWithLoading } = useLoading();
  const { showSuccessToast } = useToast();
  const existingAdmin = getCurrentAdmin();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'user',
    current_role: '',
    password: '',
    confirm_password: '',
    skills: '',
    experience: '',
    preferred_location: '',
    preferred_job_type: '',
    linkedin_url: '',
    naukri_url: '',
    resume: null
  });

  document.title = `${APP_NAME} Register`;

  if (isAuthenticated() && existingAdmin) {
    return <Navigate replace to={getDashboardRoute(existingAdmin)} />;
  }

  const handleChange = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      const formData = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        if (value) {
          formData.append(key, value);
        }
      });
      formData.append('role', form.role || 'user');

      await runWithLoading(() => registerAccount(formData), 'Please wait, creating your account...');
      showSuccessToast('Account created successfully. Please sign in.');
      navigate('/login', { replace: true });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page-shell">
      <div className="auth-page-card auth-register-card">
        <div className="auth-brand-mark">
          <div className="brand-mark">
            <span className="brand-mark-text">MJ</span>
          </div>
          <div>
            <h1 className="auth-brand-title">{APP_NAME}</h1>
            <p className="auth-brand-copy mb-0">{APP_TAGLINE}</p>
          </div>
        </div>

        <div className="auth-copy-block">
          <div className="apply-page-kicker">Create Account</div>
          <h2 className="auth-heading">Start your candidate workspace</h2>
          <p className="auth-subcopy mb-0">Create a professional account to manage your profile, career optimizer, company jobs, and freelance opportunities.</p>
        </div>

        <RegisterForm form={form} loading={loading} onChange={handleChange} onSubmit={handleSubmit} />

        <div className="auth-inline-links">
          <span>Already have an account?</span>
          <Link to="/login">Login</Link>
        </div>
      </div>

      <AppFooter />
    </div>
  );
}

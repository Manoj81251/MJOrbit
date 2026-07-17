import { Eye, EyeOff, KeyRound, LifeBuoy, LockKeyhole, Mail } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';

import AppFooter from '../../components/AppFooter';
import { APP_NAME, APP_TAGLINE } from '../../config/brand';
import { useLoading } from '../../components/LoadingProvider';
import { useToast } from '../../components/ToastProvider';
import { adminLogin, requestPassword } from '../../services/api';
import { getCurrentAdmin, getDashboardRoute, isAuthenticated } from '../../services/authSession';

export default function Login() {
  const navigate = useNavigate();
  const { startRouteLoading, runWithLoading } = useLoading();
  const { showSuccessToast, showWarningToast } = useToast();
  const existingAdmin = getCurrentAdmin();
  const [form, setForm] = useState({ email: '', password: '' });
  const [requestPhone, setRequestPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [requestLoading, setRequestLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');

  document.title = `${APP_NAME} Login`;

  if (isAuthenticated() && existingAdmin) {
    return <Navigate replace to={getDashboardRoute(existingAdmin)} />;
  }

  const handleLogin = async (event) => {
    event.preventDefault();
    setLoading(true);
    setLoginError('');

    try {
      const loginValue = form.email.trim();
      const password = form.password;

      if (!loginValue || !password) {
        const message = 'Enter your email or phone and password.';
        setLoginError(message);
        showWarningToast(message);
        return;
      }

      const payload = form.email.includes('@')
        ? { email: loginValue, password }
        : { phone: loginValue, password };
      const response = await runWithLoading(() => adminLogin(payload), 'Please wait...');
      const nextAdmin = response.data.admin || response.data.user;
      startRouteLoading('Please wait...');
      navigate(getDashboardRoute(nextAdmin), { replace: true });
    } catch (error) {
      const message = error?.response?.data?.message || error?.response?.data?.error || 'Unable to login right now.';
      setLoginError(message);
      showWarningToast(message);
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordRequest = async () => {
    if (!requestPhone.trim()) {
      showWarningToast('Enter your recruiter phone number first.');
      return;
    }

    setRequestLoading(true);

    try {
      const response = await requestPassword({ phone: requestPhone });
      showSuccessToast(response.data.message || 'Password request sent.');
    } finally {
      setRequestLoading(false);
    }
  };

  return (
    <div className="auth-page-shell">
      <div className="auth-page-card">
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
          <div className="apply-page-kicker">
            <KeyRound size={16} />
            Secure Login
          </div>
          <h2 className="auth-heading">Access your workspace</h2>
          <p className="auth-subcopy mb-0">
            Sign in with your email or phone. Candidate accounts and recruiter/admin accounts both use the same secure login flow.
          </p>
        </div>

        <form className="row g-3 mt-1" onSubmit={handleLogin}>
          {loginError ? (
            <div className="col-12">
              <div className="alert alert-warning mb-0" role="alert">{loginError}</div>
            </div>
          ) : null}

          <div className="col-12">
            <label className="apply-field-label">Email or phone</label>
            <div className="input-group input-icon-left">
              <Mail className="input-icon" size={18} />
              <input
                autoComplete="username"
                className="form-control form-input"
                placeholder="Enter email or phone"
                value={form.email}
                onChange={(event) => {
                  const value = event.target.value;
                  setForm({ ...form, email: value });
                  setRequestPhone(value);
                }}
              />
            </div>
          </div>

          <div className="col-12">
            <label className="apply-field-label">Password</label>
            <div className="ai-provider-key-wrap">
              <LockKeyhole className="input-icon" size={18} />
              <input
                autoComplete="current-password"
                className="form-control form-input"
                placeholder="Enter password"
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
              />
              <button className="dashboard-action-btn white ai-provider-key-toggle" onClick={() => setShowPassword((current) => !current)} type="button">
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="col-12 d-grid gap-3">
            <button className="apply-submit-btn" disabled={loading} type="submit">
              {loading ? 'Please wait, signing you in...' : 'Login to Dashboard'}
            </button>

            <button className="dashboard-action-btn white justify-content-center" disabled={requestLoading} onClick={handlePasswordRequest} type="button">
              <LifeBuoy size={16} />
              <span>{requestLoading ? 'Sending Request...' : 'Request Password'}</span>
            </button>
          </div>
        </form>

        <div className="auth-inline-links">
          <Link to="/register">Create Account</Link>
          <span>•</span>
          <button className="text-link" onClick={handlePasswordRequest} type="button">Forgot password?</button>
        </div>
      </div>

      <AppFooter />
    </div>
  );
}

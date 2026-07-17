import {
  ClipboardCopy,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Phone,
  RotateCcw,
  Save,
  ShieldCheck,
  ShieldPlus,
  Sparkles,
  UserPlus
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useLoading } from '../../components/LoadingProvider';
import { useToast } from '../../components/ToastProvider';
import {
  changePassword,
  createAdminAccount,
  getAiIntegrationProviders,
  getPasswordRequests,
  logout,
  resolvePasswordRequest,
  resetAdminPassword,
  saveAiIntegrationProvider,
  testAiIntegrationProvider
} from '../../services/api';
import { clearSession, getCurrentAdmin } from '../../services/authSession';

export default function SettingsPage() {
  const navigate = useNavigate();
  const admin = getCurrentAdmin();
  const isSuperAdmin = admin?.role === 'super_admin';
  const { runWithLoading } = useLoading();
  const { showErrorToast, showSuccessToast, showWarningToast } = useToast();
  const [passwordForm, setPasswordForm] = useState({
    oldPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [adminForm, setAdminForm] = useState({
    name: '',
    phone: ''
  });
  const [aiProviders, setAiProviders] = useState([]);
  const [usageOverview, setUsageOverview] = useState({ profile_optimizer_runs: 0, recruiter_email_runs: 0 });
  const [aiNotice, setAiNotice] = useState(null);
  const [aiSaving, setAiSaving] = useState(false);
  const [showProviderKey, setShowProviderKey] = useState(false);
  const [providerForm, setProviderForm] = useState({
    provider_name: 'groq',
    api_key: '',
    status: 'active',
    usage_for: ['Career Optimizer']
  });
  const [generatedPassword, setGeneratedPassword] = useState('');
  const [requests, setRequests] = useState([]);

  const loadAiProviders = async () => {
    if (!isSuperAdmin) {
      return;
    }

    const response = await getAiIntegrationProviders();
    setAiProviders(response.data?.providers || []);
    setUsageOverview(response.data?.usageOverview || { profile_optimizer_runs: 0, recruiter_email_runs: 0 });
  };

  const loadRequests = async () => {
    if (!isSuperAdmin) {
      return;
    }

    const response = await getPasswordRequests();
    setRequests(response.data || []);
  };

  useEffect(() => {
    document.title = isSuperAdmin ? 'MJOrbit Admin Dashboard' : 'MJOrbit Settings';
    loadRequests();
    loadAiProviders();
  }, [isSuperAdmin]);

  const handlePasswordSave = async (event) => {
    event.preventDefault();

    if (!passwordForm.newPassword || passwordForm.newPassword !== passwordForm.confirmPassword) {
      showWarningToast('New password and confirm password must match.');
      return;
    }

    try {
      await runWithLoading(() => changePassword({
        oldPassword: passwordForm.oldPassword,
        newPassword: passwordForm.newPassword
      }), 'Saving changes...');

      setPasswordForm({ oldPassword: '', newPassword: '', confirmPassword: '' });
      showSuccessToast('Completed successfully');
    } catch (error) {
      showErrorToast(error?.response?.data?.error || 'Unable to complete request');
    }
  };

  const handleCreateAdmin = async (event) => {
    event.preventDefault();
    try {
      const response = await runWithLoading(() => createAdminAccount(adminForm), 'Saving changes...');
      setGeneratedPassword(response.data.generatedPassword || '');
      setAdminForm({ name: '', phone: '' });
      showSuccessToast('Completed successfully');
    } catch (error) {
      showErrorToast(error?.response?.data?.error || 'Unable to complete request');
    }
  };

  const handleResolveRequest = async (requestId) => {
    try {
      await runWithLoading(() => resolvePasswordRequest(requestId), 'Saving changes...');
      loadRequests();
      showSuccessToast('Completed successfully');
    } catch (error) {
      showErrorToast(error?.response?.data?.error || 'Unable to complete request');
    }
  };

  const handleResetPassword = async (adminId) => {
    try {
      const response = await runWithLoading(() => resetAdminPassword(adminId), 'Saving changes...');
      setGeneratedPassword(response.data.generatedPassword || '');
      showSuccessToast('Completed successfully');
      loadRequests();
    } catch (error) {
      showErrorToast(error?.response?.data?.error || 'Unable to complete request');
    }
  };

  const handleCopyPassword = async () => {
    if (!generatedPassword) {
      return;
    }

    await navigator.clipboard.writeText(generatedPassword);
    showSuccessToast('Password copied.');
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch (_error) {
      // ignore logout transport issues
    } finally {
      clearSession();
      navigate('/login');
    }
  };

  const toggleUsage = (value) => {
    setProviderForm((current) => {
      const exists = current.usage_for.includes(value);
      return {
        ...current,
        usage_for: exists
          ? current.usage_for.filter((item) => item !== value)
          : [...current.usage_for, value]
      };
    });
  };

  const handleProviderTest = async () => {
    try {
      const response = await runWithLoading(() => testAiIntegrationProvider(providerForm), 'Testing AI key...');
      setAiNotice({ type: 'success', message: response.data?.message || 'Provider validation passed.' });
      showSuccessToast(response.data?.message || 'Completed successfully');
    } catch (error) {
      setAiNotice({ type: 'error', message: error?.response?.data?.message || error?.response?.data?.error || 'Provider validation failed.' });
      showErrorToast(error?.response?.data?.message || error?.response?.data?.error || 'Unable to complete request');
    }
  };

  const handleProviderSave = async (event) => {
    event.preventDefault();
    setAiSaving(true);
    try {
      await runWithLoading(() => saveAiIntegrationProvider(providerForm), 'Saving changes...');
      setAiNotice({ type: 'success', message: 'AI provider configuration saved.' });
      setProviderForm((current) => ({ ...current, api_key: '' }));
      await loadAiProviders();
      showSuccessToast('Completed successfully');
    } catch (error) {
      setAiNotice({ type: 'error', message: error?.response?.data?.error || 'Unable to save AI provider configuration.' });
      showErrorToast(error?.response?.data?.error || 'Unable to complete request');
    } finally {
      setAiSaving(false);
    }
  };

  return (
    <div className="dashboard-shell">
      <div className="dashboard-heading-row">
        <div>
          <h1 className="dashboard-page-title">{isSuperAdmin ? 'Super Admin Settings' : 'Recruiter Settings'}</h1>
          <p className="dashboard-page-copy mb-0">
            {isSuperAdmin
              ? 'Manage recruiter accounts, password requests, and super admin security from one place.'
              : 'Update your password and manage your authenticated workspace session.'}
          </p>
        </div>
      </div>

      <div className="settings-grid">
        {isSuperAdmin ? (
          <>
            <div className="reference-panel settings-ai-panel">
              <div className="settings-card-header">
                <div className="settings-card-icon tone-purple">
                  <Sparkles size={18} />
                </div>
                <div>
                  <h5 className="section-title mb-1">AI Integration</h5>
                  <p className="section-copy mb-0">Configure Groq, Gemini, and OpenAI providers for Career Optimizer and Email Assistant.</p>
                </div>
              </div>

              {aiNotice ? <div className={`inline-toast mt-3 ${aiNotice.type === 'error' ? 'error' : 'success'}`}>{aiNotice.message}</div> : null}

              <form className="mt-4 ai-provider-form-grid" onSubmit={handleProviderSave}>
                <div className="ai-provider-grid">
                  <label className="ai-provider-field">
                    <span className="reference-label">Provider</span>
                    <select className="form-select form-select-base" value={providerForm.provider_name} onChange={(event) => setProviderForm((current) => ({ ...current, provider_name: event.target.value }))}>
                      <option value="groq">Groq</option>
                      <option value="gemini">Gemini</option>
                      <option value="openai">OpenAI</option>
                    </select>
                  </label>
                  <label className="ai-provider-field">
                    <span className="reference-label">Status</span>
                    <select className="form-select form-select-base" value={providerForm.status} onChange={(event) => setProviderForm((current) => ({ ...current, status: event.target.value }))}>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </label>
                  <label className="ai-provider-field ai-provider-key-field">
                    <span className="reference-label">API Key</span>
                    <div className="ai-provider-key-wrap">
                      <input className="form-control form-input" placeholder="Paste provider API key" type={showProviderKey ? 'text' : 'password'} value={providerForm.api_key} onChange={(event) => setProviderForm((current) => ({ ...current, api_key: event.target.value }))} />
                      <button className="dashboard-action-btn white ai-provider-key-toggle" onClick={() => setShowProviderKey((current) => !current)} type="button">
                        {showProviderKey ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </label>
                </div>

                <div className="ai-usage-checklist">
                  {['Career Optimizer', 'Email Assistant', 'Resume Analyzer', 'Candidate Matching'].map((item) => (
                    <label className="ai-usage-option" key={item}>
                      <input checked={providerForm.usage_for.includes(item)} onChange={() => toggleUsage(item)} type="checkbox" />
                      <span>{item}</span>
                    </label>
                  ))}
                </div>

                <div className="dashboard-actions">
                  <button className="dashboard-action-btn white" onClick={handleProviderTest} type="button">
                    <ShieldCheck size={16} />
                    <span>Test Connection</span>
                  </button>
                  <button className="dashboard-action-btn primary" disabled={aiSaving} type="submit">
                    <Save size={16} />
                    <span>{aiSaving ? 'Saving...' : 'Save Provider'}</span>
                  </button>
                </div>
              </form>
            </div>

            <div className="reference-panel settings-ai-panel">
              <div className="settings-card-header">
                <div className="settings-card-icon tone-blue">
                  <Sparkles size={18} />
                </div>
                <div>
                  <h5 className="section-title mb-1">Usage Overview</h5>
                  <p className="section-copy mb-0">Compact provider cards with current usage assignment and activity counts.</p>
                </div>
              </div>

              <div className="settings-ai-stats">
                <div className="jobs-link-box premium-link-card">
                  <div className="jobs-link-title">Career Optimizer Runs</div>
                  <div className="jobs-link-copy">{usageOverview.profile_optimizer_runs}</div>
                </div>
                <div className="jobs-link-box premium-link-card">
                  <div className="jobs-link-title">Email Assistant Runs</div>
                  <div className="jobs-link-copy">{usageOverview.recruiter_email_runs}</div>
                </div>
              </div>

              <div className="settings-ai-provider-cards">
                {aiProviders.length ? aiProviders.map((provider) => (
                  <div className="jobs-link-box premium-link-card" key={provider.id}>
                    <div className="jobs-link-title">{provider.provider_name}</div>
                    <div className="jobs-link-copy">{provider.masked_key || 'No key saved yet'}</div>
                    <p className="section-copy mb-2">Usage: {(provider.usage_for || []).join(', ') || 'None assigned'}</p>
                    <span className={`status-pill ${provider.status === 'active' ? 'status-selected' : 'status-interview'}`}>{provider.status}</span>
                  </div>
                )) : <div className="text-muted">No AI providers configured yet.</div>}
              </div>
            </div>
          </>
        ) : null}

        <div className="reference-panel" id="change-password">
          <div className="settings-card-header">
            <div className="settings-card-icon tone-blue">
              <KeyRound size={18} />
            </div>
            <div>
              <h5 className="section-title mb-1">Change Password</h5>
              <p className="section-copy mb-0">Update your current account password.</p>
            </div>
          </div>

          <form className="mt-4" onSubmit={handlePasswordSave}>
            <div className="row g-3">
              <div className="col-12">
                <label className="reference-label">Old password</label>
                <input
                  autoComplete="current-password"
                  className="form-control reference-input"
                  type="password"
                  value={passwordForm.oldPassword}
                  onChange={(event) => setPasswordForm({ ...passwordForm, oldPassword: event.target.value })}
                />
              </div>
              <div className="col-12">
                <label className="reference-label">New password</label>
                <input
                  autoComplete="new-password"
                  className="form-control reference-input"
                  type="password"
                  value={passwordForm.newPassword}
                  onChange={(event) => setPasswordForm({ ...passwordForm, newPassword: event.target.value })}
                />
              </div>
              <div className="col-12">
                <label className="reference-label">Confirm password</label>
                <input
                  autoComplete="new-password"
                  className="form-control reference-input"
                  type="password"
                  value={passwordForm.confirmPassword}
                  onChange={(event) => setPasswordForm({ ...passwordForm, confirmPassword: event.target.value })}
                />
              </div>
            </div>

            <button className="dashboard-action-btn primary mt-4" type="submit">
              <KeyRound size={16} />
              <span>Update Password</span>
            </button>
          </form>
        </div>

        {isSuperAdmin ? (
          <div className="reference-panel">
            <div className="settings-card-header">
              <div className="settings-card-icon tone-green">
                <UserPlus size={18} />
              </div>
              <div>
                <h5 className="section-title mb-1">Create Recruiter Account</h5>
                <p className="section-copy mb-0">Recruiters cannot self-register. Create them here and share the password once.</p>
              </div>
            </div>

            <form className="mt-4" onSubmit={handleCreateAdmin}>
              <div className="row g-3">
                <div className="col-12">
                  <label className="reference-label">Recruiter name</label>
                  <input
                    className="form-control reference-input"
                    value={adminForm.name}
                    onChange={(event) => setAdminForm({ ...adminForm, name: event.target.value })}
                  />
                </div>
                <div className="col-12">
                  <label className="reference-label">Phone number</label>
                  <input
                    className="form-control reference-input"
                    value={adminForm.phone}
                    onChange={(event) => setAdminForm({ ...adminForm, phone: event.target.value })}
                  />
                </div>
              </div>

              {generatedPassword ? (
                <div className="jobs-link-box premium-link-card mt-4">
                  <div className="jobs-link-title">Generated Password</div>
                  <div className="jobs-link-copy">{generatedPassword}</div>
                  <div className="jobs-link-actions">
                    <button className="dashboard-action-btn white" onClick={handleCopyPassword} type="button">
                      <ClipboardCopy size={16} />
                      <span>Copy Password</span>
                    </button>
                  </div>
                </div>
              ) : null}

              <button className="dashboard-action-btn success mt-4" type="submit">
                <ShieldPlus size={16} />
                <span>Save Recruiter</span>
              </button>
            </form>
          </div>
        ) : (
          <div className="reference-panel">
            <div className="settings-card-header">
              <div className="settings-card-icon tone-green">
                <Phone size={18} />
              </div>
              <div>
                <h5 className="section-title mb-1">Password Support</h5>
                <p className="section-copy mb-0">If you lose access, use the login screen request password action for super admin support.</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {isSuperAdmin ? (
        <div className="reference-table-card">
          <div className="saved-jobs-head">
            <div>
              <h5 className="section-title mb-1">Password Requests</h5>
              <p className="section-copy mb-0">Review recruiter reset requests and generate new passwords when needed.</p>
            </div>
          </div>
          <div className="table-responsive">
            <table className="table reference-table align-middle mb-0">
              <thead>
                <tr>
                  <th>Recruiter</th>
                  <th>Phone</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((request) => (
                  <tr key={request.id}>
                    <td>{request.admin_name || 'Unknown Recruiter'}</td>
                    <td>{request.phone}</td>
                    <td>
                      <span className={`status-pill ${request.status === 'resolved' ? 'status-selected' : 'status-amber'}`}>
                        {request.status}
                      </span>
                    </td>
                    <td>{new Date(request.created_at).toLocaleString()}</td>
                    <td>
                      <div className="jobs-table-actions">
                        <button className="table-icon-action edit" onClick={() => handleResetPassword(request.admin_id)} type="button">
                          <RotateCcw size={15} />
                        </button>
                        <button className="table-icon-action toggle" onClick={() => handleResolveRequest(request.id)} type="button">
                          <ShieldPlus size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {requests.length === 0 ? (
                  <tr>
                    <td className="text-center text-muted py-5" colSpan="5">
                      No password requests yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      <div className="reference-panel">
        <div className="settings-card-header">
          <div className="settings-card-icon tone-purple">
            <LogOut size={18} />
          </div>
          <div>
            <h5 className="section-title mb-1">Logout</h5>
            <p className="section-copy mb-0">End the current authenticated session and return to the recruiter login page.</p>
          </div>
        </div>

        <button className="dashboard-action-btn white mt-4" onClick={handleLogout} type="button">
          <LogOut size={16} />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );
}

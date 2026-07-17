import { Edit, FileText, Mail, MapPin, Briefcase, Award, Upload, CheckCircle, AlertCircle, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { APP_NAME } from '../../config/brand';
import { getSessionProfile, updateAuthenticatedProfile } from '../../services/api';
import { useLoading } from '../../components/LoadingProvider';
import { useToast } from '../../components/ToastProvider';

function completionPercent(profile) {
  const keys = ['name', 'email', 'phone', 'current_role', 'experience', 'skills', 'preferred_location', 'preferred_job_type', 'linkedin_url', 'naukri_url', 'resume_url'];
  const filled = keys.filter((key) => String(profile?.[key] || '').trim()).length;
  return Math.round((filled / keys.length) * 100);
}

export default function UserProfile() {
  const navigate = useNavigate();
  const { runWithLoading } = useLoading();
  const { showSuccessToast } = useToast();
  const [profile, setProfile] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    current_role: '',
    experience: '',
    skills: '',
    preferred_location: '',
    preferred_job_type: '',
    linkedin_url: '',
    naukri_url: '',
    bio: '',
    resume: null
  });

  document.title = `${APP_NAME} Profile`;

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const response = await getSessionProfile();
      const user = response.data?.admin || response.data?.user;
      if (user) {
        setProfile(user);
        setForm({
          name: user.name || '',
          email: user.email || '',
          phone: user.phone || '',
          current_role: user.current_role || '',
          experience: user.experience || '',
          skills: user.skills || '',
          preferred_location: user.preferred_location || '',
          preferred_job_type: user.preferred_job_type || '',
          linkedin_url: user.linkedin_url || '',
          naukri_url: user.naukri_url || '',
          bio: user.bio || '',
          resume: null
        });
      }
    } catch (error) {
      console.error('Failed to load profile:', error);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);

    try {
      if (!form.name?.trim()) {
        throw new Error('Full name is required');
      }
      if (!form.email?.trim()) {
        throw new Error('Email is required');
      }
      if (!form.phone?.trim()) {
        throw new Error('Phone is required');
      }
      if (!form.skills?.trim()) {
        throw new Error('Skills are required');
      }

      const formData = new FormData();
      formData.append('name', form.name);
      formData.append('email', form.email);
      formData.append('phone', form.phone);
      formData.append('current_role', form.current_role);
      formData.append('experience', form.experience);
      formData.append('skills', form.skills);
      formData.append('preferred_location', form.preferred_location);
      formData.append('preferred_job_type', form.preferred_job_type);
      formData.append('linkedin_url', form.linkedin_url);
      formData.append('naukri_url', form.naukri_url);
      formData.append('bio', form.bio);
      if (form.resume) {
        formData.append('resume', form.resume);
      }

      const response = await runWithLoading(
        () => updateAuthenticatedProfile(formData),
        'Updating profile...'
      );

      const updatedUser = response.data?.admin || response.data?.user;
      setProfile(updatedUser);
      setIsEditing(false);
      showSuccessToast('Completed successfully');
    } finally {
      setLoading(false);
    }
  };

  if (!profile) {
    return (
      <div className="dashboard-shell">
        <div className="text-center mt-5">
          <p>Loading profile...</p>
        </div>
      </div>
    );
  }

  const completion = completionPercent(profile);

  return (
    <div className="dashboard-shell">
      <div className="dashboard-heading-row">
        <div>
          <h1 className="dashboard-page-title">Profile</h1>
          <p className="dashboard-page-copy mb-0">Manage your professional profile</p>
        </div>
        {!isEditing && (
          <button
            className="dashboard-action-btn primary"
            onClick={() => setIsEditing(true)}
            type="button"
          >
            <Edit size={16} />
            <span>Edit Profile</span>
          </button>
        )}
      </div>

      <div className="reference-table-card profile-card">
        <div className="profile-card-header">
          <div className="profile-card-title">
            <h3>{profile.name || 'User'}</h3>
            <p>{profile.current_role || 'Add your current role'}</p>
          </div>
          <div className="profile-completion">
            <div className="completion-label">
              <span>Profile Complete</span>
              <span className="completion-percent">{completion}%</span>
            </div>
            <div className="completion-bar">
              <div className="completion-fill" style={{ width: `${completion}%` }} />
            </div>
          </div>
        </div>

        {!isEditing ? (
          <div className="profile-view">
            <div className="profile-section">
              <div className="profile-item">
                <Mail size={18} />
                <div>
                  <strong>Email</strong>
                  <span>{profile.email || 'Not added'}</span>
                </div>
              </div>
              <div className="profile-item">
                <Award size={18} />
                <div>
                  <strong>Phone</strong>
                  <span>{profile.phone || 'Not added'}</span>
                </div>
              </div>
              <div className="profile-item">
                <Briefcase size={18} />
                <div>
                  <strong>Current Role</strong>
                  <span>{profile.current_role || 'Not added'}</span>
                </div>
              </div>
              <div className="profile-item">
                <Award size={18} />
                <div>
                  <strong>Experience</strong>
                  <span>{profile.experience || 'Not added'}</span>
                </div>
              </div>
              <div className="profile-item">
                <Award size={18} />
                <div>
                  <strong>Skills</strong>
                  <span>{profile.skills ? profile.skills.split(',').length : 0} skills</span>
                </div>
              </div>
              <div className="profile-item">
                <MapPin size={18} />
                <div>
                  <strong>Preferred Location</strong>
                  <span>{profile.preferred_location || 'Not added'}</span>
                </div>
              </div>
              <div className="profile-item">
                <Briefcase size={18} />
                <div>
                  <strong>Preferred Job Type</strong>
                  <span>{profile.preferred_job_type || 'Not added'}</span>
                </div>
              </div>
              <div className="profile-item">
                <FileText size={18} />
                <div>
                  <strong>Resume</strong>
                  <span>{profile.resume_url ? 'Uploaded' : 'Not uploaded'}</span>
                </div>
              </div>
            </div>

            <div className="profile-section">
              <h4>External Profiles</h4>
              <div className="profile-item">
                <strong>LinkedIn URL</strong>
                <div>
                  {profile.linkedin_url ? (
                    <a href={profile.linkedin_url} target="_blank" rel="noopener noreferrer">
                      {profile.linkedin_url}
                    </a>
                  ) : (
                    <span>Not added</span>
                  )}
                </div>
              </div>
              <div className="profile-item">
                <strong>Naukri URL</strong>
                <div>
                  {profile.naukri_url ? (
                    <a href={profile.naukri_url} target="_blank" rel="noopener noreferrer">
                      {profile.naukri_url}
                    </a>
                  ) : (
                    <span>Not added</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <form className="profile-form" onSubmit={handleSubmit}>
            <div className="form-section">
              <h4>Basic Information</h4>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="apply-field-label">Full name *</label>
                  <input
                    className="form-control form-input"
                    placeholder="Enter your full name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="apply-field-label">Email *</label>
                  <input
                    className="form-control form-input"
                    type="email"
                    placeholder="Enter your email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="apply-field-label">Phone *</label>
                  <input
                    className="form-control form-input"
                    placeholder="Enter your phone"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="apply-field-label">Bio</label>
                  <input
                    className="form-control form-input"
                    placeholder="About yourself"
                    value={form.bio}
                    onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <div className="form-section">
              <h4>Career Information</h4>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="apply-field-label">Current Role</label>
                  <input
                    className="form-control form-input"
                    placeholder="e.g., Frontend Developer"
                    value={form.current_role}
                    onChange={(e) => setForm({ ...form, current_role: e.target.value })}
                  />
                </div>
                <div className="col-md-6">
                  <label className="apply-field-label">Experience</label>
                  <input
                    className="form-control form-input"
                    placeholder="e.g., 3 years"
                    value={form.experience}
                    onChange={(e) => setForm({ ...form, experience: e.target.value })}
                  />
                </div>
                <div className="col-12">
                  <label className="apply-field-label">Skills *</label>
                  <input
                    className="form-control form-input"
                    placeholder="React, Node.js, SQL... (comma-separated)"
                    value={form.skills}
                    onChange={(e) => setForm({ ...form, skills: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="apply-field-label">Preferred Location</label>
                  <input
                    className="form-control form-input"
                    placeholder="e.g., Hyderabad, Remote"
                    value={form.preferred_location}
                    onChange={(e) => setForm({ ...form, preferred_location: e.target.value })}
                  />
                </div>
                <div className="col-md-6">
                  <label className="apply-field-label">Preferred Job Type</label>
                  <input
                    className="form-control form-input"
                    placeholder="e.g., Full-time, Remote"
                    value={form.preferred_job_type}
                    onChange={(e) => setForm({ ...form, preferred_job_type: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <div className="form-section">
              <h4>External Profiles</h4>
              <div className="row g-3">
                <div className="col-12">
                  <label className="apply-field-label">LinkedIn URL</label>
                  <input
                    className="form-control form-input"
                    type="url"
                    placeholder="https://linkedin.com/in/your-profile"
                    value={form.linkedin_url}
                    onChange={(e) => setForm({ ...form, linkedin_url: e.target.value })}
                  />
                </div>
                <div className="col-12">
                  <label className="apply-field-label">Naukri URL</label>
                  <input
                    className="form-control form-input"
                    type="url"
                    placeholder="https://naukri.com/mnjuser/..."
                    value={form.naukri_url}
                    onChange={(e) => setForm({ ...form, naukri_url: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <div className="form-section">
              <h4>Resume</h4>
              <label className="dashboard-action-btn white justify-content-center w-100">
                <FileText size={16} />
                <span>{form.resume ? form.resume.name : 'Upload Resume'}</span>
                <input
                  hidden
                  accept=".pdf,.doc,.docx"
                  onChange={(e) => setForm({ ...form, resume: e.target.files?.[0] || null })}
                  type="file"
                />
              </label>
            </div>

            <div className="form-actions">
              <button
                className="dashboard-action-btn white"
                onClick={() => {
                  setIsEditing(false);
                  loadProfile();
                }}
                type="button"
              >
                Cancel
              </button>
              <button
                className="dashboard-action-btn primary"
                disabled={loading}
                type="submit"
              >
                <Save size={16} />
                <span>{loading ? 'Saving...' : 'Save Profile'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

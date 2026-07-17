import { Camera, Save, Upload, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';

import { getSessionProfile, updateAuthenticatedProfile } from '../../services/api';
import { getSession, saveSession } from '../../services/authSession';
import { useLoading } from '../../components/LoadingProvider';
import { useToast } from '../../components/ToastProvider';

export default function AdminProfile() {
  const { runWithLoading } = useLoading();
  const { showSuccessToast, showWarningToast } = useToast();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    currentRole: '',
    experience: '',
    skills: '',
    preferredLocation: '',
    preferredJobType: '',
    linkedinUrl: '',
    naukriUrl: '',
    bio: '',
    photoUrl: '',
    resume: null,
    resumeUrl: ''
  });

  useEffect(() => {
    document.title = 'MJOrbit Profile';

    async function loadProfile() {
      const response = await getSessionProfile();
      const admin = response.data.admin;
      setForm({
        name: admin.name || '',
        email: admin.email || '',
        phone: admin.phone || '',
        currentRole: admin.current_role || '',
        experience: admin.experience || '',
        skills: admin.skills || '',
        preferredLocation: admin.preferred_location || '',
        preferredJobType: admin.preferred_job_type || '',
        linkedinUrl: admin.linkedin_url || '',
        naukriUrl: admin.naukri_url || '',
        bio: admin.bio || '',
        photoUrl: admin.photo_url || '',
        resume: null,
        resumeUrl: admin.resume_url || ''
      });
    }

    loadProfile().catch(() => showWarningToast('Unable to complete request'));
  }, [showWarningToast]);

  const handleSave = async (event) => {
    event.preventDefault();

    if (!form.name || !form.email || !form.phone || !form.skills) {
      showWarningToast('Full name, email, phone, and skills are required.');
      return;
    }

    const formData = new FormData();
    formData.append('name', form.name);
    formData.append('email', form.email);
    formData.append('phone', form.phone);
    formData.append('currentRole', form.currentRole);
    formData.append('experience', form.experience);
    formData.append('skills', form.skills);
    formData.append('preferredLocation', form.preferredLocation);
    formData.append('preferredJobType', form.preferredJobType);
    formData.append('linkedinUrl', form.linkedinUrl);
    formData.append('naukriUrl', form.naukriUrl);
    formData.append('bio', form.bio);
    formData.append('photoUrl', form.photoUrl);
    formData.append('resumeUrl', form.resumeUrl);
    if (form.resume) {
      formData.append('resume', form.resume);
    }

    const response = await runWithLoading(() => updateAuthenticatedProfile(formData), 'Updating profile...');
    const session = getSession();
    saveSession({
      token: session?.token || '',
      admin: response.data.admin,
      user: response.data.user || response.data.admin
    });
    showSuccessToast('Completed successfully');
  };

  return (
    <div className="dashboard-shell">
      <div className="dashboard-heading-row">
        <div>
          <h1 className="dashboard-page-title">My Profile</h1>
          <p className="dashboard-page-copy mb-0">
            Keep your signed-in profile complete for job matching, Career Optimizer, and application workflows.
          </p>
        </div>
      </div>

      <form className="reference-panel profile-panel" onSubmit={handleSave}>
        <div className="profile-hero">
          <div className="profile-avatar-wrap">
            {form.photoUrl ? (
              <img alt={form.name || 'User'} className="profile-avatar-image" src={form.photoUrl} />
            ) : (
              <div className="profile-avatar-fallback">
                <UserRound size={54} />
              </div>
            )}
          </div>

          <div className="profile-hero-copy">
            <h5 className="section-title mb-2">Profile Snapshot</h5>
            <p className="section-copy mb-0">Add your role, skills, links, and resume so company job matching and optimizer suggestions are more useful.</p>
          </div>
        </div>

        <div className="row g-4 mt-2">
          {[
            ['Full name', 'name'],
            ['Email', 'email'],
            ['Phone', 'phone'],
            ['Current role', 'currentRole'],
            ['Experience', 'experience'],
            ['Skills', 'skills'],
            ['Preferred location', 'preferredLocation'],
            ['Preferred job type', 'preferredJobType'],
            ['LinkedIn URL', 'linkedinUrl'],
            ['Naukri URL', 'naukriUrl']
          ].map(([label, key]) => (
            <div className="col-md-6" key={key}>
              <label className="reference-label">{label}</label>
              <input className="form-control reference-input" value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} />
            </div>
          ))}

          <div className="col-md-6">
            <label className="reference-label">Profile photo URL</label>
            <div className="input-group input-icon-left">
              <Camera className="input-icon" size={18} />
              <input className="form-control form-input" placeholder="https://example.com/photo.jpg" value={form.photoUrl} onChange={(event) => setForm({ ...form, photoUrl: event.target.value })} />
            </div>
          </div>

          <div className="col-md-6">
            <label className="reference-label">Resume upload</label>
            <label className="dashboard-action-btn white w-100 justify-content-center">
              <Upload size={16} />
              <span>{form.resume ? form.resume.name : form.resumeUrl ? 'Replace uploaded resume' : 'Upload resume'}</span>
              <input hidden accept=".pdf,.doc,.docx" onChange={(event) => setForm({ ...form, resume: event.target.files?.[0] || null })} type="file" />
            </label>
          </div>

          <div className="col-12">
            <label className="reference-label">Bio</label>
            <textarea className="form-control form-textarea" placeholder="Write a short professional bio" value={form.bio} onChange={(event) => setForm({ ...form, bio: event.target.value })} />
          </div>
        </div>

        <div className="premium-form-actions">
          <button className="dashboard-action-btn primary" type="submit">
            <Save size={16} />
            <span>Save Profile</span>
          </button>
        </div>
      </form>
    </div>
  );
}

import {
  ArrowLeft,
  BriefcaseBusiness,
  Download,
  ExternalLink,
  Eye,
  FileBadge2,
  FileText,
  Link2,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  UserRound,
  Wrench,
  X
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import {
  getAdminProfileById,
  getSuperAdminProfileById,
  updateAdminProfileResume,
  updateSuperAdminProfileResume
} from '../../services/api';
import { getCurrentAdmin } from '../../services/authSession';
import { getAssetUrl, getDocumentPreviewUrl } from '../../services/runtime';
import { useLoading } from '../../components/LoadingProvider';

function DetailItem({ icon: Icon, label, value }) {
  return (
    <div className="candidate-detail-item">
      <div className="candidate-detail-icon">
        <Icon size={16} />
      </div>
      <div className="candidate-detail-copy">
        <div className="candidate-detail-label">{label}</div>
        <div className="candidate-detail-value">{value || '-'}</div>
      </div>
    </div>
  );
}

export default function ProfileView() {
  const navigate = useNavigate();
  const { navigateWithLoading, startManualLoading, stopManualLoading } = useLoading();
  const { id } = useParams();
  const isSuperAdmin = getCurrentAdmin()?.role === 'super_admin';
  const backRoute = isSuperAdmin ? '/super-admin/candidates' : '/admin/profiles';
  const [data, setData] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [resumeNotice, setResumeNotice] = useState({ type: '', message: '' });
  const [checkingResume, setCheckingResume] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [resumeFrameLoading, setResumeFrameLoading] = useState(false);
  const resumeInputRef = useRef(null);

  useEffect(() => {
    async function loadProfile() {
      const response = isSuperAdmin ? await getSuperAdminProfileById(id) : await getAdminProfileById(id);
      setData(response.data);
    }

    loadProfile();
  }, [id, isSuperAdmin]);

  useEffect(() => {
    if (!previewOpen && resumeFrameLoading) {
      setResumeFrameLoading(false);
      stopManualLoading();
    }
  }, [previewOpen, resumeFrameLoading, stopManualLoading]);

  const resumeUrl = useMemo(
    () => getAssetUrl(data?.resume_url),
    [data?.resume_url]
  );
  const resumeName = useMemo(() => {
    if (!data?.resume_url) {
      return '';
    }

    return data.resume_url.split('/').pop() || 'resume';
  }, [data?.resume_url]);
  const isDocResume = useMemo(() => /\.(doc|docx)$/i.test(resumeName), [resumeName]);
  const resumePreviewUrl = useMemo(
    () => getDocumentPreviewUrl(data?.resume_url, data?.resume_preview_url),
    [data?.resume_preview_url, data?.resume_url]
  );

  const handlePreviewResume = () => {
    if (!resumeUrl) {
      return;
    }

    verifyAndRunResumeAction(() => {
      setResumeFrameLoading(true);
      startManualLoading('Loading Resume...');
      setPreviewOpen(true);
    });
  };

  const verifyResumeAvailability = async () => {
    if (!resumeUrl) {
      throw new Error('Resume file is unavailable. Please re-upload.');
    }

    const response = await fetch(resumeUrl, {
      method: 'HEAD',
      cache: 'no-store'
    });

    if (!response.ok) {
      throw new Error('Resume file is unavailable. Please re-upload.');
    }
  };

  const verifyAndRunResumeAction = async (callback) => {
    try {
      setCheckingResume(true);
      setResumeNotice({ type: '', message: '' });
      await verifyResumeAvailability();
      await callback();
    } catch (_error) {
      setResumeNotice({
        type: 'error',
        message: 'Resume file is unavailable. Please re-upload.'
      });
    } finally {
      setCheckingResume(false);
    }
  };

  const handleDownloadResume = () => {
    verifyAndRunResumeAction(() => {
      window.open(resumeUrl, '_blank', 'noopener,noreferrer');
    });
  };

  const handleTriggerResumeUpload = () => {
    resumeInputRef.current?.click();
  };

  const handleResumeFileChange = async (event) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    const formData = new FormData();
    formData.append('resume', file);

    try {
      setUploadingResume(true);
      setResumeNotice({ type: '', message: '' });
      const response = isSuperAdmin
        ? await updateSuperAdminProfileResume(id, formData)
        : await updateAdminProfileResume(id, formData);

      setData(response.data?.data || data);
      setResumeNotice({
        type: 'success',
        message: 'Resume updated successfully.'
      });
      setPreviewOpen(false);
      setResumeFrameLoading(false);
    } catch (error) {
      setResumeNotice({
        type: 'error',
        message: error?.response?.data?.error || 'Unable to update resume right now.'
      });
    } finally {
      event.target.value = '';
      setUploadingResume(false);
    }
  };

  if (!data) {
    return (
      <div className="dashboard-shell">
        <div className="reference-panel">Loading profile...</div>
      </div>
    );
  }

  return (
    <div className="dashboard-shell candidate-profile-shell">
      <div className="jobs-page-topbar">
        <button className="back-link-btn" onClick={() => navigateWithLoading(backRoute)} type="button">
          <ArrowLeft size={16} />
          Back to Profiles
        </button>
      </div>

      <section className="candidate-profile-page">
        <div className="candidate-profile-hero">
          <div className="candidate-profile-hero-main">
            <div className="candidate-profile-avatar">
              <UserRound size={28} />
            </div>
            <div className="candidate-profile-hero-copy">
              <p className="candidate-profile-kicker">Candidate Profile</p>
              <h1 className="candidate-profile-name">{data.full_name}</h1>
              <div className="candidate-profile-role-line">
                <span>{data.job_title || 'No selected job title'}</span>
                <span className="candidate-profile-separator">•</span>
                <span>{data.job_role || 'General'}</span>
              </div>
            </div>
          </div>

          <span
            className={`status-pill ${
              data.status === 'Interview Process'
                ? 'status-interview'
                : data.status === 'Shortlisted'
                  ? 'status-shortlisted'
                  : data.status === 'Selected'
                    ? 'status-selected'
                    : 'status-new'
            }`}
          >
            {data.status}
          </span>
        </div>

        <div className="candidate-profile-grid row g-4">
          <div className="col-xl-6">
            <div className="candidate-info-card">
              <div className="candidate-card-heading">
                <h5 className="section-title mb-1">Candidate Details</h5>
                <p className="section-copy mb-0">
                  Contact, background, and work preference details captured during application.
                </p>
              </div>

              <div className="candidate-detail-grid">
                <DetailItem icon={Mail} label="Email" value={data.email} />
                <DetailItem icon={Phone} label="Phone" value={data.phone} />
                <DetailItem icon={MapPin} label="Current Location" value={data.location} />
                <DetailItem icon={BriefcaseBusiness} label="Experience" value={data.experience} />
                <DetailItem icon={Wrench} label="Skills" value={data.skills} />
                <DetailItem icon={ShieldCheck} label="Visa Status" value={data.visa} />
                <DetailItem
                  icon={FileBadge2}
                  label="Work Preference"
                  value={data.work_preference || data.hybrid}
                />
                <DetailItem icon={BriefcaseBusiness} label="Contract Type" value={data.contract_type} />
                <DetailItem icon={Link2} label="LinkedIn URL" value={data.linkedin_url} />
              </div>
            </div>
          </div>

          <div className="col-xl-6">
            <div className="candidate-info-card">
              <div className="candidate-card-heading">
                <h5 className="section-title mb-1">Role Details</h5>
                <p className="section-copy mb-0">
                  Job context, recruiter-facing links, and resume actions for this application.
                </p>
              </div>

              <div className="candidate-detail-grid">
                <DetailItem
                  icon={MapPin}
                  label="Job Location"
                  value={data.job_location || 'Location not specified'}
                />
                <DetailItem icon={BriefcaseBusiness} label="Job Role" value={data.job_role || 'General'} />
                <DetailItem icon={FileText} label="Preferred Role / Job Title" value={data.preferred_role || data.job_title} />
                <DetailItem icon={FileBadge2} label="Application Source" value={data.source || 'Public Job Link'} />
              </div>

              <div className="candidate-action-stack">
                <input
                  accept=".pdf,.doc,.docx"
                  className="d-none"
                  onChange={handleResumeFileChange}
                  ref={resumeInputRef}
                  type="file"
                />

                <a
                  className="candidate-action-link"
                  href={
                    data.linkedin_url?.startsWith('http')
                      ? data.linkedin_url
                      : `https://${data.linkedin_url}`
                  }
                  rel="noreferrer"
                  target="_blank"
                >
                  <ExternalLink size={16} />
                  <span>Open LinkedIn</span>
                </a>

                {resumeUrl ? (
                  <div className="candidate-resume-actions">
                    <button
                      className="candidate-action-link"
                      disabled={checkingResume || uploadingResume}
                      onClick={handlePreviewResume}
                      type="button"
                    >
                      <Eye size={16} />
                      <span>{checkingResume || resumeFrameLoading ? 'Loading Resume...' : 'Preview Resume'}</span>
                    </button>

                    <button
                      className="candidate-action-link"
                      disabled={checkingResume || uploadingResume}
                      onClick={handleDownloadResume}
                      type="button"
                    >
                      <Download size={16} />
                      <span>Download Resume</span>
                    </button>
                    <button
                      className="candidate-action-link"
                      disabled={uploadingResume}
                      onClick={handleTriggerResumeUpload}
                      type="button"
                    >
                      <FileText size={16} />
                      <span>{uploadingResume ? 'Uploading Resume...' : 'Re-upload Resume'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="candidate-empty-note">
                    No resume uploaded.
                    <button
                      className="candidate-action-link mt-3"
                      disabled={uploadingResume}
                      onClick={handleTriggerResumeUpload}
                      type="button"
                    >
                      <FileText size={16} />
                      <span>{uploadingResume ? 'Uploading Resume...' : 'Upload Resume'}</span>
                    </button>
                  </div>
                )}

                {resumeNotice.message ? (
                  <div className={`inline-toast ${resumeNotice.type === 'error' ? 'error' : 'success'}`}>
                    {resumeNotice.message}
                  </div>
                ) : null}

                {data.extra_file ? (
                  <a
                    className="candidate-action-link"
                    href={getAssetUrl(data.extra_file)}
                    rel="noreferrer"
                    target="_blank"
                  >
                    <FileText size={16} />
                    <span>Download Additional Document</span>
                  </a>
                ) : null}
              </div>
            </div>
          </div>

          {data.job_description ? (
            <div className="col-12">
              <div className="candidate-description-card">
                <div className="candidate-card-heading">
                  <h5 className="section-title mb-1">Job Description</h5>
                  <p className="section-copy mb-0">
                    Original role description that was shown to the candidate during application.
                  </p>
                </div>
                <p className="candidate-description-copy mb-0">{data.job_description}</p>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {previewOpen ? (
        <div className="resume-preview-overlay" onClick={() => setPreviewOpen(false)} role="presentation">
          <div className="resume-preview-modal" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true">
            <div className="resume-preview-header">
              <div>
                <h5 className="section-title mb-1">Resume Preview</h5>
                <p className="section-copy mb-0">{resumeName || 'Candidate resume'}</p>
                {resumePreviewUrl ? (
                  <small className="resume-preview-note">Use Ctrl + F to search inside preview.</small>
                ) : null}
              </div>
              <button className="resume-preview-close" onClick={() => setPreviewOpen(false)} type="button">
                <X size={18} />
              </button>
            </div>

            <div className="resume-preview-body">
              {resumeUrl ? (
                resumePreviewUrl ? (
                  <iframe
                    className="resume-preview-frame"
                    onLoad={() => {
                      setResumeFrameLoading(false);
                      stopManualLoading();
                    }}
                    src={resumePreviewUrl}
                    title="Resume Preview"
                  />
                ) : isDocResume ? (
                  <div className="resume-preview-fallback">
                    <FileText size={36} />
                    <h6>{resumeName}</h6>
                    <p className="mb-3">
                      Preview not available for this file type. Please download to view original format.
                    </p>
                    <a className="dashboard-action-btn primary" href={resumeUrl} rel="noreferrer" target="_blank">
                      <Download size={16} />
                      <span>Download Resume</span>
                    </a>
                  </div>
                ) : (
                  <div className="resume-preview-fallback">
                    <FileText size={36} />
                    <h6>{resumeName}</h6>
                    <p className="mb-3">
                      Preview not available for this file type. Please download to view original format.
                    </p>
                    <a className="dashboard-action-btn primary" href={resumeUrl} rel="noreferrer" target="_blank">
                      <Download size={16} />
                      <span>Download Resume</span>
                    </a>
                  </div>
                )
              ) : (
                <div className="resume-preview-fallback">
                  <FileText size={36} />
                  <h6>No resume uploaded</h6>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

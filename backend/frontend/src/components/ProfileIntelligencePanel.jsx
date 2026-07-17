import { ClipboardCopy } from 'lucide-react';
import { useMemo, useState } from 'react';

function parseSkills(value = '') {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function buildSuggestions(profile, selectedJob) {
  const profileSkills = parseSkills(profile?.skills);
  const jobSkills = Array.isArray(selectedJob?.skills)
    ? selectedJob.skills
    : parseSkills(selectedJob?.skills || '');
  const matchedSkills = jobSkills.filter((skill) => profileSkills.map((item) => item.toLowerCase()).includes(skill.toLowerCase()));
  const missingSkills = jobSkills.filter((skill) => !matchedSkills.includes(skill));
  const total = jobSkills.length || 1;
  const matchScore = Math.max(0, Math.min(100, Math.round((matchedSkills.length / total) * 100)));
  const roleName = selectedJob?.job_title || selectedJob?.project_title || selectedJob?.title || 'selected role';

  return {
    matchScore,
    matchedSkills,
    missingSkills,
    linkedin: {
      headline: `${profile?.current_role || 'Candidate'} | ${matchedSkills.slice(0, 4).join(' | ') || 'ATS-ready skills'}`,
      about: `Update your LinkedIn About section for ${roleName} and add stronger evidence for ${missingSkills.slice(0, 4).join(', ') || 'your strongest matching skills'}.`,
      skills: [...matchedSkills, ...missingSkills.slice(0, 3)].join(', ')
    },
    naukri: {
      headline: `${roleName} profile with ${matchedSkills.slice(0, 4).join(', ') || 'relevant skills'}`,
      summary: `Refresh your Naukri summary for ${roleName} and naturally add ${missingSkills.slice(0, 4).join(', ') || 'role keywords'}.`,
      skills: [...matchedSkills, ...missingSkills.slice(0, 4)].join(', ')
    },
    recommendation: missingSkills.length
      ? `Improve ${missingSkills.slice(0, 3).join(', ')} to raise your match for ${roleName}.`
      : `Your profile already covers the key visible skills for ${roleName}.`
  };
}

const TABS = [
  ['linkedin', 'LinkedIn'],
  ['naukri', 'Naukri'],
  ['match', 'Resume Match'],
  ['suggestions', 'Suggestions']
];

export default function ProfileIntelligencePanel({ profile, selectedJob = null, onRunOptimizer = null }) {
  const [activeTab, setActiveTab] = useState('linkedin');
  const data = useMemo(() => buildSuggestions(profile, selectedJob), [profile, selectedJob]);

  const handleCopy = async (value) => {
    if (!value) {
      return;
    }
    await navigator.clipboard.writeText(value);
  };

  return (
    <div className="reference-table-card profile-intelligence-panel">
      <div className="saved-jobs-head mb-3">
        <div>
          <h5 className="section-title mb-1">Profile Intelligence</h5>
          <p className="section-copy mb-0">LinkedIn, Naukri, and job-match guidance for the signed-in user.</p>
        </div>
        {selectedJob && onRunOptimizer ? <button className="dashboard-action-btn white" onClick={onRunOptimizer} type="button">Run Career Optimizer</button> : null}
      </div>

      <div className="optimizer-tab-row mb-3">
        {TABS.map(([key, label]) => (
          <button className={`optimizer-tab-btn ${activeTab === key ? 'active' : ''}`} key={key} onClick={() => setActiveTab(key)} type="button">
            {label}
          </button>
        ))}
      </div>

      <div className="profile-intelligence-top">
        <div><strong>{profile?.name || 'User'}</strong><span>{profile?.email || 'No email'}</span></div>
        <div><strong>{profile?.current_role || 'Role not added'}</strong><span>{profile?.preferred_location || 'Preferred location not added'}</span></div>
      </div>

      {activeTab === 'linkedin' ? (
        <div className="optimizer-copy-stack">
          <div className="profile-intelligence-block">
            <strong>LinkedIn Headline</strong>
            <p>{data.linkedin.headline}</p>
            <button className="dashboard-action-btn white" onClick={() => handleCopy(data.linkedin.headline)} type="button"><ClipboardCopy size={16} /><span>Copy</span></button>
          </div>
          <div className="profile-intelligence-block">
            <strong>LinkedIn About</strong>
            <p>{data.linkedin.about}</p>
            <button className="dashboard-action-btn white" onClick={() => handleCopy(data.linkedin.about)} type="button"><ClipboardCopy size={16} /><span>Copy</span></button>
          </div>
          <div className="profile-intelligence-block">
            <strong>LinkedIn Skills</strong>
            <p>{data.linkedin.skills || 'Add skills to your profile first.'}</p>
            <button className="dashboard-action-btn white" onClick={() => handleCopy(data.linkedin.skills)} type="button"><ClipboardCopy size={16} /><span>Copy</span></button>
          </div>
        </div>
      ) : null}

      {activeTab === 'naukri' ? (
        <div className="optimizer-copy-stack">
          <div className="profile-intelligence-block">
            <strong>Naukri Resume Headline</strong>
            <p>{data.naukri.headline}</p>
            <button className="dashboard-action-btn white" onClick={() => handleCopy(data.naukri.headline)} type="button"><ClipboardCopy size={16} /><span>Copy</span></button>
          </div>
          <div className="profile-intelligence-block">
            <strong>Naukri Summary</strong>
            <p>{data.naukri.summary}</p>
            <button className="dashboard-action-btn white" onClick={() => handleCopy(data.naukri.summary)} type="button"><ClipboardCopy size={16} /><span>Copy</span></button>
          </div>
          <div className="profile-intelligence-block">
            <strong>Naukri Skills</strong>
            <p>{data.naukri.skills || 'Add skills to your profile first.'}</p>
            <button className="dashboard-action-btn white" onClick={() => handleCopy(data.naukri.skills)} type="button"><ClipboardCopy size={16} /><span>Copy</span></button>
          </div>
        </div>
      ) : null}

      {activeTab === 'match' ? (
        <div className="optimizer-copy-stack">
          <div className="profile-intelligence-score">{data.matchScore}%</div>
          <div className="profile-intelligence-block">
            <strong>Matched Skills</strong>
            <div className="optimizer-chip-wrap">
              {data.matchedSkills.length ? data.matchedSkills.map((skill) => <span className="job-role-chip" key={skill}>{skill}</span>) : <span className="text-muted">No matched skills yet.</span>}
            </div>
          </div>
          <div className="profile-intelligence-block">
            <strong>Missing Skills</strong>
            <div className="optimizer-chip-wrap">
              {data.missingSkills.length ? data.missingSkills.map((skill) => <span className="job-role-chip danger" key={skill}>{skill}</span>) : <span className="text-muted">No visible missing skills.</span>}
            </div>
          </div>
        </div>
      ) : null}

      {activeTab === 'suggestions' ? (
        <div className="optimizer-copy-stack">
          <div className="profile-intelligence-block">
            <strong>Resume Match Summary</strong>
            <p>{data.recommendation}</p>
          </div>
          <div className="profile-intelligence-block">
            <strong>Suggested Updates</strong>
            <p>Refresh your summary, add measurable results, and align your resume bullets with the selected job title and missing skills.</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

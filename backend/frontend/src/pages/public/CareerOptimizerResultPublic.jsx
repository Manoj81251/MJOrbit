import { ClipboardCopy, Download, RefreshCcw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import PublicHero from '../../components/PublicHero';
import PublicLayout from '../../components/PublicLayout';
import { useLoading } from '../../components/LoadingProvider';
import {
  downloadProfileOptimizerReportPdf,
  downloadProfileOptimizerResume,
  getProfileOptimizerRun
} from '../../services/api';

const RESULT_TABS = [
  ['resume-preview', 'Resume Preview'],
  ['optimized-resume', 'Optimized Resume'],
  ['jd-preview', 'JD Preview'],
  ['match-analysis', 'Match Analysis'],
  ['linkedin-update', 'LinkedIn Update'],
  ['naukri-update', 'Naukri Update'],
  ['suggestions', 'Suggestions']
];

function CopyButton({ label, onCopy, value }) {
  return (
    <button className="public-card-button secondary" onClick={() => onCopy(value)} type="button">
      <ClipboardCopy size={16} />
      <span>{label}</span>
    </button>
  );
}

export default function CareerOptimizerResultPublic() {
  const { id } = useParams();
  const { runWithLoading } = useLoading();
  const [result, setResult] = useState(null);
  const [activeTab, setActiveTab] = useState('match-analysis');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    document.title = 'MJOrbit | Career Optimizer Results';
    getProfileOptimizerRun(id).then((response) => setResult(response.data || null)).catch(() => setResult(null));
  }, [id]);

  const report = result?.report;

  const linkedinCopyAll = useMemo(() => report ? [
    report.linkedinCopy.headline,
    report.linkedinCopy.about,
    report.linkedinCopy.skills,
    report.linkedinCopy.experience_bullet_points
  ].join('\n\n') : '', [report]);

  const naukriCopyAll = useMemo(() => report ? [
    report.naukriCopy.resume_headline,
    report.naukriCopy.profile_summary,
    report.naukriCopy.key_skills
  ].join('\n\n') : '', [report]);

  const handleCopy = async (value) => {
    if (!value) {
      return;
    }

    await navigator.clipboard.writeText(value);
    setNotice('Copied successfully.');
  };

  if (!report) {
    return (
      <PublicLayout>
        <PublicHero compact eyebrow="Career Optimizer" subtitle="Loading optimizer results from the existing API." title="Your match analysis is being prepared." />
        <section className="public-section-block">
          <div className="public-empty-card">Loading optimizer result...</div>
        </section>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <PublicHero
        compact
        eyebrow="Career Optimizer"
        subtitle="Review ATS score, optimized resume output, LinkedIn updates, Naukri updates, and downloadable files."
        title="Optimize your resume for better job matches."
      />

      <section className="public-section-block">
        <div className="public-results-summary-grid">
          <div className="public-score-card">
            <span>ATS Match Score</span>
            <strong>{report.atsScore}%</strong>
            <p>{report.selectionStatus}</p>
          </div>
          <div className="public-summary-card">
            <div><strong>Skills Match</strong><span>{report.matchedSkills.length}</span></div>
            <div><strong>Missing Skills</strong><span>{report.missingSkills.length}</span></div>
            <div><strong>Keyword Coverage</strong><span>{report.keywordCoverage.coverage}%</span></div>
            <div><strong>Experience Match</strong><span>{report.experienceMatch.label}</span></div>
          </div>
        </div>

        <div className="public-panel-actions">
          <button className="public-card-button secondary" onClick={() => runWithLoading(() => downloadProfileOptimizerResume(id), 'Downloading document...')} type="button">
            <Download size={16} />
            <span>Download Optimized Resume DOCX</span>
          </button>
          <button className="public-card-button secondary" onClick={() => runWithLoading(() => downloadProfileOptimizerReportPdf(id), 'Downloading document...')} type="button">
            <Download size={16} />
            <span>Download Match Report PDF</span>
          </button>
          <Link className="public-card-button secondary" to="/career-optimizer">
            <RefreshCcw size={16} />
            <span>Re-run Optimizer</span>
          </Link>
        </div>

        {notice ? <div className="public-inline-notice">{notice}</div> : null}

        <div className="public-tab-row">
          {RESULT_TABS.map(([key, label]) => (
            <button className={`public-tab-button ${activeTab === key ? 'active' : ''}`} key={key} onClick={() => setActiveTab(key)} type="button">
              {label}
            </button>
          ))}
        </div>

        <div className="public-glass-panel">
          {activeTab === 'resume-preview' ? <pre className="public-pre">{result.resume_text}</pre> : null}
          {activeTab === 'optimized-resume' ? (
            <div className="public-results-stack">
              <CopyButton label="Copy Optimized Resume Text" onCopy={handleCopy} value={report.optimizedResumeText} />
              <pre className="public-pre">{report.optimizedResumeText}</pre>
            </div>
          ) : null}
          {activeTab === 'jd-preview' ? <pre className="public-pre">{result.jd_text}</pre> : null}
          {activeTab === 'match-analysis' ? (
            <div className="public-result-grid">
              <div className="public-mini-card"><strong>Selection Status</strong><p>{report.selectionStatus}</p></div>
              <div className="public-mini-card"><strong>Matched Skills</strong><p>{report.matchedSkills.join(', ') || 'None'}</p></div>
              <div className="public-mini-card"><strong>Missing Skills</strong><p>{report.missingSkills.join(', ') || 'None'}</p></div>
              <div className="public-mini-card"><strong>Final Recommendation</strong><p>{report.finalRecommendation}</p></div>
            </div>
          ) : null}
          {activeTab === 'linkedin-update' ? (
            <div className="public-results-stack">
              <div className="public-panel-actions">
                <CopyButton label="Copy LinkedIn Headline" onCopy={handleCopy} value={report.linkedinCopy.headline} />
                <CopyButton label="Copy LinkedIn About" onCopy={handleCopy} value={report.linkedinCopy.about} />
                <CopyButton label="Copy LinkedIn Skills" onCopy={handleCopy} value={report.linkedinCopy.skills} />
                <CopyButton label="Copy All LinkedIn" onCopy={handleCopy} value={linkedinCopyAll} />
              </div>
              <div className="public-result-grid">
                <div className="public-mini-card"><strong>Headline</strong><p>{report.linkedinCopy.headline}</p></div>
                <div className="public-mini-card"><strong>About</strong><p>{report.linkedinCopy.about}</p></div>
                <div className="public-mini-card"><strong>Skills</strong><p>{report.linkedinCopy.skills}</p></div>
                <div className="public-mini-card"><strong>Experience Bullets</strong><p>{report.linkedinCopy.experience_bullet_points}</p></div>
              </div>
            </div>
          ) : null}
          {activeTab === 'naukri-update' ? (
            <div className="public-results-stack">
              <div className="public-panel-actions">
                <CopyButton label="Copy Naukri Resume Headline" onCopy={handleCopy} value={report.naukriCopy.resume_headline} />
                <CopyButton label="Copy Naukri Summary" onCopy={handleCopy} value={report.naukriCopy.profile_summary} />
                <CopyButton label="Copy Naukri Skills" onCopy={handleCopy} value={report.naukriCopy.key_skills} />
                <CopyButton label="Copy All Naukri" onCopy={handleCopy} value={naukriCopyAll} />
              </div>
              <div className="public-result-grid">
                <div className="public-mini-card"><strong>Resume Headline</strong><p>{report.naukriCopy.resume_headline}</p></div>
                <div className="public-mini-card"><strong>Profile Summary</strong><p>{report.naukriCopy.profile_summary}</p></div>
                <div className="public-mini-card"><strong>Key Skills</strong><p>{report.naukriCopy.key_skills}</p></div>
                <div className="public-mini-card"><strong>Preferred Role</strong><p>{report.naukriCopy.preferred_role}</p></div>
              </div>
            </div>
          ) : null}
          {activeTab === 'suggestions' ? (
            <div className="public-result-grid">
              {(report.improvementPlan || []).map((item) => (
                <div className="public-mini-card" key={item.title}>
                  <strong>{item.title}</strong>
                  <p>{item.detail}</p>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </section>
    </PublicLayout>
  );
}

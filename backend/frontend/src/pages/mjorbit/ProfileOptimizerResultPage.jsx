import { ClipboardCopy, Download, RefreshCcw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import CompactPageHeader from '../../components/CompactPageHeader';
import { useLoading } from '../../components/LoadingProvider';
import { useToast } from '../../components/ToastProvider';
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
  ['improvement-plan', 'Improvement Plan']
];

function CopyButton({ label, value, onCopy }) {
  return (
    <button className="dashboard-action-btn white" onClick={() => onCopy(value)} type="button">
      <ClipboardCopy size={16} />
      <span>{label}</span>
    </button>
  );
}

export default function ProfileOptimizerResultPage() {
  const { id } = useParams();
  const [result, setResult] = useState(null);
  const [activeTab, setActiveTab] = useState('match-analysis');
  const [notice, setNotice] = useState('');
  const { runWithLoading } = useLoading();
  const { showErrorToast, showSuccessToast } = useToast();

  useEffect(() => {
    document.title = 'MJOrbit Career Optimizer Results';
    getProfileOptimizerRun(id)
      .then((response) => setResult(response.data))
      .catch(() => setResult(null));
  }, [id]);

  const report = result?.report;
  const linkedinCopyAll = useMemo(() => report ? [
    `LinkedIn Headline: ${report.linkedinCopy.headline}`,
    `About Section: ${report.linkedinCopy.about}`,
    `Skills Section: ${report.linkedinCopy.skills}`,
    `Experience Bullet Points: ${report.linkedinCopy.experience_bullet_points}`,
    `Featured Project: ${report.linkedinCopy.featured_project}`,
    `Open To Work Titles: ${report.linkedinCopy.open_to_work_titles}`
  ].join('\n') : '', [report]);
  const naukriCopyAll = useMemo(() => report ? [
    `Resume Headline: ${report.naukriCopy.resume_headline}`,
    `Profile Summary: ${report.naukriCopy.profile_summary}`,
    `Key Skills: ${report.naukriCopy.key_skills}`,
    `Employment Summary: ${report.naukriCopy.employment_summary}`,
    `Project Summary: ${report.naukriCopy.project_summary}`,
    `Preferred Role: ${report.naukriCopy.preferred_role}`,
    `Notice Period: ${report.naukriCopy.notice_period}`,
    `Preferred Location: ${report.naukriCopy.preferred_location}`
  ].join('\n') : '', [report]);

  const handleCopy = async (value) => {
    if (!value) {
      return;
    }
    await navigator.clipboard.writeText(value);
    setNotice('Copied successfully.');
    showSuccessToast('Copied successfully.');
  };

  const handleDownloadResume = async () => {
    try {
      await runWithLoading(() => downloadProfileOptimizerResume(id), 'Downloading document...');
    } catch (_error) {
      showErrorToast('Unable to complete request');
    }
  };

  const handleDownloadReport = async () => {
    try {
      await runWithLoading(() => downloadProfileOptimizerReportPdf(id), 'Generating report...');
    } catch (_error) {
      showErrorToast('Unable to complete request');
    }
  };

  if (!result || !report) {
    return <div className="reference-table-card">Optimizer result not found.</div>;
  }

  const renderActiveTab = () => {
    switch (activeTab) {
      case 'resume-preview':
        return <pre className="optimizer-content-pre mb-0">{result.resume_text}</pre>;
      case 'optimized-resume':
        return (
          <div className="optimizer-copy-stack">
            <div className="optimizer-action-row">
              <CopyButton label="Copy Optimized Resume Text" onCopy={handleCopy} value={report.optimizedResumeText} />
              <button className="dashboard-action-btn white" onClick={handleDownloadResume} type="button">
                <Download size={16} />
                <span>Download Optimized Resume</span>
              </button>
            </div>
            <pre className="optimizer-content-pre mb-0">{report.optimizedResumeText}</pre>
          </div>
        );
      case 'jd-preview':
        return <pre className="optimizer-content-pre mb-0">{result.jd_text}</pre>;
      case 'linkedin-update':
        return (
          <div className="optimizer-copy-stack">
            <div className="optimizer-action-row">
              <CopyButton label="Copy LinkedIn Headline" onCopy={handleCopy} value={report.linkedinCopy.headline} />
              <CopyButton label="Copy LinkedIn About" onCopy={handleCopy} value={report.linkedinCopy.about} />
              <CopyButton label="Copy LinkedIn Skills" onCopy={handleCopy} value={report.linkedinCopy.skills} />
              <CopyButton label="Copy All LinkedIn Updates" onCopy={handleCopy} value={linkedinCopyAll} />
            </div>
            <div className="optimizer-detail-grid">
              <div className="reference-table-card">
                <h5 className="section-title">LinkedIn Headline</h5>
                <p className="mb-0">{report.linkedinCopy.headline}</p>
              </div>
              <div className="reference-table-card">
                <h5 className="section-title">Open To Work Titles</h5>
                <p className="mb-0">{report.linkedinCopy.open_to_work_titles}</p>
              </div>
              <div className="reference-table-card optimizer-full-span">
                <h5 className="section-title">About Section</h5>
                <p className="mb-0">{report.linkedinCopy.about}</p>
              </div>
              <div className="reference-table-card">
                <h5 className="section-title">Skills Section</h5>
                <p className="mb-0">{report.linkedinCopy.skills}</p>
              </div>
              <div className="reference-table-card">
                <h5 className="section-title">Experience Bullet Points</h5>
                <p className="mb-0">{report.linkedinCopy.experience_bullet_points}</p>
              </div>
              <div className="reference-table-card optimizer-full-span">
                <h5 className="section-title">Featured Project</h5>
                <p className="mb-0">{report.linkedinCopy.featured_project}</p>
              </div>
            </div>
          </div>
        );
      case 'naukri-update':
        return (
          <div className="optimizer-copy-stack">
            <div className="optimizer-action-row">
              <CopyButton label="Copy Naukri Resume Headline" onCopy={handleCopy} value={report.naukriCopy.resume_headline} />
              <CopyButton label="Copy Naukri Summary" onCopy={handleCopy} value={report.naukriCopy.profile_summary} />
              <CopyButton label="Copy Naukri Skills" onCopy={handleCopy} value={report.naukriCopy.key_skills} />
              <CopyButton label="Copy All Naukri Updates" onCopy={handleCopy} value={naukriCopyAll} />
            </div>
            <div className="optimizer-detail-grid">
              {[
                ['Resume Headline', report.naukriCopy.resume_headline],
                ['Profile Summary', report.naukriCopy.profile_summary],
                ['Key Skills', report.naukriCopy.key_skills],
                ['Employment Summary', report.naukriCopy.employment_summary],
                ['Project Summary', report.naukriCopy.project_summary],
                ['Preferred Role', report.naukriCopy.preferred_role],
                ['Notice Period', report.naukriCopy.notice_period],
                ['Preferred Location', report.naukriCopy.preferred_location]
              ].map(([title, value]) => (
                <div className="reference-table-card" key={title}>
                  <h5 className="section-title">{title}</h5>
                  <p className="mb-0">{value}</p>
                </div>
              ))}
            </div>
          </div>
        );
      case 'improvement-plan':
        return (
          <div className="optimizer-plan-list">
            {report.improvementPlan.map((item, index) => (
              <div className="reference-table-card" key={item.title}>
                <div className="optimizer-plan-index">0{index + 1}</div>
                <h5 className="section-title mb-2">{item.title}</h5>
                <p className="mb-0">{item.detail}</p>
              </div>
            ))}
          </div>
        );
      case 'match-analysis':
      default:
        return (
          <div className="optimizer-analysis-grid">
            <div className="reference-table-card">
              <h5 className="section-title">JD vs Resume Match</h5>
              <p className="mb-0">{report.finalRecommendation}</p>
            </div>
            <div className="reference-table-card">
              <h5 className="section-title">Matched Skills</h5>
              <div className="optimizer-chip-wrap">
                {report.matchedSkills.map((skill) => <span className="job-role-chip" key={skill}>{skill}</span>)}
              </div>
            </div>
            <div className="reference-table-card">
              <h5 className="section-title">Missing Skills</h5>
              <div className="optimizer-chip-wrap">
                {report.missingSkills.map((skill) => <span className="job-role-chip danger" key={skill}>{skill}</span>)}
              </div>
            </div>
            <div className="reference-table-card">
              <h5 className="section-title">Keyword Coverage</h5>
              <p className="mb-0">{report.keywordCoverage.found}/{report.keywordCoverage.total} keywords matched ({report.keywordCoverage.coverage}%).</p>
            </div>
            <div className="reference-table-card">
              <h5 className="section-title">Experience Match</h5>
              <p className="mb-0">{report.experienceMatch.label}</p>
            </div>
            <div className="reference-table-card">
              <h5 className="section-title">Responsibility Coverage</h5>
              <p className="mb-0">{report.responsibilityCoverage.matched}/{report.responsibilityCoverage.total} responsibilities aligned ({report.responsibilityCoverage.coverage}%).</p>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="dashboard-shell optimizer-results-shell">
      <CompactPageHeader
        kicker="Career Optimizer"
        title="Analysis Result"
        subtitle="Review ATS score, copy-ready profile updates, and optimized resume output."
        actions={(
          <>
            <button className="dashboard-action-btn white" onClick={handleDownloadReport} type="button">
              <Download size={16} />
              <span>Download Match Report PDF</span>
            </button>
            <button className="dashboard-action-btn white" onClick={handleDownloadResume} type="button">
              <Download size={16} />
              <span>Download Optimized Resume</span>
            </button>
            <Link className="dashboard-action-btn white" to="/profile-optimizer">
              <RefreshCcw size={16} />
              <span>Run Again</span>
            </Link>
          </>
        )}
      />

      {notice ? <div className="inline-toast success">{notice}</div> : null}

      <div className="optimizer-results-top">
        <div className="reference-table-card optimizer-score-card">
          <span className="optimizer-score-label">ATS Match Score</span>
          <div className="optimizer-score-value">{report.atsScore}%</div>
          <p className="section-copy mb-0">{report.selectionStatus}</p>
        </div>
        <div className="reference-table-card optimizer-summary-card">
          <div className="optimizer-summary-grid">
            <div><strong>Role Match</strong><span>{report.roleMatch}</span></div>
            <div><strong>Matched Skills</strong><span>{report.matchedSkills.length}</span></div>
            <div><strong>Missing Skills</strong><span>{report.missingSkills.length}</span></div>
            <div><strong>Keyword Coverage</strong><span>{report.keywordCoverage.coverage}%</span></div>
          </div>
        </div>
      </div>

      <div className="optimizer-tab-row">
        {RESULT_TABS.map(([key, label]) => (
          <button className={`optimizer-tab-btn ${activeTab === key ? 'active' : ''}`} key={key} onClick={() => setActiveTab(key)} type="button">
            {label}
          </button>
        ))}
      </div>

      <div className="reference-table-card optimizer-tab-panel">
        {renderActiveTab()}
      </div>
    </div>
  );
}

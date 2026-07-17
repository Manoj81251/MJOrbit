import { Sparkles, Upload, Target, Layers3 } from 'lucide-react';

const STEP_ITEMS = [
  { key: 'resume', label: 'Resume Upload', icon: Upload, copy: 'Upload or paste your resume.' },
  { key: 'jd', label: 'Job Description', icon: Target, copy: 'Paste the target job description.' },
  { key: 'profiles', label: 'Profile Inputs', icon: Layers3, copy: 'Paste LinkedIn and Naukri details.' },
  { key: 'results', label: 'Results', icon: Sparkles, copy: 'Review ATS score and optimized resume output.' }
];

export default function OptimizerPanel() {
  return (
    <div className="optimizer-step-grid public-optimizer-steps">
      {STEP_ITEMS.map((item, index) => {
        const Icon = item.icon;
        return (
          <div className="optimizer-step-card" key={item.key}>
            <div className="optimizer-step-index">0{index + 1}</div>
            <div className="optimizer-step-icon"><Icon size={18} /></div>
            <div>
              <div className="optimizer-step-label">{item.label}</div>
              <p className="optimizer-step-copy mb-0">{item.copy}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}


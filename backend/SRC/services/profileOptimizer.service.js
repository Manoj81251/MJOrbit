const optimizerSkillCatalog = [
  'manual testing', 'automation testing', 'qa automation', 'quality assurance', 'test automation',
  'selenium', 'playwright', 'cypress', 'tosca', 'postman', 'rest assured', 'soapui', 'api testing',
  'regression testing', 'smoke testing', 'sanity testing', 'functional testing', 'uat',
  'jira', 'agile', 'scrum', 'sql', 'mysql', 'postgresql', 'oracle', 'pl/sql',
  'jenkins', 'ci/cd', 'git', 'github actions', 'gitlab ci', 'azure devops',
  'java', 'javascript', 'typescript', 'python', 'node.js', 'react', 'spring boot',
  'aws', 'azure', 'docker', 'kubernetes', 'linux', 'test cases', 'test scenarios',
  'bug tracking', 'bdd', 'tdd', 'mobile testing', 'web testing', 'performance testing'
];

const optimizerRolePatterns = [
  'qa automation engineer', 'automation test engineer', 'tosca automation tester', 'qa engineer',
  'software test engineer', 'quality analyst', 'manual tester', 'sdet',
  'frontend developer', 'react developer', 'java developer', 'full stack developer',
  'backend developer', 'python developer', 'data analyst', 'business analyst'
];

const optimizerStopWords = new Set([
  'about', 'after', 'against', 'also', 'among', 'and', 'are', 'around', 'been', 'before',
  'being', 'both', 'candidate', 'company', 'deliver', 'details', 'each', 'ensure', 'from',
  'have', 'into', 'its', 'job', 'knowledge', 'must', 'need', 'needs', 'our', 'role',
  'should', 'strong', 'such', 'team', 'that', 'their', 'them', 'they', 'this', 'those',
  'through', 'using', 'with', 'within', 'will', 'your'
]);

const optimizerPartialRules = [
  {
    jdSkill: 'automation testing',
    evidence: ['selenium', 'playwright', 'cypress', 'tosca', 'framework'],
    note: 'Automation testing is mentioned, but framework depth is still light.'
  },
  {
    jdSkill: 'api testing',
    evidence: ['postman', 'rest assured', 'soapui', 'api'],
    note: 'API testing context appears partial. Add tools, validations, or response-check examples.'
  },
  {
    jdSkill: 'sql',
    evidence: ['query', 'queries', 'mysql', 'postgresql', 'oracle', 'joins'],
    note: 'SQL is visible, but stronger query-writing or data-validation examples will help.'
  },
  {
    jdSkill: 'ci/cd',
    evidence: ['jenkins', 'pipeline', 'github actions', 'gitlab ci', 'azure devops'],
    note: 'CI/CD exposure is partial. Mention the exact pipeline or deployment flow you supported.'
  },
  {
    jdSkill: 'agile',
    evidence: ['scrum', 'sprint', 'standup', 'jira'],
    note: 'Agile delivery is implied, but explicit sprint ownership can be stronger.'
  }
];

function normalizeText(value = '') {
  return String(value || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeText(value = '') {
  return normalizeText(value)
    .split(/[^a-z0-9+#./-]+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 2);
}

function uniqueTokens(value = '') {
  return [...new Set(tokenizeText(value))];
}

function parseDelimitedList(value = '') {
  if (Array.isArray(value)) {
    return value.map((item) => String(item || '').trim()).filter(Boolean);
  }

  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function toSentenceCase(value = '') {
  const text = String(value || '').trim();
  if (!text) {
    return '';
  }

  return text.charAt(0).toUpperCase() + text.slice(1);
}

function previewSnippet(value = '', maxLength = 160) {
  const text = String(value || '').trim();
  if (!text) {
    return '';
  }

  return text.length > maxLength ? `${text.slice(0, maxLength - 3)}...` : text;
}

function extractSkills(text = '') {
  const source = normalizeText(text);
  return optimizerSkillCatalog.filter((skill) => source.includes(skill));
}

function extractKeywords(text = '') {
  return [...new Set(
    uniqueTokens(text)
      .filter((token) => !optimizerStopWords.has(token))
      .slice(0, 40)
  )];
}

function extractRole(text = '') {
  const source = normalizeText(text);
  return optimizerRolePatterns.find((pattern) => source.includes(pattern)) || '';
}

function extractYears(text = '') {
  const match = String(text || '').match(/(\d+)\+?\s*(?:years|yrs)/i);
  return match ? Number.parseInt(match[1], 10) : 0;
}

function computeExperienceStatus(requiredYears, resumeYears) {
  if (!requiredYears) {
    return { label: 'Experience requirement not clearly specified in JD', score: 72 };
  }
  if (!resumeYears) {
    return { label: `JD expects ${requiredYears}+ years, but resume proof is unclear`, score: 35 };
  }
  if (resumeYears >= requiredYears) {
    return { label: `${resumeYears}+ years aligned against ${requiredYears}+ required`, score: 96 };
  }

  const ratio = Math.max(0.3, resumeYears / requiredYears);
  return {
    label: `${resumeYears}+ years shown against ${requiredYears}+ required`,
    score: Math.round(40 + (ratio * 42))
  };
}

function computeResponsibilityCoverage(jdText = '', resumeText = '') {
  const jdLines = String(jdText || '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 30)
    .slice(0, 8);
  const resumeSource = normalizeText(resumeText);
  const matched = jdLines.filter((line) => {
    const tokens = uniqueTokens(line).slice(0, 6);
    return tokens.length && tokens.some((token) => resumeSource.includes(token));
  });

  return {
    total: jdLines.length || 1,
    matched: matched.length,
    coverage: jdLines.length ? Math.round((matched.length / jdLines.length) * 100) : 0
  };
}

function computePartialMatches(jdSkills, resumeText, matchedSkills, missingSkills) {
  const source = normalizeText(resumeText);
  return optimizerPartialRules
    .filter((rule) => jdSkills.includes(rule.jdSkill) && !matchedSkills.includes(rule.jdSkill) && missingSkills.includes(rule.jdSkill))
    .filter((rule) => rule.evidence.some((keyword) => source.includes(keyword)))
    .map((rule) => rule.note);
}

function buildLinkedinModel(report) {
  const skillHeadline = report.matchedSkills.slice(0, 5).join(' | ') || 'ATS-ready skills';
  return {
    headline: `${report.roleMatch || 'Target Role'} | ${skillHeadline}`,
    about: `Position yourself as a ${report.roleMatch || 'candidate'} with ${report.resumeYears ? `${report.resumeYears}+ years of experience` : 'relevant experience'} and highlight the strongest JD-aligned tools, outcomes, and delivery ownership.`,
    skills: report.matchedSkills.slice(0, 10),
    experienceBulletPoints: 'Rewrite each experience entry into impact bullets with tools used, scope owned, and measurable outcomes.',
    featuredProject: 'Pin the most relevant project, framework, dashboard, or delivery story first.',
    openToWorkTitles: [report.roleMatch || 'Target Role', 'QA Engineer', 'Automation Engineer', 'Test Analyst']
  };
}

function buildNaukriModel(report) {
  return {
    resumeHeadline: `${report.roleMatch || 'Target Role'} with ${report.matchedSkills.slice(0, 4).join(', ') || 'relevant skills'}`,
    profileSummary: `Create a recruiter-friendly summary for the ${report.roleMatch || 'target role'} and add strong evidence for ${report.matchedSkills.slice(0, 6).join(', ') || 'your core skills'}.`,
    keySkills: [...report.matchedSkills, ...report.missingSkills.slice(0, 3)].slice(0, 12),
    employmentSummary: 'Add ownership, tools used, project scope, and measurable impact for each role.',
    projectSummary: 'Highlight the most JD-relevant project with tools, scale, and results.',
    preferredRole: report.roleMatch || 'Target Role',
    noticePeriod: 'Keep your real notice period updated.',
    preferredLocation: 'Remote / preferred city based on recruiter preference'
  };
}

function createOptimizedResumeText({ resumeText = '', report }) {
  const sections = [];
  const summary = [
    `Target Role: ${report.roleMatch || 'Target Role'}`,
    `ATS Match Goal: ${report.overallMatch}%`,
    report.matchedSkills.length ? `Priority Skills: ${report.matchedSkills.slice(0, 10).join(', ')}` : '',
    report.missingSkills.length ? `Add genuine evidence for: ${report.missingSkills.slice(0, 6).join(', ')}` : ''
  ].filter(Boolean).join('\n');

  sections.push('PROFESSIONAL SUMMARY');
  sections.push(summary);
  sections.push('');

  if (report.matchedSkills.length || report.missingSkills.length) {
    sections.push('KEY SKILLS');
    sections.push([...report.matchedSkills, ...report.missingSkills.slice(0, 4)].join(', '));
    sections.push('');
  }

  sections.push('EXPERIENCE AND PROJECT IMPROVEMENT NOTES');
  report.improvementPlan.forEach((step, index) => {
    sections.push(`${index + 1}. ${step.title}: ${step.detail}`);
  });
  sections.push('');

  sections.push('LINKEDIN READY HEADLINE');
  sections.push(report.linkedinModel.headline);
  sections.push('');

  sections.push('NAUKRI READY HEADLINE');
  sections.push(report.naukriModel.resumeHeadline);
  sections.push('');

  sections.push('ORIGINAL RESUME CONTENT');
  sections.push(resumeText.trim() || 'Original resume text was not available.');

  return sections.join('\n');
}

function buildOptimizerReportFromInput({
  resumeText = '',
  jdText = '',
  linkedinText = '',
  naukriText = '',
  createdAt = null,
  persistedMatched = [],
  persistedMissing = []
}) {
  const jdSkills = extractSkills(jdText);
  const resumeSkills = extractSkills(resumeText);
  const matchedSkills = [...new Set([...jdSkills.filter((skill) => resumeSkills.includes(skill)), ...persistedMatched])];
  const missingSkills = [...new Set([...jdSkills.filter((skill) => !resumeSkills.includes(skill)), ...persistedMissing])];
  const partialMatches = computePartialMatches(jdSkills, resumeText, matchedSkills, missingSkills);
  const jdKeywords = extractKeywords(jdText);
  const resumeTokens = uniqueTokens(resumeText);
  const matchedKeywords = jdKeywords.filter((keyword) => resumeTokens.includes(keyword) || normalizeText(resumeText).includes(keyword));
  const missingKeywords = jdKeywords.filter((keyword) => !matchedKeywords.includes(keyword));
  const keywordCoverage = {
    total: jdKeywords.length,
    found: matchedKeywords.length,
    missing: missingKeywords.length,
    coverage: jdKeywords.length ? Math.round((matchedKeywords.length / jdKeywords.length) * 100) : 0
  };
  const requiredYears = extractYears(jdText);
  const resumeYears = extractYears(resumeText);
  const experienceMatch = computeExperienceStatus(requiredYears, resumeYears);
  const responsibilityCoverage = computeResponsibilityCoverage(jdText, resumeText);
  const roleMatch = extractRole(jdText) || extractRole(resumeText) || toSentenceCase(previewSnippet(jdText.split('\n')[0], 80)) || 'Target Role';
  const skillCoverage = jdSkills.length ? Math.round((matchedSkills.length / jdSkills.length) * 100) : Math.min(keywordCoverage.coverage, 75);
  const overallMatch = Math.max(28, Math.min(98, Math.round(
    (skillCoverage * 0.46) +
    (keywordCoverage.coverage * 0.24) +
    (responsibilityCoverage.coverage * 0.18) +
    (experienceMatch.score * 0.12)
  )));

  const selectionStatus = overallMatch >= 90
    ? 'Highly Recommended'
    : overallMatch >= 75
      ? 'Recommended'
      : overallMatch >= 60
        ? 'Need Improvement'
        : 'Not Recommended';

  const improvementPlan = [
    {
      title: 'Fix Professional Summary',
      detail: `Rewrite the opening summary for the ${roleMatch} role and mention the strongest matching tools first.`
    },
    {
      title: 'Add Missing Skills',
      detail: `Add only genuine skills and place evidence for ${missingSkills.slice(0, 5).join(', ') || 'the remaining JD gaps'} inside projects, tools, or achievements.`
    },
    {
      title: 'Improve Project Description',
      detail: `Current responsibility coverage is ${responsibilityCoverage.coverage}%. Mirror the JD responsibilities with concrete ownership and outcomes.`
    },
    {
      title: 'Add Tools Section',
      detail: partialMatches[0] || 'Create a dedicated tools section and prioritize JD tools before secondary skills.'
    },
    {
      title: 'Add Metrics',
      detail: 'Use metrics such as reduced testing time, executed test cases, bugs prevented, automation count, or stakeholder impact.'
    },
    {
      title: 'Final ATS Optimization',
      detail: `Natural keyword coverage is ${keywordCoverage.coverage}%. Reuse JD keywords naturally and keep the resume clean and easy to scan.`
    }
  ];

  const linkedinModel = buildLinkedinModel({
    roleMatch,
    matchedSkills,
    missingSkills,
    resumeYears
  });
  const naukriModel = buildNaukriModel({
    roleMatch,
    matchedSkills,
    missingSkills
  });

  const linkedinCopy = {
    headline: linkedinModel.headline,
    about: linkedinModel.about,
    skills: linkedinModel.skills.join(', '),
    experience_bullet_points: linkedinModel.experienceBulletPoints,
    featured_project: linkedinModel.featuredProject,
    open_to_work_titles: linkedinModel.openToWorkTitles.join(', ')
  };

  const naukriCopy = {
    resume_headline: naukriModel.resumeHeadline,
    profile_summary: naukriModel.profileSummary,
    key_skills: naukriModel.keySkills.join(', '),
    employment_summary: naukriModel.employmentSummary,
    project_summary: naukriModel.projectSummary,
    preferred_role: naukriModel.preferredRole,
    notice_period: naukriModel.noticePeriod,
    preferred_location: naukriModel.preferredLocation
  };

  const report = {
    created_at: createdAt,
    roleMatch,
    atsScore: overallMatch,
    overallMatch,
    selectionStatus,
    matchedSkills,
    missingSkills,
    partialMatches,
    keywordCoverage,
    experienceMatch,
    responsibilityCoverage,
    improvementPlan,
    linkedinModel,
    naukriModel,
    linkedinCopy,
    naukriCopy,
    optimizedResumeText: '',
    optimizedResumeSections: {
      professional_summary: `Target ${roleMatch} with strengths in ${matchedSkills.slice(0, 6).join(', ') || 'relevant skills'}.`,
      key_skills: [...matchedSkills, ...missingSkills.slice(0, 4)],
      experience_alignment: improvementPlan.slice(0, 3).map((item) => item.detail),
      keyword_alignment: missingKeywords.slice(0, 10)
    },
    reportText: '',
    finalRecommendation: `Candidate is ${selectionStatus.toLowerCase()} for this JD because the resume matches ${overallMatch}% of the required skills, experience, keywords, and responsibilities. ${missingSkills.length ? `Improve ${missingSkills.slice(0, 3).join(', ')} to increase shortlisting chances.` : 'Only small wording refinements are needed for stronger recruiter confidence.'}`
  };

  report.optimizedResumeText = createOptimizedResumeText({ resumeText, report });
  report.reportText = [
    'MJOrbit ATS Match Report',
    `Overall Match Score: ${overallMatch}%`,
    `Selection Status: ${selectionStatus}`,
    `Role Match: ${roleMatch}`,
    `Matched Skills: ${matchedSkills.join(', ') || 'None identified'}`,
    `Missing Skills: ${missingSkills.join(', ') || 'None identified'}`,
    '',
    'LinkedIn Updates',
    `Headline: ${linkedinCopy.headline}`,
    `About: ${linkedinCopy.about}`,
    `Skills: ${linkedinCopy.skills}`,
    '',
    'Naukri Updates',
    `Resume Headline: ${naukriCopy.resume_headline}`,
    `Profile Summary: ${naukriCopy.profile_summary}`,
    `Key Skills: ${naukriCopy.key_skills}`,
    '',
    'Improvement Plan',
    ...improvementPlan.map((step, index) => `${index + 1}. ${step.title}: ${step.detail}`),
    '',
    'Optimized Resume',
    report.optimizedResumeText
  ].join('\n');

  return report;
}

function analyzeProfileOptimizerInput({ resumeText = '', jdText = '', linkedinText = '', naukriText = '' }) {
  const report = buildOptimizerReportFromInput({
    resumeText,
    jdText,
    linkedinText,
    naukriText
  });

  return {
    atsScore: report.atsScore,
    matchedSkills: report.matchedSkills,
    missingSkills: report.missingSkills,
    resumeSuggestions: report.improvementPlan.map((item) => `${item.title}: ${item.detail}`).join('\n'),
    linkedinSuggestions: Object.entries(report.linkedinCopy).map(([key, value]) => `${toSentenceCase(key.replace(/_/g, ' '))}: ${value}`).join('\n'),
    naukriSuggestions: Object.entries(report.naukriCopy).map(([key, value]) => `${toSentenceCase(key.replace(/_/g, ' '))}: ${value}`).join('\n'),
    report
  };
}

function buildOptimizerReportFromRun(row = {}) {
  return buildOptimizerReportFromInput({
    resumeText: row.resume_text || '',
    jdText: row.jd_text || '',
    linkedinText: row.linkedin_text || '',
    naukriText: row.naukri_text || '',
    createdAt: row.created_at || null,
    persistedMatched: parseDelimitedList(row.matched_skills),
    persistedMissing: parseDelimitedList(row.missing_skills)
  });
}

module.exports = {
  analyzeProfileOptimizerInput,
  buildOptimizerReportFromRun
};

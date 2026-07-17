const STOP_WORDS = new Set([
  'about', 'after', 'against', 'along', 'also', 'among', 'and', 'any', 'are', 'around',
  'been', 'before', 'being', 'between', 'both', 'build', 'built', 'candidate', 'company',
  'could', 'deliver', 'delivering', 'details', 'each', 'ensure', 'from', 'have', 'into',
  'its', 'job', 'knowledge', 'must', 'need', 'needed', 'needs', 'our', 'role', 'should',
  'strong', 'such', 'team', 'that', 'their', 'them', 'they', 'this', 'those', 'through',
  'using', 'with', 'within', 'will', 'your'
]);

const SKILL_CATALOG = [
  'manual testing', 'automation testing', 'qa automation', 'quality assurance', 'test automation',
  'selenium', 'playwright', 'cypress', 'tosca', 'postman', 'rest assured', 'soapui', 'api testing',
  'regression testing', 'smoke testing', 'sanity testing', 'functional testing', 'uat',
  'jira', 'agile', 'scrum', 'sql', 'mysql', 'postgresql', 'oracle', 'mongodb', 'pl/sql',
  'jenkins', 'ci/cd', 'git', 'github actions', 'gitlab ci', 'azure devops',
  'java', 'javascript', 'typescript', 'python', 'node.js', 'react', 'spring boot',
  'html', 'css', 'aws', 'azure', 'docker', 'kubernetes', 'linux',
  'test cases', 'test scenarios', 'bug tracking', 'defect tracking', 'bdd', 'tdd',
  'mobile testing', 'web testing', 'performance testing', 'accessibility testing',
  'resume screening', 'candidate sourcing', 'talent acquisition'
];

const ROLE_PATTERNS = [
  'qa automation engineer', 'automation test engineer', 'tosca automation tester', 'qa engineer',
  'software test engineer', 'quality analyst', 'manual tester', 'sdet',
  'frontend developer', 'react developer', 'java developer', 'full stack developer',
  'backend developer', 'python developer', 'recruitment specialist', 'talent acquisition specialist'
];

const DOMAIN_KEYWORDS = {
  banking: ['banking', 'payments', 'fintech', 'loan', 'insurance'],
  healthcare: ['healthcare', 'hospital', 'clinical', 'medical', 'ehr'],
  ecommerce: ['ecommerce', 'marketplace', 'shopping', 'checkout', 'catalog'],
  telecom: ['telecom', 'network', 'billing', 'subscriber'],
  edtech: ['education', 'learning', 'student', 'course', 'lms'],
  hrtech: ['recruitment', 'hiring', 'candidate', 'talent', 'staffing']
};

const PARTIAL_MATCH_RULES = [
  {
    jdSkill: 'automation testing',
    evidence: ['selenium', 'playwright', 'cypress', 'tosca', 'framework'],
    note: 'Automation testing is mentioned, but framework depth is not clearly visible.'
  },
  {
    jdSkill: 'api testing',
    evidence: ['postman', 'rest assured', 'soapui', 'api'],
    note: 'API testing context is present, but tools or examples are still light.'
  },
  {
    jdSkill: 'sql',
    evidence: ['query', 'queries', 'mysql', 'postgresql', 'oracle', 'joins'],
    note: 'SQL is referenced, but stronger query or validation examples would improve the match.'
  },
  {
    jdSkill: 'ci/cd',
    evidence: ['jenkins', 'pipeline', 'github actions', 'gitlab ci', 'azure devops'],
    note: 'CI/CD exposure appears partial and can be strengthened with tooling examples.'
  },
  {
    jdSkill: 'agile',
    evidence: ['scrum', 'sprint', 'standup', 'jira'],
    note: 'Agile delivery is implied, but explicit sprint ceremonies or ownership can be added.'
  }
];

function normalizeText(text) {
  return String(text || '').toLowerCase();
}

function tokenize(text) {
  return [...new Set(
    normalizeText(text)
      .split(/[^a-z0-9+#./-]+/)
      .map((value) => value.trim())
      .filter((value) => value.length > 2 && !STOP_WORDS.has(value))
  )];
}

function escapePattern(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractSkills(text) {
  const source = normalizeText(text);
  return SKILL_CATALOG.filter((skill) => new RegExp(`(^|[^a-z0-9])${escapePattern(skill)}([^a-z0-9]|$)`, 'i').test(source));
}

function extractRole(text) {
  const source = normalizeText(text);
  return ROLE_PATTERNS.find((role) => source.includes(role)) || '';
}

function extractExperienceYears(text) {
  const values = [...String(text || '').matchAll(/(\d+)\s*\+?\s*(?:years?|yrs?)/gi)]
    .map((match) => Number.parseInt(match[1], 10))
    .filter((value) => Number.isFinite(value));
  return values.length ? Math.max(...values) : null;
}

function extractKeywords(text, limit = 28) {
  return tokenize(text)
    .sort((left, right) => right.length - left.length)
    .slice(0, limit);
}

function extractResponsibilities(text) {
  return String(text || '')
    .split(/\n|[.•]/)
    .map((line) => line.trim())
    .filter((line) => line.length >= 24);
}

function calculateResponsibilityCoverage(jdText, resumeText) {
  const jdLines = extractResponsibilities(jdText);
  if (!jdLines.length) {
    return { total: 0, matched: 0, coverage: 72 };
  }

  const resumeSource = normalizeText(resumeText);
  const matched = jdLines.filter((line) => {
    const words = tokenize(line).slice(0, 8);
    if (!words.length) {
      return false;
    }
    const overlap = words.filter((word) => resumeSource.includes(word)).length;
    return overlap >= Math.min(2, words.length);
  }).length;

  return {
    total: jdLines.length,
    matched,
    coverage: Math.round((matched / jdLines.length) * 100)
  };
}

function calculateDomainMatch(jdText, resumeText) {
  const jdSource = normalizeText(jdText);
  const resumeSource = normalizeText(resumeText);
  const domains = Object.entries(DOMAIN_KEYWORDS).filter(([, keywords]) => keywords.some((keyword) => jdSource.includes(keyword)));

  if (!domains.length) {
    return { matchedDomain: 'General', score: 75 };
  }

  const matched = domains.find(([, keywords]) => keywords.some((keyword) => resumeSource.includes(keyword)));
  return {
    matchedDomain: matched ? matched[0] : domains[0][0],
    score: matched ? 100 : 45
  };
}

function calculateExperienceMatch(requiredYears, resumeYears) {
  if (!requiredYears) {
    return { label: 'Experience not specified in JD', score: 72 };
  }
  if (!resumeYears) {
    return { label: `JD expects ${requiredYears}+ years, resume evidence is not clear`, score: 35 };
  }

  const ratio = Math.min(resumeYears / requiredYears, 1);
  const score = Math.round(55 + (ratio * 45));
  if (resumeYears >= requiredYears) {
    return { label: `${resumeYears}+ years aligned against ${requiredYears}+ required`, score };
  }
  return { label: `${resumeYears}+ years shown against ${requiredYears}+ required`, score: Math.max(42, score - 12) };
}

function buildPartialMatches(jdSkills, resumeText, matchedSkills, missingSkills) {
  const resumeSource = normalizeText(resumeText);
  return PARTIAL_MATCH_RULES
    .filter((rule) => jdSkills.includes(rule.jdSkill) && !matchedSkills.includes(rule.jdSkill) && missingSkills.includes(rule.jdSkill))
    .filter((rule) => rule.evidence.some((entry) => resumeSource.includes(entry)))
    .map((rule) => rule.note);
}

function buildResumeSuggestions({
  roleMatch,
  missingSkills,
  partialMatches,
  experienceMatch,
  keywordCoverage,
  responsibilityCoverage
}) {
  const topMissing = missingSkills.slice(0, 6).join(', ') || 'no critical missing skills';
  const weakArea = partialMatches[0] || 'Add clearer ownership and stronger tool-specific examples.';

  return [
    `Step 1: Fix Professional Summary - Rewrite the summary for the ${roleMatch || 'target'} role and mention the strongest matching tools first.`,
    `Step 2: Add Missing Skills - Add only genuine skills and place evidence for ${topMissing} inside projects, tools, or achievements.`,
    `Step 3: Improve Project Description - Mirror the JD responsibilities because current responsibility coverage is ${responsibilityCoverage.coverage}%`,
    `Step 4: Add Tools Section - Create a dedicated tools block and prioritize JD tools before secondary skills. Current weak area: ${weakArea}`,
    'Step 5: Add Metrics - Include measurable outcomes such as reduced cycle time, number of test cases, automation count, defects prevented, or stakeholder impact.',
    `Step 6: Final ATS Optimization - Natural keyword coverage is ${keywordCoverage.coverage}% and ${experienceMatch.label.toLowerCase()}. Keep the resume clean, scannable, and title-aligned.`
  ].join('\n');
}

function buildLinkedinSuggestions({ roleMatch, matchedSkills, keywordCoverage, experienceYears }) {
  const skillsLine = matchedSkills.slice(0, 10).join(', ') || 'core domain skills';
  const headlineSkills = matchedSkills.slice(0, 5).join(' | ') || 'ATS-ready skills';
  return [
    `LinkedIn Headline: ${roleMatch || 'Target Role'} | ${headlineSkills}`,
    `About Section: Position yourself as a ${roleMatch || 'candidate'} with ${experienceYears ? `${experienceYears}+ years of experience` : 'relevant experience'} and ${keywordCoverage.coverage}% JD keyword coverage from the latest target role.`,
    `Skills Section: Prioritize ${skillsLine}.`,
    'Experience Bullet Points: Convert project work into impact bullets with tools, actions, and measurable outcomes.',
    'Featured Projects: Pin the most relevant project, automation framework, dashboard, or delivery story first.',
    'Certifications: Move active certifications closer to the top if they support the role.',
    `Open to Work Role Titles: ${roleMatch || 'Target Role'}, QA Engineer, Automation Engineer, Test Analyst`
  ].join('\n');
}

function buildNaukriSuggestions({ roleMatch, matchedSkills, missingSkills, locationHint }) {
  return [
    `Resume Headline: ${roleMatch || 'Target Role'} with ${matchedSkills.slice(0, 4).join(', ') || 'relevant skills'}`,
    `Profile Summary: Keep the summary recruiter-friendly and include strong evidence for ${matchedSkills.slice(0, 6).join(', ') || 'your core skills'}.`,
    `Key Skills: ${[...matchedSkills, ...missingSkills.slice(0, 3)].slice(0, 12).join(', ')}`,
    'Employment Section: Add achievements, tools used, ownership, and business outcomes for each role.',
    'Project Details: Highlight the most JD-relevant project with tools, scope, and metrics.',
    `Preferred Role: ${roleMatch || 'Target Role'}`,
    `Preferred Location: ${locationHint || 'Remote / preferred city'}`,
    'Notice Period: Keep it updated and recruiter-search friendly.',
    'Expected Salary Suggestions: Mention the realistic current CTC / expected CTC range only if you want recruiter filtering support.'
  ].join('\n');
}

function analyzeProfile({ resumeText, jdText, linkedinText, naukriText }) {
  const jdSkills = extractSkills(jdText);
  const resumeSkills = extractSkills(resumeText);
  const matchedSkills = jdSkills.filter((skill) => resumeSkills.includes(skill));
  const missingSkills = jdSkills.filter((skill) => !resumeSkills.includes(skill));

  const jdKeywords = extractKeywords(jdText);
  const resumeTokens = tokenize(resumeText);
  const matchedKeywords = jdKeywords.filter((keyword) => resumeTokens.includes(keyword) || normalizeText(resumeText).includes(keyword));
  const keywordCoverage = {
    total: jdKeywords.length,
    matched: matchedKeywords.length,
    coverage: jdKeywords.length ? Math.round((matchedKeywords.length / jdKeywords.length) * 100) : 0
  };

  const responsibilityCoverage = calculateResponsibilityCoverage(jdText, resumeText);
  const requiredYears = extractExperienceYears(jdText);
  const resumeYears = extractExperienceYears(resumeText);
  const experienceMatch = calculateExperienceMatch(requiredYears, resumeYears);
  const domainMatch = calculateDomainMatch(jdText, resumeText);
  const roleMatch = extractRole(jdText) || extractRole(resumeText);
  const partialMatches = buildPartialMatches(jdSkills, resumeText, matchedSkills, missingSkills);

  const skillCoverage = jdSkills.length ? Math.round((matchedSkills.length / jdSkills.length) * 100) : Math.min(keywordCoverage.coverage, 75);
  const atsScore = Math.max(28, Math.min(98, Math.round(
    (skillCoverage * 0.42) +
    (keywordCoverage.coverage * 0.21) +
    (responsibilityCoverage.coverage * 0.15) +
    (experienceMatch.score * 0.12) +
    (domainMatch.score * 0.10)
  )));

  return {
    atsScore,
    matchedSkills,
    missingSkills,
    resumeSuggestions: buildResumeSuggestions({
      roleMatch,
      missingSkills,
      partialMatches,
      experienceMatch,
      keywordCoverage,
      responsibilityCoverage
    }),
    linkedinSuggestions: buildLinkedinSuggestions({
      roleMatch,
      matchedSkills,
      keywordCoverage,
      experienceYears: resumeYears
    }),
    naukriSuggestions: buildNaukriSuggestions({
      roleMatch,
      matchedSkills,
      missingSkills,
      locationHint: linkedinText || naukriText ? 'Use your latest preferred city from profile' : ''
    })
  };
}

module.exports = {
  analyzeProfile
};

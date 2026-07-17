/**
 * Job Matching Service
 * Analyzes job requirements against user profile
 */

function parseSkills(value = '') {
  return String(value || '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function extractJobSkills(job) {
  if (Array.isArray(job?.skills)) {
    return job.skills.map((s) => String(s).toLowerCase().trim()).filter(Boolean);
  }
  return parseSkills(job?.skills || '');
}

export function calculateJobMatch(profile, job) {
  if (!profile || !job) {
    return null;
  }

  const profileSkills = parseSkills(profile.skills || '');
  const jobSkills = extractJobSkills(job);
  
  if (jobSkills.length === 0) {
    return {
      matchScore: 0,
      matchedSkills: [],
      missingSkills: [],
      matchPercentage: 0,
      requirementsMetPercentage: 0
    };
  }

  const matchedSkills = jobSkills.filter((skill) =>
    profileSkills.some((ps) => ps === skill || ps.includes(skill) || skill.includes(ps))
  );
  
  const missingSkills = jobSkills.filter((skill) => !matchedSkills.includes(skill));

  const matchScore = Math.max(0, Math.min(100, Math.round((matchedSkills.length / jobSkills.length) * 100)));

  return {
    matchScore,
    matchedSkills,
    missingSkills,
    totalSkillsRequired: jobSkills.length,
    skillsMatched: matchedSkills.length,
    matchPercentage: matchScore,
    requirementsMetPercentage: matchScore
  };
}

export function generateLinkedInUpdateText(profile, job) {
  const jobTitle = job?.job_title || job?.title || 'this role';
  const matchData = calculateJobMatch(profile, job);
  const topMissingSkills = matchData.missingSkills.slice(0, 3);
  const topMatchedSkills = matchData.matchedSkills.slice(0, 3);

  return {
    headline: `${profile?.current_role || 'Candidate'} | ${topMatchedSkills.join(' • ') || 'ATS-ready'}`,
    about: `Passionate ${profile?.current_role || 'professional'} with expertise in ${topMatchedSkills.join(', ') || 'relevant technologies'}. ${
      topMissingSkills.length > 0
        ? `Expanding knowledge in ${topMissingSkills.join(', ')}.`
        : ''
    } Open to opportunities in ${job?.location || 'diverse locations'}.`,
    skillsToAdd: jobTitle ? `For ${jobTitle}: prioritize ${topMissingSkills.slice(0, 2).join(', ') || 'technical skills'}.` : ''
  };
}

export function generateNaukriUpdateText(profile, job) {
  const jobTitle = job?.job_title || job?.title || 'this role';
  const matchData = calculateJobMatch(profile, job);
  const topMissingSkills = matchData.missingSkills.slice(0, 3);
  const topMatchedSkills = matchData.matchedSkills.slice(0, 3);

  return {
    headline: `${jobTitle}-focused ${profile?.current_role || 'professional'}`,
    summary: `Experienced professional with strong skills in ${topMatchedSkills.join(', ') || 'core technologies'}. Currently enhancing expertise in ${
      topMissingSkills.join(', ') || 'emerging technologies'
    }. Seeking role in ${job?.location || profile?.preferred_location || 'various locations'}.`,
    keywordsTags: `#${jobTitle?.replace(/\s+/g, '').toLowerCase() || 'career'} #${topMatchedSkills[0]?.replace(/\s+/g, '').toLowerCase() || 'tech'} ${
      topMissingSkills.length > 0 ? `#${topMissingSkills[0]?.replace(/\s+/g, '').toLowerCase() || 'learning'}` : ''
    }`
  };
}

export function generateResumeUpdateSuggestions(profile, job) {
  const jobTitle = job?.job_title || job?.title || 'this role';
  const matchData = calculateJobMatch(profile, job);

  const suggestions = [];

  if (matchData.matchedSkills.length > 0) {
    suggestions.push({
      type: 'highlight',
      title: 'Highlight Matched Skills',
      text: `Your resume should prominently feature: ${matchData.matchedSkills.slice(0, 4).join(', ')}`
    });
  }

  if (matchData.missingSkills.length > 0) {
    suggestions.push({
      type: 'add',
      title: 'Add Missing Skills',
      text: `Consider demonstrating or learning: ${matchData.missingSkills.slice(0, 3).join(', ')}`
    });
  }

  suggestions.push({
    type: 'tailor',
    title: 'Tailor to Job Role',
    text: `Add specific achievements relevant to ${jobTitle} in your work experience section.`
  });

  return suggestions;
}

export function getJobMatchColor(matchScore) {
  if (matchScore >= 80) return '#10b981'; // green
  if (matchScore >= 60) return '#f59e0b'; // amber
  if (matchScore >= 40) return '#ef4444'; // red
  return '#6b7280'; // gray
}

export function getJobMatchLabel(matchScore) {
  if (matchScore >= 80) return 'Excellent Match';
  if (matchScore >= 60) return 'Good Match';
  if (matchScore >= 40) return 'Fair Match';
  return 'Limited Match';
}

const http = require('http');
const https = require('https');
const zlib = require('zlib');

const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_LIMIT = 50;
const { commonCategories, companyCareerMappings, categoryKeywordFallbacks } = require('../config/companyCareerMappings');
const { companySourceMappings, getCompanySourceMappingByName } = require('../config/companySourceMappings');

const PORTAL_ACCESS_STATUS = {
  PUBLIC: 'PUBLIC_JOBS_AVAILABLE',
  SIGN_IN: 'SIGN_IN_REQUIRED',
  SIGN_UP: 'SIGN_UP_REQUIRED',
  NO_JOBS: 'NO_JOBS_FOUND',
  FAILED: 'IMPORT_FAILED'
};

const PORTAL_ACCESS_LABELS = {
  [PORTAL_ACCESS_STATUS.PUBLIC]: 'Public Jobs Available',
  [PORTAL_ACCESS_STATUS.SIGN_IN]: 'Sign In Required',
  [PORTAL_ACCESS_STATUS.SIGN_UP]: 'Sign Up Required',
  [PORTAL_ACCESS_STATUS.NO_JOBS]: 'No Jobs Found',
  [PORTAL_ACCESS_STATUS.FAILED]: 'Import Failed'
};

const INDIA_LOCATION_TERMS = [
  'india',
  'hyderabad',
  'bengaluru',
  'bangalore',
  'chennai',
  'pune',
  'mumbai',
  'delhi',
  'noida',
  'gurugram',
  'gurgaon',
  'kolkata',
  'ahmedabad',
  'kochi',
  'coimbatore',
  'trivandrum',
  'thiruvananthapuram',
  'jaipur',
  'indore',
  'nagpur',
  'chandigarh',
  'telangana',
  'karnataka',
  'tamil nadu',
  'maharashtra',
  'kerala',
  'gujarat',
  'rajasthan',
  'uttar pradesh',
  'madhya pradesh',
  'ncr'
];

const NON_INDIA_LOCATION_TERMS = [
  'romania',
  'united states',
  'usa',
  'uk',
  'canada',
  'singapore',
  'malaysia',
  'germany',
  'australia',
  'europe',
  'dubai',
  'uae',
  'ireland',
  'mexico',
  'brazil',
  'philippines',
  'poland'
];

const AUTH_BLOCKED_TERMS = [
  'sign in',
  'sign up',
  'login',
  'log in',
  'register',
  'create account',
  'join now',
  'new user'
];

const INVALID_TITLE_TERMS = [
  'careers home',
  'talent network',
  'search jobs',
  'job alert',
  'talent community',
  'privacy',
  'terms',
  'cookie',
  'cookies',
  'careers site',
  'job search',
  'search results'
];

const FOREIGN_TEXT_BLOCKED_TERMS = ['\u4e2d\u56fd', '\u4e2d\u6587'];

function getCompanyCollectorConfigs() {
  return companySourceMappings.map((item) => ({
    company: item.companyName,
    sourceUrl: item.sourceUrl,
    country: item.country,
    type: item.type,
    adapter: item.adapter
  }));
}

function normalizeText(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeSourceUrl(sourceUrl = '', companyName = '') {
  const normalizedCompany = normalizeText(companyName).toLowerCase();
  const mappedSource = getCompanySourceMappingByName(companyName);

  try {
    if (mappedSource?.sourceUrl) {
      return mappedSource.sourceUrl;
    }

    const parsed = new URL(normalizeText(sourceUrl));
    parsed.searchParams.delete('utm_source');
    parsed.searchParams.delete('utm_medium');
    parsed.searchParams.delete('utm_campaign');
    parsed.searchParams.delete('utm_term');
    parsed.searchParams.delete('utm_content');

    if (normalizedCompany.includes('wipro')) {
      return `${parsed.origin}/search/?createNewAlert=false&q=&locationsearch=`;
    }

    return parsed.toString();
  } catch (_error) {
    return normalizeText(sourceUrl);
  }
}

function stripHtml(value) {
  return normalizeText(
    String(value || '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
  );
}

function absoluteUrl(baseUrl, href) {
  try {
    return new URL(href, baseUrl).toString();
  } catch (_error) {
    return normalizeText(href);
  }
}

function unique(items) {
  return [...new Set(items.filter(Boolean))];
}

function buildPageCandidates(sourceUrl, pageNumber, pageSize) {
  const base = new URL(sourceUrl);
  const offset = (pageNumber - 1) * pageSize;
  const candidateParamSets = pageNumber === 1
    ? [
        [],
        [['page', '1']],
        [['pageNumber', '1']],
        [['p', '1']],
        [['limit', String(pageSize)]],
        [['pageSize', String(pageSize)]]
      ]
    : [
        [['page', String(pageNumber)]],
        [['pageNumber', String(pageNumber)]],
        [['p', String(pageNumber)]],
        [['currentPage', String(pageNumber)]],
        [['offset', String(offset)]],
        [['start', String(offset)]],
        [['skip', String(offset)]],
        [['limit', String(pageSize)], ['page', String(pageNumber)]],
        [['pageSize', String(pageSize)], ['page', String(pageNumber)]],
        [['per_page', String(pageSize)], ['page', String(pageNumber)]],
        [['perPage', String(pageSize)], ['page', String(pageNumber)]]
      ];

  const pathVariants = pageNumber === 1
    ? [base.toString()]
    : [
        new URL(`${base.origin}${base.pathname.replace(/\/$/, '')}/page/${pageNumber}`).toString(),
        new URL(`${base.origin}${base.pathname.replace(/\/$/, '')}/page/${pageNumber}/`).toString(),
        new URL(`${base.origin}${base.pathname.replace(/\/$/, '')}/p/${pageNumber}`).toString()
      ];

  return unique([
    ...pathVariants,
    ...candidateParamSets.map((pairs) => {
      const url = new URL(base.toString());
      pairs.forEach(([key, value]) => url.searchParams.set(key, value));
      return url.toString();
    })
  ]);
}

function getJobSignature(job) {
  return [
    normalizeText(job.company_name).toLowerCase(),
    normalizeText(job.job_title).toLowerCase(),
    normalizeText(job.location).toLowerCase(),
    normalizeText(job.apply_url || job.job_id || '').toLowerCase()
  ].join('|');
}

function createLocationHaystack(...values) {
  return values
    .map((value) => normalizeText(value).toLowerCase())
    .filter(Boolean)
    .join(' ');
}

function classifyIndiaLocation(...values) {
  const haystack = createLocationHaystack(...values);

  if (!haystack) {
    return { match: '', status: 'unknown' };
  }

  if (NON_INDIA_LOCATION_TERMS.some((term) => haystack.includes(term))) {
    return { match: '', status: 'non-india' };
  }

  if (/\bIN\b/.test(haystack.toUpperCase())) {
    return { match: 'India', status: 'india' };
  }

  const matchedTerm = INDIA_LOCATION_TERMS.find((term) => haystack.includes(term));
  if (matchedTerm) {
    if (matchedTerm === 'india') {
      return { match: 'India', status: 'india' };
    }

    const label = matchedTerm
      .split(' ')
      .map((part) => part ? `${part[0].toUpperCase()}${part.slice(1)}` : part)
      .join(' ');

    return { match: `${label}, India`, status: 'india' };
  }

  return { match: '', status: 'unknown' };
}

function detectIndiaLocation(...values) {
  return classifyIndiaLocation(...values).match;
}

function containsAnyTerm(text = '', terms = []) {
  const normalized = normalizeText(text).toLowerCase();
  if (!normalized) {
    return '';
  }

  return terms.find((term) => normalized.includes(term)) || '';
}

function containsForeignOrNonAsciiTitle(text = '') {
  const normalized = normalizeText(text);
  if (!normalized) {
    return false;
  }

  if (FOREIGN_TEXT_BLOCKED_TERMS.some((term) => normalized.includes(term))) {
    return true;
  }

  if (/[\u3400-\u9fff]/.test(normalized)) {
    return true;
  }

  return !/[A-Za-z]/.test(normalized);
}

function getPortalAccessState(text = '') {
  const normalized = normalizeText(text).toLowerCase();
  if (!normalized) {
    return '';
  }

  if (/(sign\s*up|create account|register|join now|new user)/i.test(normalized)) {
    return PORTAL_ACCESS_STATUS.SIGN_UP;
  }

  if (/(sign\s*in|log\s*in|login|my\s+account|account\s+(access|login|sign\s*in|sign\s*up|register))/i.test(normalized)) {
    return PORTAL_ACCESS_STATUS.SIGN_IN;
  }

  return '';
}

function getPortalAccessStatusLabel(status = '') {
  return PORTAL_ACCESS_LABELS[status] || normalizeText(status);
}

function buildPortalAccessMessage(accessStatus, companyName) {
  const name = normalizeText(companyName) || 'This portal';

  switch (accessStatus) {
    case PORTAL_ACCESS_STATUS.PUBLIC:
      return `${name} public jobs are available.`;
    case PORTAL_ACCESS_STATUS.SIGN_IN:
    case PORTAL_ACCESS_STATUS.SIGN_UP:
      return `${name} portal requires sign in/sign up. Please configure account access.`;
    case PORTAL_ACCESS_STATUS.NO_JOBS:
      return `${name} portal currently has no public jobs.`;
    case PORTAL_ACCESS_STATUS.FAILED:
      return `${name} portal import failed.`;
    default:
      return '';
  }
}

function inferWorkMode(...values) {
  const text = values.map((value) => normalizeText(value).toLowerCase()).join(' ');
  if (/\bhybrid\b/.test(text)) {
    return 'Hybrid';
  }
  if (/\bremote\b/.test(text)) {
    return 'Remote';
  }
  return 'Onsite';
}

function inferExperienceLevel(...values) {
  const text = values.map((value) => normalizeText(value).toLowerCase()).join(' ');
  if (!text) {
    return '';
  }
  if (/(intern|fresher|graduate|campus|entry level|entry-level|early careers|wilp|hiring program)/i.test(text)) {
    return 'Entry Level';
  }
  if (/(senior|lead|principal|architect|manager|director|head)/i.test(text)) {
    return 'Senior Level';
  }
  if (/(mid|specialist|consultant|analyst|engineer|developer)/i.test(text)) {
    return 'Mid Level';
  }
  return '';
}

function inferEmploymentType(...values) {
  const text = values.map((value) => normalizeText(value).toLowerCase()).join(' ');
  if (/\bcontract\b/.test(text)) {
    return 'Contract';
  }
  if (/\bpart[\s-]?time\b/.test(text)) {
    return 'Part Time';
  }
  if (/\bintern(ship)?\b/.test(text)) {
    return 'Internship';
  }
  return 'Full Time';
}

function inferJobType(employmentType = '', experienceLevel = '', jobTitle = '') {
  const combined = `${employmentType} ${experienceLevel} ${jobTitle}`.toLowerCase();
  if (combined.includes('intern')) {
    return 'Internship';
  }
  if (combined.includes('contract')) {
    return 'Contract';
  }
  return 'Full Time';
}

function titleCaseWords(value = '') {
  return normalizeText(value)
    .split(' ')
    .map((part) => part ? `${part[0].toUpperCase()}${part.slice(1)}` : part)
    .join(' ');
}

function findCompanyMappingKey(companyName = '') {
  const normalized = normalizeText(companyName).toLowerCase();
  return Object.keys(companyCareerMappings).find((company) => normalized.includes(company.toLowerCase())) || '';
}

function categoryLabelFromKey(key = '') {
  if (key === 'earlyCareers') {
    return 'Early Careers';
  }
  if (key === 'experiencedProfessionals') {
    return 'Experienced Professionals';
  }
  return titleCaseWords(key.replace(/([A-Z])/g, ' $1'));
}

function mapCompanyCareerCategory(companyName = '', jobTitle = '', description = '') {
  const haystack = `${normalizeText(jobTitle)} ${normalizeText(description)}`.toLowerCase();
  const mappingKey = findCompanyMappingKey(companyName);
  if (!mappingKey) {
    return null;
  }

  const mapping = companyCareerMappings[mappingKey] || {};
  for (const [categoryKey, subcategories] of Object.entries(mapping)) {
    const matched = (subcategories || []).find((item) => haystack.includes(String(item).toLowerCase()));
    if (matched) {
      return {
        careerCategory: categoryLabelFromKey(categoryKey),
        careerSubCategory: titleCaseWords(matched)
      };
    }
  }

  return null;
}

function inferKeywordCategory(jobTitle = '', description = '', skills = '', workMode = '') {
  const haystack = `${normalizeText(jobTitle)} ${normalizeText(description)} ${normalizeText(skills)} ${normalizeText(workMode)}`.toLowerCase();

  if (/(remote|hybrid)/i.test(workMode) || containsAnyTerm(haystack, categoryKeywordFallbacks['Remote / Hybrid Jobs'])) {
    return {
      careerCategory: 'Remote / Hybrid Jobs',
      careerSubCategory: /hybrid/i.test(workMode) ? 'Hybrid' : 'Remote'
    };
  }

  if (containsAnyTerm(haystack, categoryKeywordFallbacks.Internships)) {
    return { careerCategory: 'Internships', careerSubCategory: 'Internships' };
  }

  if (/(fresher|graduate|campus|early careers|program)/i.test(haystack)) {
    return { careerCategory: 'Early Careers', careerSubCategory: 'Early Careers' };
  }

  for (const [category, keywords] of Object.entries(categoryKeywordFallbacks)) {
    if (['Early Careers', 'Internships', 'Remote / Hybrid Jobs'].includes(category)) {
      continue;
    }
    if (containsAnyTerm(haystack, keywords)) {
      return { careerCategory: category, careerSubCategory: category };
    }
  }

  return { careerCategory: 'Experienced Professionals', careerSubCategory: 'Engineering' };
}

function inferCareerCategory(job = {}, context = {}) {
  const companyName = normalizeText(job.company_name || context.companyName || '');
  const mapped = mapCompanyCareerCategory(companyName, job.job_title, job.job_description);
  if (mapped) {
    return mapped;
  }

  return inferKeywordCategory(job.job_title, job.job_description, job.skills, job.work_mode);
}

function isLikelyJobApplyUrl(applyUrl, sourceUrl = '') {
  const normalizedUrl = normalizeText(applyUrl);
  if (!normalizedUrl) {
    return false;
  }

  try {
    const parsed = new URL(normalizedUrl);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return false;
    }

    const normalizedPath = parsed.pathname.replace(/\/+$/, '').toLowerCase() || '/';
    const normalizedHref = parsed.toString().toLowerCase();

    if (containsAnyTerm(normalizedHref, AUTH_BLOCKED_TERMS)) {
      return false;
    }

    if (containsAnyTerm(normalizedHref, ['privacy', 'terms', 'cookie', 'talent-network', 'talent-community', 'job-alert'])) {
      return false;
    }

    if (sourceUrl) {
      try {
        const source = new URL(sourceUrl);
        const normalizedSource = source.toString().replace(/\/+$/, '').toLowerCase();
        if (normalizedHref.replace(/\/+$/, '') === normalizedSource) {
          return false;
        }
      } catch (_error) {
        // Ignore invalid source URL here.
      }
    }

    const isGenericLandingPath = [
      '/',
      '/careers',
      '/career',
      '/jobs',
      '/job',
      '/job-search',
      '/search-jobs',
      '/careers-home'
    ].includes(normalizedPath);

    if (isGenericLandingPath && !parsed.search) {
      return false;
    }

    return /(job|apply|opening|opportunit|requisition|vacan|position|career)/i.test(normalizedHref)
      || /[0-9]{3,}/.test(normalizedHref)
      || Boolean(parsed.search)
      || parsed.pathname.split('/').filter(Boolean).length >= 2;
  } catch (_error) {
    return false;
  }
}

function validateImportedCompanyJob(job = {}, context = {}) {
  const companyName = normalizeText(job.company_name || context.companyName || '');
  const jobTitle = normalizeText(job.job_title || '');
  const location = normalizeText(job.location || '');
  const applyUrl = normalizeText(job.apply_url || '');
  const sourceText = [context.companyName, job.source_url, applyUrl].map((value) => normalizeText(value)).filter(Boolean).join(' | ');

  if (!jobTitle || !companyName || !applyUrl) {
    return { isValid: false, reason: 'invalid_title', portalAccessStatus: '' };
  }

  const accessStatus = getPortalAccessState(`${jobTitle} ${sourceText}`);
  if (accessStatus) {
    return { isValid: false, reason: 'sign_in_required', portalAccessStatus: accessStatus };
  }

  if (containsAnyTerm(`${jobTitle} ${location} ${sourceText}`, NON_INDIA_LOCATION_TERMS)) {
    return { isValid: false, reason: 'non_india', portalAccessStatus: '' };
  }

  if (containsAnyTerm(jobTitle, INVALID_TITLE_TERMS) || containsForeignOrNonAsciiTitle(jobTitle)) {
    return { isValid: false, reason: 'invalid_title', portalAccessStatus: '' };
  }

  if (!location) {
    return { isValid: false, reason: 'location_unknown', portalAccessStatus: '' };
  }

  const classification = classifyIndiaLocation(location);
  if (classification.status === 'non-india') {
    return { isValid: false, reason: 'non_india', portalAccessStatus: '' };
  }

  if (classification.status !== 'india') {
    return { isValid: false, reason: 'location_unknown', portalAccessStatus: '' };
  }

  if (!isLikelyJobApplyUrl(applyUrl, context.sourceUrl || job.source_url || '')) {
    return { isValid: false, reason: 'invalid_title', portalAccessStatus: '' };
  }

  const categoryInfo = inferCareerCategory({
    ...job,
    company_name: companyName,
    job_title: jobTitle
  }, { companyName });
  const employmentType = normalizeText(job.employment_type || inferEmploymentType(job.job_type, jobTitle, job.job_description));
  const experienceLevel = normalizeText(job.experience_level || inferExperienceLevel(job.experience, jobTitle, job.job_description));
  const workMode = normalizeText(job.work_mode || inferWorkMode(job.work_mode, job.job_description, job.location));
  const jobType = normalizeText(job.job_type || inferJobType(employmentType, experienceLevel, jobTitle));

  return {
    isValid: true,
    reason: '',
    portalAccessStatus: '',
    normalizedJob: {
      ...job,
      company_name: companyName,
      job_title: jobTitle,
      career_category: normalizeText(job.career_category || categoryInfo.careerCategory),
      career_sub_category: normalizeText(job.career_sub_category || categoryInfo.careerSubCategory),
      employment_type: employmentType || 'Full Time',
      experience_level: experienceLevel,
      location: location || classification.match || 'India',
      job_location: location || classification.match || 'India',
      country: 'India',
      job_type: jobType || 'Full Time',
      work_mode: workMode || 'Onsite',
      source_company: normalizeText(job.source_company || companyName),
      source_portal: normalizeText(job.source_portal || companyName),
      portal_access_status: normalizeText(job.portal_access_status || ''),
      job_status: normalizeText(job.job_status || 'Active') || 'Active',
      posted_date: job.posted_date || '',
      expiry_date: job.expiry_date || '',
      last_synced_at: job.last_synced_at || null,
      is_india_job: true,
      is_valid_job: true,
      apply_url: applyUrl
    }
  };
}

function extractLocationText(locationValue) {
  if (!locationValue) {
    return '';
  }

  const values = Array.isArray(locationValue) ? locationValue : [locationValue];
  const parts = values
    .map((value) => {
      if (!value) {
        return '';
      }
      if (typeof value === 'string') {
        return stripHtml(value);
      }
      if (typeof value === 'object') {
        if (value.name) {
          return stripHtml(value.name);
        }
        if (value.address) {
          const address = value.address;
          if (typeof address === 'string') {
            return stripHtml(address);
          }
          return [
            address.addressLocality,
            address.addressRegion,
            address.addressCountry
          ]
            .map((item) => stripHtml(item))
            .filter(Boolean)
            .join(', ');
        }
        return stripHtml(value.addressLocality || value.addressRegion || value.addressCountry || value.jobLocationType);
      }
      return '';
    })
    .filter(Boolean);

  return parts.join(' / ');
}

function extractSkillsText(value) {
  if (!value) {
    return '';
  }

  if (Array.isArray(value)) {
    return value.map((item) => extractSkillsText(item)).filter(Boolean).join(', ');
  }

  if (typeof value === 'object') {
    if (value.name) {
      return extractSkillsText(value.name);
    }
    if (value.keyword) {
      return extractSkillsText(value.keyword);
    }
  }

  return stripHtml(value);
}

function parseDateValue(value) {
  if (!value) {
    return '';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toISOString().slice(0, 10);
}

function parseFlexibleDateValue(value) {
  const normalized = normalizeText(value);
  if (!normalized) {
    return '';
  }

  const isoValue = parseDateValue(normalized);
  if (isoValue) {
    return isoValue;
  }

  const match = normalized.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (!match) {
    return '';
  }

  const month = Number.parseInt(match[1], 10);
  const day = Number.parseInt(match[2], 10);
  const rawYear = Number.parseInt(match[3], 10);
  const year = rawYear < 100 ? 2000 + rawYear : rawYear;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toISOString().slice(0, 10);
}

function toJobPosting(node, source, pageUrl) {
  const companyName = normalizeText(source.company_name || node.hiringOrganization?.name || 'Company');
  const jobTitle = normalizeText(node.title || node.name || node.jobTitle || '');
  const location = extractLocationText(node.jobLocation || node.applicantLocationRequirements || node.jobLocationType);
  const applyUrl = normalizeText(
    node.url ||
    node.sameAs ||
    node.mainEntityOfPage?.['@id'] ||
    node.mainEntityOfPage?.url ||
    node.hiringOrganization?.url ||
    pageUrl
  );
  const jobId = normalizeText(
    node.identifier?.value ||
    node.identifier?.name ||
    node.identifier ||
    node.jobId ||
    node['@id'] ||
    ''
  );

  const description = stripHtml(node.description || '');
  const companyLogo = normalizeText(node.hiringOrganization?.logo || node.hiringOrganization?.image || node.image || '');
  const postedDate = parseDateValue(node.datePosted) || new Date().toISOString().slice(0, 10);

  const keywords = extractSkillsText(node.keywords || node.occupationalCategory || node.skills || node.category);
  const fallbackDescription = description || `${companyName} career opening`;
  const experienceValue = normalizeText(node.experience || node.experienceLevel || node.seniority || '');
  const employmentType = inferEmploymentType(node.employmentType || node.jobType || '', jobTitle, description);
  const experienceLevel = inferExperienceLevel(experienceValue, jobTitle, description);
  const workMode = inferWorkMode(
    node.jobLocationType,
    node.applicantLocationRequirements ? 'Remote' : '',
    description,
    location
  );
  const jobType = inferJobType(employmentType, experienceLevel, jobTitle);
  const { careerCategory, careerSubCategory } = inferCareerCategory({
    company_name: companyName,
    job_title: jobTitle,
    job_description: fallbackDescription,
    skills: keywords
  }, { companyName });

  return {
    company_name: companyName,
    job_title: jobTitle || `${companyName} Opening`,
    location,
    career_category: careerCategory,
    career_sub_category: careerSubCategory,
    employment_type: employmentType,
    experience_level: experienceLevel,
    job_location: location,
    country: 'India',
    experience: experienceValue,
    skills: keywords,
    job_description: fallbackDescription,
    apply_url: applyUrl,
    source_url: normalizeText(source.source_url),
    company_logo: companyLogo,
    job_type: jobType,
    work_mode: workMode,
    source_company: companyName,
    source_portal: companyName,
    portal_access_status: '',
    job_status: 'Active',
    posted_date: postedDate,
    expiry_date: '',
    is_india_job: true,
    is_valid_job: true,
    status: 'active',
    job_id: jobId || applyUrl
  };
}

function collectJobPostings(node, source, pageUrl, results, visited = new WeakSet()) {
  if (!node || typeof node !== 'object') {
    return;
  }

  if (visited.has(node)) {
    return;
  }
  visited.add(node);

  if (Array.isArray(node)) {
    node.forEach((item) => collectJobPostings(item, source, pageUrl, results, visited));
    return;
  }

  const typeValue = node['@type'] || node.type;
  const typeList = Array.isArray(typeValue) ? typeValue : [typeValue];
  if (typeList.map((value) => normalizeText(value).toLowerCase()).includes('jobposting')) {
    const job = toJobPosting(node, source, pageUrl);
    if (job.job_title) {
      results.push(job);
    }
  }

  if (node['@graph']) {
    collectJobPostings(node['@graph'], source, pageUrl, results, visited);
  }

  Object.values(node).forEach((value) => {
    if (value && typeof value === 'object') {
      collectJobPostings(value, source, pageUrl, results, visited);
    }
  });
}

function extractJsonLdJobs(html, source, pageUrl) {
  const results = [];
  const scripts = [...String(html || '').matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];

  for (const script of scripts) {
    const raw = normalizeText(script[1]);
    if (!raw) {
      continue;
    }

    try {
      const parsed = JSON.parse(raw);
      collectJobPostings(parsed, source, pageUrl, results);
    } catch (_error) {
      // Ignore malformed JSON-LD and fall back to HTML heuristics.
    }
  }

  return results;
}

function extractAnchoredJobs(html, source, pageUrl) {
  const results = [];
  const anchorRegex = /<a\b([^>]*href=["']([^"']+)["'][^>]*)>([\s\S]*?)<\/a>/gi;
  const jobKeywords = /(job|career|opening|role|vacan|position|hiring|opportunity)/i;

  for (const match of String(html || '').matchAll(anchorRegex)) {
    const href = normalizeText(match[2]);
    const innerHtml = match[3] || '';
    const text = stripHtml(innerHtml);
    if (!href || !text || text.length < 4) {
      continue;
    }

    const lowerHref = href.toLowerCase();
    const lowerText = text.toLowerCase();
    if (!jobKeywords.test(lowerHref) && !jobKeywords.test(lowerText)) {
      continue;
    }

    const detectedLocation = detectIndiaLocation(text);

    const job = {
      company_name: normalizeText(source.company_name || 'Company'),
      job_title: text.slice(0, 180),
      location: detectedLocation,
      career_category: '',
      career_sub_category: '',
      employment_type: 'Full Time',
      experience_level: '',
      job_location: detectedLocation,
      country: 'India',
      experience: '',
      skills: '',
      job_description: text,
      apply_url: absoluteUrl(pageUrl, href),
      source_url: normalizeText(source.source_url),
      company_logo: '',
      job_type: 'Full Time',
      work_mode: inferWorkMode(text),
      source_company: normalizeText(source.company_name || 'Company'),
      source_portal: normalizeText(source.company_name || 'Company'),
      portal_access_status: '',
      job_status: 'Active',
      posted_date: new Date().toISOString().slice(0, 10),
      expiry_date: '',
      is_india_job: true,
      is_valid_job: true,
      status: 'active',
      job_id: absoluteUrl(pageUrl, href)
    };

    results.push(job);
  }

  return results;
}

function extractCardJobs(html, source, pageUrl) {
  const results = [];
  const cardRegex = /<div[^>]*class=["'][^"']*card-job[^"']*["'][^>]*data-id=["']([^"']+)["'][^>]*>([\s\S]*?)<\/div>\s*<\/div>/gi;

  for (const match of String(html || '').matchAll(cardRegex)) {
    const jobId = normalizeText(match[1]);
    const block = match[2] || '';
    const titleMatch = block.match(/<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
    if (!titleMatch) {
      continue;
    }

    const applyUrl = absoluteUrl(pageUrl, titleMatch[1]);
    const jobTitle = stripHtml(titleMatch[2]);
    const metaItems = [...block.matchAll(/<li[^>]*class=["'][^"']*list-inline-item[^"']*["'][^>]*>([\s\S]*?)<\/li>/gi)]
      .map((item) => stripHtml(item[1]))
      .filter(Boolean);
    const location = metaItems[0] || '';
    const category = metaItems[1] || '';
    const workMode = inferWorkMode(block, category, location);
    const { careerCategory, careerSubCategory } = inferCareerCategory({
      company_name: normalizeText(source.company_name || 'Company'),
      job_title: jobTitle,
      job_description: `${jobTitle} ${category} ${location}`.trim(),
      skills: category
    }, { companyName: source.company_name || '' });

    results.push({
      company_name: normalizeText(source.company_name || 'Company'),
      job_title: jobTitle,
      location,
      career_category: careerCategory,
      career_sub_category: careerSubCategory || category,
      employment_type: 'Full Time',
      experience_level: inferExperienceLevel(jobTitle, category),
      job_location: location,
      country: 'India',
      experience: '',
      skills: category,
      job_description: `${jobTitle}${category ? ` | ${category}` : ''}${location ? ` | ${location}` : ''}`,
      apply_url: applyUrl,
      source_url: normalizeText(source.source_url),
      company_logo: '',
      job_type: 'Full Time',
      work_mode: workMode,
      source_company: normalizeText(source.company_name || 'Company'),
      source_portal: normalizeText(source.company_name || 'Company'),
      portal_access_status: '',
      job_status: 'Active',
      posted_date: new Date().toISOString().slice(0, 10),
      expiry_date: '',
      is_india_job: true,
      is_valid_job: true,
      status: 'active',
      job_id: jobId || applyUrl
    });
  }

  return results;
}

function extractJobsFromHtml(html, source, pageUrl) {
  const jobs = [];
  jobs.push(...extractJsonLdJobs(html, source, pageUrl));

  if (!jobs.length) {
    jobs.push(...extractCardJobs(html, source, pageUrl));
  }

  if (!jobs.length) {
    jobs.push(...extractAnchoredJobs(html, source, pageUrl));
  }

  const seen = new Set();
  return jobs.filter((job) => {
    const signature = getJobSignature(job);
    if (seen.has(signature)) {
      return false;
    }
    seen.add(signature);
    return Boolean(job.job_title && job.apply_url);
  });
}

function detectPortalPlatform(html = '', pageUrl = '', source = {}) {
  const mappedSource = getCompanySourceMappingByName(source.company_name || '');
  if (mappedSource?.adapter) {
    return mappedSource.adapter;
  }

  const combined = `${html} ${pageUrl} ${source.source_url || ''}`.toLowerCase();

  if (combined.includes('/platform/js/j2w/') || combined.includes('/services/recruiting/v1/jobs') || combined.includes('successfactors')) {
    return 'successfactors';
  }
  if (combined.includes('greenhouse.io') || combined.includes('boards.greenhouse.io')) {
    return 'greenhouse';
  }
  if (combined.includes('lever.co') || combined.includes('postings.lever.co')) {
    return 'lever';
  }
  if (combined.includes('workdayjobs') || combined.includes('/wday/cxs/') || combined.includes('/wday/') && combined.includes('/jobs')) {
    return 'workday';
  }

  return 'custom_html';
}

function decodeResponseBuffer(buffer, encoding = '') {
  const normalized = String(encoding || '').toLowerCase();
  if (normalized.includes('br')) {
    return zlib.brotliDecompressSync(buffer);
  }
  if (normalized.includes('gzip')) {
    return zlib.gunzipSync(buffer);
  }
  if (normalized.includes('deflate')) {
    return zlib.inflateSync(buffer);
  }
  return buffer;
}

function requestUrl(url, options = {}) {
  const requestUrlValue = normalizeText(url);
  const parsed = new URL(requestUrlValue);
  const client = parsed.protocol === 'http:' ? http : https;
  const requestHeaders = {
    Accept: options.accept || '*/*',
    'Accept-Encoding': 'gzip, deflate, br',
    'User-Agent': options.userAgent || 'MJOrbitJobCollector/1.0 (+https://mjorbit.local)',
    ...options.headers
  };

  const requestBody = options.body ? Buffer.from(String(options.body), 'utf8') : null;
  if (requestBody && !requestHeaders['Content-Length']) {
    requestHeaders['Content-Length'] = String(requestBody.length);
  }

  return new Promise((resolve, reject) => {
    const request = client.request(requestUrlValue, {
      method: options.method || 'GET',
      headers: requestHeaders,
      rejectUnauthorized: options.rejectUnauthorized === true
    }, (response) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => {
        const rawBuffer = Buffer.concat(chunks);
        let decodedBuffer = rawBuffer;
        try {
          decodedBuffer = decodeResponseBuffer(rawBuffer, response.headers['content-encoding']);
        } catch (_error) {
          decodedBuffer = rawBuffer;
        }

        const text = decodedBuffer.toString('utf8');
        resolve({
          ok: response.statusCode >= 200 && response.statusCode < 300,
          status: response.statusCode || 0,
          headers: response.headers || {},
          text,
          json: () => JSON.parse(text),
          finalUrl: requestUrlValue
        });
      });
    });

    request.on('error', reject);
    if (requestBody) {
      request.write(requestBody);
    }
    request.end();
  });
}

function extractSuccessFactorsConfig(html = '', pageUrl = '') {
  const csrfTokenMatch = String(html).match(/X-CSRF-Token"\s*:\s*"([^"]+)"/i);
  const localeMatch = String(html).match(/['"]locale['"]\s*:\s*['"]([^'"]+)['"]/i);

  return {
    csrfToken: csrfTokenMatch ? csrfTokenMatch[1] : '',
    locale: localeMatch ? localeMatch[1] : 'en_US',
    apiUrl: `${new URL(pageUrl).origin}/services/recruiting/v1/jobs`
  };
}

function buildXmlFeedUrl(sourceUrl = '', source = {}) {
  const normalizedSourceUrl = normalizeText(sourceUrl);
  const companyName = normalizeText(source.company_name || '').toLowerCase();

  if (companyName.includes('cognizant')) {
    return absoluteUrl(normalizedSourceUrl, './xml/?rss=true');
  }

  return normalizedSourceUrl;
}

function parseXmlTag(block = '', tagName = '') {
  const pattern = new RegExp(`<${tagName}>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = String(block || '').match(pattern);
  if (!match) {
    return '';
  }

  return normalizeText(
    match[1]
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
  );
}

function toXmlFeedJob(jobXml = '', source = {}) {
  const companyName = normalizeText(source.company_name || parseXmlTag(jobXml, 'company') || 'Company');
  const city = parseXmlTag(jobXml, 'city');
  const state = parseXmlTag(jobXml, 'state');
  const country = parseXmlTag(jobXml, 'country') || 'India';
  const location = [city, state, country].filter(Boolean).join(', ');
  const description = stripHtml(parseXmlTag(jobXml, 'description'));
  const category = parseXmlTag(jobXml, 'category');
  const workMode = inferWorkMode(parseXmlTag(jobXml, 'remotetype'), description, location);
  const employmentType = inferEmploymentType(parseXmlTag(jobXml, 'jobtype'), description);
  const experienceLevel = inferExperienceLevel(description, parseXmlTag(jobXml, 'title'));
  const { careerCategory, careerSubCategory } = inferCareerCategory({
    company_name: companyName,
    job_title: parseXmlTag(jobXml, 'title'),
    job_description: description,
    skills: category
  }, { companyName });

  return {
    company_name: companyName,
    job_title: parseXmlTag(jobXml, 'title'),
    location,
    career_category: careerCategory,
    career_sub_category: careerSubCategory || category,
    employment_type: employmentType,
    experience_level: experienceLevel,
    job_location: location,
    country,
    experience: '',
    skills: category,
    job_description: description,
    apply_url: parseXmlTag(jobXml, 'url'),
    source_url: normalizeText(source.source_url),
    company_logo: '',
    job_type: inferJobType(employmentType, experienceLevel, parseXmlTag(jobXml, 'title')),
    work_mode: workMode,
    source_company: companyName,
    source_portal: companyName,
    portal_access_status: '',
    job_status: 'Active',
    posted_date: parseDateValue(parseXmlTag(jobXml, 'date')) || parseFlexibleDateValue(parseXmlTag(jobXml, 'date')),
    expiry_date: '',
    is_india_job: true,
    is_valid_job: true,
    status: 'active',
    job_id: parseXmlTag(jobXml, 'requisitionid') || parseXmlTag(jobXml, 'referencenumber') || parseXmlTag(jobXml, 'apijobid') || parseXmlTag(jobXml, 'url')
  };
}

async function collectXmlFeedJobs(source, options = {}) {
  const pageSize = Number(options.pageSize) > 0 ? Number(options.pageSize) : DEFAULT_PAGE_SIZE;
  const maxPages = Number(options.maxPages) > 0 ? Number(options.maxPages) : MAX_PAGE_LIMIT;
  const companyName = normalizeText(source.company_name || 'Company');
  const feedUrl = buildXmlFeedUrl(source.source_url || '', source);
  const pages = [];
  let totalPortalJobsFound = 0;
  let totalJobsAfterParsing = 0;
  let totalJobsAfterIndiaFilter = 0;
  let totalJobsAfterValidation = 0;
  let totalSkippedNonIndia = 0;
  let totalSkippedInvalidTitle = 0;
  let totalSkippedSignInRequired = 0;
  let totalSkippedLocationUnknown = 0;

  try {
    const response = await fetchPage(feedUrl, { accept: 'application/xml,text/xml;q=0.9,*/*;q=0.8' });
    const rawJobs = [...String(response.html || '').matchAll(/<job>([\s\S]*?)<\/job>/gi)].map((match) => match[1]);
    const normalizedJobs = rawJobs.map((jobXml) => toXmlFeedJob(jobXml, source));
    const validJobs = [];

    for (const job of normalizedJobs) {
      const validation = validateImportedCompanyJob(job, {
        companyName,
        sourceUrl: source.source_url
      });

      if (!validation.isValid) {
        if (validation.reason === 'non_india') {
          totalSkippedNonIndia += 1;
          continue;
        }
        if (validation.reason === 'location_unknown') {
          totalSkippedLocationUnknown += 1;
          continue;
        }
        if (validation.reason === 'sign_in_required') {
          totalSkippedSignInRequired += 1;
          continue;
        }
        totalSkippedInvalidTitle += 1;
        continue;
      }

      validJobs.push(validation.normalizedJob);
    }

    totalPortalJobsFound = rawJobs.length;
    totalJobsAfterParsing = normalizedJobs.length;
    totalJobsAfterIndiaFilter = normalizedJobs.length - totalSkippedNonIndia - totalSkippedLocationUnknown;
    totalJobsAfterValidation = validJobs.length;
    pages.push({
      pageNumber: 1,
      pageUrl: feedUrl,
      jobsFound: totalPortalJobsFound,
      jobsAfterParsing: totalJobsAfterParsing,
      jobsAfterIndiaFilter: totalJobsAfterIndiaFilter,
      jobsAfterValidation: totalJobsAfterValidation,
      eligibleJobsFound: validJobs.length,
      skippedNonIndia: totalSkippedNonIndia,
      skippedInvalidTitle: totalSkippedInvalidTitle,
      skippedSignInRequired: totalSkippedSignInRequired,
      skippedLocationUnknown: totalSkippedLocationUnknown,
      nextPageUrl: '',
      error: ''
    });

    return {
      jobs: validJobs,
      pages,
      totalFetched: totalPortalJobsFound,
      totalIndiaJobs: validJobs.length,
      totalPortalJobsFound,
      totalJobsAfterParsing,
      totalJobsAfterIndiaFilter,
      totalJobsAfterValidation,
      totalSkippedNonIndia,
      totalSkippedInvalidTitle,
      totalSkippedSignInRequired,
      totalSkippedLocationUnknown,
      totalFailed: 0,
      totalPagesReached: 1,
      portalAccessStatus: validJobs.length ? PORTAL_ACCESS_STATUS.PUBLIC : PORTAL_ACCESS_STATUS.NO_JOBS,
      portalAccessLabel: getPortalAccessStatusLabel(validJobs.length ? PORTAL_ACCESS_STATUS.PUBLIC : PORTAL_ACCESS_STATUS.NO_JOBS),
      portalAccessMessage: buildPortalAccessMessage(validJobs.length ? PORTAL_ACCESS_STATUS.PUBLIC : PORTAL_ACCESS_STATUS.NO_JOBS, companyName),
      pageSize,
      maxPages
    };
  } catch (error) {
    pages.push({
      pageNumber: 1,
      pageUrl: feedUrl,
      jobsFound: 0,
      jobsAfterParsing: 0,
      jobsAfterIndiaFilter: 0,
      jobsAfterValidation: 0,
      eligibleJobsFound: 0,
      skippedNonIndia: 0,
      skippedInvalidTitle: 0,
      skippedSignInRequired: 0,
      skippedLocationUnknown: 0,
      nextPageUrl: '',
      error: error.message
    });

    return {
      jobs: [],
      pages,
      totalFetched: 0,
      totalIndiaJobs: 0,
      totalPortalJobsFound: 0,
      totalJobsAfterParsing: 0,
      totalJobsAfterIndiaFilter: 0,
      totalJobsAfterValidation: 0,
      totalSkippedNonIndia: 0,
      totalSkippedInvalidTitle: 0,
      totalSkippedSignInRequired: 0,
      totalSkippedLocationUnknown: 0,
      totalFailed: 1,
      totalPagesReached: 1,
      portalAccessStatus: PORTAL_ACCESS_STATUS.FAILED,
      portalAccessLabel: getPortalAccessStatusLabel(PORTAL_ACCESS_STATUS.FAILED),
      portalAccessMessage: buildPortalAccessMessage(PORTAL_ACCESS_STATUS.FAILED, companyName),
      pageSize,
      maxPages
    };
  }
}

function buildSuccessFactorsLocation(response = {}) {
  const values = [
    ...(Array.isArray(response.jobLocationShort) ? response.jobLocationShort : []),
    ...(Array.isArray(response.sfstd_jobLocation_obj) ? response.sfstd_jobLocation_obj : []),
    ...(Array.isArray(response.jobLocationState) ? response.jobLocationState : []),
    ...(Array.isArray(response.jobLocationCountry) ? response.jobLocationCountry : [])
  ];

  return stripHtml(unique(values.map((value) => stripHtml(value)).filter(Boolean)).join(', '));
}

function toSuccessFactorsJob(response = {}, source = {}, context = {}) {
  const companyName = normalizeText(source.company_name || 'Company');
  const title = normalizeText(response.unifiedStandardTitle || response.title || response.jobTitle || '');
  const locale = normalizeText(context.locale || 'en_US');
  const jobId = normalizeText(response.id || '');
  const slug = normalizeText(response.unifiedUrlTitle || response.urlTitle || title.replace(/\s+/g, '-'));
  const origin = new URL(context.pageUrl || source.source_url || 'https://example.com').origin;
  const location = buildSuccessFactorsLocation(response);
  const category = normalizeText(Array.isArray(response.custRMKMappingPicklist) ? response.custRMKMappingPicklist[0] : response.custRMKMappingPicklist);
  const description = [
    title,
    location,
    category
  ].filter(Boolean).join(' | ');

  return {
    company_name: companyName,
    job_title: title,
    location,
    career_category: '',
    career_sub_category: category,
    employment_type: inferEmploymentType(title, category),
    experience_level: inferExperienceLevel(title, category),
    job_location: location,
    country: normalizeText(Array.isArray(response.jobLocationCountry) ? response.jobLocationCountry[0] : response.jobLocationCountry) || 'India',
    experience: '',
    skills: category,
    job_description: description,
    apply_url: `${origin}/job/${slug || 'job'}/${jobId}-${locale}`,
    source_url: normalizeText(source.source_url),
    company_logo: '',
    job_type: inferJobType('', '', title),
    work_mode: inferWorkMode(title, description, location),
    source_company: companyName,
    source_portal: companyName,
    portal_access_status: '',
    job_status: 'Active',
    posted_date: parseFlexibleDateValue(response.unifiedStandardStart) || new Date().toISOString().slice(0, 10),
    expiry_date: parseFlexibleDateValue(response.unifiedStandardEnd),
    is_india_job: true,
    is_valid_job: true,
    status: 'active',
    job_id: jobId || title
  };
}

async function fetchPage(url, options = {}) {
  const response = await requestUrl(url, {
    method: options.method || 'GET',
    headers: options.headers,
    body: options.body,
    accept: options.accept || 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
  });

  if ([301, 302, 303, 307, 308].includes(response.status) && response.headers.location && (options.redirectDepth || 0) < 5) {
    const redirectedUrl = absoluteUrl(url, response.headers.location);
    return fetchPage(redirectedUrl, {
      ...options,
      redirectDepth: (options.redirectDepth || 0) + 1
    });
  }

  if (!response.ok) {
    throw new Error(`Failed to load ${url} (${response.status})`);
  }

  return {
    html: response.text,
    finalUrl: response.finalUrl,
    headers: response.headers
  };
}

async function fetchJson(url, options = {}) {
  const response = await requestUrl(url, {
    method: options.method || 'GET',
    headers: options.headers,
    body: options.body,
    accept: 'application/json,text/plain,*/*'
  });

  if ([301, 302, 303, 307, 308].includes(response.status) && response.headers.location && (options.redirectDepth || 0) < 5) {
    const redirectedUrl = absoluteUrl(url, response.headers.location);
    return fetchJson(redirectedUrl, {
      ...options,
      method: response.status === 303 ? 'GET' : (options.method || 'GET'),
      redirectDepth: (options.redirectDepth || 0) + 1
    });
  }

  if (!response.ok) {
    throw new Error(`Failed to load ${url} (${response.status})`);
  }

  return {
    data: response.json(),
    finalUrl: response.finalUrl,
    headers: response.headers
  };
}

async function collectSuccessFactorsJobs(source, options = {}, bootstrapPage = {}) {
  const pageSize = Number(options.pageSize) > 0 ? Number(options.pageSize) : DEFAULT_PAGE_SIZE;
  const maxPages = Number(options.maxPages) > 0 ? Number(options.maxPages) : MAX_PAGE_LIMIT;
  const companyName = normalizeText(source.company_name || 'Company');
  const config = extractSuccessFactorsConfig(bootstrapPage.html || '', bootstrapPage.pageUrl || source.source_url || '');
  const pages = [];
  const jobs = [];
  let totalFetched = 0;
  let totalPagesReached = 0;
  let totalFailed = 0;
  let totalPortalJobsFound = 0;
  let totalJobsAfterParsing = 0;
  let totalJobsAfterIndiaFilter = 0;
  let totalJobsAfterValidation = 0;
  let totalSkippedNonIndia = 0;
  let totalSkippedInvalidTitle = 0;
  let totalSkippedSignInRequired = 0;
  let totalSkippedLocationUnknown = 0;

  for (let pageNumber = 0; pageNumber < maxPages; pageNumber += 1) {
    try {
      const payload = {
        keywords: '',
        locale: config.locale || 'en_US',
        location: '',
        pageNumber,
        size: pageSize,
        sortBy: 'recent'
      };
      const result = await fetchJson(config.apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': config.csrfToken
        },
        body: JSON.stringify(payload)
      });

      const rawJobs = Array.isArray(result.data.jobSearchResult) ? result.data.jobSearchResult : [];
      const normalizedJobs = rawJobs.map((item) => toSuccessFactorsJob(item.response || item, source, {
        locale: config.locale,
        pageUrl: bootstrapPage.pageUrl || source.source_url
      }));
      const pagePortalJobsFound = rawJobs.length;
      const pageJobsAfterParsing = normalizedJobs.length;
      let pageJobsAfterIndiaFilter = 0;
      let pageJobsAfterValidation = 0;
      let pageSkippedNonIndia = 0;
      let pageSkippedInvalidTitle = 0;
      let pageSkippedSignInRequired = 0;
      let pageSkippedLocationUnknown = 0;
      const validJobs = [];

      for (const job of normalizedJobs) {
        const locationState = classifyIndiaLocation(job.location, job.country, job.job_description);
        if (locationState.status === 'non-india') {
          pageSkippedNonIndia += 1;
          continue;
        }
        if (locationState.status !== 'india') {
          pageSkippedLocationUnknown += 1;
          continue;
        }

        pageJobsAfterIndiaFilter += 1;
        const validation = validateImportedCompanyJob(job, {
          companyName,
          sourceUrl: source.source_url
        });
        if (!validation.isValid) {
          if (validation.reason === 'sign_in_required') {
            pageSkippedSignInRequired += 1;
          } else {
            pageSkippedInvalidTitle += 1;
          }
          continue;
        }

        pageJobsAfterValidation += 1;
        validJobs.push(validation.normalizedJob);
      }

      const totalJobs = Number(result.data.totalJobs) || 0;
      const hasMorePages = totalJobs > (pageNumber + 1) * pageSize;
      pages.push({
        pageNumber: pageNumber + 1,
        pageUrl: config.apiUrl,
        jobsFound: pagePortalJobsFound,
        jobsAfterParsing: pageJobsAfterParsing,
        jobsAfterIndiaFilter: pageJobsAfterIndiaFilter,
        jobsAfterValidation: pageJobsAfterValidation,
        eligibleJobsFound: validJobs.length,
        skippedNonIndia: pageSkippedNonIndia,
        skippedInvalidTitle: pageSkippedInvalidTitle,
        skippedSignInRequired: pageSkippedSignInRequired,
        skippedLocationUnknown: pageSkippedLocationUnknown,
        nextPageUrl: hasMorePages ? config.apiUrl : '',
        error: ''
      });

      totalPagesReached += 1;
      totalPortalJobsFound += pagePortalJobsFound;
      totalJobsAfterParsing += pageJobsAfterParsing;
      totalJobsAfterIndiaFilter += pageJobsAfterIndiaFilter;
      totalJobsAfterValidation += pageJobsAfterValidation;
      totalFetched += pagePortalJobsFound;
      totalSkippedNonIndia += pageSkippedNonIndia;
      totalSkippedInvalidTitle += pageSkippedInvalidTitle;
      totalSkippedSignInRequired += pageSkippedSignInRequired;
      totalSkippedLocationUnknown += pageSkippedLocationUnknown;
      jobs.push(...validJobs);

      if (!hasMorePages || !pagePortalJobsFound) {
        break;
      }
    } catch (error) {
      totalFailed += 1;
      pages.push({
        pageNumber: pageNumber + 1,
        pageUrl: config.apiUrl,
        jobsFound: 0,
        jobsAfterParsing: 0,
        jobsAfterIndiaFilter: 0,
        jobsAfterValidation: 0,
        eligibleJobsFound: 0,
        skippedNonIndia: 0,
        skippedInvalidTitle: 0,
        skippedSignInRequired: 0,
        skippedLocationUnknown: 0,
        nextPageUrl: '',
        error: error.message
      });
      break;
    }
  }

  return {
    jobs,
    pages,
    totalFetched,
    totalIndiaJobs: jobs.length,
    totalPortalJobsFound,
    totalJobsAfterParsing,
    totalJobsAfterIndiaFilter,
    totalJobsAfterValidation,
    totalSkippedNonIndia,
    totalSkippedInvalidTitle,
    totalSkippedSignInRequired,
    totalSkippedLocationUnknown,
    totalFailed,
    totalPagesReached,
    portalAccessStatus: jobs.length ? PORTAL_ACCESS_STATUS.PUBLIC : PORTAL_ACCESS_STATUS.NO_JOBS,
    portalAccessLabel: getPortalAccessStatusLabel(jobs.length ? PORTAL_ACCESS_STATUS.PUBLIC : PORTAL_ACCESS_STATUS.NO_JOBS),
    portalAccessMessage: buildPortalAccessMessage(jobs.length ? PORTAL_ACCESS_STATUS.PUBLIC : PORTAL_ACCESS_STATUS.NO_JOBS, companyName),
    pageSize,
    maxPages
  };
}

function parseNextPageUrl(html, pageUrl) {
  const rawHtml = String(html || '');
  const nextMatch = rawHtml.match(/<a[^>]*rel=["']next["'][^>]*href=["']([^"']+)["'][^>]*>/i)
    || rawHtml.match(/<link[^>]*rel=["']next["'][^>]*href=["']([^"']+)["'][^>]*>/i)
    || rawHtml.match(/<a[^>]*aria-label=["'][^"']*next[^"']*["'][^>]*href=["']([^"']+)["'][^>]*>/i)
    || rawHtml.match(/<a[^>]*class=["'][^"']*next[^"']*["'][^>]*href=["']([^"']+)["'][^>]*>/i);

  if (!nextMatch) {
    return '';
  }

  return absoluteUrl(pageUrl, nextMatch[1]);
}

function resolveSourceAdapter(source = {}) {
  const mappedSource = getCompanySourceMappingByName(source.company_name || '');
  return {
    mappedSource,
    adapter: mappedSource?.adapter || detectPortalPlatform('', source.source_url || '', source)
  };
}

async function buildImportedJobsFromSource(source, options = {}) {
  const pageSize = Number(options.pageSize) > 0 ? Number(options.pageSize) : DEFAULT_PAGE_SIZE;
  const maxPages = Number(options.maxPages) > 0 ? Number(options.maxPages) : MAX_PAGE_LIMIT;
  const companyName = normalizeText(source.company_name || 'Company');
  const sourceUrl = normalizeSourceUrl(source.source_url || '', companyName);
  const { mappedSource, adapter } = resolveSourceAdapter(source);

  if (!sourceUrl) {
    return {
      jobs: [],
      pages: [],
      totalFetched: 0,
      totalIndiaJobs: 0,
      totalSkippedNonIndia: 0,
      totalSkippedInvalidTitle: 0,
      totalSkippedSignInRequired: 0,
      totalSkippedLocationUnknown: 0,
      totalFailed: 1,
      failedReason: 'missing_source_url',
      portalAccessStatus: PORTAL_ACCESS_STATUS.FAILED,
      portalAccessMessage: buildPortalAccessMessage(PORTAL_ACCESS_STATUS.FAILED, companyName),
      pageSize,
      maxPages
    };
  }

  const pages = [];
  const pageFingerprints = new Set();
  const jobs = [];
  let totalFetched = 0;
  let totalIndiaJobs = 0;
  let totalSkippedNonIndia = 0;
  let totalSkippedInvalidTitle = 0;
  let totalSkippedSignInRequired = 0;
  let totalSkippedLocationUnknown = 0;
  let totalPortalJobsFound = 0;
  let totalJobsAfterParsing = 0;
  let totalJobsAfterIndiaFilter = 0;
  let totalJobsAfterValidation = 0;
  let failedReason = '';
  let portalAccessStatus = '';
  let portalAccessMessage = '';
  let currentPageUrl = sourceUrl;

  try {
    const bootstrap = await fetchPage(sourceUrl);
    const platform = adapter || detectPortalPlatform(bootstrap.html, bootstrap.finalUrl, source);
    if (platform === 'rss_xml') {
      const xmlFeedResult = await collectXmlFeedJobs({
        ...source,
        source_url: sourceUrl
      }, { pageSize, maxPages });
      return {
        ...xmlFeedResult,
        sourceAdapter: platform,
        sourceType: mappedSource?.type || source.parser_mode || '',
        failedReason: xmlFeedResult.totalFailed ? xmlFeedResult.pages.find((page) => page.error)?.error || '' : ''
      };
    }
    if (platform === 'successfactors') {
      const successFactorsResult = await collectSuccessFactorsJobs({
        ...source,
        source_url: sourceUrl
      }, { pageSize, maxPages }, {
        html: bootstrap.html,
        pageUrl: bootstrap.finalUrl
      });
      return {
        ...successFactorsResult,
        sourceAdapter: platform,
        sourceType: mappedSource?.type || source.parser_mode || '',
        failedReason: successFactorsResult.totalFailed ? successFactorsResult.pages.find((page) => page.error)?.error || '' : ''
      };
    }
  } catch (_error) {
    // Fall back to generic collector below so non-SuccessFactors portals still continue.
  }

  for (let pageNumber = 1; pageNumber <= maxPages; pageNumber += 1) {
    const candidateUrls = pageNumber === 1
      ? unique([sourceUrl, ...buildPageCandidates(sourceUrl, pageNumber, pageSize)])
      : unique([currentPageUrl, ...buildPageCandidates(sourceUrl, pageNumber, pageSize)]);

    let pageHtml = '';
    let pageUrl = '';
    let pageJobs = [];
    let nextPageUrl = '';
    let fetched = false;
    let fetchError = null;

    for (const candidateUrl of candidateUrls) {
      try {
        const result = await fetchPage(candidateUrl);
        const extracted = extractJobsFromHtml(result.html, source, result.finalUrl);
        const fingerprint = extracted
          .map((job) => getJobSignature(job))
          .sort()
          .join('||');

        if (!extracted.length) {
          const accessState = getPortalAccessState(result.html);
          if (accessState) {
            portalAccessStatus = accessState;
            portalAccessMessage = buildPortalAccessMessage(accessState, companyName);
          } else if (!portalAccessStatus) {
            const normalizedHtml = stripHtml(result.html).toLowerCase();
            if (/(no jobs|no openings|no positions|nothing found|no results|no vacancies)/i.test(normalizedHtml)) {
              portalAccessStatus = PORTAL_ACCESS_STATUS.NO_JOBS;
              portalAccessMessage = buildPortalAccessMessage(PORTAL_ACCESS_STATUS.NO_JOBS, companyName);
            }
          }
          fetched = true;
          pageHtml = result.html;
          pageUrl = result.finalUrl;
          nextPageUrl = parseNextPageUrl(result.html, result.finalUrl);
          pageJobs = [];
          break;
        }

        if (fingerprint && pageFingerprints.has(fingerprint)) {
          fetched = true;
          pageHtml = result.html;
          pageUrl = result.finalUrl;
          nextPageUrl = parseNextPageUrl(result.html, result.finalUrl);
          pageJobs = extracted;
          fetchError = new Error('Duplicate page detected');
          break;
        }

        pageFingerprints.add(fingerprint);
        pageHtml = result.html;
        pageUrl = result.finalUrl;
        nextPageUrl = parseNextPageUrl(result.html, result.finalUrl);
        pageJobs = extracted;
        fetched = true;
        break;
      } catch (error) {
        fetchError = error;
      }
    }

    if (!fetched) {
      pages.push({
        pageNumber,
        pageUrl: currentPageUrl,
        jobsFound: 0,
        jobsAfterParsing: 0,
        jobsAfterIndiaFilter: 0,
        jobsAfterValidation: 0,
        nextPageUrl: '',
        error: fetchError ? fetchError.message : 'Unable to load page'
      });
      failedReason = fetchError ? fetchError.message : 'Unable to load page';
      break;
    }

    const pageJobsBeforeDedupe = pageJobs.length;
    const validJobs = [];
    let pageSkippedNonIndia = 0;
    let pageSkippedInvalidTitle = 0;
    let pageSkippedSignInRequired = 0;
    let pageSkippedLocationUnknown = 0;

    for (const job of pageJobs) {
      const validation = validateImportedCompanyJob(job, {
        companyName,
        sourceUrl
      });

      if (validation.isValid) {
        validJobs.push(validation.normalizedJob);
        continue;
      }

      if (validation.reason === 'non_india') {
        pageSkippedNonIndia += 1;
        continue;
      }

      if (validation.reason === 'location_unknown') {
        pageSkippedLocationUnknown += 1;
        continue;
      }

      if (validation.reason === 'sign_in_required') {
        pageSkippedSignInRequired += 1;
        if (!portalAccessStatus) {
          portalAccessStatus = validation.portalAccessStatus || PORTAL_ACCESS_STATUS.SIGN_IN;
          portalAccessMessage = buildPortalAccessMessage(portalAccessStatus, companyName);
        }
        continue;
      }

      pageSkippedInvalidTitle += 1;
    }

    pages.push({
      pageNumber,
      pageUrl,
      jobsFound: pageJobsBeforeDedupe,
      jobsAfterParsing: pageJobsBeforeDedupe,
      jobsAfterIndiaFilter: pageJobsBeforeDedupe - pageSkippedNonIndia - pageSkippedLocationUnknown,
      jobsAfterValidation: validJobs.length,
      eligibleJobsFound: validJobs.length,
      skippedNonIndia: pageSkippedNonIndia,
      skippedInvalidTitle: pageSkippedInvalidTitle,
      skippedSignInRequired: pageSkippedSignInRequired,
      skippedLocationUnknown: pageSkippedLocationUnknown,
      nextPageUrl,
      error: fetchError ? fetchError.message : ''
    });
    totalPortalJobsFound += pageJobsBeforeDedupe;
    totalJobsAfterParsing += pageJobsBeforeDedupe;
    totalJobsAfterIndiaFilter += pageJobsBeforeDedupe - pageSkippedNonIndia - pageSkippedLocationUnknown;
    totalJobsAfterValidation += validJobs.length;
    totalFetched += pageJobsBeforeDedupe;
    totalIndiaJobs += validJobs.length;
    totalSkippedNonIndia += pageSkippedNonIndia;
    totalSkippedInvalidTitle += pageSkippedInvalidTitle;
    totalSkippedSignInRequired += pageSkippedSignInRequired;
    totalSkippedLocationUnknown += pageSkippedLocationUnknown;

    if (fetchError && fetchError.message === 'Duplicate page detected') {
      break;
    }

    if (!pageJobsBeforeDedupe) {
      break;
    }

    validJobs.forEach((job) => {
      jobs.push(job);
    });

    if (nextPageUrl) {
      currentPageUrl = nextPageUrl;
      continue;
    }

    currentPageUrl = buildPageCandidates(sourceUrl, pageNumber + 1, pageSize)[0] || sourceUrl;
  }

  const dedupedJobs = [];
  const seenJobs = new Set();
  for (const job of jobs) {
    const signature = getJobSignature(job);
    if (seenJobs.has(signature)) {
      continue;
    }
    seenJobs.add(signature);
    dedupedJobs.push(job);
  }

  return {
    jobs: dedupedJobs,
    pages,
    totalFetched,
    totalIndiaJobs,
    totalPortalJobsFound,
    totalJobsAfterParsing,
    totalJobsAfterIndiaFilter,
    totalJobsAfterValidation,
    totalSkippedNonIndia,
    totalSkippedInvalidTitle,
    totalSkippedSignInRequired,
    totalSkippedLocationUnknown,
    totalFailed: pages.filter((page) => page.error && page.error !== 'Duplicate page detected').length,
    failedReason: failedReason || pages.find((page) => page.error && page.error !== 'Duplicate page detected')?.error || '',
    sourceAdapter: adapter,
    sourceType: mappedSource?.type || source.parser_mode || '',
    portalAccessStatus: portalAccessStatus || (totalFetched > 0 ? PORTAL_ACCESS_STATUS.PUBLIC : PORTAL_ACCESS_STATUS.NO_JOBS),
    portalAccessLabel: getPortalAccessStatusLabel(portalAccessStatus || (totalFetched > 0 ? PORTAL_ACCESS_STATUS.PUBLIC : PORTAL_ACCESS_STATUS.NO_JOBS)),
    portalAccessMessage: portalAccessMessage || buildPortalAccessMessage(portalAccessStatus || (totalFetched > 0 ? PORTAL_ACCESS_STATUS.PUBLIC : PORTAL_ACCESS_STATUS.NO_JOBS), companyName),
    pageSize,
    maxPages
  };
}

module.exports = {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_LIMIT,
  PORTAL_ACCESS_STATUS,
  buildImportedJobsFromSource,
  commonCategories,
  getPortalAccessStatusLabel,
  getCompanyCollectorConfigs,
  getJobSignature,
  validateImportedCompanyJob
};

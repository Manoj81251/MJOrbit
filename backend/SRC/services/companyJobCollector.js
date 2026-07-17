const pool = require('../config/db');
const { createNotificationsForUsers, NOTIFICATION_TYPES } = require('./notification.service');

const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_LIMIT = 20;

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
  'coimbatore',
  'kochi',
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
  'ncr',
  'kerala',
  'gujarat',
  'rajasthan',
  'madhya pradesh',
  'uttar pradesh'
];

const NON_INDIA_LOCATION_TERMS = [
  'romania',
  'usa',
  'united states',
  'canada',
  'uk',
  'united kingdom',
  'germany',
  'australia',
  'singapore',
  'uae',
  'dubai',
  'europe',
  'mexico',
  'brazil',
  'philippines',
  'malaysia',
  'poland',
  'ireland'
];

const AUTH_BLOCKED_TERMS = [
  'sign in',
  'sign up',
  'login',
  'log in',
  'register',
  'account',
  'create account',
  'join now',
  'new user'
];

const INVALID_TITLE_TERMS = [
  'careers home',
  'talent network',
  'search jobs',
  'job alert',
  'privacy',
  'terms',
  'cookie',
  'cookies',
  'careers site',
  'job search',
  'search results'
];

const NON_INDIA_BLOCKED_TERMS = [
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
  'uae'
];

const FOREIGN_TEXT_BLOCKED_TERMS = ['\u4e2d\u56fd', '\u4e2d\u6587'];

function getCollectorConfigs() {
  return [
    { company: 'Infosys', sourceUrl: 'https://www.infosys.com/careers/' },
    { company: 'TCS', sourceUrl: 'https://www.tcs.com/careers' },
    { company: 'Wipro', sourceUrl: 'https://careers.wipro.com/' },
    { company: 'Accenture', sourceUrl: 'https://www.accenture.com/in-en/careers' },
    { company: 'Capgemini', sourceUrl: 'https://www.capgemini.com/careers/' }
  ];
}

function normalizeText(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim();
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

function getPortalAccessState(text = '') {
  const normalized = normalizeText(text).toLowerCase();
  if (!normalized) {
    return '';
  }

  if (/(sign\s*up|create account|register|join now|new user)/i.test(normalized)) {
    return PORTAL_ACCESS_STATUS.SIGN_UP;
  }

  if (/(sign\s*in|log\s*in|login|account)/i.test(normalized)) {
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
      return `${name} portal requires sign in/sign up. Please configure account access.`;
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

async function getSuperAdminIds() {
  const result = await pool.query(
    `SELECT id FROM admins WHERE role = 'super_admin' AND status = 'active' ORDER BY id ASC`
  );

  return result.rows.map((row) => row.id).filter(Boolean);
}

async function notifyPortalAccessRequired(portal, accessStatus, createdBy = null) {
  if (![PORTAL_ACCESS_STATUS.SIGN_IN, PORTAL_ACCESS_STATUS.SIGN_UP].includes(accessStatus)) {
    return;
  }

  const portalId = Number.parseInt(portal?.id, 10);
  if (!Number.isInteger(portalId)) {
    return;
  }

  const title = `${normalizeText(portal.company_name) || 'Company'} portal requires ${accessStatus === PORTAL_ACCESS_STATUS.SIGN_UP ? 'sign up' : 'sign in'}`;
  const alreadyNotified = await pool.query(
    `
      SELECT 1
      FROM notifications
      WHERE entity_type = 'company_portal_access'
        AND entity_id = $1
        AND title = $2
        AND role_scope = 'SUPER_ADMIN'
        AND created_at::date = CURRENT_DATE
      LIMIT 1
    `,
    [portalId, title]
  );

  if (alreadyNotified.rows.length) {
    return;
  }

  const superAdminIds = await getSuperAdminIds();
  if (!superAdminIds.length) {
    return;
  }

  const message = `${normalizeText(portal.company_name) || 'This portal'} portal requires sign in/sign up. Please configure account access.`;

  await createNotificationsForUsers({
    actorId: createdBy,
    title,
    message,
    type: NOTIFICATION_TYPES.SYSTEM,
    entityType: 'company_portal_access',
    entityId: portalId,
    userIds: superAdminIds,
    roleScope: 'SUPER_ADMIN'
  });
}

function createLocationHaystack(...values) {
  return values
    .map((value) => normalizeText(value).toLowerCase())
    .filter(Boolean)
    .join(' ');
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
    const blockedPathTerms = [
      '/login',
      '/signin',
      '/sign-in',
      '/signup',
      '/sign-up',
      '/register',
      '/account',
      '/privacy',
      '/terms',
      '/cookie',
      '/cookies',
      '/talent-network',
      '/job-alert',
      '/search'
    ];

    if (AUTH_BLOCKED_TERMS.some((term) => normalizedHref.includes(term.replace(/\s+/g, '')) || normalizedHref.includes(term))) {
      return false;
    }

    if (INVALID_TITLE_TERMS.some((term) => normalizedHref.includes(term.replace(/\s+/g, '-')) || normalizedHref.includes(term.replace(/\s+/g, '')))) {
      return false;
    }

    if (blockedPathTerms.some((term) => normalizedPath === term || normalizedPath.startsWith(`${term}/`))) {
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
        // Ignore invalid source URLs here; create/update handlers validate them separately.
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
      '/careers-home',
      '/careershome'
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
  const sourceText = [
    context.companyName,
    job.source_portal,
  ].map((value) => normalizeText(value)).filter(Boolean).join(' | ');
  const urlText = [
    context.portalUrl,
    job.source_url,
    applyUrl
  ].map((value) => normalizeText(value)).filter(Boolean).join(' | ');

  if (!jobTitle) {
    return { isValid: false, reason: 'invalid_title', portalAccessStatus: '' };
  }

  if (!companyName || !applyUrl) {
    return { isValid: false, reason: 'invalid_title', portalAccessStatus: '' };
  }

  const accessStatus = getPortalAccessState(`${jobTitle} ${sourceText} ${urlText}`);
  if (accessStatus) {
    return {
      isValid: false,
      reason: 'sign_in_required',
      portalAccessStatus: accessStatus
    };
  }

  if (containsAnyTerm(`${jobTitle} ${sourceText} ${location}`, NON_INDIA_BLOCKED_TERMS)) {
    return { isValid: false, reason: 'non_india', portalAccessStatus: '' };
  }

  if (containsAnyTerm(`${jobTitle} ${sourceText}`, INVALID_TITLE_TERMS) || containsForeignOrNonAsciiTitle(jobTitle)) {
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

  if (!isLikelyJobApplyUrl(applyUrl, context.portalUrl || context.sourceUrl || job.source_url || '')) {
    return { isValid: false, reason: 'invalid_title', portalAccessStatus: '' };
  }

  return {
    isValid: true,
    reason: '',
    portalAccessStatus: '',
    normalizedJob: {
      ...job,
      company_name: companyName,
      job_title: jobTitle,
      location: location || classification.match || 'India',
      apply_url: applyUrl,
      country: 'India'
    }
  };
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

const INDIA_LOCATION_PATTERNS = [
  'india',
  'pan india',
  'across india',
  'remote in india',
  'work from home in india',
  'bengaluru',
  'bangalore',
  'hyderabad',
  'chennai',
  'pune',
  'mumbai',
  'noida',
  'gurugram',
  'gurgaon',
  'delhi',
  'new delhi',
  'kolkata',
  'ahmedabad',
  'kochi',
  'thiruvananthapuram',
  'trivandrum',
  'jaipur',
  'indore',
  'mysore',
  'bhubaneswar',
  'coimbatore',
  'visakhapatnam',
  'vadodara',
  'nagpur',
  'surat',
  'remote - india',
  'hybrid - india'
];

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

function toJobPosting(node, source, pageUrl) {
  const companyName = normalizeText(source.company_name || node.hiringOrganization?.name || 'Company');
  const jobTitle = normalizeText(node.title || node.name || node.jobTitle || '');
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
  const explicitLocation = extractLocationText(node.jobLocation || node.applicantLocationRequirements || node.jobLocationType);
  const companyLogo = normalizeText(node.hiringOrganization?.logo || node.hiringOrganization?.image || node.image || '');
  const jobType = normalizeText(Array.isArray(node.employmentType) ? node.employmentType.join(', ') : node.employmentType || node.jobType || '');
  const workMode = normalizeText(
    node.jobLocationType ||
    (node.applicantLocationRequirements ? 'Remote' : '') ||
    (String(description).match(/\bremote\b/i) ? 'Remote' : '') ||
    ''
  );
  const postedDate = parseDateValue(node.datePosted) || new Date().toISOString().slice(0, 10);
  const keywords = extractSkillsText(node.keywords || node.occupationalCategory || node.skills || node.category);

  return {
    company_name: companyName,
    job_title: jobTitle || `${companyName} Opening`,
    location: explicitLocation,
    experience: normalizeText(node.experience || node.experienceLevel || node.seniority || ''),
    skills: keywords,
    job_description: description || `${companyName} career opening`,
    apply_url: applyUrl,
    source_url: normalizeText(source.portal_url || source.source_url || ''),
    company_logo: companyLogo,
    job_type: jobType,
    work_mode: workMode,
    posted_date: postedDate,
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
      experience: '',
      skills: '',
      job_description: text,
      apply_url: absoluteUrl(pageUrl, href),
      source_url: normalizeText(source.portal_url || source.source_url || ''),
      company_logo: '',
      job_type: '',
      work_mode: '',
      posted_date: new Date().toISOString().slice(0, 10),
      status: 'active',
      job_id: absoluteUrl(pageUrl, href)
    };

    results.push(job);
  }

  return results;
}

function extractJobsFromHtml(html, source, pageUrl) {
  const jobs = [];
  jobs.push(...extractJsonLdJobs(html, source, pageUrl));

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

async function fetchPage(url) {
  const response = await fetch(url, {
    headers: {
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'User-Agent': 'MJOrbitJobCollector/1.0 (+https://mjorbit.local)'
    }
  });

  if (!response.ok) {
    const error = new Error(`Failed to load ${url} (${response.status})`);
    error.status = response.status;
    throw error;
  }

  return {
    html: await response.text(),
    finalUrl: response.url || url,
    status: response.status
  };
}

async function buildImportedJobsFromSource(source, options = {}) {
  const pageSize = Number(options.pageSize) > 0 ? Number(options.pageSize) : DEFAULT_PAGE_SIZE;
  const maxPages = Number(options.maxPages) > 0 ? Number(options.maxPages) : MAX_PAGE_LIMIT;
  const companyName = normalizeText(source.company_name || 'Company');
  const sourceUrl = normalizeText(source.portal_url || source.source_url || '');

  if (!sourceUrl) {
    return {
      jobs: [],
      pages: [],
      totalFetched: 0,
      totalIndiaJobs: 0,
      totalSkippedNonIndia: 0,
      totalSkippedLocationUnknown: 0,
      totalFailed: 1,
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
  let totalFailed = 0;
  let portalAccessStatus = '';
  let portalAccessMessage = '';
  let currentPageUrl = sourceUrl;

  for (let pageNumber = 1; pageNumber <= maxPages; pageNumber += 1) {
    const candidateUrls = pageNumber === 1
      ? unique([sourceUrl, ...buildPageCandidates(sourceUrl, pageNumber, pageSize)])
      : unique([currentPageUrl, ...buildPageCandidates(sourceUrl, pageNumber, pageSize)]);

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
          pageUrl = result.finalUrl;
          nextPageUrl = parseNextPageUrl(result.html, result.finalUrl);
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
          pageJobs = [];
          break;
        }

        if (fingerprint && pageFingerprints.has(fingerprint)) {
          pageUrl = result.finalUrl;
          nextPageUrl = parseNextPageUrl(result.html, result.finalUrl);
          pageJobs = extracted;
          fetched = true;
          fetchError = new Error('Duplicate page detected');
          break;
        }

        pageFingerprints.add(fingerprint);
        pageUrl = result.finalUrl;
        nextPageUrl = parseNextPageUrl(result.html, result.finalUrl);
        pageJobs = extracted;
        fetched = true;
        break;
      } catch (error) {
        fetchError = error;
        if (error?.status === 401 || error?.status === 403) {
          portalAccessStatus = PORTAL_ACCESS_STATUS.SIGN_IN;
          portalAccessMessage = buildPortalAccessMessage(PORTAL_ACCESS_STATUS.SIGN_IN, companyName);
          break;
        }
      }
    }

    if (!fetched) {
      if (!portalAccessStatus) {
        portalAccessStatus = PORTAL_ACCESS_STATUS.FAILED;
        portalAccessMessage = buildPortalAccessMessage(PORTAL_ACCESS_STATUS.FAILED, companyName);
      }
      totalFailed += 1;
      pages.push({
        pageNumber,
        pageUrl: currentPageUrl,
        jobsFound: 0,
        eligibleJobsFound: 0,
        nextPageUrl: '',
        error: fetchError ? fetchError.message : portalAccessMessage || 'Unable to load page',
        portalAccessStatus
      });
      break;
    }

    const jobsFound = pageJobs.length;
    const validJobs = [];
    let pageSkippedNonIndia = 0;
    let pageSkippedInvalidTitle = 0;
    let pageSkippedSignInRequired = 0;
    let pageSkippedLocationUnknown = 0;

    for (const job of pageJobs) {
      const validation = validateImportedCompanyJob(job, {
        companyName,
        portalUrl: sourceUrl,
        sourceUrl
      });

      if (validation.isValid) {
        validJobs.push({
          ...validation.normalizedJob,
          source_company: companyName,
          sync_status: 'imported',
          imported_at: new Date().toISOString()
        });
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

    const eligibleJobsFound = validJobs.length;

    totalFetched += jobsFound;
    totalIndiaJobs += eligibleJobsFound;
    totalSkippedNonIndia += pageSkippedNonIndia;
    totalSkippedInvalidTitle += pageSkippedInvalidTitle;
    totalSkippedSignInRequired += pageSkippedSignInRequired;
    totalSkippedLocationUnknown += pageSkippedLocationUnknown;

    pages.push({
      pageNumber,
      pageUrl,
      jobsFound,
      eligibleJobsFound,
      skippedNonIndia: pageSkippedNonIndia,
      skippedInvalidTitle: pageSkippedInvalidTitle,
      skippedSignInRequired: pageSkippedSignInRequired,
      skippedLocationUnknown: pageSkippedLocationUnknown,
      nextPageUrl,
      error: fetchError && fetchError.message !== 'Duplicate page detected' ? fetchError.message : '',
      portalAccessStatus
    });

    if (fetchError && fetchError.message === 'Duplicate page detected') {
      jobs.push(...validJobs);
      break;
    }

    if (!jobsFound) {
      if (!portalAccessStatus && totalFetched === 0) {
        portalAccessStatus = PORTAL_ACCESS_STATUS.NO_JOBS;
        portalAccessMessage = buildPortalAccessMessage(PORTAL_ACCESS_STATUS.NO_JOBS, companyName);
      }
      break;
    }

    jobs.push(...validJobs);

    if (portalAccessStatus && [PORTAL_ACCESS_STATUS.SIGN_IN, PORTAL_ACCESS_STATUS.SIGN_UP].includes(portalAccessStatus)) {
      break;
    }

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

  if (!portalAccessStatus) {
    portalAccessStatus = totalFetched > 0 ? PORTAL_ACCESS_STATUS.PUBLIC : PORTAL_ACCESS_STATUS.NO_JOBS;
    portalAccessMessage = buildPortalAccessMessage(portalAccessStatus, companyName);
  }

  return {
    jobs: dedupedJobs,
    pages,
    totalFetched,
    totalIndiaJobs,
    totalSkippedNonIndia,
    totalSkippedInvalidTitle,
    totalSkippedSignInRequired,
    totalSkippedLocationUnknown,
    totalFailed,
    portalAccessStatus,
    portalAccessMessage,
    pageSize,
    maxPages
  };
}

async function bulkInsertCompanyPortalJobs(portal, jobs, createdBy = null) {
  if (!jobs.length) {
    return {
      inserted: 0,
      failed: 0
    };
  }

  const values = [];
  const placeholders = [];

  jobs.forEach((job, index) => {
    const offset = index * 21;
    placeholders.push(
      `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7}, $${offset + 8}, $${offset + 9}, $${offset + 10}, $${offset + 11}, $${offset + 12}, $${offset + 13}, $${offset + 14}, $${offset + 15}, $${offset + 16}, $${offset + 17}, CURRENT_TIMESTAMP, $${offset + 18}, $${offset + 19}, $${offset + 20}, $${offset + 21})`
    );
    values.push(
      job.company_name,
      job.job_title,
      job.location,
      job.experience,
      job.skills,
      job.job_description,
      job.apply_url,
      job.source_url,
      Number.isInteger(portal.id) ? portal.id : null,
      portal.company_name,
      job.company_logo,
      job.job_type,
      job.work_mode,
      job.posted_date,
      job.status || 'active',
      'India',
      portal.company_name,
      job.imported_at || new Date().toISOString(),
      'imported',
      'imported',
      createdBy
    );
  });

  const result = await pool.query(
    `
      INSERT INTO company_jobs (
        company_name, job_title, location, experience, skills, job_description,
        apply_url, source_url, portal_id, source_portal, company_logo, job_type, work_mode,
        posted_date, status, country, source_company, imported_at, sync_status, last_checked_at, import_status, created_by
      )
      VALUES ${placeholders.join(', ')}
      ON CONFLICT (apply_url) DO NOTHING
      RETURNING id, apply_url
    `,
    values
  );

  return {
    inserted: result.rows.length,
    failed: 0
  };
}

async function recalculateCompanyPortalImportTotals() {
  await pool.query(`
    UPDATE company_portals cp
    SET total_jobs_imported = COALESCE(stats.total_jobs_imported, 0),
        updated_at = CURRENT_TIMESTAMP
    FROM (
      SELECT portal_id, COUNT(*)::int AS total_jobs_imported
      FROM company_jobs
      WHERE status = 'active'
        AND COALESCE(country, '') = 'India'
      GROUP BY portal_id
    ) stats
    WHERE cp.id = stats.portal_id
  `);

  await pool.query(`
    UPDATE company_portals
    SET total_jobs_imported = 0,
        updated_at = CURRENT_TIMESTAMP
    WHERE id NOT IN (
      SELECT DISTINCT portal_id
      FROM company_jobs
      WHERE portal_id IS NOT NULL
        AND status = 'active'
        AND COALESCE(country, '') = 'India'
    )
  `);
}

async function cleanupImportedCompanyJobs() {
  const result = await pool.query(`
    SELECT
      cj.id,
      cj.company_name,
      cj.job_title,
      cj.location,
      cj.apply_url,
      cj.source_url,
      cj.source_portal,
      cj.status,
      cj.portal_id,
      cp.portal_url,
      cp.company_name AS portal_company_name
    FROM company_jobs cj
    LEFT JOIN company_portals cp ON cp.id = cj.portal_id
    WHERE cj.status = 'active'
      AND COALESCE(cj.import_status, '') <> 'manual'
  `);

  const invalidIds = [];

  for (const row of result.rows) {
    const validation = validateImportedCompanyJob(row, {
      companyName: row.portal_company_name || row.company_name,
      portalUrl: row.portal_url || row.source_url || '',
      sourceUrl: row.source_url || ''
    });

    if (!validation.isValid) {
      invalidIds.push(row.id);
    }
  }

  if (invalidIds.length) {
    await pool.query(
      `
        UPDATE company_jobs
        SET status = 'hidden',
            import_status = 'invalid',
            last_checked_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ANY($1::int[])
      `,
      [invalidIds]
    );
  }

  await recalculateCompanyPortalImportTotals();

  return {
    cleaned: invalidIds.length,
    hiddenIds: invalidIds
  };
}

async function importCompanyPortals({ portalId = null, createdBy = null } = {}) {
  const cleanupSummary = await cleanupImportedCompanyJobs();
  const values = [];
  const conditions = [`status = 'active'`];

  if (Number.isInteger(portalId)) {
    values.push(portalId);
    conditions.push(`id = $1`);
  }

  const portals = await pool.query(
    `SELECT * FROM company_portals WHERE ${conditions.join(' AND ')} ORDER BY id ASC`,
    values
  );

  if (!portals.rows.length) {
    return {
      success: true,
      portalsProcessed: 0,
      results: [],
      totalFetched: 0,
      totalIndiaJobs: 0,
      totalInserted: 0,
      totalSkippedDuplicates: 0,
      totalSkippedNonIndia: 0,
      totalSkippedInvalidTitle: 0,
      totalSkippedSignInRequired: 0,
      totalSkippedLocationUnknown: 0,
      totalFailed: 0,
      portalAccessStatus: PORTAL_ACCESS_STATUS.NO_JOBS,
      portalAccessMessage: '',
      message: 'No active company portals found for import'
    };
  }

  const results = [];
  let totalFetched = 0;
  let totalIndiaJobs = 0;
  let totalInserted = 0;
  let totalSkippedDuplicates = 0;
  let totalSkippedNonIndia = 0;
  let totalSkippedInvalidTitle = 0;
  let totalSkippedSignInRequired = 0;
  let totalSkippedLocationUnknown = 0;
  let totalFailed = 0;

  for (const portal of portals.rows) {
    const collectorResult = await buildImportedJobsFromSource(portal, {
      pageSize: DEFAULT_PAGE_SIZE,
      maxPages: MAX_PAGE_LIMIT
    });

    const existingRows = await pool.query(
      `
        SELECT company_name, job_title, location, apply_url
        FROM company_jobs
        WHERE portal_id = $1 OR company_name = $2
      `,
      [portal.id, portal.company_name]
    );

    const seenSignatures = new Set(existingRows.rows.map(getJobSignature));
    const jobsToInsert = [];
    let portalDuplicates = 0;

    for (const job of collectorResult.jobs) {
      const signature = getJobSignature(job);
      if (seenSignatures.has(signature)) {
        portalDuplicates += 1;
        continue;
      }
      seenSignatures.add(signature);
      jobsToInsert.push(job);
    }

    const insertResult = await bulkInsertCompanyPortalJobs(portal, jobsToInsert, createdBy);
    const inserted = insertResult.inserted || 0;
    const skippedDuplicates = portalDuplicates + Math.max(0, jobsToInsert.length - inserted);
    const failed = (collectorResult.totalFailed || 0) + (insertResult.failed || 0);
    const portalAccessStatus = collectorResult.portalAccessStatus || (collectorResult.totalFetched > 0
      ? PORTAL_ACCESS_STATUS.PUBLIC
      : PORTAL_ACCESS_STATUS.NO_JOBS);
    const portalAccessMessage = collectorResult.portalAccessMessage || buildPortalAccessMessage(portalAccessStatus, portal.company_name);
    const isAccessFailure = [PORTAL_ACCESS_STATUS.SIGN_IN, PORTAL_ACCESS_STATUS.SIGN_UP, PORTAL_ACCESS_STATUS.FAILED].includes(portalAccessStatus);
    const totalJobsForPortal = await pool.query(
      `
        SELECT COUNT(*)::int AS total
        FROM company_jobs
        WHERE portal_id = $1
          AND status = 'active'
          AND COALESCE(country, '') = 'India'
      `,
      [portal.id]
    );
    const portalJobsTotal = totalJobsForPortal.rows[0]?.total || 0;

    totalFetched += collectorResult.totalFetched || 0;
    totalIndiaJobs += collectorResult.totalIndiaJobs || 0;
    totalInserted += inserted;
    totalSkippedDuplicates += skippedDuplicates;
    totalFailed += failed;
    totalSkippedNonIndia += collectorResult.totalSkippedNonIndia || 0;
    totalSkippedInvalidTitle += collectorResult.totalSkippedInvalidTitle || 0;
    totalSkippedSignInRequired += collectorResult.totalSkippedSignInRequired || 0;
    totalSkippedLocationUnknown += collectorResult.totalSkippedLocationUnknown || 0;

    await pool.query(
      `
        UPDATE company_portals
        SET last_synced_at = CURRENT_TIMESTAMP,
            total_jobs_imported = $2,
            portal_access_status = $3,
            portal_access_message = $4,
            last_access_checked_at = CURRENT_TIMESTAMP,
            last_run_status = $5,
            last_error = $6,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
      `,
      [
        portal.id,
        portalJobsTotal,
        portalAccessStatus,
        portalAccessMessage,
        isAccessFailure ? 'failed' : 'success',
        isAccessFailure ? portalAccessMessage : ''
      ]
    );

    await notifyPortalAccessRequired(portal, portalAccessStatus, createdBy);

    console.log(
      `[Company Portal Import] ${portal.company_name} | ${portal.portal_url} | access=${portalAccessStatus} | fetched=${collectorResult.totalFetched || 0} | indiaJobs=${collectorResult.totalIndiaJobs || 0} | inserted=${inserted} | skipped_duplicates=${skippedDuplicates} | skipped_non_india=${collectorResult.totalSkippedNonIndia || 0} | skipped_unknown=${collectorResult.totalSkippedLocationUnknown || 0} | failed=${failed}`
    );

    results.push({
      id: portal.id,
      company_name: portal.company_name,
      portal_url: portal.portal_url,
      portalAccessStatus,
      portalAccessLabel: getPortalAccessStatusLabel(portalAccessStatus),
      portalAccessMessage,
      fetched: collectorResult.totalFetched || 0,
      totalIndiaJobs: collectorResult.totalIndiaJobs || 0,
      imported: inserted,
      duplicates: skippedDuplicates,
      skippedNonIndia: collectorResult.totalSkippedNonIndia || 0,
      skippedInvalidTitle: collectorResult.totalSkippedInvalidTitle || 0,
      skippedSignInRequired: collectorResult.totalSkippedSignInRequired || 0,
      skippedLocationUnknown: collectorResult.totalSkippedLocationUnknown || 0,
      failed,
      totalJobsImported: portalJobsTotal,
      pages: collectorResult.pages
    });
  }

  const primaryResult = results.find((item) => item.portalAccessStatus && item.portalAccessStatus !== PORTAL_ACCESS_STATUS.PUBLIC) || results[0] || null;
  const overallAccessStatus = primaryResult?.portalAccessStatus || (totalFetched > 0 ? PORTAL_ACCESS_STATUS.PUBLIC : PORTAL_ACCESS_STATUS.NO_JOBS);
  const overallAccessMessage = primaryResult?.portalAccessMessage || buildPortalAccessMessage(overallAccessStatus, primaryResult?.company_name || 'Company');

  return {
    success: true,
    cleanupSummary,
    portalsProcessed: results.length,
    results,
    totalFetched,
    totalIndiaJobs,
    totalInserted,
    totalSkippedDuplicates,
    totalSkippedNonIndia,
    totalSkippedInvalidTitle,
    totalSkippedSignInRequired,
    totalSkippedLocationUnknown,
    totalFailed,
    portalAccessStatus: overallAccessStatus,
    portalAccessLabel: getPortalAccessStatusLabel(overallAccessStatus),
    portalAccessMessage: overallAccessMessage,
    message: `Fetched ${totalFetched} jobs, valid India jobs ${totalIndiaJobs}, imported ${totalInserted}, skipped ${totalSkippedDuplicates} duplicates, skipped ${totalSkippedNonIndia} non-India, skipped ${totalSkippedInvalidTitle} invalid title/content, skipped ${totalSkippedSignInRequired} sign-in required, skipped ${totalSkippedLocationUnknown} unknown locations.`
  };
}

async function runCompanyJobCollector() {
  return importCompanyPortals({});
}

module.exports = {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_LIMIT,
  PORTAL_ACCESS_STATUS,
  buildImportedJobsFromSource,
  bulkInsertCompanyPortalJobs,
  cleanupImportedCompanyJobs,
  getPortalAccessStatusLabel,
  getCollectorConfigs,
  getJobSignature,
  importCompanyPortals,
  recalculateCompanyPortalImportTotals,
  runCompanyJobCollector,
  validateImportedCompanyJob
};

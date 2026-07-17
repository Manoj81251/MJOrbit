const { pool } = require('../db');

const DISCOVERY_SCAN_FREQUENCY = '6 hours';
const BLOCKED_SOURCE_HOSTS = ['linkedin.com', 'indeed.com', 'naukri.com', 'foundit.in'];
const DISCOVERY_KEYWORDS = [
  'walk-in',
  'walk in',
  'walkin',
  'mega hiring',
  'mega recruitment',
  'mega drive',
  'recruitment drive',
  'hiring drive',
  'direct interview',
  'interview drive',
  'walk-in interview',
  'career event',
  'job fair',
  'campus drive',
  'bulk hiring'
];

const SOURCE_TYPE_OPTIONS = [
  { value: 'company_career', label: 'Official Company Career Pages' },
  { value: 'campus_hiring', label: 'Official Campus Hiring Pages' },
  { value: 'job_fair', label: 'Official Job Fair Websites' },
  { value: 'skill_development', label: 'Skill Development Event Pages' },
  { value: 'govt_employment', label: 'Government Employment Event Pages' },
  { value: 'event_page', label: 'Official Recruitment and Event Pages' }
];

const CITY_HINTS = [
  'Hyderabad', 'Bengaluru', 'Bangalore', 'Chennai', 'Pune', 'Mumbai', 'Noida', 'Gurugram',
  'Gurgaon', 'Kolkata', 'Delhi', 'Ahmedabad', 'Visakhapatnam', 'Coimbatore', 'Mysuru'
];

function normalizeText(value, maxLength = 0) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  return maxLength && text.length > maxLength ? text.slice(0, maxLength) : text;
}

function parseBoolean(value) {
  return [true, 'true', '1', 1, 'yes', 'on'].includes(value);
}

function stripTags(value) {
  return normalizeText(String(value || '').replace(/<[^>]+>/g, ' '));
}

function sourceTypeLabel(value = '') {
  return SOURCE_TYPE_OPTIONS.find((item) => item.value === value)?.label || value || 'Unknown';
}

function isBlockedSourceUrl(sourceUrl = '') {
  try {
    const host = new URL(sourceUrl).hostname.toLowerCase();
    return BLOCKED_SOURCE_HOSTS.some((blocked) => host === blocked || host.endsWith(`.${blocked}`));
  } catch (_error) {
    return false;
  }
}

function detectResponseFormat(sourceType = '', contentType = '', sourceUrl = '') {
  const normalizedType = String(sourceType || '').toLowerCase();
  const normalizedContentType = String(contentType || '').toLowerCase();
  const normalizedUrl = String(sourceUrl || '').toLowerCase();

  if (normalizedContentType.includes('xml') || normalizedUrl.endsWith('.xml') || normalizedUrl.includes('rss')) {
    return 'rss';
  }
  if (normalizedContentType.includes('json') || normalizedUrl.endsWith('.json')) {
    return 'json';
  }
  return 'html';
}

function parseRssItems(xml = '') {
  const items = [];
  const blocks = String(xml || '').match(/<item\b[\s\S]*?<\/item>/gi) || [];
  for (const block of blocks) {
    const readTag = (tag) => {
      const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
      return stripTags(match?.[1] || '');
    };
    items.push({
      title: readTag('title'),
      link: readTag('link'),
      description: readTag('description'),
      pubDate: readTag('pubDate')
    });
  }
  return items;
}

function parseJsonItems(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

function containsDiscoveryKeyword(value = '') {
  const text = String(value || '').toLowerCase();
  return DISCOVERY_KEYWORDS.some((keyword) => text.includes(keyword));
}

function extractDateFromText(value = '') {
  const text = String(value || '');
  const datePatterns = [
    /\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/,
    /\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+(\d{2,4})\b/i,
    /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+(\d{1,2}),?\s+(\d{2,4})\b/i
  ];

  for (const pattern of datePatterns) {
    const match = text.match(pattern);
    if (!match) continue;
    let parsed;
    if (pattern === datePatterns[0]) {
      const day = Number.parseInt(match[1], 10);
      const month = Number.parseInt(match[2], 10) - 1;
      const year = Number.parseInt(match[3].length === 2 ? `20${match[3]}` : match[3], 10);
      parsed = new Date(year, month, day);
    } else {
      parsed = new Date(match[0]);
    }
    if (!Number.isNaN(parsed?.getTime())) {
      return new Date(parsed.getTime() - (parsed.getTimezoneOffset() * 60000)).toISOString().slice(0, 10);
    }
  }
  return '';
}

function extractTimeFromText(value = '') {
  return normalizeText(String(value || '').match(/\b\d{1,2}(?::\d{2})?\s?(?:am|pm)\b/i)?.[0] || '', 40);
}

function extractCityFromText(value = '') {
  const text = String(value || '');
  const matchedCity = CITY_HINTS.find((city) => new RegExp(`\\b${city.replace(/\s+/g, '\\s+')}\\b`, 'i').test(text));
  if (matchedCity) {
    return matchedCity === 'Bangalore' ? 'Bengaluru' : matchedCity;
  }
  const cityMatch = text.match(/\b(?:in|at)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})\b/);
  return normalizeText(cityMatch?.[1] || '', 255);
}

function extractRoleFromText(value = '') {
  const text = normalizeText(value, 400);
  const directMatch = text.match(/\b(?:for|role(?:s)?(?:\s+of)?|hiring(?:\s+for)?)\s+([A-Za-z0-9/&,+(). -]{3,80})/i);
  if (directMatch) {
    return normalizeText(directMatch[1].replace(/(?:walk-?in|interview|drive).*$/i, ''), 255);
  }
  return normalizeText(text.split(/[-|:]/)[0] || '', 255);
}

function extractVenueFromText(value = '') {
  const text = normalizeText(value, 500);
  const venueMatch = text.match(/\b(?:venue|location)\s*[:\-]?\s*([A-Za-z0-9,&().\-\/\s]{5,200})/i);
  return normalizeText(venueMatch?.[1] || '', 500);
}

function extractEligibilityFromText(value = '') {
  const text = normalizeText(value, 1500);
  const match = text.match(/\b(?:eligibility|eligible candidates|qualification)\s*[:\-]?\s*([A-Za-z0-9,&().\-\/\s]{8,400})/i);
  return normalizeText(match?.[1] || text, 1500);
}

function extractDocumentsFromText(value = '') {
  const text = normalizeText(value, 1500);
  const match = text.match(/\b(?:documents required|documents|carry)\s*[:\-]?\s*([A-Za-z0-9,&().\-\/\s]{8,300})/i);
  return normalizeText(match?.[1] || 'Resume, ID proof, and relevant academic or experience documents.', 1500);
}

function buildCandidateFromSnippet(snippet = '', source = {}) {
  const officialSourceUrl = normalizeText(source.source_url || '', 1000);
  const walkinDate = extractDateFromText(snippet);
  const roleTitle = extractRoleFromText(snippet);

  if (!walkinDate || !roleTitle || !officialSourceUrl) {
    return null;
  }

  return {
    company_name: normalizeText(source.company_name || source.source_name || '', 255) || normalizeText(source.source_name, 255),
    role_title: roleTitle,
    experience: normalizeText(snippet.match(/\b\d+\s*[-+to]{0,3}\s*\d*\s*years?\b/i)?.[0] || '', 255),
    eligibility: extractEligibilityFromText(snippet),
    walkin_date: walkinDate,
    reporting_time: extractTimeFromText(snippet),
    venue: extractVenueFromText(snippet),
    city: extractCityFromText(snippet),
    contact_person: '',
    registration_required: /register|registration/i.test(snippet),
    official_source_url: officialSourceUrl,
    documents_required: extractDocumentsFromText(snippet),
    instructions: normalizeText(snippet, 1500),
    source_type: 'imported',
    source_name: normalizeText(source.source_name || 'Auto Discovery Source', 255),
    status: 'pending',
    is_verified: false
  };
}

function buildSnippetCandidatesFromHtml(text = '', source = {}) {
  const normalized = stripTags(text);
  const parts = normalized
    .split(/(?<=[.?!])\s+|\s{2,}/)
    .map((item) => normalizeText(item, 1200))
    .filter(Boolean);

  const candidates = [];
  for (let index = 0; index < parts.length; index += 1) {
    const chunk = [parts[index - 1], parts[index], parts[index + 1]].filter(Boolean).join(' ');
    if (!containsDiscoveryKeyword(chunk)) {
      continue;
    }
    const candidate = buildCandidateFromSnippet(chunk, source);
    if (candidate) {
      candidates.push(candidate);
    }
  }
  return candidates;
}

function buildCandidatesFromFeedItems(items = [], source = {}) {
  return items
    .filter((item) => containsDiscoveryKeyword([item.title, item.description, item.summary, item.content].join(' ')))
    .map((item) => buildCandidateFromSnippet(
      [item.title, item.description, item.summary, item.content, item.pubDate, item.date].filter(Boolean).join(' '),
      { ...source, source_url: item.link || item.url || source.source_url }
    ))
    .filter(Boolean);
}

async function saveDiscoveredWalkins(source = {}, candidates = []) {
  let importedCount = 0;
  for (const candidate of candidates) {
    const duplicate = await pool.query(
      `
        SELECT id
        FROM mjorbit.walkin_drives
        WHERE LOWER(COALESCE(company_name, '')) = LOWER($1)
          AND LOWER(COALESCE(role_title, '')) = LOWER($2)
          AND LOWER(COALESCE(city, '')) = LOWER($3)
          AND walkin_date = $4
          AND LOWER(COALESCE(official_source_url, '')) = LOWER($5)
        LIMIT 1
      `,
      [
        candidate.company_name,
        candidate.role_title,
        candidate.city || '',
        candidate.walkin_date,
        candidate.official_source_url
      ]
    );

    if (duplicate.rows[0]) {
      continue;
    }

    await pool.query(
      `
        INSERT INTO mjorbit.walkin_drives (
          company_name, role_title, experience, eligibility, walkin_date, reporting_time, venue, city,
          contact_person, registration_required, official_source_url, documents_required, instructions,
          source_type, source_name, status, is_verified
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'imported',$14,'pending',false)
      `,
      [
        candidate.company_name,
        candidate.role_title,
        candidate.experience,
        candidate.eligibility,
        candidate.walkin_date,
        candidate.reporting_time || null,
        candidate.venue,
        candidate.city,
        candidate.contact_person,
        parseBoolean(candidate.registration_required),
        candidate.official_source_url,
        candidate.documents_required,
        candidate.instructions,
        candidate.source_name
      ]
    );
    importedCount += 1;
  }

  await pool.query(
    `
      UPDATE mjorbit.walkin_import_sources
      SET last_scan_at = CURRENT_TIMESTAMP,
          last_imported_at = CASE WHEN $2 > 0 THEN CURRENT_TIMESTAMP ELSE last_imported_at END,
          last_scan_status = $3,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
    `,
    [source.id, importedCount, importedCount > 0 ? 'success' : 'no_matches']
  );

  return importedCount;
}

async function discoverWalkinsFromSource(source = {}) {
  try {
    if (isBlockedSourceUrl(source.source_url)) {
      await pool.query(
        `
          UPDATE mjorbit.walkin_import_sources
          SET last_scan_at = CURRENT_TIMESTAMP,
              last_scan_status = 'blocked',
              updated_at = CURRENT_TIMESTAMP
          WHERE id = $1
        `,
        [source.id]
      );
      return { imported: 0, skipped: true, message: 'Restricted job portals are blocked for auto discovery.' };
    }

    const response = await fetch(source.source_url, {
      headers: { 'User-Agent': 'MJOrbit Walk-in Auto Discovery/1.0' }
    });

    if (!response.ok) {
      throw new Error(`Auto discovery source responded with ${response.status}`);
    }

    const contentType = response.headers.get('content-type') || '';
    const format = detectResponseFormat(source.source_type, contentType, source.source_url);

    let candidates = [];
    if (format === 'json') {
      candidates = buildCandidatesFromFeedItems(parseJsonItems(await response.json()), source);
    } else {
      const text = await response.text();
      candidates = format === 'rss'
        ? buildCandidatesFromFeedItems(parseRssItems(text), source)
        : buildSnippetCandidatesFromHtml(text, source);
    }

    const imported = await saveDiscoveredWalkins(source, candidates);
    return {
      imported,
      scanned: candidates.length,
      skipped: false,
      message: imported
        ? `Discovered and saved ${imported} walk-in drives.`
        : 'Scan completed. No new walk-in drives found.'
    };
  } catch (error) {
    await pool.query(
      `
        UPDATE mjorbit.walkin_import_sources
        SET last_scan_at = CURRENT_TIMESTAMP,
            last_scan_status = 'failed',
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
      `,
      [source.id]
    );
    throw error;
  }
}

module.exports = {
  DISCOVERY_KEYWORDS,
  DISCOVERY_SCAN_FREQUENCY,
  SOURCE_TYPE_OPTIONS,
  discoverWalkinsFromSource,
  normalizeText,
  parseBoolean,
  sourceTypeLabel
};

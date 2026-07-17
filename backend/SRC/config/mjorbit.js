const APP_NAME = 'MJOrbit';
const APP_TAGLINE = 'MJOrbit - Jobs, Careers & Freelance Opportunities';
const DEFAULT_EMAIL_RATE_LIMIT = Number.parseInt(process.env.RECRUITER_EMAIL_DAILY_LIMIT || '5', 10) || 5;
const CANDIDATE_STATUS_OPTIONS = ['New', 'Reviewed', 'Shortlisted', 'Interview', 'Selected', 'Rejected'];

module.exports = {
  APP_NAME,
  APP_TAGLINE,
  CANDIDATE_STATUS_OPTIONS,
  DEFAULT_EMAIL_RATE_LIMIT
};

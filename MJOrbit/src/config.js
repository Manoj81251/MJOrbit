const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

module.exports = {
  appName: 'MJOrbit',
  tagline: 'Jobs, Careers & Freelance Opportunities',
  port: Number.parseInt(process.env.PORT || '3052', 10) || 3052,
  jwtSecret: process.env.JWT_SECRET || 'mjorbit-dev-secret',
  databaseUrl: process.env.DATABASE_URL || '',
  smtpConfigured: Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_PORT &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS &&
    process.env.FROM_EMAIL
  ),
  superAdmin: {
    name: process.env.SUPER_ADMIN_NAME || 'Super Admin',
    email: process.env.SUPER_ADMIN_EMAIL || 'admin@mjorbit.local',
    password: process.env.SUPER_ADMIN_PASSWORD || 'Admin@12345'
  }
};

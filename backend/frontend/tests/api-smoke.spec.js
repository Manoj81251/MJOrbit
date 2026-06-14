const { test, expect } = require('@playwright/test');

function getRequiredEnv(name) {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`${name} is required to run smoke tests.`);
  }

  return value;
}

function getOptionalEnv(name) {
  return process.env[name]?.trim() || '';
}

function getApiBaseUrl() {
  return getOptionalEnv('REACT_APP_API_BASE_URL') || getOptionalEnv('API_BASE_URL');
}

async function loginAs(request, phone, password) {
  const apiBaseUrl = getRequiredEnv('REACT_APP_API_BASE_URL');
  const response = await request.post(`${apiBaseUrl}/api/auth/admin-login`, {
    data: { phone, password }
  });

  expect(response.ok()).toBeTruthy();
  const payload = await response.json();

  expect(payload.success).toBeTruthy();
  expect(payload.token).toBeTruthy();
  expect(payload.user?.id || payload.admin?.id).toBeTruthy();

  return payload.token;
}

test.describe('ProfileTrackHub API smoke', () => {
  test('backend health endpoint responds', async ({ request }) => {
    const apiBaseUrl = getApiBaseUrl();

    test.skip(!apiBaseUrl, 'REACT_APP_API_BASE_URL or API_BASE_URL is required.');

    const response = await request.get(`${apiBaseUrl}/`);
    expect(response.ok()).toBeTruthy();

    const payload = await response.json();
    expect(payload.success).toBeTruthy();
    expect(payload.status).toBe('running');
  });

  test('super admin authenticated endpoints respond', async ({ request }) => {
    const token = await loginAs(
      request,
      getRequiredEnv('SUPER_ADMIN_PHONE'),
      getRequiredEnv('SUPER_ADMIN_PASSWORD')
    );
    const apiBaseUrl = getRequiredEnv('REACT_APP_API_BASE_URL');
    const headers = { Authorization: `Bearer ${token}` };

    const endpoints = [
      '/api/auth/me',
      '/api/super-admin/dashboard',
      '/api/super-admin/admins',
      '/api/super-admin/profiles',
      '/api/help-requests',
      '/api/notifications',
      '/api/public/jobs'
    ];

    for (const endpoint of endpoints) {
      const response = await request.get(`${apiBaseUrl}${endpoint}`, { headers });
      expect(response.ok(), `${endpoint} should return 200`).toBeTruthy();
    }
  });

  test('recruiter login works when recruiter env vars are available', async ({ request }) => {
    const recruiterPhone = getOptionalEnv('RECRUITER_PHONE');
    const recruiterPassword = getOptionalEnv('RECRUITER_PASSWORD');

    test.skip(!recruiterPhone || !recruiterPassword, 'Recruiter smoke credentials are not configured.');

    const token = await loginAs(request, recruiterPhone, recruiterPassword);
    const apiBaseUrl = getRequiredEnv('REACT_APP_API_BASE_URL');
    const headers = { Authorization: `Bearer ${token}` };

    const endpoints = [
      '/api/auth/me',
      '/api/admin/dashboard',
      '/api/admin/jobs',
      '/api/admin/profiles',
      '/api/help-requests',
      '/api/notifications'
    ];

    for (const endpoint of endpoints) {
      const response = await request.get(`${apiBaseUrl}${endpoint}`, { headers });
      expect(response.ok(), `${endpoint} should return 200`).toBeTruthy();
    }
  });
});

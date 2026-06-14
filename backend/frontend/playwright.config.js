/** @type {import('@playwright/test').PlaywrightTestConfig} */
const config = {
  testDir: './tests',
  fullyParallel: false,
  retries: 0,
  timeout: 30000,
  use: {
    ignoreHTTPSErrors: true
  },
  reporter: [['list']]
};

module.exports = config;

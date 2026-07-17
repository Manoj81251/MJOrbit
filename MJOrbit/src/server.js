const path = require('path');

const cors = require('cors');
const express = require('express');

const config = require('./config');
const { bootstrapDatabase } = require('./db');
const apiRoutes = require('./routes/apiRoutes');
const telegramRoutes = require('./routes/telegramRoutes');
const companyJobCollectorRoutes = require('./routes/companyJobCollectorRoutes');
const { seedWalkinDrivesIfEmpty } = require('./seeders/walkinDriveSeeder');
const { cleanupOldCompanyCareerJobs, syncCompanySources, syncTelegramSources } = require('./services/syncService');
const { expireWalkinDrives, syncWalkinImportSources } = require('./services/walkinService');

const app = express();

app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/health', (_req, res) => {
  res.json({
    success: true,
    service: 'MJOrbit Backend',
    status: 'running',
    port: config.port
  });
});

app.use('/api', apiRoutes);
app.use('/api', telegramRoutes);
app.use('/api', companyJobCollectorRoutes);

app.use(express.static(path.join(__dirname, '..', 'public')));
app.get(/.*/, (_req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

function scheduleAdminSyncs() {
  const sixHoursMs = 6 * 60 * 60 * 1000;

  setTimeout(() => {
    syncCompanySources().catch((error) => {
      console.error('Initial company career sync failed:', error.message);
    });
    cleanupOldCompanyCareerJobs({ cleanupType: 'auto' }).catch((error) => {
      console.error('Initial company career cleanup failed:', error.message);
    });
    syncTelegramSources().catch((error) => {
      console.error('Initial Telegram sync failed:', error.message);
    });
    expireWalkinDrives().catch((error) => {
      console.error('Initial walk-in expiry failed:', error.message);
    });
    syncWalkinImportSources().catch((error) => {
      console.error('Initial walk-in import failed:', error.message);
    });
  }, 1500);

  setInterval(() => {
    syncCompanySources().catch((error) => {
      console.error('Scheduled company career sync failed:', error.message);
    });
    cleanupOldCompanyCareerJobs({ cleanupType: 'auto' }).catch((error) => {
      console.error('Scheduled company career cleanup failed:', error.message);
    });
  }, sixHoursMs);

  setInterval(() => {
    expireWalkinDrives().catch((error) => {
      console.error('Scheduled walk-in expiry failed:', error.message);
    });
    syncWalkinImportSources().catch((error) => {
      console.error('Scheduled walk-in import failed:', error.message);
    });
  }, sixHoursMs);

  setInterval(() => {
    syncTelegramSources().catch((error) => {
      console.error('Scheduled Telegram sync failed:', error.message);
    });
  }, sixHoursMs);
}

async function start() {
  await bootstrapDatabase();
  await seedWalkinDrivesIfEmpty();
  scheduleAdminSyncs();
  app.listen(config.port, () => {
    console.log(`MJOrbit running on http://localhost:${config.port}`);
  });
}

start().catch((error) => {
  console.error('MJOrbit startup failed:', error);
  process.exit(1);
});

const express = require('express');

const controller = require('../controllers/mjorbit.controller');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/dashboard', requireAuth, requireRole('admin', 'super_admin'), controller.getMjOrbitDashboard);

router.get('/company-jobs', controller.getCompanyJobs);
router.get('/company-jobs/:id', controller.getCompanyJobById);
router.get('/freelance-projects', controller.getFreelanceProjects);
router.get('/freelance-projects/:id', controller.getFreelanceProjectById);

router.get('/saved-jobs', requireAuth, requireRole('admin', 'super_admin'), controller.getSavedJobs);
router.post('/saved-jobs', requireAuth, requireRole('admin', 'super_admin'), controller.toggleSavedJob);
router.get('/job-tracking', requireAuth, requireRole('admin', 'super_admin'), controller.getJobTracking);
router.post('/job-tracking', requireAuth, requireRole('admin', 'super_admin'), controller.markJobTracking);

router.get('/profile-optimizer', requireAuth, requireRole('admin', 'super_admin'), controller.listProfileOptimizerRuns);
router.post('/profile-optimizer', requireAuth, requireRole('admin', 'super_admin'), controller.runProfileOptimizer);
router.get('/profile-optimizer/:id', requireAuth, requireRole('admin', 'super_admin'), controller.getProfileOptimizerRun);
router.get('/profile-optimizer/:id/download/docx', requireAuth, requireRole('admin', 'super_admin'), controller.downloadProfileOptimizerResume);
router.get('/profile-optimizer/:id/report.pdf', requireAuth, requireRole('admin', 'super_admin'), controller.downloadProfileOptimizerMatchReport);

router.get('/recruiter-email/history', requireAuth, requireRole('admin', 'super_admin'), controller.getRecruiterEmailHistory);
router.post('/recruiter-email', requireAuth, requireRole('admin', 'super_admin'), controller.createRecruiterEmail);

router.get('/reports', requireAuth, requireRole('super_admin'), controller.getReportsSummary);
router.get('/export', requireAuth, requireRole('super_admin'), controller.exportRecords);
router.get('/admin/overview', requireAuth, requireRole('super_admin'), controller.getMjOrbitAdminOverview);
router.get('/admin/company-portals', requireAuth, requireRole('super_admin'), controller.getCompanyPortals);
router.post('/admin/company-portals', requireAuth, requireRole('super_admin'), controller.createCompanyPortal);
router.put('/admin/company-portals/:id', requireAuth, requireRole('super_admin'), controller.updateCompanyPortal);
router.delete('/admin/company-portals/:id', requireAuth, requireRole('super_admin'), controller.deleteCompanyPortal);
router.post('/admin/company-portals/import', requireAuth, requireRole('super_admin'), controller.runCompanyPortalImport);
router.post('/admin/company-portals/:id/import', requireAuth, requireRole('super_admin'), controller.runCompanyPortalImport);
router.post('/admin/company-jobs/cleanup-imports', requireAuth, requireRole('super_admin'), controller.cleanupCompanyPortalImports);
router.get('/admin/telegram-channels', requireAuth, requireRole('super_admin'), controller.getTelegramChannels);
router.post('/admin/telegram-channels', requireAuth, requireRole('super_admin'), controller.createTelegramChannel);
router.put('/admin/telegram-channels/:id', requireAuth, requireRole('super_admin'), controller.updateTelegramChannel);
router.delete('/admin/telegram-channels/:id', requireAuth, requireRole('super_admin'), controller.deleteTelegramChannel);
router.post('/admin/telegram-channels/import', requireAuth, requireRole('super_admin'), controller.runTelegramChannelImport);
router.post('/admin/telegram-channels/:id/import', requireAuth, requireRole('super_admin'), controller.runTelegramChannelImport);
router.get('/admin/ai-providers', requireAuth, requireRole('super_admin'), controller.getAiIntegrationProviders);
router.post('/admin/ai-providers', requireAuth, requireRole('super_admin'), controller.saveAiIntegrationProvider);
router.post('/admin/ai-providers/test', requireAuth, requireRole('super_admin'), controller.testAiIntegrationProvider);
router.get('/admin/applications', requireAuth, requireRole('super_admin'), controller.getAdminApplications);
router.patch('/admin/applications/:id/status', requireAuth, requireRole('super_admin'), controller.updateAdminApplicationStatus);
router.get('/admin/proposals', requireAuth, requireRole('super_admin'), controller.getAdminProposals);
router.patch('/admin/proposals/:id/status', requireAuth, requireRole('super_admin'), controller.updateAdminProposalStatus);

router.get('/admin/company-jobs/configs', requireAuth, requireRole('super_admin'), controller.getCollectorConfigs);
router.get('/admin/company-jobs', requireAuth, requireRole('super_admin'), controller.getAdminCompanyJobs);
router.post('/admin/company-jobs', requireAuth, requireRole('super_admin'), controller.createCompanyJob);
router.put('/admin/company-jobs/:id', requireAuth, requireRole('super_admin'), controller.updateCompanyJob);
router.delete('/admin/company-jobs/:id', requireAuth, requireRole('super_admin'), controller.deleteCompanyJob);
router.post('/admin/company-jobs/collect', requireAuth, requireRole('super_admin'), controller.collectCompanyJobs);

router.get('/admin/freelance-projects', requireAuth, requireRole('super_admin'), controller.getAdminFreelanceProjects);
router.post('/admin/freelance-projects', requireAuth, requireRole('super_admin'), controller.createFreelanceProject);
router.put('/admin/freelance-projects/:id', requireAuth, requireRole('super_admin'), controller.updateFreelanceProject);
router.delete('/admin/freelance-projects/:id', requireAuth, requireRole('super_admin'), controller.deleteFreelanceProject);
router.post('/admin/freelance/import-telegram', requireAuth, requireRole('super_admin'), controller.importTelegram);
router.post('/admin/freelance/import-telegram-text', requireAuth, requireRole('super_admin'), controller.importTelegramText);

router.post('/freelance-proposals', requireAuth, requireRole('admin', 'super_admin'), controller.submitFreelanceProposal);

module.exports = router;

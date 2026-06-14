const express = require('express');

const controller = require('../controllers/admin.controller');
const upload = require('../middleware/upload');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

function handleResumeUpload(req, res, next) {
  upload.single('resume')(req, res, (error) => {
    if (error) {
      return res.status(400).json({ error: error.message || 'Resume upload failed' });
    }

    next();
  });
}

router.use(requireAuth, requireRole('admin', 'super_admin'));

router.get('/dashboard', controller.getAdminDashboard);
router.get('/jobs', controller.getAdminJobs);
router.post('/jobs', controller.createJob);
router.put('/jobs/:id', controller.updateJob);
router.delete('/jobs/:id', controller.deleteJob);

router.get('/profiles', controller.getAdminProfiles);
router.get('/profiles/export-csv', controller.exportAdminProfilesCsv);
router.get('/profiles/export-excel', controller.exportAdminProfilesExcel);
router.get('/profiles/:id', controller.getAdminProfileById);
router.put('/profiles/:id/resume', handleResumeUpload, controller.updateAdminProfileResume);
router.patch('/profiles/:id/status', controller.updateAdminProfileStatus);
router.delete('/profiles/:id', controller.deleteAdminProfile);

module.exports = router;

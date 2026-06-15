const express = require('express');

const adUpload = require('../middleware/ad-upload');
const controller = require('../controllers/superAdmin.controller');
const upload = require('../middleware/upload');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

function handleAdUpload(req, res, next) {
  adUpload.single('imageFile')(req, res, (error) => {
    if (error) {
      return res.status(400).json({ error: error.message || 'Image upload failed' });
    }

    next();
  });
}

function handleResumeUpload(req, res, next) {
  upload.single('resume')(req, res, (error) => {
    if (error) {
      return res.status(400).json({ error: error.message || 'Resume upload failed' });
    }

    next();
  });
}

router.use(requireAuth, requireRole('super_admin'));

router.get('/dashboard', controller.getDashboard);
router.get('/admins', controller.getAdmins);
router.post('/admins', controller.createAdmin);
router.put('/admins/:id', controller.updateAdmin);
router.post('/admins/:id/reset-password', controller.resetPassword);
router.get('/ads', controller.getAds);
router.post('/ads', handleAdUpload, controller.createAd);
router.delete('/ads/:id', controller.deleteAd);
router.get('/jobs', controller.getJobs);
router.get('/profiles', controller.getProfiles);
router.get('/profiles/export-excel', controller.exportProfilesExcel);
router.get('/profiles/:id', controller.getProfileById);
router.put('/profiles/:id/resume', handleResumeUpload, controller.updateProfileResume);
router.patch('/profiles/:id/status', controller.updateProfileStatus);
router.delete('/profiles/:id', controller.deleteProfile);
router.get('/password-requests', controller.getPasswordRequests);
router.put('/password-requests/:id/resolve', controller.resolvePasswordRequest);

module.exports = router;

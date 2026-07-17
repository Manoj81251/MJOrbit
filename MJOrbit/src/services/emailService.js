const config = require('../config');

async function sendRecruiterEmail({ recruiterEmail, subject, body }) {
  if (!config.smtpConfigured) {
    return {
      status: 'draft',
      sentAt: null,
      message: 'SMTP is not configured. Email saved as draft.'
    };
  }

  return {
    status: 'sent',
    sentAt: new Date(),
    message: `SMTP configured. Ready to send to ${recruiterEmail}.`
  };
}

module.exports = {
  sendRecruiterEmail
};

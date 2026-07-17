function isSmtpConfigured() {
  return Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_PORT &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS &&
    process.env.FROM_EMAIL
  );
}

async function sendRecruiterEmail({ to, subject, body }) {
  if (!isSmtpConfigured()) {
    return {
      sent: false,
      status: 'draft',
      message: 'SMTP is not configured. Email was saved as a draft.'
    };
  }

  try {
    // Keep runtime dependency optional so local development still works without nodemailer installed.
    // eslint-disable-next-line global-require, import/no-extraneous-dependencies
    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number.parseInt(process.env.SMTP_PORT, 10) || 587,
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });

    await transporter.sendMail({
      from: `"${process.env.FROM_NAME || 'MJOrbit'}" <${process.env.FROM_EMAIL}>`,
      to,
      subject,
      text: body
    });

    return {
      sent: true,
      status: 'sent',
      message: 'Email sent successfully.'
    };
  } catch (error) {
    return {
      sent: false,
      status: 'failed',
      message: error.message || 'Email sending failed.'
    };
  }
}

module.exports = {
  isSmtpConfigured,
  sendRecruiterEmail
};

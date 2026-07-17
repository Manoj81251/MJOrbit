const { pool } = require('../db');

function futureDate(daysAhead) {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  return date.toISOString().slice(0, 10);
}

function buildSampleWalkinDrives() {
  return [
    {
      company_name: 'HCLTech',
      role_title: 'QA Engineer',
      experience: '1-3 years',
      eligibility: 'B.Tech, B.E, MCA, or equivalent with testing knowledge.',
      walkin_date: futureDate(2),
      reporting_time: '09:30',
      venue: 'HCLTech Campus, HITEC City, Hyderabad',
      city: 'Hyderabad',
      contact_person: 'Talent Acquisition Team',
      registration_required: true,
      official_source_url: 'https://www.hcltech.com/careers',
      documents_required: 'Resume, ID proof, passport photo, latest payslips, educational certificates.',
      instructions: 'Arrive 30 minutes early and carry original ID proof.',
      source_type: 'admin',
      source_name: 'MJOrbit Admin',
      status: 'approved',
      is_verified: true
    },
    {
      company_name: 'Wipro',
      role_title: 'IT Support Associate',
      experience: '0-2 years',
      eligibility: 'Graduates with strong troubleshooting and communication skills.',
      walkin_date: futureDate(3),
      reporting_time: '10:00',
      venue: 'Wipro Campus, Sarjapur Road, Bengaluru',
      city: 'Bengaluru',
      contact_person: 'Walk-in Desk',
      registration_required: true,
      official_source_url: 'https://careers.wipro.com',
      documents_required: 'Resume, Aadhaar, academic documents, passport photo.',
      instructions: 'Freshers can attend with updated resume and valid ID.',
      source_type: 'admin',
      source_name: 'MJOrbit Admin',
      status: 'approved',
      is_verified: true
    },
    {
      company_name: 'TCS',
      role_title: 'Java Developer',
      experience: '2-4 years',
      eligibility: 'Hands-on Java, SQL, and API integration experience preferred.',
      walkin_date: futureDate(4),
      reporting_time: '09:00',
      venue: 'TCS Siruseri Campus, Chennai',
      city: 'Chennai',
      contact_person: 'TCS Hiring Team',
      registration_required: true,
      official_source_url: 'https://www.tcs.com/careers',
      documents_required: 'Resume, government ID, last 3 months payslips, degree certificates.',
      instructions: 'Mention Java Developer at the registration desk.',
      source_type: 'admin',
      source_name: 'MJOrbit Admin',
      status: 'approved',
      is_verified: true
    },
    {
      company_name: 'Cognizant',
      role_title: 'Manual Tester',
      experience: '1-3 years',
      eligibility: 'Manual testing, Jira, SDLC, and defect tracking knowledge.',
      walkin_date: futureDate(5),
      reporting_time: '10:30',
      venue: 'Cognizant Office, Gachibowli, Hyderabad',
      city: 'Hyderabad',
      contact_person: 'Recruitment Team',
      registration_required: false,
      official_source_url: 'https://careers.cognizant.com',
      documents_required: 'Resume, ID proof, experience letters, educational documents.',
      instructions: 'Walk in directly to the lobby and register at the help desk.',
      source_type: 'admin',
      source_name: 'MJOrbit Admin',
      status: 'approved',
      is_verified: true
    },
    {
      company_name: 'Tech Mahindra',
      role_title: 'Customer Support',
      experience: '0-2 years',
      eligibility: 'Graduates with spoken English and customer handling skills.',
      walkin_date: futureDate(6),
      reporting_time: '11:00',
      venue: 'Tech Mahindra Hinjawadi Phase 3, Pune',
      city: 'Pune',
      contact_person: 'Support Hiring Team',
      registration_required: true,
      official_source_url: 'https://careers.techmahindra.com',
      documents_required: 'Resume, ID proof, photos, educational certificates.',
      instructions: 'Business casual dress code and direct walk-in allowed after registration.',
      source_type: 'admin',
      source_name: 'MJOrbit Admin',
      status: 'approved',
      is_verified: true
    },
    {
      company_name: 'Infosys BPM',
      role_title: 'Process Executive',
      experience: '0-1 years',
      eligibility: 'Any graduate with communication and operations support skills.',
      walkin_date: futureDate(7),
      reporting_time: '09:45',
      venue: 'Infosys BPM Campus, Electronic City, Bengaluru',
      city: 'Bengaluru',
      contact_person: 'Infosys BPM Talent Team',
      registration_required: true,
      official_source_url: 'https://www.infosysbpm.com/careers',
      documents_required: 'Resume, address proof, educational documents, passport photo.',
      instructions: 'Registration closes one hour after reporting time.',
      source_type: 'admin',
      source_name: 'MJOrbit Admin',
      status: 'approved',
      is_verified: true
    },
    {
      company_name: 'Capgemini',
      role_title: 'Automation Tester',
      experience: '2-5 years',
      eligibility: 'Automation testing with Selenium, API testing, and framework exposure.',
      walkin_date: futureDate(8),
      reporting_time: '10:15',
      venue: 'Capgemini Office, Airoli, Mumbai',
      city: 'Mumbai',
      contact_person: 'QA Hiring Team',
      registration_required: true,
      official_source_url: 'https://www.capgemini.com/careers',
      documents_required: 'Resume, government ID, current CTC proof, notice period proof.',
      instructions: 'Carry laptop if asked by the recruiter in confirmation mail.',
      source_type: 'admin',
      source_name: 'MJOrbit Admin',
      status: 'approved',
      is_verified: true
    },
    {
      company_name: 'Genpact',
      role_title: 'Finance Analyst',
      experience: '1-4 years',
      eligibility: 'B.Com, M.Com, MBA Finance, or relevant finance operations background.',
      walkin_date: futureDate(9),
      reporting_time: '09:30',
      venue: 'Genpact Campus, Uppal, Hyderabad',
      city: 'Hyderabad',
      contact_person: 'Finance Hiring Desk',
      registration_required: false,
      official_source_url: 'https://www.genpact.com/careers',
      documents_required: 'Resume, ID proof, finance certifications if any, academic documents.',
      instructions: 'Shortlisted candidates may have same-day finance and communication rounds.',
      source_type: 'admin',
      source_name: 'MJOrbit Admin',
      status: 'approved',
      is_verified: true
    }
  ];
}

async function seedWalkinDrivesIfEmpty() {
  const existing = await pool.query(`SELECT COUNT(*)::int AS total FROM mjorbit.walkin_drives`);
  if ((existing.rows[0]?.total || 0) > 0) {
    return { seeded: false, count: 0, message: 'Walk-in drives already exist.' };
  }

  const samples = buildSampleWalkinDrives();
  for (const sample of samples) {
    await pool.query(
      `
        INSERT INTO mjorbit.walkin_drives (
          company_name, role_title, experience, eligibility, walkin_date, reporting_time, venue, city,
          contact_person, registration_required, official_source_url, documents_required, instructions,
          source_type, source_name, status, is_verified
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
      `,
      [
        sample.company_name,
        sample.role_title,
        sample.experience,
        sample.eligibility,
        sample.walkin_date,
        sample.reporting_time,
        sample.venue,
        sample.city,
        sample.contact_person,
        sample.registration_required,
        sample.official_source_url,
        sample.documents_required,
        sample.instructions,
        sample.source_type,
        sample.source_name,
        sample.status,
        sample.is_verified
      ]
    );
  }

  return { seeded: true, count: samples.length, message: `Seeded ${samples.length} sample walk-in drives.` };
}

module.exports = {
  seedWalkinDrivesIfEmpty
};

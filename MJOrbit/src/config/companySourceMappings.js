const companySourceMappings = [
  {
    companyName: 'TCS',
    aliases: ['Tata Consultancy Services', 'TCS Careers', 'TCS Careers India'],
    sourceUrl: 'https://www.tcs.com/careers',
    country: 'India',
    type: 'india_career_jobs',
    adapter: 'custom_html',
    parserMode: 'india_career_jobs'
  },
  {
    companyName: 'Infosys',
    aliases: ['Infosys Careers', 'Infosys Careers India'],
    sourceUrl: 'https://career.infosys.com/',
    country: 'India',
    type: 'career_jobs_page',
    adapter: 'custom_html',
    parserMode: 'career_jobs_page'
  },
  {
    companyName: 'HCLTech',
    aliases: ['HCL', 'HCL Tech', 'HCLTech Careers', 'HCLTech Careers India'],
    sourceUrl: 'https://careers.hcltech.com/',
    country: 'India',
    type: 'career_jobs_page',
    adapter: 'custom_html',
    parserMode: 'career_jobs_page'
  },
  {
    companyName: 'Accenture',
    aliases: ['Accenture Careers', 'Accenture India Careers'],
    sourceUrl: 'https://www.accenture.com/in-en/careers/jobsearch',
    country: 'India',
    type: 'dynamic_jobs_page',
    adapter: 'custom_html',
    parserMode: 'dynamic_jobs_page'
  },
  {
    companyName: 'Capgemini',
    aliases: ['Capgemini Careers', 'Capgemini India Careers'],
    sourceUrl: 'https://www.capgemini.com/in-en/careers/job-search/',
    country: 'India',
    type: 'india_career_jobs',
    adapter: 'custom_html',
    parserMode: 'india_career_jobs'
  },
  {
    companyName: 'Tech Mahindra',
    aliases: ['Tech Mahindra Careers'],
    sourceUrl: 'https://careers.techmahindra.com/',
    country: 'India',
    type: 'career_jobs_page',
    adapter: 'custom_html',
    parserMode: 'career_jobs_page'
  },
  {
    companyName: 'IBM',
    aliases: ['IBM Careers', 'IBM India Careers'],
    sourceUrl: 'https://www.ibm.com/in-en/careers/search',
    country: 'India',
    type: 'job_search_page',
    adapter: 'custom_html',
    parserMode: 'job_search_page'
  },
  {
    companyName: 'Genpact',
    aliases: ['Genpact Careers'],
    sourceUrl: 'https://www.genpact.com/careers/jobsearch',
    country: 'India',
    type: 'job_search_page',
    adapter: 'custom_html',
    parserMode: 'job_search_page'
  },
  {
    companyName: 'Deloitte',
    aliases: ['Deloitte Careers', 'Deloitte India Careers'],
    sourceUrl: 'https://apply.deloitte.com/careers',
    country: 'India',
    type: 'job_search_page',
    adapter: 'custom_html',
    parserMode: 'job_search_page'
  },
  {
    companyName: 'EY',
    aliases: ['EY Careers', 'Ernst and Young', 'Ernst & Young'],
    sourceUrl: 'https://careers.ey.com/ey',
    country: 'India',
    type: 'job_search_page',
    adapter: 'custom_html',
    parserMode: 'job_search_page'
  },
  {
    companyName: 'KPMG',
    aliases: ['KPMG Careers', 'KPMG India Careers'],
    sourceUrl: 'https://www.kpmgcareers.co.in/',
    country: 'India',
    type: 'job_search_page',
    adapter: 'custom_html',
    parserMode: 'job_search_page'
  },
  {
    companyName: 'PwC',
    aliases: ['PwC Careers', 'PwC India Careers', 'PricewaterhouseCoopers'],
    sourceUrl: 'https://jobs.us.pwc.com/in/en',
    country: 'India',
    type: 'job_search_page',
    adapter: 'custom_html',
    parserMode: 'job_search_page'
  },
  {
    companyName: 'Oracle',
    aliases: ['Oracle Careers'],
    sourceUrl: 'https://careers.oracle.com/jobs/',
    country: 'India',
    type: 'job_search_page',
    adapter: 'custom_html',
    parserMode: 'job_search_page'
  },
  {
    companyName: 'Microsoft',
    aliases: ['Microsoft Careers'],
    sourceUrl: 'https://jobs.careers.microsoft.com/global/en/search?q=India',
    country: 'India',
    type: 'dynamic_jobs_page',
    adapter: 'custom_html',
    parserMode: 'dynamic_jobs_page'
  },
  {
    companyName: 'Amazon',
    aliases: ['Amazon Jobs', 'Amazon Careers'],
    sourceUrl: 'https://www.amazon.jobs/en/locations/india',
    country: 'India',
    type: 'job_search_page',
    adapter: 'custom_html',
    parserMode: 'job_search_page'
  },
  {
    companyName: 'Cognizant',
    aliases: ['Cognizant Careers', 'Cognizant Careers India'],
    sourceUrl: 'https://careers.cognizant.com/india-en/jobs/',
    country: 'India',
    type: 'dynamic_jobs_page',
    adapter: 'rss_xml',
    parserMode: 'dynamic_jobs_page'
  },
  {
    companyName: 'Wipro',
    aliases: ['Wipro Careers', 'Wipro Careers India'],
    sourceUrl: 'https://careers.wipro.com/',
    country: 'India',
    type: 'dynamic_jobs_page',
    adapter: 'successfactors',
    parserMode: 'dynamic_jobs_page'
  }
];

function normalizeCompanyKey(value = '') {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function getCompanySourceMappingByName(companyName = '') {
  const normalized = normalizeCompanyKey(companyName);
  if (!normalized) {
    return null;
  }

  return companySourceMappings.find((item) => {
    const keys = [item.companyName, ...(item.aliases || [])].map(normalizeCompanyKey);
    return keys.some((key) => normalized === key || normalized.includes(key) || key.includes(normalized));
  }) || null;
}

module.exports = {
  companySourceMappings,
  getCompanySourceMappingByName,
  normalizeCompanyKey
};

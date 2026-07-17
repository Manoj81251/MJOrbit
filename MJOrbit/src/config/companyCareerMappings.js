const companyCareerMappings = {
  Wipro: {
    earlyCareers: ['Elite Hiring Program', 'Turbo Hiring Program', 'STAR Hiring Program', 'WILP', 'CA Hiring', 'B School Program', 'Law School Program'],
    experiencedProfessionals: ['Applications', 'Cloud', 'Cybersecurity', 'Data Analytics', 'Engineering', 'Consulting', 'Digital Experience', 'Business Process Services', 'Corporate Functions']
  },
  TCS: {
    earlyCareers: ['TCS NQT', 'TCS Ninja', 'TCS Digital', 'Smart Hiring', 'BPS Hiring'],
    experiencedProfessionals: ['IT Services', 'Cloud', 'Cybersecurity', 'Data Analytics', 'Enterprise Applications', 'Testing', 'Consulting']
  },
  Infosys: {
    earlyCareers: ['Freshers', 'Internships', 'Campus Hiring'],
    experiencedProfessionals: ['Engineering', 'Cloud', 'Data Analytics', 'AI', 'Cybersecurity', 'Consulting', 'Testing', 'Enterprise Applications']
  },
  Cognizant: {
    earlyCareers: ['Students and Graduates', 'Internships', 'Campus Hiring'],
    experiencedProfessionals: ['Technology', 'Engineering', 'Cloud', 'Data Analytics', 'Quality Engineering', 'Cybersecurity', 'Consulting', 'BPS']
  },
  Accenture: {
    earlyCareers: ['Entry Level', 'Apprenticeships', 'Internships'],
    experiencedProfessionals: ['Technology', 'Cloud', 'Data and AI', 'Cybersecurity', 'Software Engineering', 'Testing', 'Consulting', 'Operations']
  },
  IBM: {
    earlyCareers: ['Entry Level', 'Internships', 'Apprenticeships'],
    experiencedProfessionals: ['Software Engineering', 'Cloud', 'AI', 'Data', 'Security', 'Consulting', 'Infrastructure']
  },
  Oracle: {
    earlyCareers: ['Students and Graduates', 'Internships'],
    experiencedProfessionals: ['Database', 'Cloud', 'Applications', 'Engineering', 'Support', 'Consulting', 'Sales']
  },
  Microsoft: {
    earlyCareers: ['Students', 'Internships', 'Graduate Programs'],
    experiencedProfessionals: ['Software Engineering', 'Cloud', 'AI', 'Security', 'Data', 'Product', 'Support', 'Sales']
  },
  Amazon: {
    earlyCareers: ['Students', 'Internships', 'Graduate Roles'],
    experiencedProfessionals: ['AWS', 'Software Development', 'Operations', 'Data', 'Security', 'Support Engineering', 'Program Management']
  },
  Capgemini: {
    earlyCareers: ['Graduates', 'Internships', 'Campus Hiring'],
    experiencedProfessionals: ['Cloud', 'Data and AI', 'Engineering', 'Cybersecurity', 'Applications', 'Testing', 'Consulting', 'BPS']
  },
  Google: {
    earlyCareers: ['Students', 'Internships', 'University Graduate'],
    experiencedProfessionals: ['Software Engineering', 'Cloud', 'AI / ML', 'Data Analytics', 'Product Management', 'Sales / Go To Market', 'Support']
  },
  Meta: {
    earlyCareers: ['University', 'Internships', 'Rotational Programs'],
    experiencedProfessionals: ['Engineering', 'AI / ML', 'Data Analytics', 'Product Management', 'Security', 'Sales / Go To Market', 'Corporate Functions']
  },
  Apple: {
    earlyCareers: ['Students', 'Internships', 'University Graduates'],
    experiencedProfessionals: ['Engineering', 'Applications', 'AI / ML', 'Cloud', 'Product Management', 'Support', 'Corporate Functions']
  },
  Cisco: {
    earlyCareers: ['Students', 'Internships', 'Graduate Programs'],
    experiencedProfessionals: ['Engineering', 'Cloud', 'Cybersecurity', 'DevOps', 'Support', 'Sales / Go To Market', 'Consulting']
  },
  Salesforce: {
    earlyCareers: ['Students', 'Internships', 'Graduate Programs'],
    experiencedProfessionals: ['Applications', 'Cloud', 'AI / ML', 'Product Management', 'Support', 'Sales / Go To Market', 'Consulting']
  },
  Adobe: {
    earlyCareers: ['Students', 'Internships', 'University Hiring'],
    experiencedProfessionals: ['Engineering', 'AI / ML', 'Data Analytics', 'Product Management', 'Support', 'Corporate Functions']
  },
  Intel: {
    earlyCareers: ['Students', 'Internships', 'Graduate Programs'],
    experiencedProfessionals: ['Engineering', 'AI / ML', 'Cloud', 'Applications', 'Corporate Functions', 'Support']
  },
  NVIDIA: {
    earlyCareers: ['Students', 'Internships', 'University Recruiting'],
    experiencedProfessionals: ['Engineering', 'AI / ML', 'Cloud', 'Data Analytics', 'Product Management', 'Support']
  },
  ServiceNow: {
    earlyCareers: ['Students', 'Internships', 'Early in Career'],
    experiencedProfessionals: ['Applications', 'Cloud', 'Engineering', 'Product Management', 'Support', 'Sales / Go To Market']
  },
  SAP: {
    earlyCareers: ['Students', 'Internships', 'Early Career'],
    experiencedProfessionals: ['Applications', 'Cloud', 'Data Analytics', 'AI / ML', 'Consulting', 'Support', 'Sales / Go To Market']
  }
};

const categoryKeywordFallbacks = {
  'Early Careers': ['fresher', 'graduate', 'campus', 'entry level', 'entry-level', 'early career', 'apprentice', 'apprenticeship'],
  Internships: ['intern', 'internship', 'summer intern', 'co-op'],
  Engineering: ['engineer', 'developer', 'sde', 'software', 'platform', 'backend', 'frontend', 'full stack'],
  Applications: ['application', 'erp', 'crm', 'oracle apps', 'sap', 'enterprise application'],
  Cloud: ['cloud', 'aws', 'azure', 'gcp', 'kubernetes', 'container'],
  Cybersecurity: ['cyber', 'security', 'soc', 'iam', 'infosec', 'threat'],
  'Data Analytics': ['data', 'analytics', 'bi', 'business intelligence', 'etl', 'reporting'],
  'AI / ML': ['ai', 'ml', 'machine learning', 'deep learning', 'genai', 'llm', 'nlp'],
  DevOps: ['devops', 'sre', 'site reliability', 'ci/cd', 'jenkins', 'terraform'],
  'QA / Testing': ['qa', 'quality', 'testing', 'test engineer', 'automation tester', 'quality engineering'],
  Consulting: ['consulting', 'consultant', 'advisory', 'transformation'],
  'Business Process Services': ['bps', 'operations', 'shared services', 'process associate', 'business process'],
  'Product Management': ['product manager', 'program manager', 'product management', 'program management'],
  'Sales / Go To Market': ['sales', 'account executive', 'business development', 'go to market', 'gtm', 'solution specialist'],
  'Corporate Functions': ['finance', 'hr', 'human resources', 'legal', 'compliance', 'procurement', 'talent acquisition', 'marketing'],
  Support: ['support', 'customer success', 'technical support', 'support engineer', 'service desk'],
  'Remote / Hybrid Jobs': ['remote', 'hybrid', 'work from home']
};

const commonCategories = Object.keys(categoryKeywordFallbacks);

module.exports = {
  commonCategories,
  companyCareerMappings,
  categoryKeywordFallbacks
};

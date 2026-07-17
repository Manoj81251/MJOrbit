import { Link } from 'react-router-dom';

export default function PublicFooter() {
  return (
    <footer className="public-footer">
      <div className="public-footer-shell">
        <div className="public-footer-brand">
          <div className="public-navbar-logo">
            <span className="public-brand-text">MJ</span>
          </div>
          <div>
            <strong>MJOrbit</strong>
            <p>Jobs, company careers, freelance opportunities, and AI career tools in one workspace.</p>
          </div>
        </div>

        <div className="public-footer-links">
          <Link to="/jobs">Find Jobs</Link>
          <Link to="/company-careers">Company Careers</Link>
          <Link to="/freelance-projects">Freelance Projects</Link>
          <Link to="/career-optimizer">Career Optimizer</Link>
          <Link to="/email-assistant">Email Assistant</Link>
        </div>
      </div>
    </footer>
  );
}

import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import PublicNavbar from './PublicNavbar';
import PublicFooter from './PublicFooter';

export default function PublicLayout({ children }) {
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location]);

  return (
    <div className="app-container public-app-shell">
      <PublicNavbar mobileMenuOpen={mobileMenuOpen} onMenuToggle={() => setMobileMenuOpen(!mobileMenuOpen)} />
      <main className="app-main public-app-main">
        <div className="page-shell public-page-shell">
          {children}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}


import { APP_NAME, APP_TAGLINE } from '../config/brand';
import { UI_BUILD_VERSION } from '../config/uiBuild';

export default function AppFooter() {
  return (
    <footer className="app-footer-wrap">
      <div className="global-footer app-footer" id="footer">
        <div className="footer-minimal">
          <div className="footer-bottom-line">© 2026 {APP_NAME}.</div>
          <div className="footer-version-line">{APP_TAGLINE}</div>
          <div className="footer-build-version">UI {UI_BUILD_VERSION}</div>
        </div>
      </div>
    </footer>
  );
}

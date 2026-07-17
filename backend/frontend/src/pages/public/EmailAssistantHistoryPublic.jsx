import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import PublicHero from '../../components/PublicHero';
import PublicLayout from '../../components/PublicLayout';
import { getRecruiterEmailHistory } from '../../services/api';

export default function EmailAssistantHistoryPublic() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);

  useEffect(() => {
    document.title = 'MJOrbit | Email History';
    getRecruiterEmailHistory().then((response) => setItems(response.data || [])).catch(() => setItems([]));
  }, []);

  return (
    <PublicLayout>
      <PublicHero
        compact
        eyebrow="Email History"
        subtitle="Review previous recruiter email drafts generated from the public email assistant."
        title="Generated recruiter email history."
      />

      <section className="public-section-block">
        <div className="public-email-history-grid">
          {items.map((item) => (
            <article className="public-glass-panel" key={item.id || item.subject}>
              <div className="public-block-head compact">
                <div>
                  <h2>{item.subject || 'No subject'}</h2>
                  <p>{item.to_email || item.recruiter_email || 'Saved draft'}</p>
                </div>
              </div>
              <pre className="public-pre compact">{item.body || ''}</pre>
            </article>
          ))}

          {!items.length ? (
            <div className="public-empty-card">
              No generated emails yet.
              <button className="public-card-button primary" onClick={() => navigate('/email-assistant')} type="button">
                Generate first email
              </button>
            </div>
          ) : null}
        </div>
      </section>
    </PublicLayout>
  );
}

import { Briefcase, Mail, MapPin, Sparkles, Upload, Users } from 'lucide-react';

import PublicSearchBar from './PublicSearchBar';

const DEFAULT_FLOATING_CARDS = [
  { title: 'Work Inquiry From', meta: 'Recruiter', icon: Mail },
  { title: 'Upload Your CV', meta: 'It only takes a few seconds', icon: Upload },
  { title: '10K+ Candidates', meta: 'Active talent network', icon: Users, stat: true },
  { title: 'Active Jobs', meta: 'Fresh openings every day', icon: Briefcase }
];

const DEFAULT_TRUSTED = ['Amazon', 'Airbnb', 'Slack', 'PayPal', 'Google'];

export default function PublicHero({
  eyebrow = 'Your Career, Our Mission',
  title,
  highlightedText = '',
  subtitle,
  searchProps = null,
  trustedCompanies = DEFAULT_TRUSTED,
  floatingCards = DEFAULT_FLOATING_CARDS,
  compact = false,
  children = null
}) {
  const titleParts = highlightedText && title.includes(highlightedText)
    ? title.split(highlightedText)
    : [title];

  return (
    <section className={`public-hero ${compact ? 'compact' : ''}`}>
      <div className="public-hero-inner">
        <div className="public-hero-copy">
          <div className="public-hero-eyebrow">
            <Sparkles size={14} />
            <span>{eyebrow}</span>
          </div>

          <h1 className="public-hero-title">
            {titleParts.length > 1 ? (
              <>
                {titleParts[0]}
                <span className="public-title-highlight">{highlightedText}</span>
                {titleParts[1]}
              </>
            ) : (
              title
            )}
          </h1>

          <p className="public-hero-subtitle">{subtitle}</p>

          {searchProps ? <PublicSearchBar {...searchProps} /> : null}

          {!compact ? (
            <div className="public-trusted-row">
              <p>Trusted by 1000+ companies and startups</p>
              <div className="public-trusted-logos">
                {trustedCompanies.map((company) => (
                  <span className="public-trusted-pill" key={company}>
                    {company}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {children}
        </div>

        <div className="public-hero-visual">
          <div className="public-hero-visual-core">
            <div className="public-hero-figure">
              <div className="public-hero-figure-head" />
              <div className="public-hero-figure-body" />
            </div>

            {floatingCards.map((card, index) => {
              const Icon = card.icon || MapPin;

              return (
                <div className={`public-floating-card public-floating-card-${index + 1}`} key={`${card.title}-${index}`}>
                  <div className="public-floating-icon">
                    {card.stat ? <Users size={18} /> : <Icon size={18} />}
                  </div>
                  <div>
                    <strong>{card.title}</strong>
                    <span>{card.meta}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

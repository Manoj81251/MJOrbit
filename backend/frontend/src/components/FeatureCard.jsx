import { Link } from 'react-router-dom';

export default function FeatureCard({ icon: Icon, title, subtitle, description, link, badge }) {
  const CardComponent = link ? Link : 'div';
  const cardProps = link ? { to: link } : {};

  return (
    <CardComponent className="feature-card" {...cardProps}>
      <div className="feature-card-icon">
        <Icon size={26} />
      </div>
      <div className="feature-card-content">
        <h3 className="feature-card-title">{title}</h3>
        <p className="feature-card-subtitle">{subtitle}</p>
        {description ? <p className="feature-card-description">{description}</p> : null}
        {badge ? <span className="feature-card-badge">{badge}</span> : null}
      </div>
      <div className="feature-card-arrow">-></div>
    </CardComponent>
  );
}

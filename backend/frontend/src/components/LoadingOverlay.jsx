import './LoadingOverlay.css';

export default function LoadingOverlay({ message, title = 'Loading page...' }) {
  return (
    <div className="global-loading-overlay" role="status" aria-live="polite" aria-busy="true">
      <div className="global-loading-card">
        <div className="global-loading-brand" aria-hidden="true">MJ</div>
        <div className="global-loading-content">
          <div className="global-loading-title">{title}</div>
          <div className="global-loading-copy">{message || 'Please wait...'}</div>
        </div>
        <div className="global-loading-spinner" aria-hidden="true" />
      </div>
    </div>
  );
}

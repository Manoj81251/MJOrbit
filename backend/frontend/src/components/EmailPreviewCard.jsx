import { Clipboard, Download, Mail } from 'lucide-react';

export default function EmailPreviewCard({ preview, onCopyText, onDownload, isGenerating }) {
  return (
    <div className="email-preview-card">
      <div className="email-preview-head">
        <div>
          <span className="public-panel-kicker">Email Preview</span>
          <h3>Professional recruiter draft</h3>
        </div>

        <div className="email-preview-actions">
          <button className="public-card-icon-button" disabled={!preview || isGenerating} onClick={() => onCopyText?.('email')} type="button">
            <Clipboard size={17} />
          </button>
          <button className="public-card-icon-button" disabled={!preview || isGenerating} onClick={onDownload} type="button">
            <Download size={17} />
          </button>
        </div>
      </div>

      {preview ? (
        <div className="email-preview-body">
          <div className="email-preview-line"><strong>To</strong><span>{preview.to || '-'}</span></div>
          <div className="email-preview-line"><strong>Subject</strong><span>{preview.subject || '-'}</span></div>
          <div className="email-preview-message">
            <pre>{preview.body || ''}</pre>
          </div>
        </div>
      ) : (
        <div className="email-preview-empty">
          <Mail size={28} />
          <p>{isGenerating ? 'Generating email...' : 'Generate an email to preview it here.'}</p>
        </div>
      )}
    </div>
  );
}

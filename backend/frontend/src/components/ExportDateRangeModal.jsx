import { CalendarRange, X } from 'lucide-react';
import { useEffect, useState } from 'react';

const INITIAL_FORM = {
  fromDate: '',
  toDate: ''
};

export default function ExportDateRangeModal({
  description = 'Leave a date empty to export all allowed records.',
  open,
  onClose,
  onConfirm,
  submitting = false,
  title = 'Export Excel'
}) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) {
      return;
    }

    setForm(INITIAL_FORM);
    setError('');
  }, [open]);

  if (!open) {
    return null;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (form.fromDate && form.toDate && form.fromDate > form.toDate) {
      setError('From Date cannot be greater than To Date.');
      return;
    }

    setError('');
    await onConfirm(form);
  };

  return (
    <div className="confirmation-overlay" role="presentation" onClick={() => !submitting && onClose()}>
      <div
        aria-modal="true"
        className="confirmation-modal export-date-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="confirmation-modal-head">
          <div>
            <h5 className="section-title mb-1">{title}</h5>
            <p className="section-copy mb-0">{description}</p>
          </div>
          <button className="confirmation-close-btn" onClick={() => !submitting && onClose()} type="button">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="confirmation-modal-body export-date-modal-body">
            <div className="export-date-note">
              <CalendarRange size={16} />
              <span>Date filtering is applied on the backend export.</span>
            </div>

            <div className="row g-3">
              <div className="col-12 col-md-6">
                <label className="reference-label" htmlFor="export-from-date">From Date</label>
                <input
                  className="form-control reference-input"
                  id="export-from-date"
                  type="date"
                  value={form.fromDate}
                  onChange={(event) => setForm((current) => ({ ...current, fromDate: event.target.value }))}
                />
              </div>

              <div className="col-12 col-md-6">
                <label className="reference-label" htmlFor="export-to-date">To Date</label>
                <input
                  className="form-control reference-input"
                  id="export-to-date"
                  type="date"
                  value={form.toDate}
                  onChange={(event) => setForm((current) => ({ ...current, toDate: event.target.value }))}
                />
              </div>
            </div>

            {error ? <div className="inline-toast error export-date-error">{error}</div> : null}
          </div>

          <div className="confirmation-modal-actions">
            <button className="dashboard-action-btn white" disabled={submitting} onClick={onClose} type="button">
              Cancel
            </button>
            <button className="dashboard-action-btn primary" disabled={submitting} type="submit">
              {submitting ? 'Exporting...' : 'Export Excel'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

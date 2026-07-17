import { RotateCcw, Search } from 'lucide-react';

function InputIcon({ icon: Icon }) {
  if (!Icon) {
    return <Search size={16} />;
  }

  return <Icon size={16} />;
}

export default function PublicSearchFilters({
  fields,
  onApply,
  onReset,
  applyLabel = 'Apply Filters',
  resetLabel = 'Clear Filters'
}) {
  return (
    <section className="public-search-filter-card">
      <div className="public-block-head compact">
        <div>
          <h2>Search Filters</h2>
          <p>Use compact filters to surface the right opportunities faster.</p>
        </div>
      </div>

      <div className="public-search-filters-grid">
        {fields.map((field) => (
          <label className={`public-field ${field.span === 2 ? 'span-2' : ''}`} key={field.name}>
            <span>{field.label}</span>
            {field.type === 'select' ? (
              <select onChange={field.onChange} value={field.value}>
                {(field.options || []).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            ) : (
              <div className="public-field-input">
                <InputIcon icon={field.icon} />
                <input
                  onChange={field.onChange}
                  placeholder={field.placeholder}
                  type={field.type || 'text'}
                  value={field.value}
                />
              </div>
            )}
          </label>
        ))}
      </div>

      <div className="public-filter-actions">
        <button className="public-card-button primary" onClick={onApply} type="button">
          {applyLabel}
        </button>
        <button className="public-card-button secondary" onClick={onReset} type="button">
          <RotateCcw size={16} />
          <span>{resetLabel}</span>
        </button>
      </div>
    </section>
  );
}

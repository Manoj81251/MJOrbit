import { MapPin, Search } from 'lucide-react';
import { useMemo, useState } from 'react';

export default function PublicSearchBar({
  initialQuery = '',
  initialLocation = '',
  keywordPlaceholder = 'Job title, keywords or company',
  locationPlaceholder = 'Location',
  showLocation = true,
  buttonLabel = 'Find Jobs',
  onSearch
}) {
  const [query, setQuery] = useState(initialQuery);
  const [location, setLocation] = useState(initialLocation);

  const canSearch = useMemo(() => {
    if (!showLocation) {
      return query.trim().length > 0;
    }

    return query.trim().length > 0 || location.trim().length > 0;
  }, [location, query, showLocation]);

  const triggerSearch = () => {
    if (!canSearch) {
      return;
    }

    onSearch?.({
      query: query.trim(),
      location: location.trim()
    });
  };

  return (
    <div className="public-search-bar">
      <div className="public-search-field">
        <Search size={18} />
        <input
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && triggerSearch()}
          placeholder={keywordPlaceholder}
          type="text"
          value={query}
        />
      </div>

      {showLocation ? (
        <div className="public-search-field compact">
          <MapPin size={18} />
          <input
            onChange={(event) => setLocation(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && triggerSearch()}
            placeholder={locationPlaceholder}
            type="text"
            value={location}
          />
        </div>
      ) : null}

      <button className="public-search-submit" onClick={triggerSearch} type="button">
        {buttonLabel}
      </button>
    </div>
  );
}

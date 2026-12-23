import { useEffect, useRef, useState } from 'react';
import { Crosshair, Loader2, MapPin, Search } from 'lucide-react';

import {
  getPlaceDetails,
  searchPlaces,
  type PlaceResult,
  type PlaceSuggestion,
} from '@/utils/geoLookup';

import styles from './LocationPicker.module.css';

interface PlaceSearchProps {
  /** Search favours places near this spot. */
  near?: { lat: number; lng: number };
  onChoose: (place: PlaceResult) => void;
  onUseCurrentLocation: () => void;
  locating: boolean;
}

const newSession = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

/** Search box with suggestions, plus the "use my current location" button. */
export function PlaceSearch({ near, onChoose, onUseCurrentLocation, locating }: PlaceSearchProps) {
  // Kept in a ref so moving the pin doesn't re-run the search.
  const nearRef = useRef(near);
  nearRef.current = near;
  // One session per search-then-pick; a fresh one starts after every pick.
  const session = useRef(newSession());

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [opening, setOpening] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setResults([]);
      setSearched(false);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      const found = await searchPlaces(q, nearRef.current, session.current);
      if (cancelled) return;
      setResults(found);
      setSearched(true);
      setSearching(false);
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const choose = async (s: PlaceSuggestion) => {
    setNotice(null);
    let place: PlaceResult | null = null;
    if (s.latitude != null && s.longitude != null) {
      place = {
        label: s.label,
        latitude: s.latitude,
        longitude: s.longitude,
        address: s.address ?? null,
        city: s.city ?? null,
        state: s.state ?? null,
        postalCode: s.postalCode ?? null,
      };
    } else if (s.placeId) {
      setOpening(true);
      place = await getPlaceDetails(s.placeId, session.current);
      setOpening(false);
    }
    if (!place) {
      setNotice('Could not open that place. Please try another result.');
      return;
    }
    session.current = newSession();
    setResults([]);
    setSearched(false);
    setQuery('');
    onChoose(place);
  };

  return (
    <div className={styles.searchRow}>
      <div className={styles.searchBox}>
        <Search size={18} className={styles.searchIcon} aria-hidden="true" />
        <input
          className={styles.searchInput}
          type="search"
          placeholder="Search your shop, building or area"
          aria-label="Search for your business location"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            // Enter picks the top match instead of submitting the whole form.
            if (e.key === 'Enter') {
              e.preventDefault();
              if (results[0]) void choose(results[0]);
            }
          }}
        />
        {(searching || opening) && <Loader2 size={16} className={styles.spin} aria-hidden="true" />}
        {(results.length > 0 || (searched && !searching) || notice) && (
          <ul className={styles.results} role="listbox">
            {results.map((r) => (
              <li key={r.placeId ?? `${r.latitude},${r.longitude},${r.label}`}>
                <button type="button" className={styles.result} onClick={() => void choose(r)}>
                  <MapPin size={16} aria-hidden="true" />
                  <span>
                    <strong>{r.label}</strong>
                    <small>
                      {r.detail ?? [r.city, r.state, r.postalCode].filter(Boolean).join(', ')}
                    </small>
                  </span>
                </button>
              </li>
            ))}
            {results.length === 0 && !notice && (
              <li className={styles.noResults}>
                Not found. Search a nearby area or landmark, then move the map so the pin sits on
                your exact spot.
              </li>
            )}
            {notice && <li className={styles.noResults}>{notice}</li>}
          </ul>
        )}
      </div>
      <button
        type="button"
        className={styles.locate}
        onClick={onUseCurrentLocation}
        disabled={locating}
      >
        <Crosshair size={18} aria-hidden="true" />
        {locating ? 'Locating…' : 'Use my current location'}
      </button>
    </div>
  );
}

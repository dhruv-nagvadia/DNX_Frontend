import { useState } from 'react';

import { GoogleMap } from './GoogleMap';
import { PlaceSearch } from './PlaceSearch';
import type { PlaceResult } from '@/utils/geoLookup';

import styles from './LocationPicker.module.css';

// The previous free map (Leaflet + OpenStreetMap) is kept, commented out, in
// LocationPicker.leaflet.old.tsx.

/** What the person chose: a spot on the map, with address parts when a search result supplied them. */
export interface PickedPlace {
  latitude: number;
  longitude: number;
  place?: PlaceResult;
}

interface LocationPickerProps {
  latitude: number | null;
  longitude: number | null;
  onPick: (picked: PickedPlace) => void;
  onUseCurrentLocation: () => void;
  locating: boolean;
  /** True while the address for the chosen spot is being looked up. */
  resolving: boolean;
  error?: string | null;
}

const GOOGLE_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim();

/**
 * Map for pinning the business: search for a place, use the current location, or move the Google
 * map under the centre pin. The address fields fill in from wherever the pin lands.
 */
export function LocationPicker({
  latitude,
  longitude,
  onPick,
  onUseCurrentLocation,
  locating,
  resolving,
  error,
}: LocationPickerProps) {
  const [googleFailed, setGoogleFailed] = useState(false);
  const hasPin = latitude != null && longitude != null;

  return (
    <div className={styles.picker}>
      <PlaceSearch
        near={hasPin ? { lat: latitude, lng: longitude } : undefined}
        onChoose={(p) => onPick({ latitude: p.latitude, longitude: p.longitude, place: p })}
        onUseCurrentLocation={onUseCurrentLocation}
        locating={locating}
      />

      {GOOGLE_KEY && !googleFailed ? (
        <GoogleMap
          apiKey={GOOGLE_KEY}
          latitude={latitude}
          longitude={longitude}
          onPick={onPick}
          onFail={() => setGoogleFailed(true)}
        />
      ) : (
        <div className={`${styles.map} ${styles.mapNotice}`}>
          {GOOGLE_KEY
            ? 'The map could not load. Check your internet connection and try again, or contact support.'
            : 'The map is not set up yet. Add the Google Maps key (VITE_GOOGLE_MAPS_API_KEY) to turn it on.'}
        </div>
      )}

      <p className={styles.hint} aria-live="polite">
        {error ? (
          <span className={styles.error}>{error}</span>
        ) : resolving ? (
          'Finding the address for this spot…'
        ) : hasPin ? (
          'Pin set. Move the map so the pin sits right on your shop, or click the spot — the address below fills in automatically.'
        ) : (
          'Search for your place, or zoom the map in and move it so the pin sits right on your shop.'
        )}
      </p>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';

import styles from './LocationPicker.module.css';

interface GoogleMapProps {
  apiKey: string;
  latitude: number | null;
  longitude: number | null;
  /** The map was moved (or tapped) and the pin now sits on this spot. */
  onPick: (spot: { latitude: number; longitude: number }) => void;
  /** Google could not load (bad key, blocked, offline). */
  onFail: () => void;
}

// Centre of India, shown until a spot is chosen.
const INDIA_CENTER = { lat: 22.8, lng: 79.6 };
const PICKED_ZOOM = 17;
/** Below this the pin isn't precise enough to save, so a move doesn't set the location. */
const MIN_PICK_ZOOM = 15;
/** Centres closer than this (about 2 metres) count as the same spot. */
const SAME_SPOT = 2e-5;

let configured = false;

/**
 * Google map with a pin fixed at its centre: move the map under the pin, or click a spot to bring
 * it under the pin. The pin follows the map's centre once it settles (zoomed in far enough).
 */
export function GoogleMap({ apiKey, latitude, longitude, onPick, onFail }: GoogleMapProps) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const [zoom, setZoom] = useState(5);

  // The map's long-lived listeners read the latest values through refs.
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  const onFailRef = useRef(onFail);
  onFailRef.current = onFail;
  const current = useRef<{ lat: number; lng: number } | null>(null);
  current.current =
    latitude != null && longitude != null ? { lat: latitude, lng: longitude } : null;

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    let settle: ReturnType<typeof setTimeout> | undefined;

    // Google calls this when the key is rejected (wrong website, API not enabled, billing off…).
    (window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
      if (!cancelled) onFailRef.current();
    };

    (async () => {
      try {
        if (!configured) {
          setOptions({ key: apiKey, v: 'weekly', language: 'en', region: 'IN' });
          configured = true;
        }
        const { Map } = await importLibrary('maps');
        if (cancelled || !el.current) return;

        const start = current.current;
        const m = new Map(el.current, {
          center: start ?? INDIA_CENTER,
          zoom: start ? PICKED_ZOOM : 5,
          gestureHandling: 'greedy',
          streetViewControl: false,
          fullscreenControl: true,
          mapTypeControl: true,
          clickableIcons: false,
        });
        map.current = m;
        setZoom(m.getZoom() ?? 5);

        m.addListener('zoom_changed', () => setZoom(m.getZoom() ?? 5));
        // A click brings that spot under the pin.
        m.addListener('click', (e: google.maps.MapMouseEvent) => {
          if (!e.latLng) return;
          if ((m.getZoom() ?? 0) < MIN_PICK_ZOOM) m.setZoom(PICKED_ZOOM);
          m.panTo(e.latLng);
        });
        // Once the map stops moving, the pin's spot is the choice. Waits a moment so a few quick
        // moves become one address lookup.
        m.addListener('idle', () => {
          clearTimeout(settle);
          settle = setTimeout(() => {
            const c = m.getCenter();
            if (!c || (m.getZoom() ?? 0) < MIN_PICK_ZOOM) return;
            const now = current.current;
            // The map only moved to show the spot we already have — nothing new to report.
            if (
              now &&
              Math.abs(c.lat() - now.lat) < SAME_SPOT &&
              Math.abs(c.lng() - now.lng) < SAME_SPOT
            )
              return;
            onPickRef.current({ latitude: c.lat(), longitude: c.lng() });
          }, 600);
        });
      } catch {
        if (!cancelled) onFailRef.current();
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(settle);
      if (map.current) google.maps.event.clearInstanceListeners(map.current);
      map.current = null;
    };
  }, [apiKey]);

  // Follow coordinates that came from outside the map: a search pick, "current location", or an
  // edit's saved pin.
  useEffect(() => {
    const m = map.current;
    if (!m || latitude == null || longitude == null) return;
    const c = m.getCenter();
    const moved =
      !c || Math.abs(c.lat() - latitude) > SAME_SPOT || Math.abs(c.lng() - longitude) > SAME_SPOT;
    if (moved || (m.getZoom() ?? 0) < MIN_PICK_ZOOM) {
      m.setCenter({ lat: latitude, lng: longitude });
      m.setZoom(PICKED_ZOOM);
    }
  }, [latitude, longitude]);

  const showPin = latitude != null || zoom >= MIN_PICK_ZOOM;

  return (
    <div className={styles.mapWrap}>
      <div ref={el} className={styles.map} />
      {showPin && (
        <div className={styles.googlePin} aria-hidden="true">
          <span />
        </div>
      )}
      {zoom < MIN_PICK_ZOOM && (
        <div className={styles.zoomHint}>Zoom in to place the pin exactly</div>
      )}
    </div>
  );
}

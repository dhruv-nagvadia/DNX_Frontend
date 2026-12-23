// ─────────────────────────────────────────────────────────────────────────────────────────────
// OLD FREE MAP (Leaflet + OpenStreetMap), kept for reference. It is commented out because the
// location picker now uses Google Maps (see LocationPicker.tsx).
//
// To go back to the free map: delete LocationPicker.tsx, then uncomment everything below and save
// it as LocationPicker.tsx. (`leaflet` is still installed and the .pinMarker styles still exist in
// LocationPicker.module.css.)
// ─────────────────────────────────────────────────────────────────────────────────────────────

// import { useEffect, useRef, useState } from 'react';
// import L from 'leaflet';
// import 'leaflet/dist/leaflet.css';
// import { Crosshair, Loader2, MapPin, Search } from 'lucide-react';
//
// import { searchPlaces, type PlaceResult } from '@/utils/geoLookup';
//
// import styles from './LocationPicker.module.css';
//
// /** What the person chose: a spot on the map, with address parts when a search result supplied them. */
// export interface PickedPlace {
//   latitude: number;
//   longitude: number;
//   place?: PlaceResult;
// }
//
// interface LocationPickerProps {
//   latitude: number | null;
//   longitude: number | null;
//   onPick: (picked: PickedPlace) => void;
//   onUseCurrentLocation: () => void;
//   locating: boolean;
//   /** True while the address for the chosen spot is being looked up. */
//   resolving: boolean;
//   error?: string | null;
// }
//
// // Centre of India, shown until a spot is chosen.
// const INDIA_CENTER: L.LatLngTuple = [22.8, 79.6];
// const PICKED_ZOOM = 17;
//
// const PIN_ICON = L.divIcon({
//   className: styles.pinMarker,
//   html: '<span></span>',
//   iconSize: [30, 40],
//   iconAnchor: [15, 40],
// });
//
// /**
//  * Map for pinning the business: search for a place, use the current location, click the map or
//  * drag the pin. Free OpenStreetMap tiles — no key needed.
//  */
// export function LocationPicker({
//   latitude,
//   longitude,
//   onPick,
//   onUseCurrentLocation,
//   locating,
//   resolving,
//   error,
// }: LocationPickerProps) {
//   const mapEl = useRef<HTMLDivElement>(null);
//   const map = useRef<L.Map | null>(null);
//   const marker = useRef<L.Marker | null>(null);
//   // Always call the latest handler from the map's long-lived listeners.
//   const onPickRef = useRef(onPick);
//   onPickRef.current = onPick;
//   // Search favours places near the pin; kept in a ref so moving the pin doesn't re-run the search.
//   const nearRef = useRef<{ lat: number; lng: number } | undefined>(undefined);
//   nearRef.current =
//     latitude != null && longitude != null ? { lat: latitude, lng: longitude } : undefined;
//
//   const [query, setQuery] = useState('');
//   const [results, setResults] = useState<PlaceResult[]>([]);
//   const [searching, setSearching] = useState(false);
//   const [searched, setSearched] = useState(false);
//
//   // Create the map once.
//   useEffect(() => {
//     if (!mapEl.current || map.current) return;
//     const m = L.map(mapEl.current, { zoomControl: true }).setView(INDIA_CENTER, 5);
//     L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
//       maxZoom: 19,
//       attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
//     }).addTo(m);
//
//     const place = (lat: number, lng: number) => {
//       if (!marker.current) {
//         marker.current = L.marker([lat, lng], { draggable: true, icon: PIN_ICON }).addTo(m);
//         marker.current.on('dragend', () => {
//           const p = marker.current?.getLatLng();
//           if (p) onPickRef.current({ latitude: p.lat, longitude: p.lng });
//         });
//       } else {
//         marker.current.setLatLng([lat, lng]);
//       }
//     };
//     m.on('click', (e: L.LeafletMouseEvent) => {
//       place(e.latlng.lat, e.latlng.lng);
//       onPickRef.current({ latitude: e.latlng.lat, longitude: e.latlng.lng });
//     });
//
//     map.current = m;
//     // The step may have just become visible; make sure tiles lay out correctly.
//     setTimeout(() => m.invalidateSize(), 0);
//     return () => {
//       m.remove();
//       map.current = null;
//       marker.current = null;
//     };
//   }, []);
//
//   // Follow the saved/chosen coordinates (a search pick, "current location", or an edit's saved pin).
//   useEffect(() => {
//     const m = map.current;
//     if (!m || latitude == null || longitude == null) return;
//     if (!marker.current) {
//       marker.current = L.marker([latitude, longitude], { draggable: true, icon: PIN_ICON }).addTo(
//         m,
//       );
//       marker.current.on('dragend', () => {
//         const p = marker.current?.getLatLng();
//         if (p) onPickRef.current({ latitude: p.lat, longitude: p.lng });
//       });
//       m.setView([latitude, longitude], PICKED_ZOOM);
//       return;
//     }
//     const at = marker.current.getLatLng();
//     if (Math.abs(at.lat - latitude) > 1e-7 || Math.abs(at.lng - longitude) > 1e-7) {
//       marker.current.setLatLng([latitude, longitude]);
//       // A pin the person just dragged/clicked is already in view — only recentre when it fell outside.
//       if (!m.getBounds().contains([latitude, longitude]))
//         m.setView([latitude, longitude], PICKED_ZOOM);
//     }
//   }, [latitude, longitude]);
//
//   // Debounced search.
//   useEffect(() => {
//     const q = query.trim();
//     if (q.length < 3) {
//       setResults([]);
//       setSearched(false);
//       setSearching(false);
//       return;
//     }
//     let cancelled = false;
//     setSearching(true);
//     const timer = setTimeout(async () => {
//       const found = await searchPlaces(q, nearRef.current);
//       if (cancelled) return;
//       setResults(found);
//       setSearched(true);
//       setSearching(false);
//     }, 500);
//     return () => {
//       cancelled = true;
//       clearTimeout(timer);
//     };
//   }, [query]);
//
//   const choose = (p: PlaceResult) => {
//     setResults([]);
//     setSearched(false);
//     setQuery('');
//     onPick({ latitude: p.latitude, longitude: p.longitude, place: p });
//     map.current?.setView([p.latitude, p.longitude], PICKED_ZOOM);
//   };
//
//   return (
//     <div className={styles.picker}>
//       <div className={styles.searchRow}>
//         <div className={styles.searchBox}>
//           <Search size={18} className={styles.searchIcon} aria-hidden="true" />
//           <input
//             className={styles.searchInput}
//             type="search"
//             placeholder="Search your shop, building or area"
//             aria-label="Search for your business location"
//             value={query}
//             onChange={(e) => setQuery(e.target.value)}
//             onKeyDown={(e) => {
//               // Enter picks the top match instead of submitting the whole form.
//               if (e.key === 'Enter') {
//                 e.preventDefault();
//                 if (results[0]) choose(results[0]);
//               }
//             }}
//           />
//           {searching && <Loader2 size={16} className={styles.spin} aria-hidden="true" />}
//           {(results.length > 0 || (searched && !searching)) && (
//             <ul className={styles.results} role="listbox">
//               {results.map((r) => (
//                 <li key={`${r.latitude},${r.longitude}`}>
//                   <button type="button" className={styles.result} onClick={() => choose(r)}>
//                     <MapPin size={16} aria-hidden="true" />
//                     <span>
//                       <strong>{r.label}</strong>
//                       <small>{[r.city, r.state, r.postalCode].filter(Boolean).join(', ')}</small>
//                     </span>
//                   </button>
//                 </li>
//               ))}
//               {results.length === 0 && (
//                 <li className={styles.noResults}>
//                   Not on the map yet. Search a nearby area or landmark, then click the map to drop
//                   the pin on your exact spot.
//                 </li>
//               )}
//             </ul>
//           )}
//         </div>
//         <button
//           type="button"
//           className={styles.locate}
//           onClick={onUseCurrentLocation}
//           disabled={locating}
//         >
//           <Crosshair size={18} aria-hidden="true" />
//           {locating ? 'Locating…' : 'Use my current location'}
//         </button>
//       </div>
//
//       <div ref={mapEl} className={styles.map} />
//
//       <p className={styles.hint} aria-live="polite">
//         {error ? (
//           <span className={styles.error}>{error}</span>
//         ) : resolving ? (
//           'Finding the address for this spot…'
//         ) : latitude != null ? (
//           'Pin set. Drag it or click the map to fine-tune — the address below fills in automatically.'
//         ) : (
//           'Search for your place, or click the map to drop a pin right on your shop.'
//         )}
//       </p>
//     </div>
//   );
// }

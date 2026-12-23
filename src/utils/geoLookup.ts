import { networkCall } from '@/api/apiConfig';
import { endpoints } from '@/api/endpoints';

/** One post office entry from India Post's free, keyless PIN-code directory. */
export interface PostOffice {
  name: string;
  district: string;
  state: string;
  pincode: string;
}

const POSTAL_BASE = 'https://api.postalpincode.in';

interface RawPostOfficeResponse {
  Status?: string;
  PostOffice?: {
    Name?: string;
    District?: string;
    State?: string;
    Pincode?: string;
  }[];
}

function toPostOffices(json: unknown): PostOffice[] {
  const first = Array.isArray(json) ? (json[0] as RawPostOfficeResponse) : null;
  if (!first || first.Status !== 'Success' || !Array.isArray(first.PostOffice)) {
    return [];
  }
  return first.PostOffice.map((p) => ({
    name: p.Name ?? '',
    district: p.District ?? '',
    state: p.State ?? '',
    pincode: p.Pincode ?? '',
  })).filter((p) => p.name && p.pincode);
}

/** City (district) + state for an exact 6-digit PIN code — India Post, free & keyless. */
export async function lookupPincode(
  pincode: string,
): Promise<{ city: string; state: string } | null> {
  try {
    const res = await fetch(`${POSTAL_BASE}/pincode/${encodeURIComponent(pincode)}`);
    if (!res.ok) return null;
    const best = toPostOffices(await res.json())[0];
    return best ? { city: best.district, state: best.state } : null;
  } catch {
    return null;
  }
}

interface ReverseGeocodeResult {
  address: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
}

/**
 * Best-effort address/city/state/PIN for device coordinates. Goes through our
 * own backend (which calls Nominatim) rather than hitting a geocoding API
 * directly from the browser — Nominatim sends no CORS headers, so a direct
 * client-side call is silently blocked.
 */
export async function reverseGeocode(
  lat: number,
  lng: number,
  /** Provider "pin your business" map: ask for street-level Google data (the backend decides). */
  precise = false,
): Promise<{ address?: string; city?: string; state?: string; postalCode?: string }> {
  try {
    const res = await networkCall.get<{ data: ReverseGeocodeResult }>(endpoints.reverseGeocode, {
      params: { lat, lng, ...(precise ? { precise: 1 } : {}) },
    });
    const { address, city, state, postalCode } = res.data.data;
    return {
      address: address ?? undefined,
      city: city ?? undefined,
      state: state ?? undefined,
      postalCode: postalCode ?? undefined,
    };
  } catch {
    return {};
  }
}

/** A place found by name/address, with the coordinates and address parts needed to pin it and fill the form. */
export interface PlaceResult {
  label: string;
  latitude: number;
  longitude: number;
  address: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  /** True when Google supplied the address parts for this exact place, so no re-lookup is needed. */
  verified?: boolean;
}

/**
 * A search row. Google rows carry a `placeId` only (coordinates cost an extra lookup, done when
 * one is picked); free-search rows carry the coordinates straight away.
 */
export interface PlaceSuggestion {
  label: string;
  detail?: string | null;
  placeId?: string;
  latitude?: number;
  longitude?: number;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
}

/** Searches India for a place by name, area or landmark (via our backend). Never throws. */
export async function searchPlaces(
  query: string,
  near?: { lat: number; lng: number },
  /** One id per search-then-pick, so Google bills the typing and the pick as a single session. */
  session?: string,
): Promise<PlaceSuggestion[]> {
  try {
    const res = await networkCall.get<{ data: PlaceSuggestion[] }>(endpoints.searchPlaces, {
      // `near` ranks places close to the provider first.
      params: {
        q: query,
        ...(near ? { lat: near.lat, lng: near.lng } : {}),
        ...(session ? { session } : {}),
      },
    });
    return res.data.data ?? [];
  } catch {
    return [];
  }
}

/** Coordinates and address for a Google suggestion. Resolves null when it can't be loaded. */
export async function getPlaceDetails(
  placeId: string,
  session?: string,
): Promise<PlaceResult | null> {
  try {
    const res = await networkCall.get<{ data: PlaceResult }>(endpoints.placeDetails, {
      params: { placeId, ...(session ? { session } : {}) },
    });
    return res.data.data ? { ...res.data.data, verified: true } : null;
  } catch {
    return null;
  }
}

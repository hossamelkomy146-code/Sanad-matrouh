// Matrouh Governorate geographic scope & automatic fare pricing for Sanad Car (سند كار)

declare const __GOOGLE_MAPS_API_KEY__: string | undefined;

export function getGoogleMapsApiKey(): string {
  const fromVite = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  if (fromVite && fromVite.trim()) return fromVite.trim();
  if (typeof __GOOGLE_MAPS_API_KEY__ !== 'undefined' && __GOOGLE_MAPS_API_KEY__) {
    return __GOOGLE_MAPS_API_KEY__.trim();
  }
  return '';
}

export interface LatLngPoint {
  lat: number;
  lng: number;
}

/**
 * Default viewport center: Marsa Matrouh city center (محافظة مطروح).
 * Used only as the initial camera anchor when loading the map.
 */
export const MATROUH_DEFAULT_CENTER: LatLngPoint = {
  lat: 31.3543,
  lng: 27.2373,
};

/**
 * Geographic bounding box covering Matrouh Governorate (from El Alamein / El Hammam
 * in the east to Salloum in the west, and Siwa in the south to the Mediterranean coast).
 */
export const MATROUH_GOVERNORATE_BOUNDS = {
  south: 28.8,
  north: 31.72,
  west: 24.7,
  east: 29.62,
} as const;

/**
 * Pricing rules for Sanad Car inside Matrouh Governorate:
 * - Inside the 2 km cordon: 60 EGP flat
 * - Every additional km beyond 2 km: +15 EGP per km
 */
export const MATROUH_CAR_PRICING = {
  baseCordonFareEgp: 60,
  cordonRadiusKm: 2,
  extraPerKmEgp: 15,
} as const;

export function isInsideMatrouhGovernorate(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return (
    lat >= MATROUH_GOVERNORATE_BOUNDS.south &&
    lat <= MATROUH_GOVERNORATE_BOUNDS.north &&
    lng >= MATROUH_GOVERNORATE_BOUNDS.west &&
    lng <= MATROUH_GOVERNORATE_BOUNDS.east
  );
}

/**
 * Haversine great-circle distance between two coordinates in kilometers.
 */
export function haversineDistanceKm(a: LatLngPoint, b: LatLngPoint): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
  return Math.round(R * c * 100) / 100;
}

export interface SanadCarFareBreakdown {
  distanceKm: number;
  baseFareEgp: number;
  cordonRadiusKm: number;
  extraKm: number;
  extraFareEgp: number;
  totalFareEgp: number;
}

/**
 * Automatic Sanad Car fare calculation for Matrouh Governorate:
 * - Up to 2 km (inclusive): 60 EGP base cordon fare
 * - Beyond 2 km: +15 EGP for every additional km (rounded up to next full km,
 *   so 2.1–3.0 km = 1 extra km = 75 EGP, 3.1–4.0 km = 2 extra km = 90 EGP, etc.)
 */
export function calculateSanadCarFare(rawDistanceKm: number): SanadCarFareBreakdown {
  const safeDistance = Math.max(0.1, Math.round(rawDistanceKm * 100) / 100);
  const { baseCordonFareEgp, cordonRadiusKm, extraPerKmEgp } = MATROUH_CAR_PRICING;
  const extraKm =
    safeDistance <= cordonRadiusKm ? 0 : Math.ceil(safeDistance - cordonRadiusKm);
  const extraFareEgp = extraKm * extraPerKmEgp;
  const totalFareEgp = baseCordonFareEgp + extraFareEgp;
  return {
    distanceKm: safeDistance,
    baseFareEgp: baseCordonFareEgp,
    cordonRadiusKm,
    extraKm,
    extraFareEgp,
    totalFareEgp,
  };
}

export function formatCoordinatesAr(lat: number, lng: number): string {
  return `${lat.toFixed(4)}° شمال، ${lng.toFixed(4)}° شرق`;
}

export function isQuotaErrorMessage(err: unknown): boolean {
  const text = String(err instanceof Error ? err.message : err || '');
  return (
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('OverQuotaMapError') ||
    text.includes('QuotaExceededError') ||
    text.includes('429')
  );
}

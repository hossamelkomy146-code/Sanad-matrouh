import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  Map as GoogleMap,
  MapMouseEvent,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Car,
  Clock,
  Crosshair,
  Loader2,
  LocateFixed,
  MapPin,
  Maximize2,
  Navigation,
  Radio,
  Search,
  Star,
  X,
} from 'lucide-react';
import { CarMapPin } from '../types';
import {
  formatCoordinatesAr,
  getGoogleMapsApiKey,
  haversineDistanceKm,
  isInsideMatrouhGovernorate,
  isQuotaErrorMessage,
  LatLngPoint,
  MATROUH_DEFAULT_CENTER,
  MATROUH_GOVERNORATE_BOUNDS,
} from '../utils/matrouhGeo';

export interface RouteComputationResult {
  distanceKm: number;
  durationMin: number;
  source: 'routes_api' | 'estimated';
}

export type SanadCarLiveStage = 'accepted' | 'driver_arrived' | 'in_progress';

interface SanadCarMapProps {
  onlineCars: CarMapPin[];
  selectedCarId: string | null;
  onSelectCar: (car: CarMapPin | null) => void;
  pickup: LatLngPoint | null;
  dropoff: LatLngPoint | null;
  activeDriverLocation?: LatLngPoint | null;
  activeDriverLabel?: string;
  activeDriverVehicle?: string;
  activeDriverUpdatedAtMs?: number | null;
  liveTrackingActive?: boolean;
  liveTrackingStage?: SanadCarLiveStage | null;
  onDriverApproachRouteComputed?: (result: RouteComputationResult | null) => void;
  mapPickMode: 'dropoff' | 'pickup' | 'driver_pin';
  onMapPickPoint: (point: LatLngPoint, label: string) => void;
  onOutOfMatrouhAttempt: () => void;
  onRouteComputed?: (result: RouteComputationResult | null) => void;
  focusPoint?: LatLngPoint | null;
  onRequestLocateMe?: () => void;
  locatingUser?: boolean;
  /** Optional search box rendered cleanly above/integrated with the map using Places API (New) */
  searchPlaceholder?: string;
  showPlacesSearch?: boolean;
  onPlacePickedFromSearch?: (point: LatLngPoint, label: string) => void;
  heightClassName?: string;
}

interface RouteOverlayProps {
  origin: LatLngPoint | null;
  destination: LatLngPoint | null;
  strokeColor?: string;
  strokeOpacity?: number;
  strokeWeight?: number;
  autoFitBounds?: boolean;
  onRouteComputed?: (result: RouteComputationResult | null) => void;
}

function MatrouhRouteOverlay({
  origin,
  destination,
  strokeColor = '#C86D24',
  strokeOpacity = 0.95,
  strokeWeight = 6,
  autoFitBounds = true,
  onRouteComputed,
}: RouteOverlayProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const callbackRef = useRef(onRouteComputed);
  callbackRef.current = onRouteComputed;

  useEffect(() => {
    // Clear existing polylines
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    if (!origin || !destination) {
      callbackRef.current?.(null);
      return;
    }

    let cancelled = false;

    const fallbackEstimate = () => {
      if (cancelled) return;
      const straightKm = haversineDistanceKm(origin, destination);
      const roadEstimateKm = Math.max(0.2, Math.round(straightKm * 1.25 * 100) / 100);
      const estMin = Math.max(3, Math.round((roadEstimateKm / 30) * 60));
      callbackRef.current?.({
        distanceKm: roadEstimateKm,
        durationMin: estMin,
        source: 'estimated',
      });
      if (map && typeof google !== 'undefined' && google.maps?.Polyline) {
        const dashedLine = new google.maps.Polyline({
          path: [origin, destination],
          geodesic: true,
          strokeColor,
          strokeOpacity: Math.min(strokeOpacity, 0.85),
          strokeWeight: Math.max(4, strokeWeight - 1),
        });
        dashedLine.setMap(map);
        polylinesRef.current = [dashedLine];

        if (autoFitBounds) {
          const bounds = new google.maps.LatLngBounds();
          bounds.extend(origin);
          bounds.extend(destination);
          map.fitBounds(bounds, 56);
        }
      }
    };

    if (!routesLib || !map) {
      fallbackEstimate();
      return () => {
        cancelled = true;
      };
    }

    // Modern Google Maps Platform Routes API (Route.computeRoutes via useMapsLibrary('routes'))
    const RouteClass = (
      routesLib as unknown as {
        Route?: {
          computeRoutes: (req: {
            origin: LatLngPoint;
            destination: LatLngPoint;
            travelMode: 'DRIVING';
            fields: string[];
          }) => Promise<{
            routes?: Array<{
              distanceMeters?: number;
              durationMillis?: number;
              viewport?: google.maps.LatLngBounds;
              createPolylines?: () => google.maps.Polyline[];
            }>;
          }>;
        };
      }
    ).Route;

    if (!RouteClass?.computeRoutes) {
      fallbackEstimate();
      return () => {
        cancelled = true;
      };
    }

    RouteClass.computeRoutes({
      origin: { lat: origin.lat, lng: origin.lng },
      destination: { lat: destination.lat, lng: destination.lng },
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    })
      .then((response) => {
        if (cancelled) return;
        const primaryRoute = response?.routes?.[0];
        if (!primaryRoute) {
          fallbackEstimate();
          return;
        }

        if (typeof primaryRoute.createPolylines === 'function') {
          const newPolylines = primaryRoute.createPolylines();
          newPolylines.forEach((polyline) => {
            polyline.setOptions({
              strokeColor,
              strokeOpacity,
              strokeWeight,
            });
            polyline.setMap(map);
          });
          polylinesRef.current = newPolylines;
        }

        if (autoFitBounds && primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 56);
        }

        const meters = primaryRoute.distanceMeters ?? 0;
        const millis = primaryRoute.durationMillis ?? 0;
        const distanceKm =
          meters > 0
            ? Math.max(0.1, Math.round((meters / 1000) * 100) / 100)
            : Math.max(0.2, Math.round(haversineDistanceKm(origin, destination) * 1.25 * 100) / 100);
        const durationMin =
          millis > 0
            ? Math.max(2, Math.round(millis / 60000))
            : Math.max(3, Math.round((distanceKm / 30) * 60));

        callbackRef.current?.({
          distanceKm,
          durationMin,
          source: 'routes_api',
        });
      })
      .catch((err: unknown) => {
        if (isQuotaErrorMessage(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        fallbackEstimate();
      });

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [routesLib, map, origin, destination, strokeColor, strokeOpacity, strokeWeight, autoFitBounds]);

  return null;
}

/**
 * Throttled live approach route overlay from Driver -> Target (Pickup or Dropoff).
 * Only re-invokes Google Routes API when driver shifts >= 150m or target changes,
 * conserving quota while keeping live marker position smooth.
 */
function LiveDriverApproachRouteOverlay({
  driverLocation,
  targetPoint,
  onComputed,
}: {
  driverLocation: LatLngPoint | null;
  targetPoint: LatLngPoint | null;
  onComputed: (result: RouteComputationResult | null) => void;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastComputedDriverRef = useRef<LatLngPoint | null>(null);
  const lastComputedTargetRef = useRef<LatLngPoint | null>(null);
  const callbackRef = useRef(onComputed);
  callbackRef.current = onComputed;

  useEffect(() => {
    if (!driverLocation || !targetPoint) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastComputedDriverRef.current = null;
      lastComputedTargetRef.current = null;
      callbackRef.current(null);
      return;
    }

    // Throttle Routes API calls if driver moved < 150m and target didn't change
    const prevDriver = lastComputedDriverRef.current;
    const prevTarget = lastComputedTargetRef.current;
    const targetSame =
      prevTarget &&
      Math.abs(prevTarget.lat - targetPoint.lat) < 0.0002 &&
      Math.abs(prevTarget.lng - targetPoint.lng) < 0.0002;
    const driverShiftKm = prevDriver ? haversineDistanceKm(prevDriver, driverLocation) : Infinity;

    if (targetSame && driverShiftKm < 0.15 && polylinesRef.current.length > 0) {
      return;
    }

    lastComputedDriverRef.current = driverLocation;
    lastComputedTargetRef.current = targetPoint;

    let cancelled = false;

    const clearPolylines = () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };

    const drawFallback = () => {
      if (cancelled) return;
      clearPolylines();
      const straightKm = haversineDistanceKm(driverLocation, targetPoint);
      const roadEstimateKm = Math.max(0.1, Math.round(straightKm * 1.25 * 100) / 100);
      const estMin = Math.max(1, Math.round((roadEstimateKm / 30) * 60));
      callbackRef.current({
        distanceKm: roadEstimateKm,
        durationMin: estMin,
        source: 'estimated',
      });
      if (map && typeof google !== 'undefined' && google.maps?.Polyline) {
        const line = new google.maps.Polyline({
          path: [driverLocation, targetPoint],
          geodesic: true,
          strokeColor: '#059669',
          strokeOpacity: 0.9,
          strokeWeight: 5,
          zIndex: 20,
        });
        line.setMap(map);
        polylinesRef.current = [line];
      }
    };

    if (!routesLib || !map) {
      drawFallback();
      return () => {
        cancelled = true;
      };
    }

    const RouteClass = (
      routesLib as unknown as {
        Route?: {
          computeRoutes: (req: {
            origin: LatLngPoint;
            destination: LatLngPoint;
            travelMode: 'DRIVING';
            fields: string[];
          }) => Promise<{
            routes?: Array<{
              distanceMeters?: number;
              durationMillis?: number;
              createPolylines?: () => google.maps.Polyline[];
            }>;
          }>;
        };
      }
    ).Route;

    if (!RouteClass?.computeRoutes) {
      drawFallback();
      return () => {
        cancelled = true;
      };
    }

    RouteClass.computeRoutes({
      origin: { lat: driverLocation.lat, lng: driverLocation.lng },
      destination: { lat: targetPoint.lat, lng: targetPoint.lng },
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'durationMillis'],
    })
      .then((response) => {
        if (cancelled) return;
        const primaryRoute = response?.routes?.[0];
        if (!primaryRoute) {
          drawFallback();
          return;
        }
        clearPolylines();
        if (typeof primaryRoute.createPolylines === 'function') {
          const newPolylines = primaryRoute.createPolylines();
          newPolylines.forEach((polyline) => {
            polyline.setOptions({
              strokeColor: '#059669',
              strokeOpacity: 0.95,
              strokeWeight: 6,
              zIndex: 25,
            });
            polyline.setMap(map);
          });
          polylinesRef.current = newPolylines;
        }
        const meters = primaryRoute.distanceMeters ?? 0;
        const millis = primaryRoute.durationMillis ?? 0;
        const distanceKm =
          meters > 0
            ? Math.max(0.1, Math.round((meters / 1000) * 100) / 100)
            : Math.max(0.1, Math.round(haversineDistanceKm(driverLocation, targetPoint) * 1.25 * 100) / 100);
        const durationMin =
          millis > 0
            ? Math.max(1, Math.round(millis / 60000))
            : Math.max(1, Math.round((distanceKm / 30) * 60));

        callbackRef.current({
          distanceKm,
          durationMin,
          source: 'routes_api',
        });
      })
      .catch((err: unknown) => {
        if (isQuotaErrorMessage(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        drawFallback();
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, driverLocation, targetPoint]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

function LiveDriverBreadcrumbTrail({ points }: { points: LatLngPoint[] }) {
  const map = useMap();
  const lineRef = useRef<google.maps.Polyline | null>(null);

  useEffect(() => {
    if (lineRef.current) {
      lineRef.current.setMap(null);
      lineRef.current = null;
    }
    if (!map || points.length < 2 || typeof google === 'undefined' || !google.maps?.Polyline) {
      return;
    }
    const trail = new google.maps.Polyline({
      path: points,
      geodesic: true,
      strokeColor: '#0EA5E9',
      strokeOpacity: 0.85,
      strokeWeight: 5,
      zIndex: 18,
    });
    trail.setMap(map);
    lineRef.current = trail;
    return () => {
      trail.setMap(null);
      if (lineRef.current === trail) lineRef.current = null;
    };
  }, [map, points]);

  return null;
}

function LiveTrackingCameraController({
  liveTrackingActive,
  driverLocation,
  pickup,
  dropoff,
  followDriver,
  fitTrigger,
}: {
  liveTrackingActive: boolean;
  driverLocation: LatLngPoint | null;
  pickup: LatLngPoint | null;
  dropoff: LatLngPoint | null;
  followDriver: boolean;
  fitTrigger: number;
}) {
  const map = useMap();
  const hasAutoFittedRef = useRef(false);

  // Auto-fit once when live tracking begins and driver coordinates arrive
  useEffect(() => {
    if (!liveTrackingActive) {
      hasAutoFittedRef.current = false;
      return;
    }
    if (!map || !driverLocation || hasAutoFittedRef.current) return;
    if (typeof google === 'undefined' || !google.maps?.LatLngBounds) return;

    const bounds = new google.maps.LatLngBounds();
    bounds.extend(driverLocation);
    if (pickup) bounds.extend(pickup);
    if (dropoff) bounds.extend(dropoff);
    map.fitBounds(bounds, { top: 88, bottom: 72, left: 48, right: 48 });
    hasAutoFittedRef.current = true;
  }, [map, liveTrackingActive, driverLocation, pickup, dropoff]);

  // Smooth pan when Follow Driver mode is active
  useEffect(() => {
    if (!map || !liveTrackingActive || !followDriver || !driverLocation) return;
    map.panTo(driverLocation);
    const z = map.getZoom() ?? 14;
    if (z < 15) {
      map.setZoom(15);
    }
  }, [map, liveTrackingActive, followDriver, driverLocation]);

  // Manual "Fit All" button trigger
  useEffect(() => {
    if (!map || fitTrigger === 0) return;
    if (typeof google === 'undefined' || !google.maps?.LatLngBounds) return;
    const bounds = new google.maps.LatLngBounds();
    let count = 0;
    if (driverLocation) {
      bounds.extend(driverLocation);
      count++;
    }
    if (pickup) {
      bounds.extend(pickup);
      count++;
    }
    if (dropoff) {
      bounds.extend(dropoff);
      count++;
    }
    if (count >= 2) {
      map.fitBounds(bounds, { top: 88, bottom: 72, left: 48, right: 48 });
    } else if (driverLocation) {
      map.panTo(driverLocation);
      map.setZoom(15);
    }
  }, [map, fitTrigger, driverLocation, pickup, dropoff]);

  return null;
}

function MapCameraController({ focusPoint }: { focusPoint: LatLngPoint | null }) {
  const map = useMap();
  useEffect(() => {
    if (!map || !focusPoint) return;
    map.panTo(focusPoint);
    const currentZoom = map.getZoom() ?? 13;
    if (currentZoom < 14) {
      map.setZoom(14);
    }
  }, [map, focusPoint]);
  return null;
}

function formatUpdatedAgoAr(updatedAtMs: number | null | undefined, nowMs: number): string {
  if (!updatedAtMs || updatedAtMs <= 0) return 'متصل مباشرة';
  const diffSec = Math.max(0, Math.floor((nowMs - updatedAtMs) / 1000));
  if (diffSec < 15) return 'محدّث الآن';
  if (diffSec < 60) return `منذ ${diffSec} ث`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `منذ ${diffMin} د`;
  return 'محدّث تلقائياً';
}

interface MatrouhPlacesSearchProps {
  placeholder: string;
  onPlaceSelected: (point: LatLngPoint, label: string) => void;
  onOutOfMatrouh: () => void;
}

function MatrouhPlacesSearchBar({
  placeholder,
  onPlaceSelected,
  onOutOfMatrouh,
}: MatrouhPlacesSearchProps) {
  const placesLib = useMapsLibrary('places');
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const [inputValue, setInputValue] = useState('');
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [resolving, setResolving] = useState(false);

  useEffect(() => {
    const trimmed = inputValue.trim();
    if (!placesLib || trimmed.length < 2) {
      setSuggestions([]);
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }
      setIsLoading(true);

      AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: trimmed,
        sessionToken: sessionTokenRef.current,
        includedRegionCodes: ['eg'],
        locationBias: {
          south: MATROUH_GOVERNORATE_BOUNDS.south,
          north: MATROUH_GOVERNORATE_BOUNDS.north,
          west: MATROUH_GOVERNORATE_BOUNDS.west,
          east: MATROUH_GOVERNORATE_BOUNDS.east,
        },
      })
        .then((res) => {
          if (cancelled) return;
          setSuggestions(res?.suggestions ?? []);
          setDropdownOpen(true);
          setIsLoading(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          setIsLoading(false);
          setSuggestions([]);
          if (isQuotaErrorMessage(err)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
        });
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placesLib, inputValue]);

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      setResolving(true);
      try {
        const place = suggestion.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        // Reset session token after detail fetch per Google Places API (New) billing best practice
        sessionTokenRef.current = null;
        setSuggestions([]);
        setDropdownOpen(false);

        const loc = place.location;
        if (!loc) return;
        const lat = loc.lat();
        const lng = loc.lng();
        if (!isInsideMatrouhGovernorate(lat, lng)) {
          onOutOfMatrouh();
          return;
        }
        const label =
          place.displayName ||
          place.formattedAddress ||
          suggestion.placePrediction.text?.text ||
          formatCoordinatesAr(lat, lng);
        setInputValue(label);
        onPlaceSelected({ lat, lng }, label);
      } catch (err: unknown) {
        if (isQuotaErrorMessage(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
      } finally {
        setResolving(false);
      }
    },
    [placesLib, onPlaceSelected, onOutOfMatrouh]
  );

  return (
    <div className="relative z-20">
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-slate-400 absolute start-3.5 pointer-events-none" />
        <input
          type="text"
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            setDropdownOpen(true);
          }}
          onFocus={() => {
            if (suggestions.length > 0) setDropdownOpen(true);
          }}
          placeholder={placeholder}
          className="w-full ps-10 pe-10 py-3 rounded-xl border border-slate-200 bg-white text-sm text-[#13202C] placeholder:text-slate-400 shadow-xs focus:outline-none focus:border-[#C86D24] focus:ring-2 focus:ring-[#C86D24]/15"
        />
        {(isLoading || resolving) ? (
          <Loader2 className="w-4 h-4 text-[#C86D24] animate-spin absolute end-3.5" />
        ) : inputValue ? (
          <button
            type="button"
            onClick={() => {
              setInputValue('');
              setSuggestions([]);
              setDropdownOpen(false);
            }}
            aria-label="مسح البحث"
            className="absolute end-3 p-1 text-slate-400 hover:text-[#13202C] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        ) : null}
      </div>

      {dropdownOpen && suggestions.length > 0 && (
        <ul className="absolute top-full mt-1.5 inset-x-0 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden max-h-60 overflow-y-auto divide-y divide-slate-100 z-30">
          {suggestions.map((suggestion, idx) => {
            const text = suggestion.placePrediction?.text?.text || '';
            if (!text) return null;
            return (
              <li key={`${text}-${idx}`}>
                <button
                  type="button"
                  onClick={() => void handleSelectSuggestion(suggestion)}
                  className="w-full px-3.5 py-2.5 text-start text-xs sm:text-sm text-[#13202C] hover:bg-amber-50/70 transition-colors flex items-start gap-2.5 cursor-pointer"
                >
                  <MapPin className="w-4 h-4 text-[#C86D24] shrink-0 mt-0.5" />
                  <span className="leading-snug">{text}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function SanadCarMap({
  onlineCars,
  selectedCarId,
  onSelectCar,
  pickup,
  dropoff,
  activeDriverLocation = null,
  activeDriverLabel = 'موقع الكابتن',
  activeDriverVehicle = '',
  activeDriverUpdatedAtMs = null,
  liveTrackingActive = false,
  liveTrackingStage = null,
  onDriverApproachRouteComputed,
  mapPickMode,
  onMapPickPoint,
  onOutOfMatrouhAttempt,
  onRouteComputed,
  focusPoint = null,
  onRequestLocateMe,
  locatingUser = false,
  searchPlaceholder = 'ابحث عن مكان أو شارع داخل محافظة مطروح...',
  showPlacesSearch = true,
  onPlacePickedFromSearch,
  heightClassName = 'h-[390px] sm:h-[460px] lg:h-[520px]',
}: SanadCarMapProps) {
  const apiKey = getGoogleMapsApiKey();
  const selectedCar = onlineCars.find((c) => c.driverUid === selectedCarId) ?? null;
  const [followDriver, setFollowDriver] = useState(false);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [approachRoute, setApproachRoute] = useState<RouteComputationResult | null>(null);
  const [clockTickMs, setClockTickMs] = useState(() => Date.now());
  const [driverTrail, setDriverTrail] = useState<LatLngPoint[]>([]);

  useEffect(() => {
    if (!liveTrackingActive) {
      setFollowDriver(false);
      setApproachRoute(null);
      setDriverTrail([]);
      return;
    }
    const timer = window.setInterval(() => setClockTickMs(Date.now()), 10000);
    return () => window.clearInterval(timer);
  }, [liveTrackingActive]);

  useEffect(() => {
    if (!liveTrackingActive || !activeDriverLocation) return;
    if (!isInsideMatrouhGovernorate(activeDriverLocation.lat, activeDriverLocation.lng)) return;
    setDriverTrail((prev) => {
      const last = prev[prev.length - 1];
      if (last && haversineDistanceKm(last, activeDriverLocation) < 0.03) return prev;
      return [...prev.slice(-59), { lat: activeDriverLocation.lat, lng: activeDriverLocation.lng }];
    });
  }, [liveTrackingActive, activeDriverLocation?.lat, activeDriverLocation?.lng]);

  const handleApproachRouteComputed = useCallback(
    (res: RouteComputationResult | null) => {
      setApproachRoute(res);
      onDriverApproachRouteComputed?.(res);
    },
    [onDriverApproachRouteComputed]
  );

  const validActiveDriverLocation =
    activeDriverLocation &&
    isInsideMatrouhGovernorate(activeDriverLocation.lat, activeDriverLocation.lng)
      ? activeDriverLocation
      : null;

  const liveApproachTarget = liveTrackingActive
    ? liveTrackingStage === 'in_progress'
      ? dropoff
      : pickup
    : null;

  const liveStageTitle =
    liveTrackingStage === 'driver_arrived'
      ? 'الكابتن وصل لموقعك الآن'
      : liveTrackingStage === 'in_progress'
        ? 'الرحلة جارية نحو وجهتك'
        : 'الكابتن في الطريق إليك الآن';

  const fallbackDistanceKm =
    validActiveDriverLocation && liveApproachTarget
      ? Math.max(0.1, Math.round(haversineDistanceKm(validActiveDriverLocation, liveApproachTarget) * 1.25 * 10) / 10)
      : null;
  const displayDistanceKm = approachRoute?.distanceKm ?? fallbackDistanceKm;
  const displayDurationMin =
    approachRoute?.durationMin ??
    (fallbackDistanceKm !== null ? Math.max(1, Math.round((fallbackDistanceKm / 30) * 60)) : null);

  const handleMapClick = useCallback(
    (e: MapMouseEvent) => {
      const latLng = e.detail?.latLng;
      if (!latLng) return;
      const { lat, lng } = latLng;
      if (!isInsideMatrouhGovernorate(lat, lng)) {
        onOutOfMatrouhAttempt();
        return;
      }
      const modeTitle =
        mapPickMode === 'pickup'
          ? 'نقطة الانطلاق المختارة على الخريطة'
          : mapPickMode === 'driver_pin'
            ? 'موقعك الحالي على الخريطة'
            : 'الوجهة المختارة داخل مطروح';
      onMapPickPoint({ lat, lng }, `${modeTitle} (${formatCoordinatesAr(lat, lng)})`);
    },
    [mapPickMode, onMapPickPoint, onOutOfMatrouhAttempt]
  );

  if (!apiKey) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center space-y-2">
        <AlertTriangle className="w-7 h-7 text-amber-700 mx-auto" />
        <p className="text-sm font-bold text-amber-900">
          خريطة Google Maps غير مفعّلة حالياً في إعدادات البيئة
        </p>
        <p className="text-xs text-amber-800">
          يرجى التأكد من تفعيل مفتاح Google Maps API لإظهار خريطة مطروح والسيارات المتاحة.
        </p>
      </div>
    );
  }

  return (
    <APIProvider apiKey={apiKey} language="ar" region="EG">
      <div className="space-y-3">
        {showPlacesSearch && onPlacePickedFromSearch && (
          <MatrouhPlacesSearchBar
            placeholder={searchPlaceholder}
            onPlaceSelected={onPlacePickedFromSearch}
            onOutOfMatrouh={onOutOfMatrouhAttempt}
          />
        )}

        <div
          className={`relative w-full ${heightClassName} rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-slate-100`}
        >
          <GoogleMap
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            defaultCenter={pickup ?? MATROUH_DEFAULT_CENTER}
            defaultZoom={13}
            gestureHandling="greedy"
            streetViewControl={false}
            mapTypeControl={false}
            fullscreenControl={true}
            restriction={{
              latLngBounds: MATROUH_GOVERNORATE_BOUNDS,
              strictBounds: false,
            }}
            onClick={handleMapClick}
            className="w-full h-full"
          >
            <MapCameraController focusPoint={focusPoint} />

            <LiveTrackingCameraController
              liveTrackingActive={liveTrackingActive}
              driverLocation={validActiveDriverLocation}
              pickup={pickup}
              dropoff={dropoff}
              followDriver={followDriver}
              fitTrigger={fitTrigger}
            />

            {/* Modern Routes API polyline & distance/ETA computation (Pickup -> Dropoff) */}
            <MatrouhRouteOverlay
              origin={pickup}
              destination={dropoff}
              strokeColor="#C86D24"
              strokeOpacity={liveTrackingActive && validActiveDriverLocation ? 0.55 : 0.95}
              strokeWeight={liveTrackingActive && validActiveDriverLocation ? 5 : 6}
              autoFitBounds={!liveTrackingActive}
              onRouteComputed={onRouteComputed}
            />

            {/* Live Driver Approach Route (Driver -> Pickup or Driver -> Dropoff) */}
            {liveTrackingActive && validActiveDriverLocation && liveApproachTarget && (
              <LiveDriverApproachRouteOverlay
                driverLocation={validActiveDriverLocation}
                targetPoint={liveApproachTarget}
                onComputed={handleApproachRouteComputed}
              />
            )}

            {/* Driven Safety Trail */}
            {liveTrackingActive && driverTrail.length >= 2 && (
              <LiveDriverBreadcrumbTrail points={driverTrail} />
            )}

            {/* Online available Sanad Car drivers on the map (hidden during confirmed live tracking for visual clarity) */}
            {!liveTrackingActive &&
              onlineCars.map((car) => {
                const isSelected = car.driverUid === selectedCarId;
                return (
                  <AdvancedMarker
                    key={car.driverUid}
                    position={{ lat: car.lat, lng: car.lng }}
                    zIndex={isSelected ? 40 : 20}
                    onClick={() => onSelectCar(isSelected ? null : car)}
                    title={`${car.carBrandModel} — ${car.driverName}`}
                  >
                    <div
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border-2 shadow-lg transition-transform cursor-pointer ${
                        isSelected
                          ? 'bg-[#C86D24] text-white border-white scale-110'
                          : 'bg-[#13202C] text-white border-emerald-400 hover:scale-105'
                      }`}
                    >
                      <Car className="w-3.5 h-3.5 shrink-0" />
                      <span className="text-[11px] font-extrabold whitespace-nowrap max-w-[100px] truncate">
                        {car.carBrandModel}
                      </span>
                    </div>
                  </AdvancedMarker>
                );
              })}

            {/* Customer Pickup Marker */}
            {pickup && (
              <AdvancedMarker
                position={pickup}
                zIndex={35}
                title="موقع الانطلاق"
              >
                <div className="flex flex-col items-center">
                  <div className="px-2 py-0.5 rounded-md bg-emerald-700 text-white text-[10px] font-extrabold shadow mb-0.5 whitespace-nowrap">
                    موقعك
                  </div>
                  <div className="w-5 h-5 rounded-full bg-emerald-500 border-[3px] border-white shadow-md ring-4 ring-emerald-500/25" />
                </div>
              </AdvancedMarker>
            )}

            {/* Customer Dropoff Marker */}
            {dropoff && (
              <AdvancedMarker
                position={dropoff}
                zIndex={36}
                title="الوجهة المطلوبة"
              >
                <div className="flex flex-col items-center">
                  <div className="px-2 py-0.5 rounded-md bg-[#C86D24] text-white text-[10px] font-extrabold shadow mb-0.5 whitespace-nowrap">
                    الوجهة
                  </div>
                  <div className="w-6 h-6 rounded-full bg-[#C86D24] border-[3px] border-white shadow-md flex items-center justify-center">
                    <Navigation className="w-3 h-3 text-white" />
                  </div>
                </div>
              </AdvancedMarker>
            )}

            {/* Active Assigned Driver Live Beacon Marker */}
            {validActiveDriverLocation && (
              <AdvancedMarker
                position={validActiveDriverLocation}
                zIndex={60}
                title={activeDriverLabel}
                onClick={() => setFollowDriver(true)}
              >
                <div className="flex flex-col items-center cursor-pointer">
                  <div className="px-2.5 py-1 rounded-full bg-[#13202C] text-white border-2 border-emerald-400 text-[10px] font-extrabold shadow-xl flex items-center gap-1.5 whitespace-nowrap mb-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>{activeDriverLabel}</span>
                    {liveTrackingActive && displayDurationMin !== null && (
                      <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/25 text-emerald-200 font-mono-nums text-[9px]">
                        ~{displayDurationMin} د
                      </span>
                    )}
                  </div>
                  <div className="relative flex items-center justify-center">
                    {liveTrackingActive && (
                      <span className="absolute w-11 h-11 rounded-full bg-emerald-400/45 animate-ping" />
                    )}
                    <div className="relative w-9 h-9 rounded-full bg-[#13202C] border-[3px] border-emerald-400 shadow-xl flex items-center justify-center text-amber-300">
                      <Car className="w-4 h-4" />
                    </div>
                  </div>
                </div>
              </AdvancedMarker>
            )}
          </GoogleMap>

          {/* Top Floating Bar: Live Driver Tracking HUD OR General Status Chips */}
          {liveTrackingActive ? (
            <div className="absolute top-3 inset-x-3 z-10 pointer-events-none">
              <div className="pointer-events-auto rounded-2xl bg-[#13202C]/95 text-white border border-emerald-400/40 shadow-xl backdrop-blur-xs px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
                    <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-extrabold text-emerald-300">
                        تتبع مباشر · {liveStageTitle}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-200 font-semibold">
                        {formatUpdatedAgoAr(activeDriverUpdatedAtMs, clockTickMs)}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-300 truncate">
                      {activeDriverLabel}
                      {activeDriverVehicle ? ` · ${activeDriverVehicle}` : ''}
                    </div>
                  </div>
                </div>

                {validActiveDriverLocation && displayDistanceKm !== null && displayDurationMin !== null ? (
                  <div className="flex items-center gap-2 shrink-0 font-mono-nums">
                    <div className="px-2.5 py-1 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-extrabold flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>~{displayDurationMin} دقيقة</span>
                    </div>
                    <div className="px-2.5 py-1 rounded-xl bg-white/10 text-white text-xs font-extrabold">
                      {displayDistanceKm.toFixed(1)} كم
                    </div>
                  </div>
                ) : (
                  <div className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5 shrink-0">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>جاري تحديد موقع الكابتن...</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="absolute top-3 start-3 z-10 flex flex-wrap items-center gap-2 pointer-events-none">
              <div className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#13202C]/92 text-white text-xs font-bold shadow-md backdrop-blur-xs">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="font-mono-nums">{onlineCars.length}</span>
                <span>سيارة متاحة الآن في مطروح</span>
              </div>
              <div className="pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 text-[#13202C] border border-slate-200 text-[11px] font-bold shadow-sm">
                <MapPin className="w-3.5 h-3.5 text-[#C86D24]" />
                <span>
                  {mapPickMode === 'pickup'
                    ? 'اضغط على الخريطة لتعديل موقعك'
                    : mapPickMode === 'driver_pin'
                      ? 'اضغط على الخريطة لتحديد موقع سيارتك'
                      : 'اضغط على الخريطة لتحديد الوجهة'}
                </span>
              </div>
            </div>
          )}

          {/* Bottom-Start Floating Controls: Live Follow / Fit Route + Locate Me */}
          <div className="absolute bottom-4 start-3 z-10 flex flex-wrap items-center gap-2">
            {liveTrackingActive && validActiveDriverLocation && (
              <>
                <button
                  type="button"
                  onClick={() => setFollowDriver((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border shadow-lg text-xs font-extrabold cursor-pointer transition-colors ${
                    followDriver
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-500'
                      : 'bg-[#13202C] hover:bg-slate-800 text-white border-slate-700'
                  }`}
                >
                  <LocateFixed className="w-4 h-4" />
                  <span>{followDriver ? 'متابعة الكابتن مفعّلة' : 'تتبع موقع الكابتن'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFollowDriver(false);
                    setFitTrigger((n) => n + 1);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-[#13202C] border border-slate-200 shadow-lg text-xs font-extrabold cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-[#C86D24]" />
                  <span>المسار كامل</span>
                </button>
              </>
            )}

            {onRequestLocateMe && !liveTrackingActive && (
              <button
                type="button"
                onClick={onRequestLocateMe}
                disabled={locatingUser}
                title="تحديد موقعي الحالي عبر GPS"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-[#13202C] border border-slate-200 shadow-lg text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                {locatingUser ? (
                  <Loader2 className="w-4 h-4 text-[#C86D24] animate-spin" />
                ) : (
                  <Crosshair className="w-4 h-4 text-emerald-600" />
                )}
                <span>تحديد موقعي</span>
              </button>
            )}
          </div>

          {/* Floating Selected Car Details Card */}
          {!liveTrackingActive && selectedCar && (
            <div className="absolute bottom-4 end-3 z-10 w-[265px] max-w-[calc(100%-24px)] rounded-xl bg-white border border-slate-200 shadow-xl p-3 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[#13202C] truncate">
                    كابتن {selectedCar.driverName}
                  </div>
                  <div className="text-[11px] text-slate-600 truncate">
                    {selectedCar.carBrandModel} ({selectedCar.carYear}) • {selectedCar.carColor}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectCar(null)}
                  aria-label="إغلاق تفاصيل السيارة"
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center justify-between text-[11px] bg-slate-50 rounded-lg px-2.5 py-1.5 border border-slate-100">
                <span className="font-bold text-[#13202C]">لوحة: {selectedCar.plateNumber}</span>
                <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                  <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                  {selectedCar.ratingCount > 0
                    ? `${selectedCar.ratingAvg.toFixed(1)} (${selectedCar.ratingCount})`
                    : 'جديد'}
                </span>
              </div>
              {pickup && (
                <div className="text-[11px] text-emerald-700 font-semibold">
                  يبعد تقريباً{' '}
                  <span className="font-mono-nums font-extrabold">
                    {haversineDistanceKm(pickup, { lat: selectedCar.lat, lng: selectedCar.lng }).toFixed(1)} كم
                  </span>{' '}
                  عن موقعك
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </APIProvider>
  );
}

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  Map as GoogleMap,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Car,
  Clock,
  Droplets,
  ExternalLink,
  Loader2,
  LocateFixed,
  Maximize2,
  Navigation,
  Radio,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import {
  getGoogleMapsApiKey,
  haversineDistanceKm,
  isQuotaErrorMessage,
  LatLngPoint,
  MATROUH_DEFAULT_CENTER,
} from '../utils/matrouhGeo';

export interface LiveVehicleEta {
  distanceKm: number;
  durationMin: number;
  source: 'routes_api' | 'estimated';
}

interface LiveVehicleTrackerMapProps {
  variant: 'water_tanker' | 'intercity_car';
  driverLocation: LatLngPoint | null;
  destinationLocation?: LatLngPoint | null;
  destinationLabel?: string;
  driverName?: string;
  vehicleLabel?: string;
  statusLabel: string;
  updatedAtMs?: number | null;
  heightClassName?: string;
  proximityAlertMeters?: number;
  onEtaComputed?: (eta: LiveVehicleEta | null) => void;
}

function isValidCoord(pt: LatLngPoint | null | undefined): pt is LatLngPoint {
  if (!pt) return false;
  if (!Number.isFinite(pt.lat) || !Number.isFinite(pt.lng)) return false;
  if (Math.abs(pt.lat) < 0.001 && Math.abs(pt.lng) < 0.001) return false;
  return pt.lat >= -90 && pt.lat <= 90 && pt.lng >= -180 && pt.lng <= 180;
}

function formatUpdatedAgoAr(updatedAtMs: number | null | undefined, nowMs: number): string {
  if (!updatedAtMs || updatedAtMs <= 0) return 'متصل الآن';
  const diffSec = Math.max(0, Math.floor((nowMs - updatedAtMs) / 1000));
  if (diffSec < 15) return 'محدّث الآن';
  if (diffSec < 60) return `منذ ${diffSec} ث`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `منذ ${diffMin} د`;
  return 'محدّث تلقائياً';
}

function VehicleRouteAndTrailOverlay({
  driverLocation,
  destinationLocation,
  trailPoints,
  strokeColor,
  avgSpeedKmh,
  proximityAlertMeters = 0,
  onEtaComputed,
}: {
  driverLocation: LatLngPoint | null;
  destinationLocation: LatLngPoint | null;
  trailPoints: LatLngPoint[];
  strokeColor: string;
  avgSpeedKmh: number;
  proximityAlertMeters?: number;
  onEtaComputed: (eta: LiveVehicleEta | null) => void;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const routeLinesRef = useRef<google.maps.Polyline[]>([]);
  const trailLineRef = useRef<google.maps.Polyline | null>(null);
  const geofenceCircleRef = useRef<google.maps.Circle | null>(null);
  const lastDriverRef = useRef<LatLngPoint | null>(null);
  const lastDestRef = useRef<LatLngPoint | null>(null);
  const cbRef = useRef(onEtaComputed);
  cbRef.current = onEtaComputed;

  // Driven breadcrumb trail for safety visibility
  useEffect(() => {
    if (trailLineRef.current) {
      trailLineRef.current.setMap(null);
      trailLineRef.current = null;
    }
    if (!map || trailPoints.length < 2 || typeof google === 'undefined' || !google.maps?.Polyline) {
      return;
    }
    const trail = new google.maps.Polyline({
      path: trailPoints,
      geodesic: true,
      strokeColor: '#10B981',
      strokeOpacity: 0.75,
      strokeWeight: 4,
      zIndex: 15,
    });
    trail.setMap(map);
    trailLineRef.current = trail;

    return () => {
      trail.setMap(null);
      if (trailLineRef.current === trail) {
        trailLineRef.current = null;
      }
    };
  }, [map, trailPoints]);

  // Visual proximity alert geofence ring around customer destination
  useEffect(() => {
    if (geofenceCircleRef.current) {
      geofenceCircleRef.current.setMap(null);
      geofenceCircleRef.current = null;
    }
    if (
      !map ||
      !destinationLocation ||
      proximityAlertMeters <= 0 ||
      typeof google === 'undefined' ||
      !google.maps?.Circle
    ) {
      return;
    }
    const isInsideZone =
      driverLocation !== null &&
      haversineDistanceKm(driverLocation, destinationLocation) * 1000 <= proximityAlertMeters;

    const circle = new google.maps.Circle({
      map,
      center: destinationLocation,
      radius: proximityAlertMeters,
      strokeColor: isInsideZone ? '#059669' : strokeColor,
      strokeOpacity: isInsideZone ? 0.85 : 0.55,
      strokeWeight: 2,
      fillColor: isInsideZone ? '#10B981' : strokeColor,
      fillOpacity: isInsideZone ? 0.16 : 0.08,
      clickable: false,
      zIndex: 8,
    });
    geofenceCircleRef.current = circle;

    return () => {
      circle.setMap(null);
      if (geofenceCircleRef.current === circle) {
        geofenceCircleRef.current = null;
      }
    };
  }, [map, destinationLocation, driverLocation, proximityAlertMeters, strokeColor]);

  // Live driving route from vehicle -> destination
  useEffect(() => {
    if (!driverLocation || !destinationLocation) {
      routeLinesRef.current.forEach((p) => p.setMap(null));
      routeLinesRef.current = [];
      lastDriverRef.current = null;
      lastDestRef.current = null;
      cbRef.current(null);
      return;
    }

    const prevDrv = lastDriverRef.current;
    const prevDst = lastDestRef.current;
    const sameDst =
      prevDst &&
      Math.abs(prevDst.lat - destinationLocation.lat) < 0.0002 &&
      Math.abs(prevDst.lng - destinationLocation.lng) < 0.0002;
    const shiftedKm = prevDrv ? haversineDistanceKm(prevDrv, driverLocation) : Infinity;

    if (sameDst && shiftedKm < 0.12 && routeLinesRef.current.length > 0) {
      return;
    }

    lastDriverRef.current = driverLocation;
    lastDestRef.current = destinationLocation;

    let cancelled = false;

    const clearLines = () => {
      routeLinesRef.current.forEach((p) => p.setMap(null));
      routeLinesRef.current = [];
    };

    const drawFallback = () => {
      if (cancelled) return;
      clearLines();
      const straightKm = haversineDistanceKm(driverLocation, destinationLocation);
      const roadKm = Math.max(0.1, Math.round(straightKm * 1.25 * 10) / 10);
      const estMin = Math.max(1, Math.round((roadKm / avgSpeedKmh) * 60));
      cbRef.current({ distanceKm: roadKm, durationMin: estMin, source: 'estimated' });

      if (map && typeof google !== 'undefined' && google.maps?.Polyline) {
        const line = new google.maps.Polyline({
          path: [driverLocation, destinationLocation],
          geodesic: true,
          strokeColor,
          strokeOpacity: 0.9,
          strokeWeight: 5,
          zIndex: 20,
        });
        line.setMap(map);
        routeLinesRef.current = [line];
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
      destination: { lat: destinationLocation.lat, lng: destinationLocation.lng },
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'durationMillis'],
    })
      .then((res) => {
        if (cancelled) return;
        const primary = res?.routes?.[0];
        if (!primary) {
          drawFallback();
          return;
        }
        clearLines();
        if (typeof primary.createPolylines === 'function') {
          const lines = primary.createPolylines();
          lines.forEach((p) => {
            p.setOptions({
              strokeColor,
              strokeOpacity: 0.95,
              strokeWeight: 6,
              zIndex: 22,
            });
            p.setMap(map);
          });
          routeLinesRef.current = lines;
        }
        const meters = primary.distanceMeters ?? 0;
        const millis = primary.durationMillis ?? 0;
        const distanceKm =
          meters > 0
            ? Math.max(0.1, Math.round((meters / 1000) * 10) / 10)
            : Math.max(
                0.1,
                Math.round(haversineDistanceKm(driverLocation, destinationLocation) * 1.25 * 10) / 10
              );
        const durationMin =
          millis > 0
            ? Math.max(1, Math.round(millis / 60000))
            : Math.max(1, Math.round((distanceKm / avgSpeedKmh) * 60));

        cbRef.current({ distanceKm, durationMin, source: 'routes_api' });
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
  }, [routesLib, map, driverLocation, destinationLocation, strokeColor, avgSpeedKmh]);

  useEffect(() => {
    return () => {
      routeLinesRef.current.forEach((p) => p.setMap(null));
      routeLinesRef.current = [];
    };
  }, []);

  return null;
}

function TrackerCameraController({
  driverLocation,
  destinationLocation,
  followDriver,
  fitTrigger,
}: {
  driverLocation: LatLngPoint | null;
  destinationLocation: LatLngPoint | null;
  followDriver: boolean;
  fitTrigger: number;
}) {
  const map = useMap();
  const fittedOnceRef = useRef(false);

  const fitBoundsNow = useCallback(() => {
    if (!map || typeof google === 'undefined' || !google.maps?.LatLngBounds) return;
    if (driverLocation && destinationLocation) {
      const bounds = new google.maps.LatLngBounds();
      bounds.extend(driverLocation);
      bounds.extend(destinationLocation);
      map.fitBounds(bounds, { top: 82, bottom: 64, left: 40, right: 40 });
    } else if (driverLocation) {
      map.panTo(driverLocation);
      map.setZoom(14);
    } else if (destinationLocation) {
      map.panTo(destinationLocation);
      map.setZoom(14);
    }
  }, [map, driverLocation, destinationLocation]);

  useEffect(() => {
    if (!map || fittedOnceRef.current) return;
    if (!driverLocation && !destinationLocation) return;
    fitBoundsNow();
    fittedOnceRef.current = true;
  }, [map, driverLocation, destinationLocation, fitBoundsNow]);

  useEffect(() => {
    if (!map || !followDriver || !driverLocation) return;
    map.panTo(driverLocation);
    const z = map.getZoom() ?? 13;
    if (z < 14) map.setZoom(14);
  }, [map, followDriver, driverLocation]);

  useEffect(() => {
    if (fitTrigger === 0) return;
    fitBoundsNow();
  }, [fitTrigger, fitBoundsNow]);

  return null;
}

export function LiveVehicleTrackerMap({
  variant,
  driverLocation,
  destinationLocation = null,
  destinationLabel = 'موقع التسليم',
  driverName = 'السائق',
  vehicleLabel = '',
  statusLabel,
  updatedAtMs = null,
  heightClassName = 'h-[310px] sm:h-[360px]',
  proximityAlertMeters = 0,
  onEtaComputed,
}: LiveVehicleTrackerMapProps) {
  const apiKey = getGoogleMapsApiKey();
  const [followDriver, setFollowDriver] = useState(false);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [eta, setEta] = useState<LiveVehicleEta | null>(null);
  const [clockTickMs, setClockTickMs] = useState(() => Date.now());
  const [trailPoints, setTrailPoints] = useState<LatLngPoint[]>([]);

  const validDriver = isValidCoord(driverLocation) ? driverLocation : null;
  const validDest = isValidCoord(destinationLocation) ? destinationLocation : null;
  const isWater = variant === 'water_tanker';
  const accentHex = isWater ? '#0369A1' : '#C86D24';

  useEffect(() => {
    const timer = window.setInterval(() => setClockTickMs(Date.now()), 10000);
    return () => window.clearInterval(timer);
  }, []);

  // Append vehicle live GPS breadcrumbs as it moves
  useEffect(() => {
    if (!validDriver) return;
    setTrailPoints((prev) => {
      const last = prev[prev.length - 1];
      if (last && haversineDistanceKm(last, validDriver) < 0.03) {
        return prev;
      }
      return [...prev.slice(-49), { lat: validDriver.lat, lng: validDriver.lng }];
    });
  }, [validDriver?.lat, validDriver?.lng]);

  const handleEtaComputed = useCallback(
    (result: LiveVehicleEta | null) => {
      setEta(result);
      onEtaComputed?.(result);
    },
    [onEtaComputed]
  );

  const fallbackDistanceKm =
    validDriver && validDest
      ? Math.max(0.1, Math.round(haversineDistanceKm(validDriver, validDest) * 1.25 * 10) / 10)
      : null;
  const displayDistanceKm = eta?.distanceKm ?? fallbackDistanceKm;
  const avgSpeedKmh = isWater ? 26 : 65;
  const displayDurationMin =
    eta?.durationMin ??
    (fallbackDistanceKm !== null ? Math.max(1, Math.round((fallbackDistanceKm / avgSpeedKmh) * 60)) : null);

  const externalMapsUrl = validDriver
    ? validDest
      ? `https://www.google.com/maps/dir/?api=1&origin=${validDriver.lat},${validDriver.lng}&destination=${validDest.lat},${validDest.lng}&travelmode=driving`
      : `https://www.google.com/maps?q=${validDriver.lat},${validDriver.lng}`
    : validDest
      ? `https://www.google.com/maps?q=${validDest.lat},${validDest.lng}`
      : '';

  if (!apiKey) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-center space-y-1.5">
        <AlertTriangle className="w-5 h-5 text-amber-700 mx-auto" />
        <p className="text-xs font-bold text-amber-900">
          خريطة التتبع المباشر غير مفعّلة حالياً في إعدادات البيئة
        </p>
        {externalMapsUrl && (
          <a
            href={externalMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0369A1] underline"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>افتح الموقع مباشرة في خرائط جوجل</span>
          </a>
        )}
      </div>
    );
  }

  return (
    <APIProvider apiKey={apiKey} language="ar" region="EG">
      <div
        className={`relative w-full ${heightClassName} rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 shadow-xs`}
      >
        <GoogleMap
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          defaultCenter={validDriver ?? validDest ?? MATROUH_DEFAULT_CENTER}
          defaultZoom={13}
          gestureHandling="greedy"
          streetViewControl={false}
          mapTypeControl={false}
          fullscreenControl={true}
          className="w-full h-full"
        >
          <TrackerCameraController
            driverLocation={validDriver}
            destinationLocation={validDest}
            followDriver={followDriver}
            fitTrigger={fitTrigger}
          />

          <VehicleRouteAndTrailOverlay
            driverLocation={validDriver}
            destinationLocation={validDest}
            trailPoints={trailPoints}
            strokeColor={accentHex}
            avgSpeedKmh={avgSpeedKmh}
            proximityAlertMeters={proximityAlertMeters}
            onEtaComputed={handleEtaComputed}
          />

          {/* Customer Destination Pin */}
          {validDest && (
            <AdvancedMarker position={validDest} zIndex={30} title={destinationLabel}>
              <div className="flex flex-col items-center">
                <div className="px-2 py-0.5 rounded-md bg-emerald-700 text-white text-[10px] font-extrabold shadow mb-0.5 whitespace-nowrap">
                  {destinationLabel}
                </div>
                <div className="w-5 h-5 rounded-full bg-emerald-500 border-[3px] border-white shadow-md ring-4 ring-emerald-500/25" />
              </div>
            </AdvancedMarker>
          )}

          {/* Live Vehicle Beacon Marker */}
          {validDriver && (
            <AdvancedMarker
              position={validDriver}
              zIndex={60}
              title={driverName}
              onClick={() => setFollowDriver(true)}
            >
              <div className="flex flex-col items-center cursor-pointer">
                <div
                  className={`px-2.5 py-1 rounded-full text-white border-2 text-[10px] font-extrabold shadow-xl flex items-center gap-1.5 whitespace-nowrap mb-1 ${
                    isWater
                      ? 'bg-[#0C4A6E] border-cyan-300'
                      : 'bg-[#13202C] border-emerald-400'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>{isWater ? 'عربية المياه الآن' : driverName}</span>
                  {displayDurationMin !== null && (
                    <span className="px-1.5 py-0.5 rounded-full bg-white/15 font-mono-nums text-[9px]">
                      ~{displayDurationMin} د
                    </span>
                  )}
                </div>
                <div className="relative flex items-center justify-center">
                  <span
                    className={`absolute w-11 h-11 rounded-full animate-ping ${
                      isWater ? 'bg-sky-400/45' : 'bg-emerald-400/45'
                    }`}
                  />
                  <div
                    className={`relative w-9 h-9 rounded-full border-[3px] shadow-xl flex items-center justify-center ${
                      isWater
                        ? 'bg-[#0369A1] border-white text-cyan-200'
                        : 'bg-[#13202C] border-emerald-400 text-amber-300'
                    }`}
                  >
                    {isWater ? <Truck className="w-4 h-4" /> : <Car className="w-4 h-4" />}
                  </div>
                </div>
              </div>
            </AdvancedMarker>
          )}
        </GoogleMap>

        {/* Top Live Tracking HUD */}
        <div className="absolute top-2.5 inset-x-2.5 z-10 pointer-events-none">
          <div className="pointer-events-auto rounded-xl bg-[#13202C]/94 text-white border border-white/15 shadow-lg backdrop-blur-xs px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                  isWater ? 'bg-sky-500/25 text-cyan-300' : 'bg-emerald-500/25 text-emerald-300'
                }`}
              >
                {isWater ? <Droplets className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold">
                  <Radio className="w-3 h-3 text-emerald-400 animate-pulse shrink-0" />
                  <span className="truncate">{statusLabel}</span>
                  <span className="text-[10px] font-semibold text-slate-300">
                    · {formatUpdatedAgoAr(updatedAtMs, clockTickMs)}
                  </span>
                </div>
                {(driverName || vehicleLabel) && (
                  <div className="text-[10px] text-slate-300 truncate">
                    {driverName}
                    {vehicleLabel ? ` · ${vehicleLabel}` : ''}
                  </div>
                )}
              </div>
            </div>

            {validDriver && displayDurationMin !== null && displayDistanceKm !== null ? (
              <div className="flex items-center gap-1.5 shrink-0 font-mono-nums">
                <div className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-extrabold flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>الوصول ~{displayDurationMin} د</span>
                </div>
                <div className="px-2 py-1 rounded-lg bg-white/10 text-white text-xs font-extrabold">
                  {displayDistanceKm.toFixed(1)} كم
                </div>
              </div>
            ) : validDriver ? (
              <div className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-[11px] font-extrabold shrink-0">
                الموقع مباشر عبر GPS
              </div>
            ) : (
              <div className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5 shrink-0">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>بانتظار إشارة GPS من السائق...</span>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Map Controls */}
        <div className="absolute bottom-3 start-2.5 z-10 flex flex-wrap items-center gap-1.5">
          {validDriver && (
            <button
              type="button"
              onClick={() => setFollowDriver((v) => !v)}
              className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg text-[11px] font-extrabold shadow-md border cursor-pointer transition-colors ${
                followDriver
                  ? 'bg-emerald-600 text-white border-emerald-500'
                  : 'bg-[#13202C] text-white border-slate-700 hover:bg-slate-800'
              }`}
            >
              <LocateFixed className="w-3.5 h-3.5" />
              <span>{followDriver ? 'المتابعة مفعّلة' : 'متابعة العربية'}</span>
            </button>
          )}
          {(validDriver || validDest) && (
            <button
              type="button"
              onClick={() => {
                setFollowDriver(false);
                setFitTrigger((n) => n + 1);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-white text-[#13202C] border border-slate-200 shadow-md text-[11px] font-extrabold hover:bg-slate-50 cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5 text-[#0369A1]" />
              <span>المسار كامل</span>
            </button>
          )}
          {externalMapsUrl && (
            <a
              href={externalMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-white text-[#13202C] border border-slate-200 shadow-md text-[11px] font-extrabold hover:bg-slate-50"
            >
              <Navigation className="w-3.5 h-3.5 text-emerald-600" />
              <span>خرائط جوجل</span>
            </a>
          )}
        </div>
      </div>
    </APIProvider>
  );
}

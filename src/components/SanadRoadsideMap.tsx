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
  Clock,
  Crosshair,
  Loader2,
  LocateFixed,
  MapPin,
  Maximize2,
  Radio,
  ShieldAlert,
  Star,
  Truck,
  Wrench,
  X,
} from 'lucide-react';
import {
  ROADSIDE_PROVIDER_TYPE_META,
  RoadsideMapPin,
} from '../types';
import {
  formatCoordinatesAr,
  getGoogleMapsApiKey,
  haversineDistanceKm,
  isQuotaErrorMessage,
  LatLngPoint,
  MATROUH_DEFAULT_CENTER,
} from '../utils/matrouhGeo';
import type { RouteComputationResult } from './SanadCarMap';

export const EGYPT_BOUNDS = {
  south: 22.0,
  north: 32.0,
  west: 24.5,
  east: 37.0,
} as const;

export function isInsideEgyptBounds(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= EGYPT_BOUNDS.south &&
    lat <= EGYPT_BOUNDS.north &&
    lng >= EGYPT_BOUNDS.west &&
    lng <= EGYPT_BOUNDS.east
  );
}

export type RoadsideLiveStage = 'dispatched' | 'arrived' | 'working';

interface SanadRoadsideMapProps {
  onlineUnits: RoadsideMapPin[];
  selectedUnitId: string | null;
  onSelectUnit: (unit: RoadsideMapPin | null) => void;
  breakdownPoint: LatLngPoint | null;
  activeProviderPoint?: LatLngPoint | null;
  activeProviderLabel?: string;
  activeProviderUnitInfo?: string;
  activeProviderUpdatedAtMs?: number | null;
  liveTrackingActive?: boolean;
  liveTrackingStage?: RoadsideLiveStage | null;
  onProviderRouteComputed?: (result: RouteComputationResult | null) => void;
  pickMode: 'breakdown' | 'provider_pin';
  onMapPickPoint: (point: LatLngPoint, label: string) => void;
  onOutOfEgyptAttempt?: () => void;
  focusPoint?: LatLngPoint | null;
  onRequestLocateMe?: () => void;
  locatingUser?: boolean;
  heightClassName?: string;
}

/**
 * Throttled Google Maps Routes API overlay from Rescue Unit -> Customer Breakdown Location.
 * Only re-invokes Route.computeRoutes when unit moves >= 150m or target shifts.
 */
function RoadsideLiveRouteOverlay({
  providerPoint,
  breakdownPoint,
  onComputed,
}: {
  providerPoint: LatLngPoint | null;
  breakdownPoint: LatLngPoint | null;
  onComputed: (result: RouteComputationResult | null) => void;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastProviderRef = useRef<LatLngPoint | null>(null);
  const lastBreakdownRef = useRef<LatLngPoint | null>(null);
  const callbackRef = useRef(onComputed);
  callbackRef.current = onComputed;

  useEffect(() => {
    if (!providerPoint || !breakdownPoint) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastProviderRef.current = null;
      lastBreakdownRef.current = null;
      callbackRef.current(null);
      return;
    }

    const prevProv = lastProviderRef.current;
    const prevDest = lastBreakdownRef.current;
    const destSame =
      prevDest &&
      Math.abs(prevDest.lat - breakdownPoint.lat) < 0.0002 &&
      Math.abs(prevDest.lng - breakdownPoint.lng) < 0.0002;
    const shiftKm = prevProv ? haversineDistanceKm(prevProv, providerPoint) : Infinity;

    if (destSame && shiftKm < 0.15 && polylinesRef.current.length > 0) {
      return;
    }

    lastProviderRef.current = providerPoint;
    lastBreakdownRef.current = breakdownPoint;

    let cancelled = false;

    const clearPolylines = () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };

    const drawFallback = () => {
      if (cancelled) return;
      clearPolylines();
      const straightKm = haversineDistanceKm(providerPoint, breakdownPoint);
      const roadKm = Math.max(0.1, Math.round(straightKm * 1.22 * 100) / 100);
      const estMin = Math.max(1, Math.round((roadKm / 45) * 60));
      callbackRef.current({
        distanceKm: roadKm,
        durationMin: estMin,
        source: 'estimated',
      });
      if (map && typeof google !== 'undefined' && google.maps?.Polyline) {
        const line = new google.maps.Polyline({
          path: [providerPoint, breakdownPoint],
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
      origin: { lat: providerPoint.lat, lng: providerPoint.lng },
      destination: { lat: breakdownPoint.lat, lng: breakdownPoint.lng },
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
            : Math.max(0.1, Math.round(haversineDistanceKm(providerPoint, breakdownPoint) * 1.22 * 100) / 100);
        const durationMin =
          millis > 0
            ? Math.max(1, Math.round(millis / 60000))
            : Math.max(1, Math.round((distanceKm / 45) * 60));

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
  }, [routesLib, map, providerPoint, breakdownPoint]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

function RoadsideLiveBoundsController({
  liveTrackingActive,
  providerPoint,
  breakdownPoint,
  followProvider,
  fitTrigger,
}: {
  liveTrackingActive: boolean;
  providerPoint: LatLngPoint | null;
  breakdownPoint: LatLngPoint | null;
  followProvider: boolean;
  fitTrigger: number;
}) {
  const map = useMap();
  const hasAutoFittedRef = useRef(false);

  useEffect(() => {
    if (!liveTrackingActive) {
      hasAutoFittedRef.current = false;
      return;
    }
    if (!map || !providerPoint || hasAutoFittedRef.current) return;
    if (typeof google === 'undefined' || !google.maps?.LatLngBounds) return;

    const bounds = new google.maps.LatLngBounds();
    bounds.extend(providerPoint);
    if (breakdownPoint) bounds.extend(breakdownPoint);
    map.fitBounds(bounds, { top: 88, bottom: 72, left: 48, right: 48 });
    hasAutoFittedRef.current = true;
  }, [map, liveTrackingActive, providerPoint, breakdownPoint]);

  useEffect(() => {
    if (!map || !liveTrackingActive || !followProvider || !providerPoint) return;
    map.panTo(providerPoint);
    const z = map.getZoom() ?? 13;
    if (z < 14) {
      map.setZoom(14);
    }
  }, [map, liveTrackingActive, followProvider, providerPoint]);

  useEffect(() => {
    if (!map || fitTrigger === 0) return;
    if (typeof google === 'undefined' || !google.maps?.LatLngBounds) return;
    const bounds = new google.maps.LatLngBounds();
    let count = 0;
    if (providerPoint) {
      bounds.extend(providerPoint);
      count++;
    }
    if (breakdownPoint) {
      bounds.extend(breakdownPoint);
      count++;
    }
    if (count >= 2) {
      map.fitBounds(bounds, { top: 88, bottom: 72, left: 48, right: 48 });
    } else if (providerPoint) {
      map.panTo(providerPoint);
      map.setZoom(14);
    }
  }, [map, fitTrigger, providerPoint, breakdownPoint]);

  return null;
}

function RoadsideMapCamera({ focusPoint }: { focusPoint: LatLngPoint | null }) {
  const map = useMap();
  useEffect(() => {
    if (!map || !focusPoint) return;
    map.panTo(focusPoint);
    const currentZoom = map.getZoom() ?? 12;
    if (currentZoom < 13) {
      map.setZoom(13);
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

export function SanadRoadsideMap({
  onlineUnits,
  selectedUnitId,
  onSelectUnit,
  breakdownPoint,
  activeProviderPoint = null,
  activeProviderLabel = 'وحدة الإنقاذ المتجهة إليك',
  activeProviderUnitInfo = '',
  activeProviderUpdatedAtMs = null,
  liveTrackingActive = false,
  liveTrackingStage = null,
  onProviderRouteComputed,
  pickMode,
  onMapPickPoint,
  onOutOfEgyptAttempt,
  focusPoint = null,
  onRequestLocateMe,
  locatingUser = false,
  heightClassName = 'h-[340px] sm:h-[420px] lg:h-[460px]',
}: SanadRoadsideMapProps) {
  const apiKey = getGoogleMapsApiKey();
  const selectedUnit =
    onlineUnits.find((u) => u.providerUid === selectedUnitId) ?? null;
  const [followProvider, setFollowProvider] = useState(false);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [rescueRoute, setRescueRoute] = useState<RouteComputationResult | null>(null);
  const [clockTickMs, setClockTickMs] = useState(() => Date.now());

  useEffect(() => {
    if (!liveTrackingActive) {
      setFollowProvider(false);
      setRescueRoute(null);
      return;
    }
    const timer = window.setInterval(() => setClockTickMs(Date.now()), 10000);
    return () => window.clearInterval(timer);
  }, [liveTrackingActive]);

  const handleRouteComputed = useCallback(
    (res: RouteComputationResult | null) => {
      setRescueRoute(res);
      onProviderRouteComputed?.(res);
    },
    [onProviderRouteComputed]
  );

  const validActiveProviderPoint =
    activeProviderPoint && isInsideEgyptBounds(activeProviderPoint.lat, activeProviderPoint.lng)
      ? activeProviderPoint
      : null;

  const liveStageTitle =
    liveTrackingStage === 'arrived'
      ? 'وحدة الإنقاذ وصلت لموقعك!'
      : liveTrackingStage === 'working'
        ? 'جاري تنفيذ الإنقاذ / السحب الآن'
        : 'وحدة الإنقاذ في الطريق إليك الآن';

  const fallbackDistanceKm =
    validActiveProviderPoint && breakdownPoint
      ? Math.max(0.1, Math.round(haversineDistanceKm(validActiveProviderPoint, breakdownPoint) * 1.22 * 10) / 10)
      : null;
  const displayDistanceKm = rescueRoute?.distanceKm ?? fallbackDistanceKm;
  const displayDurationMin =
    rescueRoute?.durationMin ??
    (fallbackDistanceKm !== null ? Math.max(1, Math.round((fallbackDistanceKm / 45) * 60)) : null);

  const handleMapClick = useCallback(
    (e: MapMouseEvent) => {
      const latLng = e.detail?.latLng;
      if (!latLng) return;
      const { lat, lng } = latLng;
      if (!isInsideEgyptBounds(lat, lng)) {
        onOutOfEgyptAttempt?.();
        return;
      }
      const prefix =
        pickMode === 'provider_pin'
          ? 'موقع وحدة الإنقاذ على الخريطة'
          : 'موقع العطل المحدد على الخريطة';
      onMapPickPoint({ lat, lng }, `${prefix} (${formatCoordinatesAr(lat, lng)})`);
    },
    [pickMode, onMapPickPoint, onOutOfEgyptAttempt]
  );

  if (!apiKey) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center space-y-2">
        <AlertTriangle className="w-7 h-7 text-amber-700 mx-auto" />
        <p className="text-sm font-bold text-amber-900">
          خريطة Google Maps غير مفعّلة حالياً في إعدادات البيئة
        </p>
        <p className="text-xs text-amber-800">
          يمكنك إدخال وصف موقعك على الطريق وسيقوم الإشراف بتوجيه أقرب ونش أو فني إنقاذ إليك فوراً.
        </p>
      </div>
    );
  }

  return (
    <APIProvider apiKey={apiKey} language="ar" region="EG">
      <div
        className={`relative w-full ${heightClassName} rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-slate-100`}
      >
        <GoogleMap
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          defaultCenter={breakdownPoint ?? MATROUH_DEFAULT_CENTER}
          defaultZoom={12}
          gestureHandling="greedy"
          streetViewControl={false}
          mapTypeControl={false}
          fullscreenControl={true}
          restriction={{
            latLngBounds: EGYPT_BOUNDS,
            strictBounds: false,
          }}
          onClick={handleMapClick}
          className="w-full h-full"
        >
          <RoadsideMapCamera focusPoint={focusPoint} />

          <RoadsideLiveBoundsController
            liveTrackingActive={liveTrackingActive}
            providerPoint={validActiveProviderPoint}
            breakdownPoint={breakdownPoint}
            followProvider={followProvider}
            fitTrigger={fitTrigger}
          />

          {/* Modern Google Maps Routes API live approach polyline from Rescue Unit -> Breakdown */}
          {liveTrackingActive && validActiveProviderPoint && breakdownPoint && (
            <RoadsideLiveRouteOverlay
              providerPoint={validActiveProviderPoint}
              breakdownPoint={breakdownPoint}
              onComputed={handleRouteComputed}
            />
          )}

          {/* Online Approved Roadside Rescue Units (hidden during active confirmed tracking to keep map uncluttered) */}
          {!liveTrackingActive &&
            onlineUnits.map((unit) => {
              const isSelected = unit.providerUid === selectedUnitId;
              const isWinch = unit.unitType === 'winch_truck' || unit.unitType === 'all_in_one';
              return (
                <AdvancedMarker
                  key={unit.providerUid}
                  position={{ lat: unit.lat, lng: unit.lng }}
                  zIndex={isSelected ? 40 : 20}
                  onClick={() => onSelectUnit(isSelected ? null : unit)}
                  title={`${unit.providerName} — ${ROADSIDE_PROVIDER_TYPE_META[unit.unitType]?.label ?? unit.vehicleModel}`}
                >
                  <div
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border-2 shadow-lg transition-transform cursor-pointer ${
                      isSelected
                        ? 'bg-[#C86D24] text-white border-white scale-110'
                        : isWinch
                          ? 'bg-amber-600 text-white border-white hover:scale-105'
                          : 'bg-[#13202C] text-white border-emerald-400 hover:scale-105'
                    }`}
                  >
                    {isWinch ? (
                      <Truck className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Wrench className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="text-[11px] font-extrabold whitespace-nowrap max-w-[105px] truncate">
                      {isWinch ? 'ونش' : 'فني'} · {unit.providerName.split(' ')[0]}
                    </span>
                  </div>
                </AdvancedMarker>
              );
            })}

          {/* Breakdown / Provider Pin */}
          {breakdownPoint && (
            <AdvancedMarker
              position={breakdownPoint}
              zIndex={38}
              title={
                pickMode === 'provider_pin' && !liveTrackingActive
                  ? 'موقع وحدتك الحالي'
                  : 'موقع تعطل السيارة'
              }
            >
              <div className="flex flex-col items-center">
                <div
                  className={`px-2.5 py-0.5 rounded-md text-white text-[10px] font-extrabold shadow mb-0.5 whitespace-nowrap ${
                    pickMode === 'provider_pin' && !liveTrackingActive
                      ? 'bg-emerald-700'
                      : 'bg-rose-600'
                  }`}
                >
                  {pickMode === 'provider_pin' && !liveTrackingActive
                    ? 'موقع وحدتك'
                    : pickMode === 'provider_pin'
                      ? 'موقع العميل'
                      : 'موقع سيارتك'}
                </div>
                <div
                  className={`w-6 h-6 rounded-full border-[3px] border-white shadow-md flex items-center justify-center ring-4 ${
                    pickMode === 'provider_pin' && !liveTrackingActive
                      ? 'bg-emerald-600 ring-emerald-500/25'
                      : 'bg-rose-600 ring-rose-500/30'
                  }`}
                >
                  <ShieldAlert className="w-3 h-3 text-white" />
                </div>
              </div>
            </AdvancedMarker>
          )}

          {/* Active Assigned Rescue Unit Live Beacon Location */}
          {validActiveProviderPoint && (
            <AdvancedMarker
              position={validActiveProviderPoint}
              zIndex={60}
              title={activeProviderLabel}
              onClick={() => setFollowProvider(true)}
            >
              <div className="flex flex-col items-center cursor-pointer">
                <div className="px-2.5 py-1 rounded-full bg-[#13202C] text-white border-2 border-amber-400 text-[10px] font-extrabold shadow-xl flex items-center gap-1.5 whitespace-nowrap mb-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>{activeProviderLabel}</span>
                  {liveTrackingActive && displayDurationMin !== null && (
                    <span className="px-1.5 py-0.5 rounded-full bg-amber-400/25 text-amber-200 font-mono-nums text-[9px]">
                      ~{displayDurationMin} د
                    </span>
                  )}
                </div>
                <div className="relative flex items-center justify-center">
                  {liveTrackingActive && (
                    <span className="absolute w-11 h-11 rounded-full bg-amber-400/50 animate-ping" />
                  )}
                  <div className="relative w-9 h-9 rounded-full bg-[#13202C] border-[3px] border-amber-400 shadow-xl flex items-center justify-center text-amber-300">
                    <Truck className="w-4 h-4" />
                  </div>
                </div>
              </div>
            </AdvancedMarker>
          )}
        </GoogleMap>

        {/* Top Floating Bar: Live Rescue Tracking HUD OR General Status Chips */}
        {liveTrackingActive ? (
          <div className="absolute top-3 inset-x-3 z-10 pointer-events-none">
            <div className="pointer-events-auto rounded-2xl bg-[#13202C]/95 text-white border border-amber-400/45 shadow-xl backdrop-blur-xs px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
                  <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-extrabold text-amber-300">
                      تتبع مباشر · {liveStageTitle}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-200 font-semibold">
                      {formatUpdatedAgoAr(activeProviderUpdatedAtMs, clockTickMs)}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300 truncate">
                    {activeProviderLabel}
                    {activeProviderUnitInfo ? ` · ${activeProviderUnitInfo}` : ''}
                  </div>
                </div>
              </div>

              {validActiveProviderPoint && displayDistanceKm !== null && displayDurationMin !== null ? (
                <div className="flex items-center gap-2 shrink-0 font-mono-nums">
                  <div className="px-2.5 py-1 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 text-xs font-extrabold flex items-center gap-1">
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
                  <span>جاري التقاط موقع وحدة الإنقاذ...</span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="absolute top-3 start-3 z-10 flex flex-wrap items-center gap-2 pointer-events-none">
            <div className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#13202C]/92 text-white text-xs font-bold shadow-md backdrop-blur-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="font-mono-nums">{onlineUnits.length}</span>
              <span>وحدة إنقاذ متاحة الآن</span>
            </div>
            <div className="pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 text-[#13202C] border border-slate-200 text-[11px] font-bold shadow-sm">
              <MapPin className="w-3.5 h-3.5 text-rose-600" />
              <span>
                {pickMode === 'provider_pin'
                  ? 'اضغط على الخريطة لتحديث موقع وحدتك'
                  : 'اضغط على الخريطة لتحديد مكان العطل بدقة'}
              </span>
            </div>
          </div>
        )}

        {/* Bottom-Start Floating Controls: Follow Rescue Unit / Fit Route OR Locate Me */}
        <div className="absolute bottom-4 start-3 z-10 flex flex-wrap items-center gap-2">
          {liveTrackingActive && validActiveProviderPoint && (
            <>
              <button
                type="button"
                onClick={() => setFollowProvider((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border shadow-lg text-xs font-extrabold cursor-pointer transition-colors ${
                  followProvider
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-500'
                    : 'bg-[#13202C] hover:bg-slate-800 text-white border-slate-700'
                }`}
              >
                <LocateFixed className="w-4 h-4" />
                <span>{followProvider ? 'متابعة وحدة الإنقاذ مفعّلة' : 'تتبع موقع وحدة الإنقاذ'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFollowProvider(false);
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
                <Crosshair className="w-4 h-4 text-rose-600" />
              )}
              <span>تحديد موقعي GPS</span>
            </button>
          )}
        </div>

        {/* Selected Rescue Unit Details Card */}
        {!liveTrackingActive && selectedUnit && (
          <div className="absolute bottom-4 end-3 z-10 w-[270px] max-w-[calc(100%-24px)] rounded-xl bg-white border border-slate-200 shadow-xl p-3 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#13202C] truncate">
                  {selectedUnit.providerName}
                </div>
                <div className="text-[11px] font-semibold text-[#C86D24] truncate">
                  {ROADSIDE_PROVIDER_TYPE_META[selectedUnit.unitType]?.label}
                </div>
                <div className="text-[11px] text-slate-600 truncate">
                  {selectedUnit.vehicleModel} · {selectedUnit.coverageArea}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectUnit(null)}
                aria-label="إغلاق تفاصيل وحدة الإنقاذ"
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex items-center justify-between text-[11px] bg-slate-50 rounded-lg px-2.5 py-1.5 border border-slate-100">
              <span className="font-bold text-[#13202C]">لوحة: {selectedUnit.plateNumber}</span>
              <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                {selectedUnit.ratingCount > 0
                  ? `${selectedUnit.ratingAvg.toFixed(1)} (${selectedUnit.ratingCount})`
                  : 'معتمد'}
              </span>
            </div>
            {breakdownPoint && (
              <div className="text-[11px] text-emerald-700 font-semibold">
                يبعد تقريباً{' '}
                <span className="font-mono-nums font-extrabold">
                  {haversineDistanceKm(breakdownPoint, {
                    lat: selectedUnit.lat,
                    lng: selectedUnit.lng,
                  }).toFixed(1)}{' '}
                  كم
                </span>{' '}
                عن موقع العطل
              </div>
            )}
          </div>
        )}
      </div>
    </APIProvider>
  );
}

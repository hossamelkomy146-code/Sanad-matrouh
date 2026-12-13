import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { ActivePage } from '../components/StoreHeader';
import { SanadWaterTab } from '../components/SanadWaterTankerView';
import { CategoryId } from '../types';
import {
  parseHashRoute,
  resolveRouteHashAndTitle,
  saveLastRoute,
} from '../utils/appRouting';

interface SanadHistoryState {
  __sanadEntryKey?: string;
  __sanadRouteKey?: string;
  __sanadScrollY?: number;
}

interface NavStackEntry {
  entryKey: string;
  routeKey: string;
}

const ROUTE_SCROLL_STORAGE_KEY = 'sanad_route_scroll_positions_v1';
const MAX_STORED_SCROLL_ROUTES = 60;
const MAX_NAV_STACK_ENTRIES = 60;

function normalizeRouteKey(hash: string): string {
  const trimmed = (hash || '').trim();
  if (!trimmed || trimmed === '#' || trimmed === '#/') return '#/';
  return trimmed;
}

function getCurrentWindowScrollY(): number {
  if (typeof window === 'undefined') return 0;
  const raw =
    window.scrollY ??
    window.pageYOffset ??
    document.documentElement?.scrollTop ??
    document.body?.scrollTop ??
    0;
  return Number.isFinite(raw) ? Math.max(0, Math.round(raw)) : 0;
}

function scrollWindowInstant(top: number): void {
  if (typeof window === 'undefined') return;
  const safeTop = Math.max(0, Math.round(top));
  try {
    window.scrollTo({ top: safeTop, left: 0, behavior: 'instant' as ScrollBehavior });
  } catch {
    window.scrollTo(0, safeTop);
  }
}

function loadSessionScrollMap(): Map<string, number> {
  const map = new Map<string, number>();
  if (typeof window === 'undefined') return map;
  try {
    const raw = window.sessionStorage.getItem(ROUTE_SCROLL_STORAGE_KEY);
    if (!raw) return map;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return map;
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        map.set(normalizeRouteKey(k), Math.round(v));
      }
    }
  } catch {
    // Ignore storage access errors
  }
  return map;
}

function persistSessionScrollMap(map: Map<string, number>): void {
  if (typeof window === 'undefined') return;
  try {
    const entries = Array.from(map.entries()).slice(-MAX_STORED_SCROLL_ROUTES);
    const obj: Record<string, number> = {};
    for (const [k, v] of entries) {
      obj[k] = v;
    }
    window.sessionStorage.setItem(ROUTE_SCROLL_STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore quota or privacy mode errors
  }
}

function readHistoryState(stateObj?: unknown): SanadHistoryState {
  const candidate =
    stateObj !== undefined
      ? stateObj
      : typeof window !== 'undefined'
        ? window.history.state
        : null;
  if (candidate && typeof candidate === 'object') {
    return candidate as SanadHistoryState;
  }
  return {};
}

interface UseAppHashRoutingParams {
  activePage: ActivePage;
  selectedCategory: CategoryId | 'all';
  selectedMerchantId: string | 'all';
  onlyOffers: boolean;
  initialGroupCode: string | null;
  lang: string;
  isEn: boolean;
  isApprovedMerchant: boolean;
  isCourierOrSupervisor: boolean;
  setActivePage: (page: ActivePage) => void;
  setSelectedCategory: (cat: CategoryId | 'all') => void;
  setSelectedMerchantId: (id: string | 'all') => void;
  setOnlyOffers: (v: boolean) => void;
  setCartOpen: (v: boolean) => void;
  setInitialGroupCode: (code: string | null) => void;
  setSanadWaterInitialTab: (tab: SanadWaterTab) => void;
}

export interface UseAppHashRoutingReturn {
  /**
   * Navigates one step back in history if the previous stack entry matches `targetHash`
   * (restoring exact scroll position and avoiding duplicate history entries).
   * Otherwise executes `fallbackNavigate` and restores the last saved scroll position
   * for `targetHash`.
   */
  goBackOrNavigate: (targetHash: string | null, fallbackNavigate: () => void) => void;
}

export function useAppHashRouting({
  activePage,
  selectedCategory,
  selectedMerchantId,
  onlyOffers,
  initialGroupCode,
  lang,
  isEn,
  isApprovedMerchant,
  isCourierOrSupervisor,
  setActivePage,
  setSelectedCategory,
  setSelectedMerchantId,
  setOnlyOffers,
  setCartOpen,
  setInitialGroupCode,
  setSanadWaterInitialTab,
}: UseAppHashRoutingParams): UseAppHashRoutingReturn {
  const routeMountedRef = useRef(false);
  const entrySeqRef = useRef(1);
  const activeEntryKeyRef = useRef<string>('');
  const activeRouteKeyRef = useRef<string>('#/');
  const liveScrollYRef = useRef<number>(0);

  // Per-history-entry and per-route scroll caches
  const entryScrollMapRef = useRef<Map<string, number>>(new Map());
  const routeScrollMapRef = useRef<Map<string, number>>(loadSessionScrollMap());
  const navStackRef = useRef<NavStackEntry[]>([]);

  // Coordination flags between popstate/hashchange, in-app back, and layout effect
  const isPopNavigationRef = useRef(false);
  const pendingRestoreScrollYRef = useRef<number | null>(null);
  const restoreRouteScrollOnNextNavRef = useRef(false);
  const isRestoringScrollRef = useRef(false);
  const cancelRestoreCleanupRef = useRef<(() => void) | null>(null);

  const createEntryKey = useCallback((): string => {
    entrySeqRef.current += 1;
    return `se_${Date.now().toString(36)}_${entrySeqRef.current}`;
  }, []);

  const cancelActiveScrollRestore = useCallback(() => {
    if (cancelRestoreCleanupRef.current) {
      cancelRestoreCleanupRef.current();
      cancelRestoreCleanupRef.current = null;
    }
    isRestoringScrollRef.current = false;
  }, []);

  const saveScrollForRoute = useCallback((entryKey: string, routeKey: string, y: number) => {
    const safeY = Math.max(0, Math.round(y));
    if (entryKey) {
      entryScrollMapRef.current.set(entryKey, safeY);
      if (entryScrollMapRef.current.size > 120) {
        const oldestKey = entryScrollMapRef.current.keys().next().value;
        if (oldestKey) entryScrollMapRef.current.delete(oldestKey);
      }
    }
    const normRoute = normalizeRouteKey(routeKey);
    routeScrollMapRef.current.set(normRoute, safeY);
    persistSessionScrollMap(routeScrollMapRef.current);
  }, []);

  const restoreScrollPosition = useCallback(
    (targetY: number) => {
      if (typeof window === 'undefined') return;
      cancelActiveScrollRestore();

      const safeTarget = Math.max(0, Math.round(targetY));
      isRestoringScrollRef.current = true;
      liveScrollYRef.current = safeTarget;

      // Apply immediately with instant behavior so html smooth scrolling never interferes
      scrollWindowInstant(safeTarget);

      if (safeTarget === 0) {
        let raf1 = 0;
        let raf2 = 0;
        const finish = () => {
          isRestoringScrollRef.current = false;
          liveScrollYRef.current = getCurrentWindowScrollY();
          cancelRestoreCleanupRef.current = null;
        };
        raf1 = window.requestAnimationFrame(() => {
          scrollWindowInstant(0);
          raf2 = window.requestAnimationFrame(() => {
            scrollWindowInstant(0);
            finish();
          });
        });
        cancelRestoreCleanupRef.current = () => {
          window.cancelAnimationFrame(raf1);
          window.cancelAnimationFrame(raf2);
        };
        return;
      }

      // For non-zero targets, re-apply across animation frames and DOM height changes
      // (important for lazy-loaded <Suspense> views and loading images) until stable,
      // while aborting immediately if the user manually scrolls.
      let rafId = 0;
      let stableTimeoutId = 0;
      let maxTimeoutId = 0;
      let resizeObserver: ResizeObserver | null = null;
      let finished = false;
      const startedAt = performance.now();

      const stop = () => {
        if (finished) return;
        finished = true;
        window.cancelAnimationFrame(rafId);
        window.clearTimeout(stableTimeoutId);
        window.clearTimeout(maxTimeoutId);
        if (resizeObserver) {
          resizeObserver.disconnect();
          resizeObserver = null;
        }
        window.removeEventListener('wheel', onUserInteract);
        window.removeEventListener('touchstart', onUserInteract);
        window.removeEventListener('pointerdown', onUserInteract);
        window.removeEventListener('keydown', onUserKey);
        isRestoringScrollRef.current = false;
        liveScrollYRef.current = getCurrentWindowScrollY();
        cancelRestoreCleanupRef.current = null;
      };

      const onUserInteract = () => {
        stop();
      };

      const onUserKey = (ev: KeyboardEvent) => {
        if (
          ev.key === 'ArrowUp' ||
          ev.key === 'ArrowDown' ||
          ev.key === 'PageUp' ||
          ev.key === 'PageDown' ||
          ev.key === 'Space' ||
          ev.key === ' ' ||
          ev.key === 'Home' ||
          ev.key === 'End'
        ) {
          stop();
        }
      };

      const attemptScroll = () => {
        if (finished) return;
        const maxScroll = Math.max(
          0,
          (document.documentElement?.scrollHeight || document.body?.scrollHeight || 0) -
            window.innerHeight
        );
        scrollWindowInstant(safeTarget);
        const currentY = getCurrentWindowScrollY();
        const reached = maxScroll >= safeTarget - 2 && Math.abs(currentY - safeTarget) <= 4;

        if (reached) {
          if (!stableTimeoutId) {
            stableTimeoutId = window.setTimeout(() => {
              if (!finished) {
                scrollWindowInstant(safeTarget);
                stop();
              }
            }, 180);
          }
        } else if (performance.now() - startedAt < 1200) {
          rafId = window.requestAnimationFrame(attemptScroll);
        } else {
          stop();
        }
      };

      window.addEventListener('wheel', onUserInteract, { passive: true });
      window.addEventListener('touchstart', onUserInteract, { passive: true });
      window.addEventListener('pointerdown', onUserInteract, { passive: true });
      window.addEventListener('keydown', onUserKey);

      if (typeof ResizeObserver !== 'undefined' && document.documentElement) {
        resizeObserver = new ResizeObserver(() => {
          if (finished) return;
          const currentY = getCurrentWindowScrollY();
          if (Math.abs(currentY - safeTarget) > 4) {
            scrollWindowInstant(safeTarget);
          }
        });
        resizeObserver.observe(document.documentElement);
      }

      rafId = window.requestAnimationFrame(attemptScroll);
      maxTimeoutId = window.setTimeout(() => {
        if (!finished) {
          scrollWindowInstant(safeTarget);
          stop();
        }
      }, 1250);

      cancelRestoreCleanupRef.current = stop;
    },
    [cancelActiveScrollRestore]
  );

  // Enable manual scroll restoration & continuously track live user scroll Y
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prevScrollRestoration =
      'scrollRestoration' in window.history ? window.history.scrollRestoration : undefined;
    try {
      if ('scrollRestoration' in window.history) {
        window.history.scrollRestoration = 'manual';
      }
    } catch {
      // Ignore browser restrictions
    }

    let persistTimer = 0;
    const onScroll = () => {
      if (isRestoringScrollRef.current) return;
      const y = getCurrentWindowScrollY();
      liveScrollYRef.current = y;
      if (activeEntryKeyRef.current) {
        entryScrollMapRef.current.set(activeEntryKeyRef.current, y);
      }
      if (activeRouteKeyRef.current) {
        routeScrollMapRef.current.set(activeRouteKeyRef.current, y);
      }
      window.clearTimeout(persistTimer);
      persistTimer = window.setTimeout(() => {
        persistSessionScrollMap(routeScrollMapRef.current);
      }, 180);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.clearTimeout(persistTimer);
      cancelActiveScrollRestore();
      try {
        if (prevScrollRestoration && 'scrollRestoration' in window.history) {
          window.history.scrollRestoration = prevScrollRestoration;
        }
      } catch {
        // Ignore
      }
    };
  }, [cancelActiveScrollRestore]);

  // Listen to browser / hardware Back & Forward (popstate + hashchange deduplicated)
  useEffect(() => {
    const handleHistoryEvent = (source: 'popstate' | 'hashchange', popEvent?: PopStateEvent) => {
      const nextRouteKey = normalizeRouteKey(window.location.hash);

      // Deduplicate hashchange firing right after popstate for the exact same route
      if (source === 'hashchange' && nextRouteKey === activeRouteKeyRef.current) {
        return;
      }

      // Persist leaving route's scroll position (so Forward button can also restore it)
      if (activeRouteKeyRef.current && !isRestoringScrollRef.current) {
        saveScrollForRoute(
          activeEntryKeyRef.current,
          activeRouteKeyRef.current,
          liveScrollYRef.current
        );
      }

      const historyState = readHistoryState(popEvent?.state);
      const nextEntryKey = historyState.__sanadEntryKey || createEntryKey();

      // Priority: exact in-memory entry scroll -> history.state scroll -> route scroll cache -> 0
      let targetScrollY = 0;
      if (historyState.__sanadEntryKey && entryScrollMapRef.current.has(historyState.__sanadEntryKey)) {
        targetScrollY = entryScrollMapRef.current.get(historyState.__sanadEntryKey) ?? 0;
      } else if (typeof historyState.__sanadScrollY === 'number' && Number.isFinite(historyState.__sanadScrollY)) {
        targetScrollY = Math.max(0, Math.round(historyState.__sanadScrollY));
      } else if (routeScrollMapRef.current.has(nextRouteKey)) {
        targetScrollY = routeScrollMapRef.current.get(nextRouteKey) ?? 0;
      }

      // Keep internal nav stack synchronized with browser history back/forward
      const stack = navStackRef.current;
      const existingIdx = stack.findIndex((item) => item.entryKey === nextEntryKey);
      if (existingIdx >= 0) {
        navStackRef.current = stack.slice(0, existingIdx + 1);
      } else if (
        stack.length >= 2 &&
        stack[stack.length - 2].routeKey === nextRouteKey
      ) {
        navStackRef.current = stack.slice(0, -1);
      } else {
        navStackRef.current = [
          ...stack.slice(-(MAX_NAV_STACK_ENTRIES - 1)),
          { entryKey: nextEntryKey, routeKey: nextRouteKey },
        ];
      }

      activeEntryKeyRef.current = nextEntryKey;
      activeRouteKeyRef.current = nextRouteKey;
      isPopNavigationRef.current = true;
      pendingRestoreScrollYRef.current = targetScrollY;

      const next = parseHashRoute();
      setActivePage(next.page);
      setSelectedCategory(next.category);
      setSelectedMerchantId(next.merchantId);
      setOnlyOffers(Boolean(next.onlyOffers));
      if (next.openCart) {
        setCartOpen(true);
      }
      if (next.groupCode) {
        setInitialGroupCode(next.groupCode);
      }
      if (next.openWaterDriverPortal) {
        setSanadWaterInitialTab('driver_portal');
      }

      // Fallback in case React bails out because parsed state matched current state
      window.requestAnimationFrame(() => {
        if (isPopNavigationRef.current && pendingRestoreScrollYRef.current !== null) {
          const yToRestore = pendingRestoreScrollYRef.current;
          isPopNavigationRef.current = false;
          pendingRestoreScrollYRef.current = null;
          restoreScrollPosition(yToRestore);
        }
      });
    };

    const onPopState = (ev: PopStateEvent) => handleHistoryEvent('popstate', ev);
    const onHashChange = () => handleHistoryEvent('hashchange');

    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, [
    createEntryKey,
    restoreScrollPosition,
    saveScrollForRoute,
    setActivePage,
    setSelectedCategory,
    setSelectedMerchantId,
    setOnlyOffers,
    setCartOpen,
    setInitialGroupCode,
    setSanadWaterInitialTab,
  ]);

  // Synchronize URL hash, history stack, and scroll positions before browser paints
  useLayoutEffect(() => {
    const { targetHash, title } = resolveRouteHashAndTitle({
      activePage,
      selectedCategory,
      selectedMerchantId,
      onlyOffers,
      initialGroupCode,
      currentHash: window.location.hash,
      isApprovedMerchant,
      isCourierOrSupervisor,
      isEn,
    });

    const targetRouteKey = normalizeRouteKey(targetHash);
    const nextUrl = `${window.location.pathname}${targetHash}`;

    if (!routeMountedRef.current) {
      routeMountedRef.current = true;
      const existingState = readHistoryState();
      const initEntryKey = existingState.__sanadEntryKey || createEntryKey();
      const initScrollY =
        typeof existingState.__sanadScrollY === 'number'
          ? Math.max(0, Math.round(existingState.__sanadScrollY))
          : getCurrentWindowScrollY();

      activeEntryKeyRef.current = initEntryKey;
      activeRouteKeyRef.current = targetRouteKey;
      liveScrollYRef.current = initScrollY;
      navStackRef.current = [{ entryKey: initEntryKey, routeKey: targetRouteKey }];

      try {
        window.history.replaceState(
          {
            ...existingState,
            __sanadEntryKey: initEntryKey,
            __sanadRouteKey: targetRouteKey,
            __sanadScrollY: initScrollY,
          },
          '',
          nextUrl
        );
      } catch {
        // Ignore history restrictions in sandboxed environments
      }
    } else if (isPopNavigationRef.current) {
      // Coming from browser/hardware Back or Forward — restore exact saved scroll position
      const yToRestore =
        pendingRestoreScrollYRef.current ??
        routeScrollMapRef.current.get(targetRouteKey) ??
        0;
      isPopNavigationRef.current = false;
      pendingRestoreScrollYRef.current = null;
      activeRouteKeyRef.current = targetRouteKey;
      restoreScrollPosition(yToRestore);
    } else if (targetRouteKey !== activeRouteKeyRef.current) {
      // Programmatic route change inside the app
      const prevEntryKey = activeEntryKeyRef.current;
      const prevRouteKey = activeRouteKeyRef.current;
      const savedPrevY = liveScrollYRef.current;

      // 1. Save the leaving route's exact scroll position BEFORE pushing the new route
      saveScrollForRoute(prevEntryKey, prevRouteKey, savedPrevY);
      try {
        const existingState = readHistoryState();
        window.history.replaceState(
          {
            ...existingState,
            __sanadEntryKey: prevEntryKey,
            __sanadRouteKey: prevRouteKey,
            __sanadScrollY: savedPrevY,
          },
          '',
          window.location.href
        );
      } catch {
        // Ignore history restrictions
      }

      // 2. Decide destination scroll: restore saved Y if in-app Back fallback, else top (0)
      const shouldRestoreSaved = restoreRouteScrollOnNextNavRef.current;
      restoreRouteScrollOnNextNavRef.current = false;
      const destScrollY = shouldRestoreSaved
        ? (routeScrollMapRef.current.get(targetRouteKey) ?? 0)
        : 0;

      // 3. Push the new route entry cleanly
      const nextEntryKey = createEntryKey();
      activeEntryKeyRef.current = nextEntryKey;
      activeRouteKeyRef.current = targetRouteKey;
      navStackRef.current = [
        ...navStackRef.current.slice(-(MAX_NAV_STACK_ENTRIES - 1)),
        { entryKey: nextEntryKey, routeKey: targetRouteKey },
      ];

      try {
        window.history.pushState(
          {
            __sanadEntryKey: nextEntryKey,
            __sanadRouteKey: targetRouteKey,
            __sanadScrollY: destScrollY,
          },
          '',
          nextUrl
        );
      } catch {
        // Ignore history restrictions
      }

      // 4. Snap to destination scroll position cleanly (cancels any lingering smooth scroll)
      restoreScrollPosition(destScrollY);
    }

    saveLastRoute({
      page: activePage,
      category: selectedCategory,
      merchantId: selectedMerchantId,
    });

    document.title = title;

    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
    let canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.rel = 'canonical';
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.href = canonicalUrl;

    let ogUrlMeta = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (!ogUrlMeta) {
      ogUrlMeta = document.createElement('meta');
      ogUrlMeta.setAttribute('property', 'og:url');
      document.head.appendChild(ogUrlMeta);
    }
    ogUrlMeta.content = canonicalUrl;
  }, [
    activePage,
    selectedCategory,
    selectedMerchantId,
    onlyOffers,
    initialGroupCode,
    lang,
    isEn,
    isApprovedMerchant,
    isCourierOrSupervisor,
    createEntryKey,
    restoreScrollPosition,
    saveScrollForRoute,
  ]);

  const goBackOrNavigate = useCallback(
    (targetHash: string | null, fallbackNavigate: () => void) => {
      const stack = navStackRef.current;
      const normalizedTarget = targetHash ? normalizeRouteKey(targetHash) : null;

      if (stack.length >= 2) {
        const previousEntry = stack[stack.length - 2];
        if (!normalizedTarget || previousEntry.routeKey === normalizedTarget) {
          try {
            window.history.back();
            return;
          } catch {
            // Fall through to state-based restore
          }
        }
      }

      // Previous history entry wasn't the direct target (e.g. deep link or multi-hop jump):
      // navigate via state and restore the saved scroll position for the destination route.
      restoreRouteScrollOnNextNavRef.current = true;
      fallbackNavigate();
    },
    []
  );

  return { goBackOrNavigate };
}

import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  Query,
  DocumentData,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  dedupePublicFetch,
  getCachedPublicData,
  PUBLIC_CACHE_INVALIDATED_EVENT,
  setCachedPublicData,
} from '../utils/firestorePublicCache';
import {
  GROCERY_SUBCATEGORY_SET,
  HeroSlide,
  MerchantRatingSummary,
  Product,
  ProductRatingSummary,
  PublicPartner,
  RestaurantProfile,
  RestaurantPromoSlide,
  STORE_CATEGORIES,
  StoreCategory,
  syncDynamicCategories,
  WEIGHT_BASED_CATEGORIES,
} from '../types';
import { MATROUH_SEEDED_RESTAURANTS } from '../data/matrouhRestaurants';

const PRODUCTS_TTL_MS = 10 * 60 * 1000; // 10 minutes
const DIRECTORY_TTL_MS = 15 * 60 * 1000; // 15 minutes
const REVIEWS_TTL_MS = 15 * 60 * 1000; // 15 minutes

const LIMITS = {
  products: 1500,
  categories: 100,
  heroSlides: 50,
  restaurantPromoSlides: 50,
  restaurants: 200,
  publicPartners: 300,
  productReviews: 600,
  merchantReviews: 400,
} as const;

const REMOVED_CATEGORY_IDS = new Set<string>(['detergents']);

const HIDDEN_TOP_LEVEL_CATEGORY_IDS = new Set<string>([
  ...REMOVED_CATEGORY_IDS,
  ...GROCERY_SUBCATEGORY_SET,
]);

const REMOVED_PRODUCT_IDS = new Set<string>([
  'cf_box_chicken_fire',
  'cf_m_mart_man',
  'prod_fruits_box',
  'prod_veg_daily',
  'prod_beef_cuts',
  'prod_chicken_family',
  'prod_spices_seven_blend',
  'prod_spices_black_pepper',
  'prod_spices_cumin_baladi',
  'prod_spices_turmeric_gold',
  'prod_spices_karkadeh_aswan',
  'prod_spices_herbs_mix',
  'prod_spices_cardamom_cinnamon',
  'prod_spices_nigella_sesame',
  'prod_pantry_olive',
  'prod_grocery_bundle',
  'prod_pharmacy_vitamins',
  'prod_pharmacy_derma',
  'prod_cosmetics_serum',
  'prod_cosmetics_perfume',
  'prod_baby_essentials',
  'prod_baby_lotion',
  'prod_school_pack',
  'prod_office_notebooks',
  'prod_gift_royal',
  'prod_gift_corporate',
  'prod_toy_montessori_blocks',
  'prod_toy_rc_racer',
  'prod_toy_plush_teddy',
  'prod_toy_kitchen_wooden',
  'prod_toy_doctor_kit',
  'prod_toy_train_shapes',
]);

function isVisibleStorefrontProduct(product: Pick<Product, 'id' | 'category'>): boolean {
  if (REMOVED_PRODUCT_IDS.has(product.id)) return false;
  if (REMOVED_CATEGORY_IDS.has(product.category)) return false;
  return true;
}

export interface StorefrontPublicFeedState {
  firestoreProducts: Product[];
  productsLoaded: boolean;
  firestoreCategories: StoreCategory[];
  firestoreCategoryIds: Set<string>;
  allCategories: StoreCategory[];
  activeCategories: StoreCategory[];
  restaurants: RestaurantProfile[];
  publicPartners: PublicPartner[];
  ratingsMap: Record<string, ProductRatingSummary>;
  merchantRatingsMap: Record<string, MerchantRatingSummary>;
  firestoreHeroSlides: HeroSlide[];
  heroSlidesLoaded: boolean;
  firestoreRestaurantPromoSlides: RestaurantPromoSlide[];
  restaurantPromoSlidesLoaded: boolean;
  hiddenMobileProductIds: Set<string>;
}

function subscribeCacheInvalidation(cacheKey: string, onInvalidate: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: Event) => {
    const custom = event as CustomEvent<{ keys?: string[] }>;
    const keys = custom.detail?.keys;
    if (!keys || keys.length === 0 || keys.includes(cacheKey)) {
      onInvalidate();
    }
  };
  window.addEventListener(PUBLIC_CACHE_INVALIDATED_EVENT, handler);
  return () => window.removeEventListener(PUBLIC_CACHE_INVALIDATED_EVENT, handler);
}

/**
 * Loads a public Firestore collection with two-tier caching (in-memory + IndexedDB)
 * and one-shot `getDocs` for shoppers/guests, reducing Firestore read load by 90%+ under
 * high concurrency. Operational staff (`liveRealtime === true`) keep real-time `onSnapshot`.
 */
function runPublicFeedSubscription<T>(params: {
  cacheKey: string;
  collectionName: string;
  firestoreQuery: Query<DocumentData>;
  ttlMs: number;
  liveRealtime: boolean;
  mapDocs: (snap: { docs: Array<{ id: string; data: () => DocumentData }> }) => T;
  onData: (data: T) => void;
  onSettled?: () => void;
}): () => void {
  const {
    cacheKey,
    collectionName,
    firestoreQuery,
    ttlMs,
    liveRealtime,
    mapDocs,
    onData,
    onSettled,
  } = params;

  if (liveRealtime) {
    const unsub = onSnapshot(
      firestoreQuery,
      (snap) => {
        const mapped = mapDocs(snap);
        onData(mapped);
        onSettled?.();
      },
      (err) => {
        onSettled?.();
        handleFirestoreError(err, OperationType.LIST, collectionName);
      }
    );
    return () => unsub();
  }

  let cancelled = false;

  const fetchFresh = async () => {
    try {
      const mapped = await dedupePublicFetch(cacheKey, async () => {
        const snap = await getDocs(firestoreQuery);
        const result = mapDocs(snap);
        void setCachedPublicData(cacheKey, result);
        return result;
      });
      if (!cancelled) {
        onData(mapped);
        onSettled?.();
      }
    } catch (err) {
      if (!cancelled) {
        onSettled?.();
        handleFirestoreError(err, OperationType.LIST, collectionName);
      }
    }
  };

  const loadWithCache = async () => {
    const cached = await getCachedPublicData<T>(cacheKey, ttlMs);
    if (cancelled) return;

    if (cached) {
      onData(cached.data);
      onSettled?.();
      if (cached.isFresh) {
        return;
      }
    }

    await fetchFresh();
  };

  void loadWithCache();

  const unsubInvalidation = subscribeCacheInvalidation(cacheKey, () => {
    if (!cancelled) {
      void fetchFresh();
    }
  });

  return () => {
    cancelled = true;
    unsubInvalidation();
  };
}

export function useStorefrontPublicFeed(
  authReady: boolean,
  canStoreOps: boolean,
  canMobileAccessories = false
): StorefrontPublicFeedState {
  const [firestoreProducts, setFirestoreProducts] = useState<Product[]>([]);
  const [productsLoaded, setProductsLoaded] = useState(false);
  const [firestoreCategories, setFirestoreCategories] = useState<StoreCategory[]>([]);
  const [firestoreRestaurants, setFirestoreRestaurants] = useState<RestaurantProfile[]>([]);
  const [publicPartners, setPublicPartners] = useState<PublicPartner[]>([]);
  const [ratingsMap, setRatingsMap] = useState<Record<string, ProductRatingSummary>>({});
  const [merchantRatingsMap, setMerchantRatingsMap] = useState<
    Record<string, MerchantRatingSummary>
  >({});
  const [firestoreHeroSlides, setFirestoreHeroSlides] = useState<HeroSlide[]>([]);
  const [heroSlidesLoaded, setHeroSlidesLoaded] = useState(false);
  const [firestoreRestaurantPromoSlides, setFirestoreRestaurantPromoSlides] = useState<
    RestaurantPromoSlide[]
  >([]);
  const [restaurantPromoSlidesLoaded, setRestaurantPromoSlidesLoaded] = useState(false);
  const [hiddenMobileProductIdsList, setHiddenMobileProductIdsList] = useState<string[]>([]);

  const liveProductsRealtime = canStoreOps || canMobileAccessories;

  // Active Products Catalog
  useEffect(() => {
    if (!authReady) return;
    const q = query(
      collection(db, 'products'),
      where('active', '==', true),
      limit(LIMITS.products)
    );
    return runPublicFeedSubscription<Product[]>({
      cacheKey: 'products',
      collectionName: 'products',
      firestoreQuery: q,
      ttlMs: PRODUCTS_TTL_MS,
      liveRealtime: liveProductsRealtime,
      mapDocs: (snap) =>
        snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Product, 'id'>),
          }))
          .filter(isVisibleStorefrontProduct),
      onData: (list) => setFirestoreProducts(list.filter(isVisibleStorefrontProduct)),
      onSettled: () => setProductsLoaded(true),
    });
  }, [authReady, liveProductsRealtime]);

  // Hidden / Removed Mobile Accessories Seed Product IDs (so supervisor deletions persist cleanly)
  useEffect(() => {
    if (!authReady) return;
    const settingRef = doc(db, 'storeSettings', 'mobile_accessories_hidden');
    if (liveProductsRealtime) {
      const unsub = onSnapshot(
        settingRef,
        (snap) => {
          const raw = snap.exists() ? (snap.data()?.hiddenProductIds as unknown) : [];
          setHiddenMobileProductIdsList(
            Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : []
          );
        },
        () => {
          setHiddenMobileProductIdsList([]);
        }
      );
      return () => unsub();
    }

    let cancelled = false;
    const cacheKey = 'mobile_accessories_hidden';

    const fetchFresh = async () => {
      try {
        const list = await dedupePublicFetch(cacheKey, async () => {
          const snap = await getDoc(settingRef);
          const raw = snap.exists() ? (snap.data()?.hiddenProductIds as unknown) : [];
          const clean = Array.isArray(raw)
            ? raw.filter((v): v is string => typeof v === 'string')
            : [];
          void setCachedPublicData(cacheKey, clean);
          return clean;
        });
        if (!cancelled) setHiddenMobileProductIdsList(list);
      } catch {
        // Ignore if doc hasn't been created yet
      }
    };

    const load = async () => {
      const cached = await getCachedPublicData<string[]>(cacheKey, PRODUCTS_TTL_MS);
      if (cancelled) return;
      if (cached) {
        setHiddenMobileProductIdsList(cached.data);
        if (cached.isFresh) return;
      }
      await fetchFresh();
    };

    void load();
    const unsubInv = subscribeCacheInvalidation('products', () => {
      if (!cancelled) void fetchFresh();
    });
    return () => {
      cancelled = true;
      unsubInv();
    };
  }, [authReady, liveProductsRealtime]);

  const hiddenMobileProductIds = useMemo(
    () => new Set<string>(hiddenMobileProductIdsList),
    [hiddenMobileProductIdsList]
  );

  // Dynamic Store Categories
  useEffect(() => {
    if (!authReady) return;
    const categoriesQuery = canStoreOps
      ? query(collection(db, 'categories'), limit(LIMITS.categories))
      : query(
          collection(db, 'categories'),
          where('active', '==', true),
          limit(LIMITS.categories)
        );
    return runPublicFeedSubscription<StoreCategory[]>({
      cacheKey: 'categories',
      collectionName: 'categories',
      firestoreQuery: categoriesQuery,
      ttlMs: DIRECTORY_TTL_MS,
      liveRealtime: canStoreOps,
      mapDocs: (snap) =>
        snap.docs
          .filter((d) => !HIDDEN_TOP_LEVEL_CATEGORY_IDS.has(d.id))
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<StoreCategory, 'id'>),
          })),
      onData: (list) =>
        setFirestoreCategories(list.filter((c) => !HIDDEN_TOP_LEVEL_CATEGORY_IDS.has(c.id))),
    });
  }, [authReady, canStoreOps]);

  // External Hero Slides
  useEffect(() => {
    if (!authReady) return;
    const slidesQuery = canStoreOps
      ? query(collection(db, 'heroSlides'), limit(LIMITS.heroSlides))
      : query(
          collection(db, 'heroSlides'),
          where('active', '==', true),
          limit(LIMITS.heroSlides)
        );
    return runPublicFeedSubscription<HeroSlide[]>({
      cacheKey: 'heroSlides',
      collectionName: 'heroSlides',
      firestoreQuery: slidesQuery,
      ttlMs: DIRECTORY_TTL_MS,
      liveRealtime: canStoreOps,
      mapDocs: (snap) =>
        snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<HeroSlide, 'id'>),
          }))
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
      onData: setFirestoreHeroSlides,
      onSettled: () => setHeroSlidesLoaded(true),
    });
  }, [authReady, canStoreOps]);

  // Restaurants & Cafes Promotional Slides
  useEffect(() => {
    if (!authReady) return;
    const restSlidesQuery = canStoreOps
      ? query(collection(db, 'restaurantPromoSlides'), limit(LIMITS.restaurantPromoSlides))
      : query(
          collection(db, 'restaurantPromoSlides'),
          where('active', '==', true),
          limit(LIMITS.restaurantPromoSlides)
        );
    return runPublicFeedSubscription<RestaurantPromoSlide[]>({
      cacheKey: 'restaurantPromoSlides',
      collectionName: 'restaurantPromoSlides',
      firestoreQuery: restSlidesQuery,
      ttlMs: DIRECTORY_TTL_MS,
      liveRealtime: canStoreOps,
      mapDocs: (snap) =>
        snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<RestaurantPromoSlide, 'id'>),
          }))
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
      onData: setFirestoreRestaurantPromoSlides,
      onSettled: () => setRestaurantPromoSlidesLoaded(true),
    });
  }, [authReady, canStoreOps]);

  // Active Restaurants & Cafes Directory
  useEffect(() => {
    if (!authReady) return;
    const q = query(
      collection(db, 'restaurants'),
      where('active', '==', true),
      limit(LIMITS.restaurants)
    );
    return runPublicFeedSubscription<RestaurantProfile[]>({
      cacheKey: 'restaurants',
      collectionName: 'restaurants',
      firestoreQuery: q,
      ttlMs: DIRECTORY_TTL_MS,
      liveRealtime: canStoreOps,
      mapDocs: (snap) =>
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<RestaurantProfile, 'id'>),
        })),
      onData: setFirestoreRestaurants,
    });
  }, [authReady, canStoreOps]);

  // Merge live Firestore restaurants with curated Marsa Matrouh directory (live Firestore overrides matching entries)
  const restaurants = useMemo<RestaurantProfile[]>(() => {
    const byKey = new Map<string, RestaurantProfile>();
    const seenNames = new Set<string>();
    for (const r of firestoreRestaurants) {
      if (!r.active) continue;
      byKey.set(r.merchantId || r.id, r);
      const normName = r.name.trim().toLowerCase();
      if (normName) seenNames.add(normName);
    }
    for (const seeded of MATROUH_SEEDED_RESTAURANTS) {
      const key = seeded.merchantId || seeded.id;
      const normName = seeded.name.trim().toLowerCase();
      if (!byKey.has(key) && !seenNames.has(normName)) {
        byKey.set(key, seeded);
      }
    }
    return Array.from(byKey.values());
  }, [firestoreRestaurants]);

  // Active Public Partners Directory (Zero PII)
  useEffect(() => {
    if (!authReady) return;
    const q = query(
      collection(db, 'publicPartners'),
      where('active', '==', true),
      limit(LIMITS.publicPartners)
    );
    return runPublicFeedSubscription<PublicPartner[]>({
      cacheKey: 'publicPartners',
      collectionName: 'publicPartners',
      firestoreQuery: q,
      ttlMs: DIRECTORY_TTL_MS,
      liveRealtime: canStoreOps,
      mapDocs: (snap) =>
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PublicPartner, 'id'>),
        })),
      onData: setPublicPartners,
    });
  }, [authReady, canStoreOps]);

  const firestoreCategoryIds = useMemo(
    () => new Set(firestoreCategories.map((c) => c.id)),
    [firestoreCategories]
  );

  // Merge Firestore categories with built-in defaults & synchronize dynamic category registry
  const allCategories: StoreCategory[] = useMemo(() => {
    const LEGACY_BUSY_CATEGORY_URLS = new Set<string>([
      '/assets/virginia/category-cover.webp',
      '/assets/virginia/category-icon-clean.webp',
      '/assets/dairy/category-cover.webp',
      '/assets/cold_drinks/category-cover.webp',
      '/assets/hot_drinks/category-cover.webp',
      '/assets/milk/category-cover.webp',
      '/assets/cooking/category-cover.webp',
      '/assets/water/category-cover.webp',
      '/assets/cleaners/category-cover.webp',
      '/assets/tissues/category-cover.webp',
      '/assets/snacks/category-cover.webp',
      '/assets/sauces/category-cover.webp',
      '/src/assets/images/banner_fruits_veg_1795051456329.jpg',
      '/src/assets/images/banner_meat_frozen_1795051455292.jpg',
      '/src/assets/images/cat_spices_attara_1795127795708.jpg',
      '/src/assets/images/banner_groceries_1795051454377.jpg',
      '/src/assets/images/banner_pharmacy_care_1795051455168.jpg',
      '/src/assets/images/banner_cosmetics_beauty_1795051456565.jpg',
      '/src/assets/images/cat_baby_care_1795051455777.jpg',
      '/src/assets/images/cat_kids_toys_1795187339772.jpg',
      '/src/assets/images/cat_restaurants_cafes_1795184669133.jpg',
      '/src/assets/images/cat_school_supplies_1795051456267.jpg',
      '/src/assets/images/banner_gifts_occasions_1795051456327.jpg',
      '/src/assets/images/cat_bakery_1795602294123.jpg',
      '/src/assets/images/cat_oriental_sweets_1795602296662.jpg',
      '/src/assets/images/cat_pet_supplies_1795602296465.jpg',
    ]);

    const defaultWithMeta: StoreCategory[] = STORE_CATEGORIES.map((c, idx) => ({
      ...c,
      sortOrder: idx + 1,
      isWeightBased: WEIGHT_BASED_CATEGORIES.includes(c.id),
      active: true,
    }));
    const defaultById = new Map(defaultWithMeta.map((c) => [c.id, c]));

    const upgradedFirestore = firestoreCategories
      .filter((c) => !HIDDEN_TOP_LEVEL_CATEGORY_IDS.has(c.id))
      .map((c) => {
        const def = defaultById.get(c.id);
        if (def) {
          const needsIcon = !c.imageUrl || LEGACY_BUSY_CATEGORY_URLS.has(c.imageUrl);
          if (c.id === 'groceries') {
            return {
              ...c,
              nameAr: def.nameAr,
              shortDesc: def.shortDesc,
              imageUrl: needsIcon ? def.imageUrl : c.imageUrl,
            };
          }
          if (needsIcon) {
            return { ...c, imageUrl: def.imageUrl };
          }
        }
        return c;
      });

    const unsyncedDefaults = defaultWithMeta.filter((c) => !firestoreCategoryIds.has(c.id));
    const merged: StoreCategory[] =
      upgradedFirestore.length > 0
        ? [...upgradedFirestore, ...unsyncedDefaults]
        : defaultWithMeta;

    const sorted = merged.sort(
      (a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999) || a.nameAr.localeCompare(b.nameAr, 'ar')
    );
    syncDynamicCategories(sorted);
    return sorted;
  }, [firestoreCategories, firestoreCategoryIds]);

  const activeCategories = useMemo(
    () => allCategories.filter((c) => c.active !== false),
    [allCategories]
  );

  // Product Ratings Summary (cached one-shot + instant refresh on new/edited review)
  useEffect(() => {
    if (!authReady) return;
    const q = query(
      collection(db, 'productReviews'),
      where('active', '==', true),
      limit(LIMITS.productReviews)
    );
    return runPublicFeedSubscription<Record<string, ProductRatingSummary>>({
      cacheKey: 'productReviews',
      collectionName: 'productReviews',
      firestoreQuery: q,
      ttlMs: REVIEWS_TTL_MS,
      liveRealtime: false,
      mapDocs: (snap) => {
        const totals: Record<string, { sum: number; count: number }> = {};
        snap.docs.forEach((d) => {
          const data = d.data() as { productId?: string; rating?: number };
          if (!data.productId || typeof data.rating !== 'number') return;
          if (!totals[data.productId]) {
            totals[data.productId] = { sum: 0, count: 0 };
          }
          totals[data.productId].sum += data.rating;
          totals[data.productId].count += 1;
        });

        const next: Record<string, ProductRatingSummary> = {};
        Object.entries(totals).forEach(([productId, { sum, count }]) => {
          next[productId] = {
            average: Math.round((sum / count) * 10) / 10,
            count,
          };
        });
        return next;
      },
      onData: setRatingsMap,
    });
  }, [authReady]);

  // Store, Restaurant & Cafe Ratings Summary (cached one-shot + instant refresh on new/edited review)
  useEffect(() => {
    if (!authReady) return;
    const q = query(
      collection(db, 'merchantReviews'),
      where('active', '==', true),
      limit(LIMITS.merchantReviews)
    );
    return runPublicFeedSubscription<Record<string, MerchantRatingSummary>>({
      cacheKey: 'merchantReviews',
      collectionName: 'merchantReviews',
      firestoreQuery: q,
      ttlMs: REVIEWS_TTL_MS,
      liveRealtime: false,
      mapDocs: (snap) => {
        const totals: Record<
          string,
          { sum: number; serviceSum: number; packagingSum: number; speedSum: number; count: number }
        > = {};
        snap.docs.forEach((d) => {
          const data = d.data() as {
            merchantId?: string;
            rating?: number;
            serviceRating?: number;
            packagingRating?: number;
            speedRating?: number;
          };
          if (!data.merchantId || typeof data.rating !== 'number') return;
          if (!totals[data.merchantId]) {
            totals[data.merchantId] = {
              sum: 0,
              serviceSum: 0,
              packagingSum: 0,
              speedSum: 0,
              count: 0,
            };
          }
          totals[data.merchantId].sum += data.rating;
          totals[data.merchantId].serviceSum +=
            typeof data.serviceRating === 'number' ? data.serviceRating : data.rating;
          totals[data.merchantId].packagingSum +=
            typeof data.packagingRating === 'number' ? data.packagingRating : data.rating;
          totals[data.merchantId].speedSum +=
            typeof data.speedRating === 'number' ? data.speedRating : data.rating;
          totals[data.merchantId].count += 1;
        });

        const next: Record<string, MerchantRatingSummary> = {};
        Object.entries(totals).forEach(([mId, t]) => {
          next[mId] = {
            average: Math.round((t.sum / t.count) * 10) / 10,
            count: t.count,
            serviceAvg: Math.round((t.serviceSum / t.count) * 10) / 10,
            packagingAvg: Math.round((t.packagingSum / t.count) * 10) / 10,
            speedAvg: Math.round((t.speedSum / t.count) * 10) / 10,
          };
        });
        return next;
      },
      onData: setMerchantRatingsMap,
    });
  }, [authReady]);

  return {
    firestoreProducts,
    productsLoaded,
    firestoreCategories,
    firestoreCategoryIds,
    allCategories,
    activeCategories,
    restaurants,
    publicPartners,
    ratingsMap,
    merchantRatingsMap,
    firestoreHeroSlides,
    heroSlidesLoaded,
    firestoreRestaurantPromoSlides,
    restaurantPromoSlidesLoaded,
    hiddenMobileProductIds,
  };
}

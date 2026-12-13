/**
 * Lightweight barrel for branding, promotional defaults, and lazy seed catalog helpers.
 * Heavy Kenzz catalog files are loaded asynchronously via `loadInitialSeedProducts()`
 * instead of being statically bundled into initial startup JS.
 */
export {
  DEFAULT_PROMOTIONS,
  DEFAULT_RESTAURANT_PROMO_SLIDES,
  HERO_BANNERS,
  isLegacyDefaultOnlySlides,
  LEGACY_DEFAULT_HERO_IMAGE_URLS,
  mergeActiveHeroSlides,
  NEW_FEATURED_HERO_SLIDE_IDS,
  SANAD_LOGO_URL,
} from './brandingData';
export type { HeroBanner, SanadServiceSlideAction } from './brandingData';
export { BASE_SEED_PRODUCTS } from './baseSeedProducts';
export type { SeedProductEntry } from './baseSeedProducts';
export { getCachedSeedProducts, loadInitialSeedProducts } from './seedCatalogLoader';

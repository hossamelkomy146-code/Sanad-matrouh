import { useEffect, useState } from 'react';
import { BASE_SEED_PRODUCTS, SeedProductEntry } from '../data/baseSeedProducts';
import { getCachedSeedProducts, loadInitialSeedProducts } from '../data/seedCatalogLoader';

/**
 * Non-blocking hook that immediately returns core seed products (or cached full catalog)
 * and hydrates the extended Kenzz catalog asynchronously in the background.
 */
export function useSeedCatalog(enabled = true): {
  seedProducts: SeedProductEntry[];
  isExtendedCatalogLoaded: boolean;
} {
  const [seedProducts, setSeedProducts] = useState<SeedProductEntry[]>(() =>
    getCachedSeedProducts()
  );
  const [isExtendedCatalogLoaded, setIsExtendedCatalogLoaded] = useState<boolean>(
    () => getCachedSeedProducts().length > BASE_SEED_PRODUCTS.length
  );

  useEffect(() => {
    if (!enabled || isExtendedCatalogLoaded) return;
    let active = true;
    loadInitialSeedProducts()
      .then((allProducts) => {
        if (!active) return;
        setSeedProducts(allProducts);
        setIsExtendedCatalogLoaded(true);
      })
      .catch(() => {
        // Keep BASE_SEED_PRODUCTS fallback cleanly on transient chunk load failure
      });
    return () => {
      active = false;
    };
  }, [enabled, isExtendedCatalogLoaded]);

  return { seedProducts, isExtendedCatalogLoaded };
}

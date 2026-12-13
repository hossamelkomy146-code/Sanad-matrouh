import { Product } from '../types';

export interface SeedProductEntry extends Omit<Product, 'createdAt' | 'updatedAt'> {
  costPrice: number;
}

// Default placeholder demo products removed; all active catalogs come from real imported & merchant collections.
export const BASE_SEED_PRODUCTS: SeedProductEntry[] = [];

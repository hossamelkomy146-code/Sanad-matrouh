import { CartItem, OrderItem, PaymentMethod } from '../types';

// Internal cost formula constants — never exposed to customers in the UI.
export const INTERNAL_DELIVERY_PER_UNIT_EGP = 30;

/** Default visible store delivery shipping fee (30 EGP) added to all store orders regardless of payment method */
export const DEFAULT_STORE_SHIPPING_FEE_EGP = 30;

/** Alias kept for backward compatibility across existing imports */
export const COD_SHIPPING_FEE_EGP = DEFAULT_STORE_SHIPPING_FEE_EGP;

/** Hidden automatic application profit percentage (5%) added to merchant products upon supervisor price confirmation */
export const MERCHANT_APP_PROFIT_PERCENT = 5;

/**
 * Computes the hidden 5% application profit markup applied to a merchant's entered product price
 * as soon as a supervisor confirms the merchant's price list & products.
 */
export function calculateMerchantAppProfit(
  originalPrice: number,
  percent: number = MERCHANT_APP_PROFIT_PERCENT
): {
  originalPrice: number;
  appProfitPercent: number;
  appProfitAmount: number;
  markedUpBasePrice: number;
} {
  const safeOriginal =
    Number.isFinite(originalPrice) && originalPrice > 0
      ? Math.round(originalPrice * 100) / 100
      : 0;
  const safePercent =
    Number.isFinite(percent) && percent >= 0 && percent <= 50 ? percent : MERCHANT_APP_PROFIT_PERCENT;
  const appProfitAmount = Math.round(safeOriginal * (safePercent / 100) * 100) / 100;
  const markedUpBasePrice = Math.round((safeOriginal + appProfitAmount) * 100) / 100;
  return {
    originalPrice: safeOriginal,
    appProfitPercent: safePercent,
    appProfitAmount,
    markedUpBasePrice,
  };
}

const INTERNAL_PAYMENT_MARKUP: Record<PaymentMethod, number> = {
  cod: 0,              // 0% عند الدفع عند الاستلام
  instapay_wallet: 0,  // 0% عند التحويل عبر إنستا باي أو المحافظ الإلكترونية
  visa: 0,             // 0% عند الدفع بالبطاقة البنكية عبر Paymob
  salary: 0.05,        // 5% عند السداد عند القبض (المرتب)
  installment3: 0.10,  // 10% عند السداد على ثلاث شهور
};

/**
 * Computes the direct final price displayed to the customer for a single unit.
 * Formula: (basePrice + 30 EGP delivery) * (1 + paymentRate)
 */
export function calculateFinalUnitPrice(basePrice: number, method: PaymentMethod): number {
  const safeBase = Number.isFinite(basePrice) && basePrice > 0 ? basePrice : 0;
  const rate = INTERNAL_PAYMENT_MARKUP[method] ?? 0;
  return Math.round((safeBase + INTERNAL_DELIVERY_PER_UNIT_EGP) * (1 + rate));
}

/**
 * Computes the direct final price for a weight-based item (e.g., 0.25 kg, 0.5 kg, 1 kg, 2 kg).
 * Formula scales base price proportionally by weight while preserving hidden delivery & payment rules.
 */
export function calculateWeightedUnitPrice(
  basePricePerKg: number,
  method: PaymentMethod,
  weightKg = 1
): number {
  const safeBase = Number.isFinite(basePricePerKg) && basePricePerKg > 0 ? basePricePerKg : 0;
  const safeWeight = Number.isFinite(weightKg) && weightKg > 0 ? weightKg : 1;
  return calculateFinalUnitPrice(safeBase * safeWeight, method);
}

/**
 * Computes the monthly installment amount for 3-month payment plans.
 */
export function calculateMonthlyAmount(finalTotal: number, method: PaymentMethod): number {
  if (method === 'installment3') {
    return Math.ceil(finalTotal / 3);
  }
  return finalTotal;
}

export const CART_REWARD_CONFIG = {
  freeShippingMinEgp: 600,
  freeShippingMinUnits: 3,
  freeShippingSavingEgp: 40,
  extraDiscountMinEgp: 1200,
  extraDiscountMinUnits: 6,
  extraDiscountRate: 0.05,
} as const;

export interface CartRewardStatus {
  subtotal: number;
  totalUnits: number;
  freeShippingUnlocked: boolean;
  extraDiscountUnlocked: boolean;
  remainingForFreeShippingEgp: number;
  remainingForFreeShippingUnits: number;
  remainingForExtraDiscountEgp: number;
  remainingForExtraDiscountUnits: number;
  freeShippingSaving: number;
  extraDiscountSaving: number;
  totalSaving: number;
  /** Overall 0..100 progress across both tiers (0..50 = Tier 1, 50..100 = Tier 2) */
  overallProgressPercent: number;
}

export function calculateCartRewards(subtotal: number, totalUnits: number): CartRewardStatus {
  const safeSubtotal = Math.max(0, Math.round(subtotal));
  const safeUnits = Math.max(0, Math.floor(totalUnits));

  const freeShippingUnlocked =
    safeSubtotal >= CART_REWARD_CONFIG.freeShippingMinEgp ||
    safeUnits >= CART_REWARD_CONFIG.freeShippingMinUnits;

  const extraDiscountUnlocked =
    safeSubtotal >= CART_REWARD_CONFIG.extraDiscountMinEgp ||
    safeUnits >= CART_REWARD_CONFIG.extraDiscountMinUnits;

  const remainingForFreeShippingEgp = Math.max(
    0,
    CART_REWARD_CONFIG.freeShippingMinEgp - safeSubtotal
  );
  const remainingForFreeShippingUnits = Math.max(
    0,
    CART_REWARD_CONFIG.freeShippingMinUnits - safeUnits
  );

  const remainingForExtraDiscountEgp = Math.max(
    0,
    CART_REWARD_CONFIG.extraDiscountMinEgp - safeSubtotal
  );
  const remainingForExtraDiscountUnits = Math.max(
    0,
    CART_REWARD_CONFIG.extraDiscountMinUnits - safeUnits
  );

  // Compute proportional progress across two equal visual halves (0-50% Tier 1, 50-100% Tier 2)
  let overallProgressPercent = 0;
  if (extraDiscountUnlocked) {
    overallProgressPercent = 100;
  } else if (!freeShippingUnlocked) {
    const egpRatio = safeSubtotal / CART_REWARD_CONFIG.freeShippingMinEgp;
    const unitRatio = safeUnits / CART_REWARD_CONFIG.freeShippingMinUnits;
    overallProgressPercent = Math.min(50, Math.round(Math.max(egpRatio, unitRatio) * 50));
  } else {
    const tier2EgpRatio = Math.max(
      0,
      (safeSubtotal - CART_REWARD_CONFIG.freeShippingMinEgp) /
        (CART_REWARD_CONFIG.extraDiscountMinEgp - CART_REWARD_CONFIG.freeShippingMinEgp)
    );
    const tier2UnitRatio = Math.max(
      0,
      (safeUnits - CART_REWARD_CONFIG.freeShippingMinUnits) /
        (CART_REWARD_CONFIG.extraDiscountMinUnits - CART_REWARD_CONFIG.freeShippingMinUnits)
    );
    overallProgressPercent = Math.min(
      100,
      50 + Math.round(Math.max(tier2EgpRatio, tier2UnitRatio) * 50)
    );
  }

  const freeShippingSaving =
    freeShippingUnlocked && safeSubtotal > CART_REWARD_CONFIG.freeShippingSavingEgp
      ? CART_REWARD_CONFIG.freeShippingSavingEgp
      : 0;
  const extraDiscountSaving = extraDiscountUnlocked
    ? Math.round(safeSubtotal * CART_REWARD_CONFIG.extraDiscountRate)
    : 0;
  const totalSaving = Math.min(
    Math.max(0, safeSubtotal - 1),
    freeShippingSaving + extraDiscountSaving
  );

  return {
    subtotal: safeSubtotal,
    totalUnits: safeUnits,
    freeShippingUnlocked,
    extraDiscountUnlocked,
    remainingForFreeShippingEgp,
    remainingForFreeShippingUnits,
    remainingForExtraDiscountEgp,
    remainingForExtraDiscountUnits,
    freeShippingSaving,
    extraDiscountSaving,
    totalSaving,
    overallProgressPercent,
  };
}

/**
 * Computes complete cart/order financial figures for both customer checkout
 * (finalTotal + visible store delivery shipping fee applied across ALL payment methods)
 * and internal owner reporting (shippingTotal, baseTotal, hidden 5% merchantAppProfitTotal).
 */
export function calculateCartFinancials(
  cartItems: CartItem[],
  method: PaymentMethod,
  shippingFeeEgp: number = DEFAULT_STORE_SHIPPING_FEE_EGP
) {
  let totalUnits = 0;
  let baseTotal = 0;
  let subtotal = 0;
  let merchantAppProfitTotal = 0;

  const orderItems: OrderItem[] = cartItems.map(
    ({ product, quantity, weightKg, selectedUnitLabel, selectedSize, selectedAddons }) => {
      const qty = Math.max(1, Math.floor(quantity));
      const safeWeight = weightKg && weightKg > 0 ? weightKg : 1;
      const sizeExtra =
        selectedSize && Number.isFinite(selectedSize.extraPrice) && selectedSize.extraPrice > 0
          ? selectedSize.extraPrice
          : 0;
      const addonsExtra = Array.isArray(selectedAddons)
        ? selectedAddons.reduce(
            (sum, a) => sum + (a && Number.isFinite(a.price) && a.price > 0 ? a.price : 0),
            0
          )
        : 0;
      const extrasBasePrice = Math.round((sizeExtra + addonsExtra) * 100) / 100;
      const effectiveBasePrice = Math.round((product.basePrice * safeWeight + extrasBasePrice) * 100) / 100;
      const unitFinalPrice = calculateFinalUnitPrice(effectiveBasePrice, method);
      const lineFinalTotal = unitFinalPrice * qty;

      totalUnits += qty;
      baseTotal += effectiveBasePrice * qty;
      subtotal += lineFinalTotal;

      const item: OrderItem = {
        productId: product.id,
        name: product.name,
        category: product.category,
        quantity: qty,
        basePrice: effectiveBasePrice,
        unitFinalPrice,
        lineFinalTotal,
        unitLabel: selectedUnitLabel || product.unitLabel,
      };
      if (product.merchantId && product.merchantShopName) {
        item.merchantId = product.merchantId;
        item.merchantShopName = product.merchantShopName;

        // Track hidden 5% app profit on confirmed merchant products (never shown to customers)
        const hasConfirmedProfit =
          product.supervisorPriceConfirmed === true ||
          (typeof product.appProfitPercent === 'number' && product.appProfitPercent > 0);
        if (hasConfirmedProfit) {
          const origPerUnit =
            typeof product.merchantOriginalPrice === 'number' && product.merchantOriginalPrice > 0
              ? product.merchantOriginalPrice
              : Math.round((product.basePrice / 1.05) * 100) / 100;
          const effectiveMerchantOriginal =
            Math.round((origPerUnit * safeWeight + extrasBasePrice) * 100) / 100;
          const profitPct =
            typeof product.appProfitPercent === 'number' && product.appProfitPercent > 0
              ? product.appProfitPercent
              : MERCHANT_APP_PROFIT_PERCENT;
          const rawProfitPerUnit =
            typeof product.appProfitAmount === 'number' && product.appProfitAmount >= 0
              ? product.appProfitAmount
              : Math.max(0, product.basePrice - origPerUnit);
          const appProfitUnitAmount = Math.round(rawProfitPerUnit * safeWeight * 100) / 100;
          const appProfitLineTotal = Math.round(appProfitUnitAmount * qty * 100) / 100;

          item.merchantOriginalPrice = effectiveMerchantOriginal;
          item.appProfitPercent = profitPct;
          item.appProfitUnitAmount = appProfitUnitAmount;
          item.appProfitLineTotal = appProfitLineTotal;
          merchantAppProfitTotal = Math.round((merchantAppProfitTotal + appProfitLineTotal) * 100) / 100;
        } else if (typeof product.merchantOriginalPrice === 'number' && product.merchantOriginalPrice > 0) {
          item.merchantOriginalPrice =
            Math.round((product.merchantOriginalPrice * safeWeight + extrasBasePrice) * 100) / 100;
        }
      }
      if (selectedSize?.label) {
        item.selectedSizeLabel = selectedSize.label;
      }
      if (selectedAddons && selectedAddons.length > 0) {
        item.selectedAddons = selectedAddons.map((a) => a.label);
      }
      if (extrasBasePrice > 0) {
        item.extrasBasePrice = extrasBasePrice;
      }
      return item;
    }
  );

  const reward = calculateCartRewards(subtotal, totalUnits);
  const itemsAfterRewards = cartItems.length > 0 ? Math.max(1, subtotal - reward.totalSaving) : 0;
  const safeDeliveryFee =
    Number.isFinite(shippingFeeEgp) && shippingFeeEgp >= 0 && shippingFeeEgp <= 1000
      ? Math.round(shippingFeeEgp)
      : DEFAULT_STORE_SHIPPING_FEE_EGP;
  const codShippingFee = cartItems.length > 0 ? safeDeliveryFee : 0;
  const finalTotal = cartItems.length > 0 ? itemsAfterRewards + codShippingFee : 0;
  const shippingTotal = totalUnits * INTERNAL_DELIVERY_PER_UNIT_EGP + codShippingFee;
  const monthlyInstallment = calculateMonthlyAmount(finalTotal, method);

  return {
    orderItems,
    totalUnits,
    baseTotal,
    subtotal,
    itemsAfterRewards,
    codShippingFee,
    shippingTotal,
    discountTotal: reward.totalSaving,
    reward,
    merchantAppProfitTotal,
    finalTotal,
    monthlyInstallment,
  };
}

export function formatEGP(amount: number): string {
  const rounded = Math.round(amount);
  const isEn = typeof window !== 'undefined' && window.__sanadLang === 'en';
  if (isEn) {
    return `${rounded.toLocaleString('en-US')} EGP`;
  }
  return `${rounded.toLocaleString('ar-EG')} ج.م`;
}

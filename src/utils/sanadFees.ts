/**
 * Internal fee & net payout calculations for Sanad Gameya & Sanad Cash.
 * Note: Fee percentages are disclosed strictly inside the mandatory Terms & Conditions modal
 * and shown in internal Supervisor/Owner payout summaries.
 */

export const SANAD_CASH_TRANSFER_FEE_PERCENT = 12;

export function getGameyaAdminFeePercent(payoutMonthNumber: number): 8 | 5 | 3 {
  if (payoutMonthNumber <= 3) return 8;
  if (payoutMonthNumber <= 6) return 5;
  return 3;
}

export interface GameyaPayoutBreakdown {
  grossPayout: number;
  adminFeePercent: 8 | 5 | 3;
  adminFeeAmount: number;
  netPayoutAmount: number;
}

export function calculateGameyaPayoutBreakdown(
  shareAmount: 1000 | 2000,
  payoutMonthNumber: number
): GameyaPayoutBreakdown {
  const grossPayout = shareAmount * 10;
  const adminFeePercent = getGameyaAdminFeePercent(payoutMonthNumber);
  const adminFeeAmount = Math.round((grossPayout * adminFeePercent) / 100);
  const netPayoutAmount = grossPayout - adminFeeAmount;

  return {
    grossPayout,
    adminFeePercent,
    adminFeeAmount,
    netPayoutAmount,
  };
}

export interface SanadCashPayoutBreakdown {
  requestedAmount: number;
  feePercent: number;
  feeAmount: number;
  netTransferAmount: number;
}

export function calculateSanadCashPayoutBreakdown(
  requestedAmount: number
): SanadCashPayoutBreakdown {
  const safeAmount = Math.max(0, Math.round(requestedAmount));
  const feePercent = SANAD_CASH_TRANSFER_FEE_PERCENT;
  const feeAmount = Math.round((safeAmount * feePercent) / 100);
  const netTransferAmount = safeAmount - feeAmount;

  return {
    requestedAmount: safeAmount,
    feePercent,
    feeAmount,
    netTransferAmount,
  };
}

export const HOME_CARE_APP_FEE_PERCENT = 5;
export const CLEANING_APP_FEE_PERCENT = 10;
export const APARTMENT_OWNER_FEE_PERCENT = 5;
export const APARTMENT_RENTER_FEE_PERCENT = 5;

export interface HiddenServiceFeeBreakdown {
  providerNetPriceEgp: number;
  appFeePercent: number;
  appFeeAmountEgp: number;
  customerTotalEgp: number;
}

/**
 * Automatic 5% hidden commission for Sanad Home Nursing / Care.
 * Customers see `customerTotalEgp` directly without a separate commission line.
 */
export function calculateHomeCarePricing(nurseNetPriceEgp: number): HiddenServiceFeeBreakdown {
  const safeNet = Math.max(0, Math.round(nurseNetPriceEgp));
  const appFeeAmountEgp = Math.round((safeNet * HOME_CARE_APP_FEE_PERCENT) / 100);
  return {
    providerNetPriceEgp: safeNet,
    appFeePercent: HOME_CARE_APP_FEE_PERCENT,
    appFeeAmountEgp,
    customerTotalEgp: safeNet + appFeeAmountEgp,
  };
}

/**
 * Automatic 10% hidden commission for Sanad Home & Apartment Cleaning.
 * Customers see `customerTotalEgp` directly without a separate commission line.
 */
export function calculateCleaningPricing(providerNetPriceEgp: number): HiddenServiceFeeBreakdown {
  const safeNet = Math.max(0, Math.round(providerNetPriceEgp));
  const appFeeAmountEgp = Math.round((safeNet * CLEANING_APP_FEE_PERCENT) / 100);
  return {
    providerNetPriceEgp: safeNet,
    appFeePercent: CLEANING_APP_FEE_PERCENT,
    appFeeAmountEgp,
    customerTotalEgp: safeNet + appFeeAmountEgp,
  };
}

export interface ApartmentBookingPricingBreakdown {
  baseRentEgp: number;
  ownerFeePercent: 5;
  renterFeePercent: 5;
  ownerFeeEgp: number;
  renterFeeEgp: number;
  totalAppFeeEgp: number;
  renterTotalEgp: number;
  ownerNetPayoutEgp: number;
}

/**
 * Automatic 10% total commission for Sanad Apartments (5% from owner + 5% from renter).
 * Renters automatically see `renterTotalEgp` without a separate commission line.
 */
export function calculateApartmentBookingPricing(
  baseRentEgp: number
): ApartmentBookingPricingBreakdown {
  const safeBase = Math.max(0, Math.round(baseRentEgp));
  const ownerFeeEgp = Math.round((safeBase * APARTMENT_OWNER_FEE_PERCENT) / 100);
  const renterFeeEgp = Math.round((safeBase * APARTMENT_RENTER_FEE_PERCENT) / 100);
  const totalAppFeeEgp = ownerFeeEgp + renterFeeEgp;
  return {
    baseRentEgp: safeBase,
    ownerFeePercent: 5,
    renterFeePercent: 5,
    ownerFeeEgp,
    renterFeeEgp,
    totalAppFeeEgp,
    renterTotalEgp: safeBase + renterFeeEgp,
    ownerNetPayoutEgp: Math.max(0, safeBase - ownerFeeEgp),
  };
}


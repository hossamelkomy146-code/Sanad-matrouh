import { useEffect, useState } from 'react';
import { Product } from '../types';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

// Shared singleton 1-second clock so all offer cards tick in lockstep with a single interval
type Listener = (nowMs: number) => void;
const listeners = new Set<Listener>();
let sharedIntervalId: number | null = null;
let lastTickMs = Date.now();

function startSharedClockIfNeeded() {
  if (sharedIntervalId !== null || typeof window === 'undefined') return;
  lastTickMs = Date.now();
  sharedIntervalId = window.setInterval(() => {
    lastTickMs = Date.now();
    listeners.forEach((fn) => fn(lastTickMs));
  }, 1000);
}

function stopSharedClockIfIdle() {
  if (listeners.size === 0 && sharedIntervalId !== null && typeof window !== 'undefined') {
    window.clearInterval(sharedIntervalId);
    sharedIntervalId = null;
  }
}

export function useSharedOfferClock(enabled = true): number {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!enabled) return;
    const onTick: Listener = (ts) => setNowMs(ts);
    listeners.add(onTick);
    startSharedClockIfNeeded();
    setNowMs(Date.now());
    return () => {
      listeners.delete(onTick);
      stopSharedClockIfIdle();
    };
  }, [enabled]);

  return nowMs;
}

function hashProductId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export interface OfferDeadlineInfo {
  targetMs: number;
  windowMs: number;
  isCustomDeadline: boolean;
}

/**
 * Resolves the expiration timestamp for an offer product:
 * - Uses explicit `product.offerEndsAt` when configured by a Supervisor/Owner.
 * - Otherwise assigns a deterministic, persistent rolling flash-offer cycle per product ID
 *   (between 12h and 72h) so timers stay consistent across refreshes and feel genuinely varied.
 */
export function resolveOfferDeadline(
  product: Pick<Product, 'id' | 'offerEndsAt'>,
  nowMs: number
): OfferDeadlineInfo {
  if (product.offerEndsAt) {
    const parsed = Date.parse(product.offerEndsAt);
    if (Number.isFinite(parsed)) {
      const remaining = Math.max(0, parsed - nowMs);
      const windowMs = Math.max(24 * HOUR_MS, remaining);
      return {
        targetMs: parsed,
        windowMs,
        isCustomDeadline: true,
      };
    }
  }

  const hash = hashProductId(product.id);
  const cycleHoursOptions = [12, 18, 24, 36, 48, 72];
  const cycleHours = cycleHoursOptions[hash % cycleHoursOptions.length];
  const windowMs = cycleHours * HOUR_MS;
  // Per-product stable phase offset so adjacent offer cards expire at distinct realistic times
  const offsetMs = ((hash >>> 4) % (cycleHours * 60)) * 60 * 1000;

  const adjusted = nowMs + offsetMs;
  const elapsedInCycle = ((adjusted % windowMs) + windowMs) % windowMs;
  let remaining = windowMs - elapsedInCycle;

  // Avoid showing 00:00:00 on an active rolling catalog offer
  if (remaining < 5 * 60 * 1000) {
    remaining += windowMs;
  }

  return {
    targetMs: nowMs + remaining,
    windowMs,
    isCustomDeadline: false,
  };
}

/**
 * Resolves the campaign countdown for the homepage "منتجات عليها عروض" header banner.
 */
export function resolveCampaignBannerDeadline(
  offerProducts: Array<Pick<Product, 'id' | 'offerEndsAt'>>,
  nowMs: number
): OfferDeadlineInfo {
  let nearestCustom: number | null = null;
  for (const p of offerProducts) {
    if (!p.offerEndsAt) continue;
    const parsed = Date.parse(p.offerEndsAt);
    if (Number.isFinite(parsed) && parsed > nowMs) {
      if (nearestCustom === null || parsed < nearestCustom) {
        nearestCustom = parsed;
      }
    }
  }

  if (nearestCustom !== null) {
    return {
      targetMs: nearestCustom,
      windowMs: Math.max(DAY_MS, nearestCustom - nowMs),
      isCustomDeadline: true,
    };
  }

  // Default daily campaign ends at next local midnight (24h rolling window)
  const endOfToday = new Date(nowMs);
  endOfToday.setHours(23, 59, 59, 999);
  let targetMs = endOfToday.getTime();
  if (targetMs - nowMs < 5 * 60 * 1000) {
    targetMs += DAY_MS;
  }

  return {
    targetMs,
    windowMs: DAY_MS,
    isCustomDeadline: false,
  };
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalRemainingMs: number;
  isExpired: boolean;
  isUrgent: boolean;
  progress: number;
}

export function computeCountdownParts(
  targetMs: number,
  nowMs: number,
  windowMs: number
): CountdownParts {
  const diff = Math.max(0, targetMs - nowMs);
  const isExpired = diff <= 0;

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const isUrgent = !isExpired && diff < 6 * HOUR_MS;
  const safeWindow = Math.max(1, windowMs);
  const progress = Math.max(0.04, Math.min(1, diff / safeWindow));

  return {
    days,
    hours,
    minutes,
    seconds,
    totalRemainingMs: diff,
    isExpired,
    isUrgent,
    progress,
  };
}

export function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

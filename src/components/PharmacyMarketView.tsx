import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  Heart,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { PaymentMethod, Product, ProductRatingSummary } from '../types';
import {
  calculateMonthlyAmount,
  calculateWeightedUnitPrice,
  formatEGP,
} from '../utils/pricing';
import {
  PHARMACY_DEVICES_SUB_LABEL,
  PHARMACY_GROUPS,
  PHARMACY_SUB_TO_GROUP,
  PharmacyGroupId,
} from '../data/pharmacyMedicinesProducts';

interface PharmacyMarketViewProps {
  products: Product[];
  paymentMethod: PaymentMethod;
  wishlistIdSet: Set<string>;
  ratingsMap: Record<string, ProductRatingSummary>;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, selectedWeightKg?: number) => void;
  onToggleWishlist: (product: Product) => void;
  onBackHome: () => void;
  initialGroup?: 'all' | PharmacyGroupId;
}

type SortOption = 'featured' | 'price_asc' | 'price_desc' | 'name';

const PAGE_BATCH_SIZE = 40;

/**
 * Original custom-crafted vector medical icons for Pharmacy outer category & subcategory tiles.
 * Intentionally designed for Sanad Pharmacy so no external app icons are reused.
 */
const PharmacyVectorIcon: React.FC<{ iconKey: string; className?: string }> = ({
  iconKey,
  className = 'w-6 h-6',
}) => {
  switch (iconKey) {
    case 'pill':
    case 'tablets':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="13" width="22" height="10" rx="5" transform="rotate(-35 16 16)" stroke="currentColor" strokeWidth="2.2" />
          <path d="M12.5 11.5L19.5 20.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="22.5" cy="23" r="3" fill="currentColor" opacity="0.22" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case 'ointment':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M8 22L20 10L24 14L12 26H8V22Z" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M19 9L22 6L26 10L23 13" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M13 17L17 21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M6 26H14" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'syringe':
    case 'joint_inj':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M21 5L27 11M24 8L21 11" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M18 8L24 14L14 24L8 18L18 8Z" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M11 21L6 26M14 14L16 16M11.5 16.5L13.5 18.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'moon':
    case 'moon_leaf':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M23.5 19.8A9 9 0 0 1 12.2 8.5a9.2 9.2 0 1 0 11.3 11.3Z"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M20 7.5L21 9.5L23 10.5L21 11.5L20 13.5L19 11.5L17 10.5L19 9.5L20 7.5Z" fill="currentColor" />
        </svg>
      );
    case 'wind':
    case 'inhaler':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M14 6H21V18L25 22V26H15L11 21V12L14 12V6Z" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M14 10H21" stroke="currentColor" strokeWidth="2" />
          <path d="M6 21H8.5M5 24.5H9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'lungs':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M16 6V16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M16 12C13 12 8 14 7 21C6.6 24 8.5 26 11 25.5C13.5 25 14.5 22 14.5 18.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M16 12C19 12 24 14 25 21C25.4 24 23.5 26 21 25.5C18.5 25 17.5 22 17.5 18.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'bone':
    case 'bone_care':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M11.5 9.5a2.8 2.8 0 1 1 3.8-3.8 2.8 2.8 0 1 1 3.2 4.4l-6.4 6.4a2.8 2.8 0 1 1-3.8 3.8 2.8 2.8 0 1 1-3.2-4.4l6.4-6.4Z"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
            transform="translate(4 4)"
          />
        </svg>
      );
    case 'droplet':
    case 'ear_drop':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M16 5.5C16 5.5 8.5 14 8.5 19.5A7.5 7.5 0 0 0 23.5 19.5C23.5 14 16 5.5 16 5.5Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M13 20.5A3.2 3.2 0 0 0 16 23.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'brain':
    case 'memory':
    case 'mind_care':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M15.5 7.5C12.5 6.5 9.5 8.2 9.5 11.2C7.3 12 6.5 14.8 8 17C7 19.2 8.2 22.5 11 23C12.2 24.8 14.8 24.8 15.5 23.5V7.5Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M16.5 7.5C19.5 6.5 22.5 8.2 22.5 11.2C24.7 12 25.5 14.8 24 17C25 19.2 23.8 22.5 21 23C19.8 24.8 17.2 24.8 16.5 23.5V7.5Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'urology':
    case 'kidney':
    case 'prostate':
    case 'stones':
    case 'bladder':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M12.5 9C8.8 9 6.5 12 6.5 16C6.5 20.2 8.8 23 12 23C14 23 14.8 21.3 14.5 19.5C14.2 18 13.2 17.5 13.2 16C13.2 14.5 14.5 14 14.8 12.2C15 10.4 14.2 9 12.5 9Z"
            stroke="currentColor"
            strokeWidth="2.1"
          />
          <path
            d="M19.5 9C23.2 9 25.5 12 25.5 16C25.5 20.2 23.2 23 20 23C18 23 17.2 21.3 17.5 19.5C17.8 18 18.8 17.5 18.8 16C18.8 14.5 17.5 14 17.2 12.2C17 10.4 17.8 9 19.5 9Z"
            stroke="currentColor"
            strokeWidth="2.1"
          />
          <path d="M14.5 16H17.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'cardio_heart':
    case 'cardio_angina':
    case 'heart_strength':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M16 26.2C16 26.2 6.5 20 6.5 12.6C6.5 9.1 9.2 6.5 12.4 6.5C14.3 6.5 15.5 7.5 16 8.6C16.5 7.5 17.7 6.5 19.6 6.5C22.8 6.5 25.5 9.1 25.5 12.6C25.5 20 16 26.2 16 26.2Z"
            fill="currentColor"
            opacity="0.14"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M10.5 15.5H13.2L14.8 12.2L17.2 18.6L18.8 15.5H21.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'cardio_ecg':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="4.5" y="7" width="23" height="18" rx="3.5" stroke="currentColor" strokeWidth="2.1" />
          <path d="M7.5 16H11.5L13.8 11L16.5 21L19 14.2L20.8 16H24.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'blood_drop_shield':
    case 'blood_cells':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M16 5.2C16 5.2 8.8 13.6 8.8 19.2A7.2 7.2 0 0 0 23.2 19.2C23.2 13.6 16 5.2 16 5.2Z"
            fill="currentColor"
            opacity="0.15"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M16 15.2V22M12.6 18.6H19.4" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'circulation_flow':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M23.5 12.5A8.5 8.5 0 0 0 9 10.5M8.5 19.5A8.5 8.5 0 0 0 23 21.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M21 8.5L24.2 12.5L20 14" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M11 23.5L7.8 19.5L12 18" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="16" cy="16" r="2.6" fill="currentColor" opacity="0.25" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case 'diuretic_drop':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M12.5 7C12.5 7 7.5 13 7.5 17A5 5 0 0 0 17.5 17C17.5 13 12.5 7 12.5 7Z" fill="currentColor" opacity="0.16" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M22.5 13.5C22.5 13.5 19 17.8 19 20.6A3.5 3.5 0 0 0 26 20.6C26 17.8 22.5 13.5 22.5 13.5Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case 'cholesterol_gauge':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M6.5 21.5A10.5 10.5 0 1 1 25.5 21.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M16 19L21.5 13" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="16" cy="19.5" r="2.5" fill="currentColor" />
          <path d="M9.5 24.5H22.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'bp_up_arrow':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="10" fill="currentColor" opacity="0.12" stroke="currentColor" strokeWidth="2.1" />
          <path d="M16 21.5V10.5M11.5 14.8L16 10.2L20.5 14.8" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'antibiotic_capsule':
    case 'bacteria_shield':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M16 4.5L25 8V15C25 20.8 21.1 25.3 16 27.2C10.9 25.3 7 20.8 7 15V8L16 4.5Z" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <rect x="11.5" y="13" width="9" height="4.8" rx="2.4" transform="rotate(-35 16 15.4)" fill="currentColor" opacity="0.18" stroke="currentColor" strokeWidth="1.9" />
          <path d="M14.5 13.5L17.5 17.3" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'antifungal_rx':
    case 'amoeba_rx':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="8.5" stroke="currentColor" strokeWidth="2.1" />
          <circle cx="13.2" cy="14" r="2.2" fill="currentColor" opacity="0.22" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="19" cy="18.2" r="1.8" fill="currentColor" opacity="0.22" stroke="currentColor" strokeWidth="1.6" />
          <path d="M10 22L22 10" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'antiviral_shield':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="6" fill="currentColor" opacity="0.15" stroke="currentColor" strokeWidth="2.1" />
          <path d="M16 5.5V10M16 22V26.5M5.5 16H10M22 16H26.5M8.6 8.6L11.8 11.8M20.2 20.2L23.4 23.4M23.4 8.6L20.2 11.8M11.8 20.2L8.6 23.4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="16" cy="16" r="2" fill="currentColor" />
        </svg>
      );
    case 'oral_sparkle':
    case 'oral_relief':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M11 8.5C8.5 8.5 7 10.6 7.4 13.6L8.6 22.8C8.9 25 11.5 25.4 12.6 23.5L14.5 20.2C15.1 19.1 16.9 19.1 17.5 20.2L19.4 23.5C20.5 25.4 23.1 25 23.4 22.8L24.6 13.6C25 10.6 23.5 8.5 21 8.5C19.2 8.5 17.8 9.4 16 9.4C14.2 9.4 12.8 8.5 11 8.5Z" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M24 5L24.8 6.8L26.6 7.6L24.8 8.4L24 10.2L23.2 8.4L21.4 7.6L23.2 6.8L24 5Z" fill="currentColor" />
        </svg>
      );
    case 'oral_drop':
    case 'oral_spray':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="9" y="13" width="11" height="14" rx="2.8" stroke="currentColor" strokeWidth="2.1" />
          <path d="M12 13V9.5H17V13M14.5 9.5V7H19.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M22.5 7H25.5M23 10.2L26 11.5M23 4L25.5 2.8" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M14.5 17.5V22.5M12 20H17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'mouthwash_bottle':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M12.5 5.5H19.5V9.5L22.5 12.8V24.5C22.5 25.8 21.5 26.8 20.2 26.8H11.8C10.5 26.8 9.5 25.8 9.5 24.5V12.8L12.5 9.5V5.5Z" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M12.5 9.5H19.5" stroke="currentColor" strokeWidth="2" />
          <path d="M10 17.5C12.2 16.3 14.3 18.7 16.5 17.5C18.5 16.4 20.5 17.8 22 17.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="14" cy="21.5" r="1.2" fill="currentColor" />
          <circle cx="18" cy="22.8" r="1" fill="currentColor" />
        </svg>
      );
    case 'woman_care':
    case 'woman_heart':
    case 'woman_remedy':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="12.5" r="6.5" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" />
          <path d="M16 19V27.5M12 23.5H20" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M16 10C15 8.8 13 9.2 13 11C13 12.8 16 14.8 16 14.8C16 14.8 19 12.8 19 11C19 9.2 17 8.8 16 10Z" fill="currentColor" />
        </svg>
      );
    case 'intimate_wash':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M13 6H19V9.5L22 13V24.5C22 25.9 20.9 27 19.5 27H12.5C11.1 27 10 25.9 10 24.5V13L13 9.5V6Z" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M16 15.5C16 15.5 12.8 19.2 12.8 21.3A3.2 3.2 0 0 0 19.2 21.3C19.2 19.2 16 15.5 16 15.5Z" fill="currentColor" opacity="0.2" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
    case 'eye_care':
    case 'eye_antibiotic':
    case 'eye_allergy_shield':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M4.5 16C7.2 11.2 11.3 8.8 16 8.8C20.7 8.8 24.8 11.2 27.5 16C24.8 20.8 20.7 23.2 16 23.2C11.3 23.2 7.2 20.8 4.5 16Z" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <circle cx="16" cy="16" r="4.2" fill="currentColor" opacity="0.18" stroke="currentColor" strokeWidth="2.1" />
          <circle cx="16" cy="16" r="1.6" fill="currentColor" />
        </svg>
      );
    case 'eye_tear':
    case 'eye_pressure':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M5 13.5C7.6 9.4 11.5 7.5 16 7.5C20.5 7.5 24.4 9.4 27 13.5C24.4 17.6 20.5 19.5 16 19.5C11.5 19.5 7.6 17.6 5 13.5Z" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <circle cx="16" cy="13.5" r="3" stroke="currentColor" strokeWidth="2" />
          <path d="M23.5 20.5C23.5 20.5 20.5 24 20.5 26A3 3 0 0 0 26.5 26C26.5 24 23.5 20.5 23.5 20.5Z" fill="currentColor" opacity="0.22" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
        </svg>
      );
    case 'shield':
    case 'vaccine_resp':
    case 'vaccine_shield':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M16 5L25 8.5V15.5C25 21 21.2 25.2 16 27C10.8 25.2 7 21 7 15.5V8.5L16 5Z"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M16 11.5V20.5M11.5 16H20.5" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
        </svg>
      );
    case 'derm_skin':
    case 'derm_acne':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M16 5.5C11 5.5 7.5 9.5 7.5 15.2C7.5 21.4 11.4 26.5 16 26.5C20.6 26.5 24.5 21.4 24.5 15.2C24.5 9.5 21 5.5 16 5.5Z"
            fill="currentColor"
            opacity="0.12"
            stroke="currentColor"
            strokeWidth="2.1"
          />
          <path d="M12.5 18.8C13.6 20 14.8 20.5 16 20.5C17.2 20.5 18.4 20 19.5 18.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M23 7L23.8 8.8L25.6 9.6L23.8 10.4L23 12.2L22.2 10.4L20.4 9.6L22.2 8.8L23 7Z" fill="currentColor" />
          <circle cx="12.5" cy="14" r="1.2" fill="currentColor" />
          <circle cx="19.5" cy="14" r="1.2" fill="currentColor" />
        </svg>
      );
    case 'derm_topical_pain':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="12" width="20" height="8" rx="4" transform="rotate(-40 16 16)" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" />
          <circle cx="16" cy="16" r="1.3" fill="currentColor" />
          <circle cx="13.8" cy="13.8" r="1" fill="currentColor" />
          <circle cx="18.2" cy="18.2" r="1" fill="currentColor" />
          <path d="M22.5 8.5L25.5 6.5M24 12H27" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'derm_hair':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M10 25C10 18.5 13 13 13 7.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M16 25.5C16 18 19.5 12.5 19.5 6.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M22 25C22 19.5 24.5 15 24.5 10" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M6.5 25.5H25.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <circle cx="13" cy="25.5" r="2" fill="currentColor" opacity="0.25" />
        </svg>
      );
    case 'derm_scar':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="5.5" y="11" width="21" height="10" rx="5" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" />
          <path d="M12 11.5V20.5M20 11.5V20.5" stroke="currentColor" strokeWidth="1.9" />
          <path d="M14.5 16H17.5M16 14.5V17.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'derm_inflam':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M6 20C9 17.5 12.5 17.5 16 19.5C19.5 21.5 23 21.5 26 19" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M6 24.5C9 22 12.5 22 16 24C19.5 26 23 26 26 23.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M16 6.5L22.5 9V13.5C22.5 16.8 19.6 19.2 16 20.5C12.4 19.2 9.5 16.8 9.5 13.5V9L16 6.5Z" fill="currentColor" opacity="0.16" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M16 10.5V15.5M13.5 13H18.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'derm_moisturizer':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M16 5.5C16 5.5 8.5 14 8.5 19.5A7.5 7.5 0 0 0 23.5 19.5C23.5 14 16 5.5 16 5.5Z" fill="currentColor" opacity="0.15" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M12.5 19.8C13.2 22 15.2 23.4 17.4 23" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M23.5 7L24.2 8.6L25.8 9.3L24.2 10L23.5 11.6L22.8 10L21.2 9.3L22.8 8.6L23.5 7Z" fill="currentColor" />
        </svg>
      );
    case 'derm_burn':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M16.5 5.5C16.5 5.5 23 11 23 17.8A7 7 0 1 1 9 17.8C9 14.2 11.3 11.2 13 9.5C12.8 12 14.5 13.2 15.2 12.2C16.2 10.8 15.8 7.5 16.5 5.5Z" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M16 16.5V22.5M13 19.5H19" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'no_smoking':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="10.5" fill="currentColor" opacity="0.12" stroke="currentColor" strokeWidth="2.1" />
          <rect x="9.5" y="14.5" width="13" height="3.2" rx="1" stroke="currentColor" strokeWidth="1.8" />
          <path d="M19 14.5V17.7" stroke="currentColor" strokeWidth="1.8" />
          <path d="M8.5 8.5L23.5 23.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'diabetes_drop':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="7" y="6" width="14" height="20" rx="3" stroke="currentColor" strokeWidth="2.1" />
          <rect x="10" y="9.5" width="8" height="6" rx="1.5" fill="currentColor" opacity="0.18" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="14" cy="20.5" r="2" stroke="currentColor" strokeWidth="1.8" />
          <path d="M25 14C25 14 21.8 18 21.8 20.3A3.2 3.2 0 0 0 28.2 20.3C28.2 18 25 14 25 14Z" fill="currentColor" opacity="0.22" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
        </svg>
      );
    case 'diabetes_pills':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="12.5" cy="13" r="6" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" />
          <path d="M8.5 13H16.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <rect x="16" y="16.5" width="10.5" height="6" rx="3" transform="rotate(-30 21.2 19.5)" stroke="currentColor" strokeWidth="2.1" />
          <path d="M19.8 17L22.6 22" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'insulin_pen':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M20.5 6.5L25.5 11.5L13.5 23.5L8.5 18.5L20.5 6.5Z" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M22.5 4.5L27.5 9.5M10.5 21.5L6 26" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M16.5 10.5L19 13M13.5 13.5L16 16" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'allergy_shield':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M16 4.8L25 8.2V15C25 20.6 21.2 25 16 26.8C10.8 25 7 20.6 7 15V8.2L16 4.8Z" fill="currentColor" opacity="0.12" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M16 10.5V20.5M11.5 13L20.5 18M20.5 13L11.5 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'allergy_awake':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="5.5" fill="currentColor" opacity="0.16" stroke="currentColor" strokeWidth="2.1" />
          <path d="M16 5.5V8M16 24V26.5M5.5 16H8M24 16H26.5M8.6 8.6L10.4 10.4M21.6 21.6L23.4 23.4M23.4 8.6L21.6 10.4M10.4 21.6L8.6 23.4" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'allergy_drowsy':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M21.8 19.6A8.5 8.5 0 0 1 11.4 9.2a8.7 8.7 0 1 0 10.4 10.4Z" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M19 8H24L19 13.5H24" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'digestive_stomach':
    case 'antacid_relief':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M14 6.5V10.5C14 12.2 12.6 13.2 11 13.8C8.2 14.8 7 17.5 7.5 20.5C8.1 23.8 11.2 26 14.8 25.5C17.5 25.1 19 23.4 20.8 22.8C23.4 22 25 19.6 25 16.5C25 12.5 21.8 9.8 18.2 10.5C16.8 10.8 16.2 9.8 16.2 8.5V6.5" fill="currentColor" opacity="0.13" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12.5 19.5C13.8 18.2 15.8 18.2 17.2 19.5C18.5 20.8 20.2 20.5 21.2 19.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'anti_diarrhea':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="9.5" fill="currentColor" opacity="0.12" stroke="currentColor" strokeWidth="2.1" />
          <path d="M12 16.2L15 19.2L20.8 13" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'anti_nausea':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M7.5 14C9.5 11.5 12 11.5 14 14C16 16.5 18.5 16.5 20.5 14C22 12.2 23.5 12 24.8 13.2" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M7.5 20.5C9.5 18 12 18 14 20.5C16 23 18.5 23 20.5 20.5C22 18.7 23.5 18.5 24.8 19.7" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <circle cx="16" cy="8.5" r="2.2" fill="currentColor" opacity="0.25" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case 'anti_spasm':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="6.5" y="7.5" width="19" height="17" rx="4.5" fill="currentColor" opacity="0.12" stroke="currentColor" strokeWidth="2.1" />
          <path d="M10.5 16H13.5L15.2 12L17.4 20L19 16H21.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'laxative_flow':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M11 7.5C11 7.5 19.5 7.5 19.5 12C19.5 16.5 11.5 15.5 11.5 20C11.5 23.5 17 24.5 20.5 24.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M17.5 21.5L21 24.5L17.5 27" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="11" cy="7.5" r="2" fill="currentColor" />
        </svg>
      );
    case 'liver_care':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M7 16.5C7 11.5 11.2 8.5 17.5 8.5C22.2 8.5 25.5 10.8 25.5 14C25.5 17.4 21.8 18.8 18.5 19.2C15.5 19.6 13.8 22.8 10.6 22.8C8.2 22.8 7 20.2 7 16.5Z" fill="currentColor" opacity="0.15" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M15.5 13.5V17.5M13.5 15.5H17.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'pain_relief':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M13 6.5A2.5 2.5 0 0 1 15.5 9V17.8A4.2 4.2 0 1 1 10.5 17.8V9A2.5 2.5 0 0 1 13 6.5Z" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <circle cx="13" cy="21" r="1.8" fill="currentColor" />
          <path d="M21 10.5V17.5M17.5 14H24.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'gout_joint':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="5" fill="currentColor" opacity="0.18" stroke="currentColor" strokeWidth="2.1" />
          <path d="M11.5 7.5L13.5 11.5M20.5 7.5L18.5 11.5M11.5 24.5L13.5 20.5M20.5 24.5L18.5 20.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M7.5 16H9.5M22.5 16H24.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'analgesic_pill':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="15" cy="17" r="8.5" fill="currentColor" opacity="0.13" stroke="currentColor" strokeWidth="2.1" />
          <path d="M10.5 12.5L19.5 21.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M23.5 6.5L24.5 9L27 10L24.5 11L23.5 13.5L22.5 11L20 10L22.5 9L23.5 6.5Z" fill="currentColor" />
        </svg>
      );
    case 'cooling_pad':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="8" width="20" height="16" rx="4" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" />
          <path d="M16 11.5V20.5M11.5 16H20.5M12.8 12.8L19.2 19.2M19.2 12.8L12.8 19.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'migraine_calm':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M10 24.5V21C8.2 19.2 7.5 16.5 8.2 13.8C9 10.2 12.2 7.5 16 7.5C20.5 7.5 24 11 24 15.5C24 18.2 22.8 20.5 21 22V24.5" fill="currentColor" opacity="0.12" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12.5 15.5C13.8 13.8 15.2 13.8 16 15.5C16.8 17.2 18.2 17.2 19.5 15.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'muscle_relax':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M6.5 16C9.5 10.5 22.5 10.5 25.5 16C22.5 21.5 9.5 21.5 6.5 16Z" fill="currentColor" opacity="0.15" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M10.5 16H21.5M13.5 13.5C15.2 14.5 16.8 14.5 18.5 13.5M13.5 18.5C15.2 17.5 16.8 17.5 18.5 18.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'anti_swelling':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M16 5.5L24.5 9V15.5C24.5 20.8 20.8 25 16 26.8C11.2 25 7.5 20.8 7.5 15.5V9L16 5.5Z" fill="currentColor" opacity="0.13" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <circle cx="16" cy="15.5" r="3.8" stroke="currentColor" strokeWidth="2" />
          <circle cx="16" cy="15.5" r="1.4" fill="currentColor" />
        </svg>
      );
    case 'cold_flu_shield':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M16 5.5V26.5M6.8 10.8L25.2 21.2M25.2 10.8L6.8 21.2" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M13.5 7.5L16 10L18.5 7.5M13.5 24.5L16 22L18.5 24.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="16" cy="16" r="3" fill="currentColor" opacity="0.22" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case 'cough_syrup':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M12.5 6.5H19.5V10L22.5 13.5V24A2 2 0 0 1 20.5 26H11.5A2 2 0 0 1 9.5 24V13.5L12.5 10V6.5Z" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M12.5 17.5H19.5M16 14.5V20.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'nasal_decongest':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M14 7H18L19.5 12H12.5L14 7Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <rect x="10.5" y="12" width="11" height="14" rx="2.5" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" />
          <path d="M8 7.5C6.5 8.5 6 10 6 11M24 7.5C25.5 8.5 26 10 26 11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M14 19H18M16 17V21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'nasal_wash':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M16 6C16 6 10 13 10 17.5A6 6 0 0 0 22 17.5C22 13 16 6 16 6Z" fill="currentColor" opacity="0.16" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M7.5 10.5L9.5 11.5M24.5 10.5L22.5 11.5M13.5 18.5C14.5 20 17.5 20 18.5 18.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'sinus_relief':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M7 13C10 10 13 10 16 13C19 16 22 16 25 13" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M7 19.5C10 16.5 13 16.5 16 19.5C19 22.5 22 22.5 25 19.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="11.5" cy="9" r="1.8" fill="currentColor" opacity="0.45" />
          <circle cx="20.5" cy="9" r="1.8" fill="currentColor" opacity="0.45" />
        </svg>
      );
    case 'throat_soothe':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <ellipse cx="16" cy="16" rx="10" ry="7" fill="currentColor" opacity="0.15" stroke="currentColor" strokeWidth="2.1" />
          <ellipse cx="16" cy="16" rx="5.2" ry="3.2" stroke="currentColor" strokeWidth="1.9" />
          <path d="M16 6V8M16 24V26" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'mother_baby_care':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M16 26.5C16 26.5 6.5 20.4 6.5 12.8C6.5 9.4 9.1 6.8 12.3 6.8C14.1 6.8 15.4 7.7 16 8.9C16.6 7.7 17.9 6.8 19.7 6.8C22.9 6.8 25.5 9.4 25.5 12.8C25.5 20.4 16 26.5 16 26.5Z"
            fill="currentColor"
            opacity="0.13"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <circle cx="13.2" cy="13.5" r="2.2" stroke="currentColor" strokeWidth="1.9" />
          <circle cx="19.3" cy="15.2" r="1.7" fill="currentColor" opacity="0.25" stroke="currentColor" strokeWidth="1.8" />
          <path d="M10.8 19.2C11.4 17.4 14.8 17.4 15.6 19.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'baby_bottle_milk':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M14.2 5.2C14.2 4.3 14.9 3.6 16 3.6C17.1 3.6 17.8 4.3 17.8 5.2L18.5 8.5H13.5L14.2 5.2Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <rect x="11.5" y="8.5" width="9" height="3.2" rx="1.4" stroke="currentColor" strokeWidth="2" />
          <rect x="10.5" y="11.7" width="11" height="15.3" rx="3" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" />
          <path d="M10.8 16H14.5M10.8 19.5H13.5M10.8 23H14.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'baby_diaper':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M6.5 9.5H25.5V15.5C25.5 21 21.5 25 16 25C10.5 25 6.5 21 6.5 15.5V9.5Z"
            fill="currentColor"
            opacity="0.14"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M6.5 13.5H10.5M21.5 13.5H25.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M11 23.2C11.5 19.2 13.5 17 16 17C18.5 17 20.5 19.2 21 23.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'baby_lotion_care':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M16 5.5V9M13.5 5.5H20.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <rect x="10" y="11" width="12" height="15.5" rx="3.5" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" />
          <path d="M13 11V9H19V11" stroke="currentColor" strokeWidth="2" />
          <path d="M16 15.5C16 15.5 13.4 18.4 13.4 20.2A2.6 2.6 0 0 0 18.6 20.2C18.6 18.4 16 15.5 16 15.5Z" fill="currentColor" opacity="0.35" stroke="currentColor" strokeWidth="1.7" />
        </svg>
      );
    case 'baby_pacifier':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M13.2 11.5V8.5A2.8 2.8 0 0 1 18.8 8.5V11.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <rect x="7" y="11.5" width="18" height="7" rx="3.5" fill="currentColor" opacity="0.15" stroke="currentColor" strokeWidth="2.1" />
          <circle cx="16" cy="15" r="2.2" fill="currentColor" />
          <path d="M12 18.5A4.2 4.2 0 1 0 20 18.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'mom_nursing_care':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="10.5" r="4" fill="currentColor" opacity="0.16" stroke="currentColor" strokeWidth="2.1" />
          <path d="M8.5 25.5C8.8 20.5 11.8 17.5 16 17.5C20.2 17.5 23.2 20.5 23.5 25.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M23.5 7.5C22.8 6.6 21.4 6.9 21.4 8.2C21.4 9.5 23.5 11 23.5 11C23.5 11 25.6 9.5 25.6 8.2C25.6 6.9 24.2 6.6 23.5 7.5Z" fill="currentColor" />
        </svg>
      );
    case 'hair_care_sparkle':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M8.5 25.5C8.5 18 11.2 11.5 15.8 7.5C19.5 10.2 21.8 14.8 21.2 21.5C20.9 24 19 25.5 16.5 25.5C14 25.5 13 23.5 13.5 20.8C14 18.2 16 16.5 17.8 15"
            fill="currentColor"
            opacity="0.13"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M23.8 6.5L24.7 9.1L27.3 10L24.7 10.9L23.8 13.5L22.9 10.9L20.3 10L22.9 9.1L23.8 6.5Z" fill="currentColor" />
          <circle cx="9.2" cy="9.8" r="1.4" fill="currentColor" opacity="0.65" />
        </svg>
      );
    case 'hair_shampoo_bottle':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M13 6H21M16 6V10" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M13.5 10H18.5V12.5H13.5V10Z" stroke="currentColor" strokeWidth="2" />
          <rect x="10.5" y="12.5" width="11" height="14.5" rx="3.2" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" />
          <path d="M13.5 17.5C14.8 16.6 17.2 16.6 18.5 17.5M13.5 21C14.8 20.1 17.2 20.1 18.5 21" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'hair_mask_jar':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="8" y="8.5" width="16" height="4.2" rx="1.8" fill="currentColor" opacity="0.2" stroke="currentColor" strokeWidth="2.1" />
          <path d="M8.5 12.7H23.5L22.6 23.5C22.4 25.2 21 26.5 19.3 26.5H12.7C11 26.5 9.6 25.2 9.4 23.5L8.5 12.7Z" fill="currentColor" opacity="0.13" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M12.5 19C13.8 17.5 15.2 17.5 16 19C16.8 20.5 18.2 20.5 19.5 19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'hair_scalp_serum':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M14.2 5.5H17.8V9.5H14.2V5.5Z" fill="currentColor" opacity="0.25" stroke="currentColor" strokeWidth="2" />
          <path d="M13 9.5H19L20.5 13.5V23.8C20.5 25.3 19.3 26.5 17.8 26.5H14.2C12.7 26.5 11.5 25.3 11.5 23.8V13.5L13 9.5Z" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M16 15.8C16 15.8 13.7 18.5 13.7 20.2A2.3 2.3 0 0 0 18.3 20.2C18.3 18.5 16 15.8 16 15.8Z" fill="currentColor" opacity="0.45" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'hair_styling_oil':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M16 6.5C16 6.5 9.5 14 9.5 19.2A6.5 6.5 0 0 0 22.5 19.2C22.5 14 16 6.5 16 6.5Z" fill="currentColor" opacity="0.15" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M13.2 19.8C13.4 21.6 14.8 22.8 16.6 22.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M23.5 8L24.2 9.8L26 10.5L24.2 11.2L23.5 13L22.8 11.2L21 10.5L22.8 9.8L23.5 8Z" fill="currentColor" />
        </svg>
      );
    case 'hair_dye_brush':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M7.5 18.5H24.5C24.2 23.2 20.6 26.5 16 26.5C11.4 26.5 7.8 23.2 7.5 18.5Z" fill="currentColor" opacity="0.15" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M19.5 18.5L23.8 7.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M12.5 14.5L15.5 7.5L18 9L15.5 15.5" fill="currentColor" opacity="0.22" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'sexual_health_care':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M16 5.5L25 9.2V16.2C25 21.5 21.2 25.4 16 27C10.8 25.4 7 21.5 7 16.2V9.2L16 5.5Z"
            fill="currentColor"
            opacity="0.13"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M16 20.8C16 20.8 11.4 17.8 11.4 14.5C11.4 12.9 12.6 11.8 14 11.8C14.9 11.8 15.6 12.3 16 13C16.4 12.3 17.1 11.8 18 11.8C19.4 11.8 20.6 12.9 20.6 14.5C20.6 17.8 16 20.8 16 20.8Z"
            fill="currentColor"
            opacity="0.32"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'condom_shield':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="7" y="7" width="18" height="18" rx="3.5" fill="currentColor" opacity="0.13" stroke="currentColor" strokeWidth="2.1" />
          <circle cx="16" cy="16" r="5" stroke="currentColor" strokeWidth="2.1" />
          <circle cx="16" cy="16" r="1.8" fill="currentColor" opacity="0.45" />
          <path d="M7 10.5H25" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2 2" opacity="0.55" />
        </svg>
      );
    case 'vitality_bolt':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="10" fill="currentColor" opacity="0.12" stroke="currentColor" strokeWidth="2.1" />
          <path
            d="M17.4 9.2L11.8 17.2H16L14.6 22.8L20.2 14.8H16L17.4 9.2Z"
            fill="currentColor"
            opacity="0.3"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'intimate_gel_drop':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M16 6C16 6 9.5 13.8 9.5 19A6.5 6.5 0 0 0 22.5 19C22.5 13.8 16 6 16 6Z"
            fill="currentColor"
            opacity="0.15"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M13.2 19.5C13.5 21.3 14.9 22.5 16.7 22.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="18.6" cy="16" r="1.2" fill="currentColor" opacity="0.6" />
        </svg>
      );
    case 'fertility_capsules':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="7.5" y="12.5" width="17" height="7" rx="3.5" transform="rotate(-35 16 16)" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" />
          <path d="M13.8 13L18.2 19" stroke="currentColor" strokeWidth="2" />
          <path d="M22.8 7.5L23.5 9.5L25.5 10.2L23.5 10.9L22.8 12.9L22.1 10.9L20.1 10.2L22.1 9.5L22.8 7.5Z" fill="currentColor" />
        </svg>
      );
    case 'family_planning_pack':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="6.5" y="8" width="19" height="16" rx="3.2" fill="currentColor" opacity="0.13" stroke="currentColor" strokeWidth="2.1" />
          <circle cx="11.5" cy="13" r="1.5" fill="currentColor" />
          <circle cx="16" cy="13" r="1.5" fill="currentColor" />
          <circle cx="20.5" cy="13" r="1.5" fill="currentColor" />
          <circle cx="11.5" cy="18.5" r="1.5" fill="currentColor" opacity="0.55" />
          <circle cx="16" cy="18.5" r="1.5" fill="currentColor" opacity="0.55" />
          <circle cx="20.5" cy="18.5" r="1.5" fill="currentColor" opacity="0.55" />
        </svg>
      );
    case 'daily_care_essentials':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M12.5 8.5H19.5V11.5H12.5V8.5Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M16 5.5V8.5M13 5.5H20.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <rect x="10" y="11.5" width="12" height="15" rx="3.8" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" />
          <path d="M16 15.2C16 15.2 13.5 18 13.5 19.9A2.5 2.5 0 0 0 18.5 19.9C18.5 18 16 15.2 16 15.2Z" fill="currentColor" opacity="0.45" />
          <path d="M24.2 7.5L24.8 9.2L26.5 9.8L24.8 10.4L24.2 12.1L23.6 10.4L21.9 9.8L23.6 9.2L24.2 7.5Z" fill="currentColor" />
        </svg>
      );
    case 'daily_body_bottle':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="10.5" y="11" width="11" height="15.5" rx="3.2" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" />
          <path d="M13 11V8.5A1.5 1.5 0 0 1 14.5 7H17.5A1.5 1.5 0 0 1 19 8.5V11" stroke="currentColor" strokeWidth="2" />
          <path d="M10.5 17.5H21.5" stroke="currentColor" strokeWidth="1.7" opacity="0.55" />
          <circle cx="16" cy="21.5" r="2" fill="currentColor" opacity="0.45" />
          <circle cx="7.5" cy="11.5" r="1.4" fill="currentColor" opacity="0.5" />
          <circle cx="24.5" cy="14" r="1.2" fill="currentColor" opacity="0.4" />
        </svg>
      );
    case 'daily_tooth_sparkle':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M11.2 7.5C8.5 7.5 6.8 9.8 7.2 12.9C7.6 16.4 9.1 24.5 11.7 24.5C13.4 24.5 14 20.4 16 20.4C18 20.4 18.6 24.5 20.3 24.5C22.9 24.5 24.4 16.4 24.8 12.9C25.2 9.8 23.5 7.5 20.8 7.5C18.9 7.5 17.4 8.7 16 8.7C14.6 8.7 13.1 7.5 11.2 7.5Z"
            fill="currentColor"
            opacity="0.14"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M23.5 5.5L24.1 7.3L25.9 7.9L24.1 8.5L23.5 10.3L22.9 8.5L21.1 7.9L22.9 7.3L23.5 5.5Z" fill="currentColor" />
        </svg>
      );
    case 'daily_personal_leaf':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M24.5 7.5C15.5 7.5 8.5 12.2 8.5 20.5C8.5 22.8 9.5 24.5 11.5 24.5C19.8 24.5 24.5 17.5 24.5 7.5Z"
            fill="currentColor"
            opacity="0.15"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M8.5 24.5C12.2 20.2 16.8 15.8 22 11.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="10.5" cy="10.5" r="2" fill="currentColor" opacity="0.35" />
        </svg>
      );
    case 'daily_razor_glide':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="8" y="6.5" width="16" height="5.5" rx="2" fill="currentColor" opacity="0.18" stroke="currentColor" strokeWidth="2.1" />
          <path d="M11 9.2H21" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M14.5 12V15.5L13.8 24A2.2 2.2 0 0 0 18.2 24L17.5 15.5V12" fill="currentColor" opacity="0.12" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
        </svg>
      );
    case 'daily_air_spray':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="9" y="13" width="11" height="13.5" rx="2.8" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" />
          <path d="M12 13V9.8A1.3 1.3 0 0 1 13.3 8.5H15.7A1.3 1.3 0 0 1 17 9.8V13" stroke="currentColor" strokeWidth="2" />
          <path d="M20.5 9.8H24.5M21 7.2L24 5.8M21 12.4L24 13.8" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'vitamins_care_capsule':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="7.5" y="11.5" width="17" height="9" rx="4.5" transform="rotate(-38 16 16)" fill="currentColor" opacity="0.15" stroke="currentColor" strokeWidth="2.1" />
          <path d="M13.2 12.5L18.8 19.5" stroke="currentColor" strokeWidth="2.1" />
          <path d="M23.5 6.5L24.2 8.7L26.4 9.4L24.2 10.1L23.5 12.3L22.8 10.1L20.6 9.4L22.8 8.7L23.5 6.5Z" fill="currentColor" />
          <circle cx="8.5" cy="9.5" r="1.4" fill="currentColor" opacity="0.45" />
        </svg>
      );
    case 'multi_vitamins_spark':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="9.5" y="11" width="13" height="15" rx="3.2" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" />
          <rect x="11.5" y="6.5" width="9" height="4.5" rx="1.4" stroke="currentColor" strokeWidth="2" />
          <path d="M16 14.5L17 17.2L19.7 18.2L17 19.2L16 21.9L15 19.2L12.3 18.2L15 17.2L16 14.5Z" fill="currentColor" opacity="0.7" />
        </svg>
      );
    case 'bone_vitd_sun':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="14" r="5" fill="currentColor" opacity="0.18" stroke="currentColor" strokeWidth="2.1" />
          <path d="M16 5.5V7.3M16 20.7V22.5M7.5 14H9.3M22.7 14H24.5M10 8L11.3 9.3M20.7 18.7L22 20M22 8L20.7 9.3M11.3 18.7L10 20" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M9.5 25.5H22.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="9.2" cy="25.5" r="1.8" fill="currentColor" opacity="0.5" />
          <circle cx="22.8" cy="25.5" r="1.8" fill="currentColor" opacity="0.5" />
        </svg>
      );
    case 'brain_nerve_pulse':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="9.5" fill="currentColor" opacity="0.12" stroke="currentColor" strokeWidth="2.1" />
          <path d="M9.5 16.5H13L14.8 11.8L17.4 20.2L19.4 15.5H22.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="16" cy="6.5" r="1.5" fill="currentColor" />
          <circle cx="25.5" cy="16" r="1.5" fill="currentColor" opacity="0.6" />
        </svg>
      );
    case 'immune_iron_shield':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M16 6L24.5 9.5V16.2C24.5 21.4 20.9 25 16 26.5C11.1 25 7.5 21.4 7.5 16.2V9.5L16 6Z"
            fill="currentColor"
            opacity="0.14"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M16 12.2V19.4M12.4 15.8H19.6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'hair_beauty_leaf':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M16 25C16 25 8 20.2 8 13.5C8 10.2 10.6 7.8 13.7 8.4C14.9 8.6 15.6 9.3 16 10.2C16.4 9.3 17.1 8.6 18.3 8.4C21.4 7.8 24 10.2 24 13.5C24 20.2 16 25 16 25Z"
            fill="currentColor"
            opacity="0.15"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M16 13.5L16.7 15.6L18.8 16.3L16.7 17L16 19.1L15.3 17L13.2 16.3L15.3 15.6L16 13.5Z" fill="currentColor" />
        </svg>
      );
    case 'shop_by_symptoms_pulse':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="7" width="20" height="18" rx="4.5" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" />
          <path d="M8.5 16.2H12.2L14.2 11.5L17.4 20.5L19.6 15.2H23.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'symptom_cold_thermometer':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M13.5 7.5A2.5 2.5 0 0 1 18.5 7.5V16.8A4.8 4.8 0 1 1 13.5 16.8V7.5Z" fill="currentColor" opacity="0.15" stroke="currentColor" strokeWidth="2.1" />
          <circle cx="16" cy="20.8" r="2.2" fill="currentColor" />
          <path d="M16 12.5V19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M22.5 9.5H25M22.5 13H24.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'symptom_headache_bolt':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="15.5" cy="16" r="8.5" fill="currentColor" opacity="0.13" stroke="currentColor" strokeWidth="2.1" />
          <path d="M17.2 10.5L12.8 16.4H16L14.2 21.5L19.2 15.2H16L17.2 10.5Z" fill="currentColor" />
          <path d="M24.5 9L26.5 7.5M25.5 13.5H27.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'symptom_weight_scale':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="6.5" y="7" width="19" height="18" rx="3.8" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" />
          <path d="M11 14.2A5.5 5.5 0 0 1 21 14.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M16 15.2L18.4 11.6" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M11 20.5H21" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" opacity="0.55" />
        </svg>
      );
    case 'symptom_kids_shield':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M16 6.5L24 9.8V16C24 21 20.5 24.4 16 26C11.5 24.4 8 21 8 16V9.8L16 6.5Z" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <circle cx="13.5" cy="14.5" r="1.2" fill="currentColor" />
          <circle cx="18.5" cy="14.5" r="1.2" fill="currentColor" />
          <path d="M13 18.2C14.2 19.6 17.8 19.6 19 18.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'symptom_immune_spark':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="8.5" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" />
          <path d="M16 10.5L17.4 14.6L21.5 16L17.4 17.4L16 21.5L14.6 17.4L10.5 16L14.6 14.6L16 10.5Z" fill="currentColor" />
          <path d="M16 4.8V6.2M16 25.8V27.2M4.8 16H6.2M25.8 16H27.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'symptom_eye_moisture':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M5.5 15.5C8 11 11.8 9 16 9C20.2 9 24 11 26.5 15.5C24 20 20.2 22 16 22C11.8 22 8 20 5.5 15.5Z" fill="currentColor" opacity="0.13" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <circle cx="16" cy="15.5" r="3" fill="currentColor" opacity="0.45" stroke="currentColor" strokeWidth="1.9" />
          <path d="M23.5 21.5C23.5 21.5 21.5 24 21.5 25.4A2 2 0 0 0 25.5 25.4C25.5 24 23.5 21.5 23.5 21.5Z" fill="currentColor" />
        </svg>
      );
    case 'symptom_stomach_calm':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M13 7.5V12C13 13.8 10 14.2 9.2 17.5C8.3 21.2 11.2 24.8 15.6 24.8C20.2 24.8 23.2 21.4 23.2 17.2C23.2 13.4 20.4 10.8 17.2 10.8H16" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M13.5 18.2C14.8 17 17.2 17 18.5 18.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="10" width="20" height="16" rx="3.5" stroke="currentColor" strokeWidth="2.1" />
          <path d="M12 10V7.5A1.5 1.5 0 0 1 13.5 6H18.5A1.5 1.5 0 0 1 20 7.5V10" stroke="currentColor" strokeWidth="2.1" />
          <path d="M16 14V22M12 18H20" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
        </svg>
      );
  }
};

export const PharmacyMarketView: React.FC<PharmacyMarketViewProps> = ({
  products,
  paymentMethod,
  wishlistIdSet,
  onViewDetails,
  onQuickAdd,
  onToggleWishlist,
  onBackHome,
  initialGroup = 'all',
}) => {
  const [activeGroup, setActiveGroup] = useState<'all' | PharmacyGroupId>(initialGroup);
  const [activeSubLabel, setActiveSubLabel] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [visibleCount, setVisibleCount] = useState(PAGE_BATCH_SIZE);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  useEffect(() => {
    setActiveGroup(initialGroup);
    setActiveSubLabel('all');
    setVisibleCount(PAGE_BATCH_SIZE);
  }, [initialGroup]);

  const normalizedProducts = useMemo(() => {
    return products.map((p) => {
      const subLabel =
        p.menuCategory && PHARMACY_SUB_TO_GROUP[p.menuCategory]
          ? p.menuCategory
          : PHARMACY_DEVICES_SUB_LABEL;
      const groupId: PharmacyGroupId = PHARMACY_SUB_TO_GROUP[subLabel] || 'devices_care';
      return { product: p, subLabel, groupId };
    });
  }, [products]);

  const { groupCounts, subCounts } = useMemo(() => {
    const gCounts: Record<string, number> = { all: normalizedProducts.length };
    const sCounts: Record<string, number> = { all: normalizedProducts.length };
    for (const item of normalizedProducts) {
      gCounts[item.groupId] = (gCounts[item.groupId] || 0) + 1;
      sCounts[item.subLabel] = (sCounts[item.subLabel] || 0) + 1;
    }
    return { groupCounts: gCounts, subCounts: sCounts };
  }, [normalizedProducts]);

  const activeGroupMeta = useMemo(
    () => (activeGroup === 'all' ? null : PHARMACY_GROUPS.find((g) => g.id === activeGroup) || null),
    [activeGroup]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = normalizedProducts;
    if (activeGroup !== 'all') {
      list = list.filter((item) => item.groupId === activeGroup);
    }
    if (activeSubLabel !== 'all') {
      list = list.filter((item) => item.subLabel === activeSubLabel);
    }
    if (q) {
      list = list.filter(
        ({ product: p, subLabel }) =>
          p.name.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          subLabel.toLowerCase().includes(q)
      );
    }
    const raw = list.map((item) => item.product);
    if (sortBy === 'price_asc') {
      return [...raw].sort((a, b) => a.basePrice - b.basePrice);
    }
    if (sortBy === 'price_desc') {
      return [...raw].sort((a, b) => b.basePrice - a.basePrice);
    }
    if (sortBy === 'name') {
      return [...raw].sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    }
    return raw;
  }, [normalizedProducts, activeGroup, activeSubLabel, searchQuery, sortBy]);

  const displayedProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount]
  );

  const handleSelectGroup = (gid: 'all' | PharmacyGroupId, subLabel: string = 'all') => {
    setActiveGroup(gid);
    setActiveSubLabel(subLabel);
    setVisibleCount(PAGE_BATCH_SIZE);
    document
      .getElementById('pharmacy-products-grid')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleAdd = (e: React.MouseEvent, product: Product) => {
    e.stopPropagation();
    if (!Number.isFinite(product.basePrice) || product.basePrice <= 0) return;
    onQuickAdd(product);
    setJustAddedId(product.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 900);
  };

  const isBrowsingDirectory =
    activeGroup === 'all' && activeSubLabel === 'all' && searchQuery.trim().length === 0;

  return (
    <section
      dir="rtl"
      className="bg-[#F6F9FC] -mx-3 sm:-mx-6 px-3 sm:px-6 py-4 sm:py-6 rounded-2xl border border-slate-200 space-y-6"
    >
      {/* Clean Clinical Navy & Teal Pharmacy Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-l from-[#0F2744] via-[#143961] to-[#0D5B6B] text-white border border-sky-900/40 shadow-sm">
        <div className="p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-200 hover:text-white transition-colors cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة إلى أقسام سند</span>
              </button>
              <span className="text-sky-400/50">•</span>
              <span className="text-xs font-mono-nums font-bold text-teal-200">
                {products.length} منتج دوائي وصحي
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white/12 border border-white/20 flex items-center justify-center text-teal-200 shrink-0">
                <PharmacyVectorIcon iconKey="shield" className="w-6 h-6" />
              </div>
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                  صيدلية سند
                </h1>
                <p className="text-xs sm:text-sm text-sky-100/90 mt-0.5 leading-relaxed">
                  أدوية متخصصة مقسّمة حسب التخصص العلاجي بأسعار الصيدلية الرسمية وتوصيل سريع لباب البيت.
                </p>
              </div>
            </div>
          </div>

          {/* Search input inside header */}
          <div className="w-full lg:w-96">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(PAGE_BATCH_SIZE);
                }}
                placeholder="ابحث باسم الدواء، المادة أو التخصص..."
                className="w-full bg-white text-slate-900 placeholder:text-slate-400 rounded-xl pr-10 pl-9 py-2.5 text-sm font-medium shadow-sm focus:outline-none focus:ring-2 focus:ring-teal-300"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="مسح البحث"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Specialty Group Horizontal Strip */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base sm:text-lg font-extrabold text-[#0F2744]">
            الأقسام الدوائية
          </h2>
          {(activeGroup !== 'all' || activeSubLabel !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setActiveGroup('all');
                setActiveSubLabel('all');
                setVisibleCount(PAGE_BATCH_SIZE);
              }}
              className="text-xs font-bold text-[#0D5B6B] hover:underline cursor-pointer"
            >
              عرض كل الأقسام ({products.length})
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1.5 scrollbar-none">
          <button
            type="button"
            onClick={() => {
              setActiveGroup('all');
              setActiveSubLabel('all');
              setVisibleCount(PAGE_BATCH_SIZE);
            }}
            className={`shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
              activeGroup === 'all'
                ? 'bg-[#0F2744] text-white border-[#0F2744] shadow-sm'
                : 'bg-white text-slate-700 border-slate-200 hover:border-sky-400'
            }`}
          >
            <span>الكل</span>
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono-nums ${
                activeGroup === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {products.length}
            </span>
          </button>

          {PHARMACY_GROUPS.map((grp) => {
            const count = groupCounts[grp.id] || 0;
            if (count === 0) return null;
            const isActive = activeGroup === grp.id;
            return (
              <button
                key={grp.id}
                type="button"
                onClick={() => handleSelectGroup(grp.id, 'all')}
                className={`shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#0F2744] text-white border-[#0F2744] shadow-sm'
                    : 'bg-white text-slate-800 border-slate-200 hover:border-sky-400'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-lg flex items-center justify-center ${
                    isActive ? 'bg-white/15 text-teal-200' : `${grp.badgeBg} ${grp.badgeText}`
                  }`}
                >
                  <PharmacyVectorIcon iconKey={grp.iconKey} className="w-3.5 h-3.5" />
                </span>
                <span>{grp.labelAr}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono-nums ${
                    isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Directory View: Grouped Subcategories with Custom Original Medical Icons (matches exact video hierarchy) */}
      {isBrowsingDirectory && (
        <div className="space-y-4">
          {PHARMACY_GROUPS.map((grp) => {
            const gCount = groupCounts[grp.id] || 0;
            if (gCount === 0) return null;
            return (
              <div
                key={grp.id}
                className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-xs space-y-3.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl bg-gradient-to-br ${grp.gradient} text-white flex items-center justify-center shrink-0 shadow-xs`}
                    >
                      <PharmacyVectorIcon iconKey={grp.iconKey} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-sm sm:text-base font-extrabold text-[#0F2744] truncate">
                        {grp.labelAr}
                      </h3>
                      <p className="text-[11px] text-slate-500 truncate">{grp.shortDescAr}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectGroup(grp.id, 'all')}
                    className="shrink-0 inline-flex items-center gap-1 text-xs font-bold text-[#0D5B6B] hover:text-[#0F2744] cursor-pointer"
                  >
                    <span className="font-mono-nums">{gCount} منتج</span>
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {grp.subCategories.map((sub) => {
                    const sCount = subCounts[sub.labelAr] || 0;
                    if (sCount === 0) return null;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => handleSelectGroup(grp.id, sub.labelAr)}
                        className="group flex flex-col items-center text-center gap-2 p-3.5 rounded-xl bg-slate-50/80 hover:bg-sky-50/70 border border-slate-200/80 hover:border-sky-300 transition-all cursor-pointer"
                      >
                        <div
                          className={`w-12 h-12 rounded-2xl ${sub.accentBg} ${sub.accentText} flex items-center justify-center group-hover:scale-105 transition-transform shadow-2xs`}
                        >
                          <PharmacyVectorIcon iconKey={sub.iconKey} className="w-6 h-6" />
                        </div>
                        <span className="text-xs font-bold text-slate-800 leading-snug line-clamp-2">
                          {sub.labelAr}
                        </span>
                        <span className="text-[11px] font-mono-nums font-semibold text-slate-500">
                          {sCount} منتج
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Subcategory Pills when a specific Group is selected */}
      {activeGroupMeta && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-xl bg-gradient-to-br ${activeGroupMeta.gradient} text-white flex items-center justify-center shrink-0`}
              >
                <PharmacyVectorIcon iconKey={activeGroupMeta.iconKey} className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-base sm:text-lg font-extrabold text-[#0F2744]">
                  {activeGroupMeta.labelAr}
                </h2>
                <p className="text-xs text-slate-500">{activeGroupMeta.shortDescAr}</p>
              </div>
            </div>
            <span className="text-xs font-mono-nums font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg">
              {filteredProducts.length} منتج
            </span>
          </div>

          {activeGroupMeta.subCategories.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setActiveSubLabel('all');
                  setVisibleCount(PAGE_BATCH_SIZE);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  activeSubLabel === 'all'
                    ? 'bg-[#0D5B6B] text-white border-[#0D5B6B]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-teal-400'
                }`}
              >
                الكل ({groupCounts[activeGroupMeta.id] || 0})
              </button>
              {activeGroupMeta.subCategories.map((sub) => {
                const sCount = subCounts[sub.labelAr] || 0;
                if (sCount === 0) return null;
                const selected = activeSubLabel === sub.labelAr;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => {
                      setActiveSubLabel(sub.labelAr);
                      setVisibleCount(PAGE_BATCH_SIZE);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#0D5B6B] text-white border-[#0D5B6B]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-teal-400'
                    }`}
                  >
                    <PharmacyVectorIcon iconKey={sub.iconKey} className="w-3.5 h-3.5" />
                    <span>{sub.labelAr}</span>
                    <span className="font-mono-nums opacity-80">({sCount})</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Products Toolbar & Grid */}
      <div id="pharmacy-products-grid" className="scroll-mt-24 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl border border-slate-200 px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#0F2744]">
            <span>
              {activeSubLabel !== 'all'
                ? activeSubLabel
                : activeGroupMeta
                  ? activeGroupMeta.labelAr
                  : searchQuery.trim()
                    ? `نتائج البحث عن "${searchQuery.trim()}"`
                    : 'جميع منتجات الصيدلية'}
            </span>
            <span className="text-xs font-mono-nums text-slate-500">
              ({filteredProducts.length} منتج)
            </span>
          </div>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="ترتيب منتجات الصيدلية"
              className="text-xs font-bold text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-sky-500 cursor-pointer"
            >
              <option value="featured">الترتيب الافتراضي</option>
              <option value="price_asc">السعر: من الأقل للأعلى</option>
              <option value="price_desc">السعر: من الأعلى للأقل</option>
              <option value="name">الاسم (أبجدياً)</option>
            </select>
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
            <p className="text-sm font-bold text-slate-700">
              لا توجد منتجات مطابقة لبحثك داخل الصيدلية.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveGroup('all');
                setActiveSubLabel('all');
              }}
              className="px-4 py-2 rounded-xl bg-[#0F2744] text-white text-xs font-bold cursor-pointer"
            >
              إظهار جميع منتجات الصيدلية
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {displayedProducts.map((product) => {
                const effectivePrice = calculateWeightedUnitPrice(product.basePrice, paymentMethod);
                const monthly = calculateMonthlyAmount(product.basePrice, paymentMethod);
                const isWishlisted = wishlistIdSet.has(product.id);
                const justAdded = justAddedId === product.id;
                const subTag =
                  product.menuCategory && PHARMACY_SUB_TO_GROUP[product.menuCategory]
                    ? product.menuCategory
                    : PHARMACY_DEVICES_SUB_LABEL;

                return (
                  <article
                    key={product.id}
                    onClick={() => onViewDetails(product)}
                    className="group bg-white rounded-2xl border border-slate-200/90 hover:border-sky-300 hover:shadow-md transition-all flex flex-col overflow-hidden cursor-pointer"
                  >
                    {/* Pure White Product Stage */}
                    <div className="relative bg-white aspect-square p-3 flex items-center justify-center border-b border-slate-100">
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform duration-200"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleWishlist(product);
                        }}
                        aria-label={isWishlisted ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
                        className={`absolute top-2 left-2 w-8 h-8 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
                          isWishlisted
                            ? 'bg-rose-50 border-rose-200 text-rose-600'
                            : 'bg-white/95 border-slate-200 text-slate-400 hover:text-rose-500'
                        }`}
                      >
                        <Heart
                          className={`w-4 h-4 ${isWishlisted ? 'fill-rose-500 text-rose-500' : ''}`}
                        />
                      </button>
                    </div>

                    {/* Product Info */}
                    <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                      <div className="space-y-1">
                        <p className="text-[10px] font-bold text-[#0D5B6B] truncate">{subTag}</p>
                        <h3 className="text-xs sm:text-[13px] font-extrabold text-[#0F2744] leading-snug line-clamp-2 min-h-[2.4em]">
                          {product.name}
                        </h3>
                      </div>

                      <div className="flex items-end justify-between gap-2 pt-1">
                        <div className="min-w-0">
                          <div className="font-mono-nums text-sm sm:text-base font-black text-[#0F2744]">
                            {formatEGP(effectivePrice)}
                          </div>
                          {monthly && monthly > 0 ? (
                            <p className="text-[10px] text-teal-700 font-semibold font-mono-nums">
                              أو {formatEGP(monthly)}/شهر
                            </p>
                          ) : (
                            <p className="text-[10px] text-slate-400 truncate">
                              {product.unitLabel || 'عبوة'}
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={(e) => handleAdd(e, product)}
                          aria-label={`إضافة ${product.name} إلى السلة`}
                          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer shadow-xs ${
                            justAdded
                              ? 'bg-emerald-600 text-white scale-105'
                              : 'bg-[#0F2744] hover:bg-[#0D5B6B] text-white'
                          }`}
                        >
                          {justAdded ? (
                            <Check className="w-4 h-4" />
                          ) : (
                            <Plus className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {filteredProducts.length > visibleCount && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_BATCH_SIZE)}
                  className="px-6 py-2.5 bg-white border border-slate-300 text-[#0F2744] text-xs font-extrabold rounded-xl hover:border-[#0D5B6B] hover:text-[#0D5B6B] transition-colors cursor-pointer shadow-2xs"
                >
                  عرض المزيد ({filteredProducts.length - visibleCount} منتج متبقٍ)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FileText,
  Home,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
  XCircle,
  AlertTriangle,
  KeyRound,
  Waves,
  ClipboardList,
  Handshake,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  APARTMENT_AMENITIES_META,
  APARTMENT_AREAS_LIST,
  APARTMENT_BOOKING_PERIOD_LABELS,
  APARTMENT_BOOKING_STATUS_META,
  APARTMENT_FLOOR_OPTIONS,
  APARTMENT_FURNISHING_LABELS,
  APARTMENT_LISTING_STATUS_META,
  APARTMENT_RENTAL_TYPE_LABELS,
  ApartmentBooking,
  ApartmentBookingPeriod,
  ApartmentBookingStatus,
  ApartmentCalendarBlock,
  ApartmentFurnishing,
  ApartmentListing,
  ApartmentListingStatus,
  ApartmentOwnerContact,
  ApartmentRentalType,
  ApartmentWantedOffer,
  ApartmentWantedRequest,
  UserProfile,
} from '../types';
import { detectProhibitedContactInfo } from '../data/carSalesData';
import { compressImageFileToDataUrl } from '../utils/imageUpload';
import { formatEGP as formatEgp } from '../utils/pricing';
import { calculateApartmentBookingPricing } from '../utils/sanadFees';
import { sendSanadNotification } from '../utils/sanadNotifications';
import type { PaymentMethod } from '../types';
import { ServicePaymentSelector } from './ServicePaymentSelector';
import { ServicePaymentStatusBadge } from './ServicePaymentStatusBadge';
import {
  DEFAULT_SERVICE_TRANSFER_DRAFT,
  ServiceTransferDraft,
  finalizeServicePaymentAfterBooking,
} from '../utils/servicePayments';
import type { PrelinkedCleaningApartment } from './SanadCleaningView';
import {
  addPeriodToIsoDate,
  ApartmentMyWantedActivity,
  ApartmentSupervisorWantedPanel,
  ApartmentWantedPublicTab,
  diffPeriodBetweenIsoDates,
  getAvailableBookingPeriods,
  getPeriodMaxDuration,
  getPeriodUnitLabel,
  getUnitPriceForPeriod,
} from './SanadApartmentsWantedSection';
import apartmentsHeroImg from '../assets/images/matrouh_apartments_hero_1795784794587.jpg';
import { SanadApartmentRemoteHub } from './SanadApartmentRemoteHub';
import {
  ApartmentAvailabilityCalendar,
  hasDateRangeOverlap,
} from './ApartmentAvailabilityCalendar';
import {
  ApartmentBookingReceiptModal,
  PrintableApartmentReceiptData,
} from './ApartmentBookingReceiptModal';

export type SanadApartmentsTab =
  | 'browse'
  | 'wanted'
  | 'add'
  | 'my_activity'
  | 'remote_hub'
  | 'supervisor';

function deriveRentalType(
  allowDaily: boolean,
  allowMonthly: boolean,
  allowAnnual: boolean
): ApartmentRentalType {
  if (allowDaily && !allowMonthly && !allowAnnual) return 'daily';
  if (!allowDaily && allowMonthly && !allowAnnual) return 'monthly';
  if (!allowDaily && !allowMonthly && allowAnnual) return 'annual';
  if (allowDaily && !allowMonthly && allowAnnual) return 'both';
  return 'flexible';
}

interface SanadApartmentsViewProps {
  userSignedIn: boolean;
  userUid: string | null;
  userProfile: UserProfile | null;
  isSupervisor: boolean;
  supervisorDisplayName: string;
  initialTab?: SanadApartmentsTab;
  onRequireAuth: () => void;
  onBackToStore: () => void;
  onBookCleaningForApartment?: (apt: PrelinkedCleaningApartment) => void;
  onNavigateToService?: (page: 'sanad_craftsman' | 'sanad_water') => void;
}

function toTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'object' && val !== null && 'toMillis' in val && typeof (val as { toMillis: unknown }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === 'object' && val !== null && 'seconds' in val && typeof (val as { seconds: unknown }).seconds === 'number') {
    return (val as { seconds: number }).seconds * 1000;
  }
  return 0;
}

function formatArabicDate(val: unknown): string {
  const ms = toTimestampMs(val);
  if (!ms) return 'الآن';
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return 'الآن';
  }
}

function toWhatsappHref(phone: string, text: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return '#';
  const normalized = digits.startsWith('20')
    ? digits
    : digits.startsWith('0')
      ? `2${digits}`
      : `20${digits}`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

function generateListingNumber(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `APT-${num}`;
}

function generateBookingNumber(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `ABK-${num}`;
}

function getTodayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getAmenityLabel(id: string): string {
  return APARTMENT_AMENITIES_META.find((a) => a.id === id)?.labelAr || id;
}

export const SanadApartmentsView: React.FC<SanadApartmentsViewProps> = ({
  userSignedIn,
  userUid,
  userProfile,
  isSupervisor,
  supervisorDisplayName,
  initialTab = 'browse',
  onRequireAuth,
  onBackToStore,
  onBookCleaningForApartment,
  onNavigateToService,
}) => {
  const [activeTab, setActiveTab] = useState<SanadApartmentsTab>(
    initialTab === 'supervisor' && !isSupervisor ? 'browse' : initialTab
  );

  useEffect(() => {
    if (initialTab === 'supervisor' && isSupervisor) {
      setActiveTab('supervisor');
    } else if (initialTab && initialTab !== 'supervisor') {
      setActiveTab(initialTab);
    }
  }, [initialTab, isSupervisor]);

  // Public approved/rented listings
  const [publicListings, setPublicListings] = useState<ApartmentListing[]>([]);
  const [loadingPublic, setLoadingPublic] = useState(true);

  // Public supervisor-approved Wanted-for-Rent requests
  const [publicWantedRequests, setPublicWantedRequests] = useState<ApartmentWantedRequest[]>([]);
  const [loadingWanted, setLoadingWanted] = useState(true);
  const [openWantedFormInitially, setOpenWantedFormInitially] = useState(false);

  // User's own listings, bookings, wanted requests & owner offers
  const [myListings, setMyListings] = useState<ApartmentListing[]>([]);
  const [myBookings, setMyBookings] = useState<ApartmentBooking[]>([]);
  const [myWantedRequests, setMyWantedRequests] = useState<ApartmentWantedRequest[]>([]);
  const [myWantedOffers, setMyWantedOffers] = useState<ApartmentWantedOffer[]>([]);

  // Supervisor streams (only subscribed when isSupervisor === true)
  const [allListingsSup, setAllListingsSup] = useState<ApartmentListing[]>([]);
  const [allContactsSup, setAllContactsSup] = useState<Record<string, ApartmentOwnerContact>>({});
  const [allBookingsSup, setAllBookingsSup] = useState<ApartmentBooking[]>([]);
  const [allWantedSup, setAllWantedSup] = useState<ApartmentWantedRequest[]>([]);
  const [allWantedOffersSup, setAllWantedOffersSup] = useState<ApartmentWantedOffer[]>([]);
  const [supSubTab, setSupSubTab] = useState<'listings' | 'bookings' | 'wanted' | 'offers'>('listings');
  const [supListingFilter, setSupListingFilter] = useState<'pending' | 'all' | 'approved' | 'rented' | 'rejected'>('pending');
  const [supBookingFilter, setSupBookingFilter] = useState<'active' | 'all' | 'confirmed' | 'cancelled'>('active');
  const [supWantedFilter, setSupWantedFilter] = useState<'pending' | 'approved' | 'matched' | 'fulfilled' | 'rejected' | 'all'>('pending');
  const [supOfferFilter, setSupOfferFilter] = useState<'active' | 'agreed' | 'declined' | 'all'>('active');

  // Browse filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRentalType, setFilterRentalType] = useState<'all' | 'daily' | 'monthly' | 'annual'>('all');
  const [filterArea, setFilterArea] = useState<string>('all');
  const [filterMinBedrooms, setFilterMinBedrooms] = useState<number>(0);

  // Detail & Booking Modal state
  const [selectedApartment, setSelectedApartment] = useState<ApartmentListing | null>(null);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [bookingType, setBookingType] = useState<ApartmentBookingPeriod>('daily');
  const [checkInDate, setCheckInDate] = useState(getTodayIsoDate());
  const [checkOutDate, setCheckOutDate] = useState(addPeriodToIsoDate(getTodayIsoDate(), 'daily', 3));
  const [durationCount, setDurationCount] = useState(3);
  const [guestsCount, setGuestsCount] = useState(4);
  const [renterName, setRenterName] = useState(userProfile?.fullName || '');
  const [renterPhone, setRenterPhone] = useState(userProfile?.phone || '');
  const [renterNotes, setRenterNotes] = useState('');
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [bookingPaymentMethod, setBookingPaymentMethod] = useState<PaymentMethod>('cod');
  const [bookingTransferDraft, setBookingTransferDraft] = useState<ServiceTransferDraft>(
    DEFAULT_SERVICE_TRANSFER_DRAFT
  );
  const [bookingFeedback, setBookingFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [bookingTermsAccepted, setBookingTermsAccepted] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [selectedApartmentBlocks, setSelectedApartmentBlocks] = useState<ApartmentCalendarBlock[]>([]);
  const [receiptModalData, setReceiptModalData] = useState<PrintableApartmentReceiptData | null>(null);

  // Add Apartment Form state (supports daily, monthly, annual in any combination)
  const [formTitle, setFormTitle] = useState('');
  const [allowDaily, setAllowDaily] = useState(true);
  const [allowMonthly, setAllowMonthly] = useState(false);
  const [allowAnnual, setAllowAnnual] = useState(false);
  const [formDailyPrice, setFormDailyPrice] = useState('');
  const [formMonthlyPrice, setFormMonthlyPrice] = useState('');
  const [formAnnualPrice, setFormAnnualPrice] = useState('');
  const [formArea, setFormArea] = useState<string>(APARTMENT_AREAS_LIST[0]);
  const [formDistanceToSea, setFormDistanceToSea] = useState('دقيقتين مشي للشاطئ');
  const [formBedrooms, setFormBedrooms] = useState(2);
  const [formBathrooms, setFormBathrooms] = useState(1);
  const [formAreaSqm, setFormAreaSqm] = useState('110');
  const [formFloor, setFormFloor] = useState<string>(APARTMENT_FLOOR_OPTIONS[2]);
  const [formFurnishing, setFormFurnishing] = useState<ApartmentFurnishing>('fully_furnished');
  const [formAmenities, setFormAmenities] = useState<string[]>(['ac', 'kitchen', 'balcony']);
  const [formDescription, setFormDescription] = useState('');
  const [formPhotos, setFormPhotos] = useState<string[]>([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [formOwnerName, setFormOwnerName] = useState(userProfile?.fullName || '');
  const [formOwnerPhone, setFormOwnerPhone] = useState(userProfile?.phone || '');
  const [listingTermsAccepted, setListingTermsAccepted] = useState(false);
  const [submittingListing, setSubmittingListing] = useState(false);
  const [formFeedback, setFormFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Supervisor action drafts
  const [supListingNotes, setSupListingNotes] = useState<Record<string, string>>({});
  const [supRejectReasons, setSupRejectReasons] = useState<Record<string, string>>({});
  const [supBookingNotes, setSupBookingNotes] = useState<Record<string, string>>({});
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  useEffect(() => {
    if (userProfile) {
      setRenterName((prev) => prev || userProfile.fullName || '');
      setRenterPhone((prev) => prev || userProfile.phone || '');
      setFormOwnerName((prev) => prev || userProfile.fullName || '');
      setFormOwnerPhone((prev) => prev || userProfile.phone || '');
    }
  }, [userProfile]);

  // Subscribe to PII-free availability calendar blocks for the currently opened apartment modal
  useEffect(() => {
    if (!selectedApartment) {
      setSelectedApartmentBlocks([]);
      return;
    }
    const q = query(
      collection(db, 'apartmentCalendarBlocks'),
      where('listingId', '==', selectedApartment.id)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ApartmentCalendarBlock, 'id'>) }))
          .filter((b) => b.status !== 'cancelled');
        setSelectedApartmentBlocks(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'apartmentCalendarBlocks')
    );
    return () => unsub();
  }, [selectedApartment]);

  // 1. Subscribe to public approved & rented apartment listings (PII-free)
  useEffect(() => {
    const q = query(
      collection(db, 'apartmentListings'),
      where('status', 'in', ['approved', 'rented'])
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ApartmentListing, 'id'>) }))
          .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setPublicListings(list);
        setLoadingPublic(false);
      },
      (err) => {
        setLoadingPublic(false);
        handleFirestoreError(err, OperationType.LIST, 'apartmentListings');
      }
    );
    return () => unsub();
  }, []);

  // 1B. Subscribe to public supervisor-approved Wanted-for-Rent requests (مطلوب للإيجار — PII-free)
  useEffect(() => {
    const qWanted = query(
      collection(db, 'apartmentWantedRequests'),
      where('status', 'in', ['approved', 'matched', 'fulfilled'])
    );
    const unsub = onSnapshot(
      qWanted,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ApartmentWantedRequest, 'id'>) }))
          .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setPublicWantedRequests(list);
        setLoadingWanted(false);
      },
      (err) => {
        setLoadingWanted(false);
        handleFirestoreError(err, OperationType.LIST, 'apartmentWantedRequests');
      }
    );
    return () => unsub();
  }, []);

  // 2. Subscribe to signed-in user's own listings, booking requests, wanted requests & owner offers
  useEffect(() => {
    if (!userSignedIn || !userUid) {
      setMyListings([]);
      setMyBookings([]);
      setMyWantedRequests([]);
      setMyWantedOffers([]);
      return;
    }
    const qMine = query(collection(db, 'apartmentListings'), where('ownerId', '==', userUid));
    const unsubMine = onSnapshot(
      qMine,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ApartmentListing, 'id'>) }))
          .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setMyListings(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'apartmentListings')
    );

    const qBookings = query(collection(db, 'apartmentBookings'), where('renterId', '==', userUid));
    const unsubBookings = onSnapshot(
      qBookings,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ApartmentBooking, 'id'>) }))
          .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setMyBookings(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'apartmentBookings')
    );

    const qMyWanted = query(collection(db, 'apartmentWantedRequests'), where('requesterId', '==', userUid));
    const unsubMyWanted = onSnapshot(
      qMyWanted,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ApartmentWantedRequest, 'id'>) }))
          .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setMyWantedRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'apartmentWantedRequests')
    );

    const qMyOffers = query(collection(db, 'apartmentWantedOffers'), where('ownerId', '==', userUid));
    const unsubMyOffers = onSnapshot(
      qMyOffers,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ApartmentWantedOffer, 'id'>) }))
          .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setMyWantedOffers(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'apartmentWantedOffers')
    );

    return () => {
      unsubMine();
      unsubBookings();
      unsubMyWanted();
      unsubMyOffers();
    };
  }, [userSignedIn, userUid]);

  // 3. Supervisor real-time listeners (all listings, contacts, bookings, wanted requests & owner offers)
  useEffect(() => {
    if (!isSupervisor) {
      setAllListingsSup([]);
      setAllContactsSup({});
      setAllBookingsSup([]);
      setAllWantedSup([]);
      setAllWantedOffersSup([]);
      return;
    }

    const unsubListings = onSnapshot(
      collection(db, 'apartmentListings'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ApartmentListing, 'id'>) }))
          .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setAllListingsSup(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'apartmentListings')
    );

    const unsubContacts = onSnapshot(
      collection(db, 'apartmentContacts'),
      (snap) => {
        const map: Record<string, ApartmentOwnerContact> = {};
        snap.docs.forEach((d) => {
          map[d.id] = { id: d.id, ...(d.data() as Omit<ApartmentOwnerContact, 'id'>) };
        });
        setAllContactsSup(map);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'apartmentContacts')
    );

    const unsubBookings = onSnapshot(
      collection(db, 'apartmentBookings'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ApartmentBooking, 'id'>) }))
          .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setAllBookingsSup(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'apartmentBookings')
    );

    const unsubWanted = onSnapshot(
      collection(db, 'apartmentWantedRequests'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ApartmentWantedRequest, 'id'>) }))
          .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setAllWantedSup(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'apartmentWantedRequests')
    );

    const unsubOffers = onSnapshot(
      collection(db, 'apartmentWantedOffers'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ApartmentWantedOffer, 'id'>) }))
          .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setAllWantedOffersSup(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'apartmentWantedOffers')
    );

    return () => {
      unsubListings();
      unsubContacts();
      unsubBookings();
      unsubWanted();
      unsubOffers();
    };
  }, [isSupervisor]);

  const pendingListingsCount = useMemo(
    () => allListingsSup.filter((l) => l.status === 'pending').length,
    [allListingsSup]
  );

  const pendingBookingsCount = useMemo(
    () => allBookingsSup.filter((b) => b.status === 'pending' || b.status === 'contacting_owner').length,
    [allBookingsSup]
  );

  const pendingWantedCount = useMemo(
    () => allWantedSup.filter((w) => w.status === 'pending').length,
    [allWantedSup]
  );

  const pendingOffersCount = useMemo(
    () =>
      allWantedOffersSup.filter(
        (o) => o.status === 'pending_supervisor' || o.status === 'contacting_parties'
      ).length,
    [allWantedOffersSup]
  );

  const totalSupervisorPendingCount =
    pendingListingsCount + pendingBookingsCount + pendingWantedCount + pendingOffersCount;

  const filteredPublicListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publicListings.filter((item) => {
      if (filterRentalType === 'daily' && !(item.dailyPriceEgp > 0)) return false;
      if (filterRentalType === 'monthly' && !((item.monthlyPriceEgp ?? 0) > 0)) return false;
      if (filterRentalType === 'annual' && !(item.annualPriceEgp > 0)) return false;
      if (filterArea !== 'all' && item.cityArea !== filterArea) return false;
      if (filterMinBedrooms > 0 && item.bedrooms < filterMinBedrooms) return false;
      if (q) {
        const hay = `${item.title} ${item.cityArea} ${item.distanceToSea} ${item.description} ${item.listingNumber}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [publicListings, filterRentalType, filterArea, filterMinBedrooms, searchQuery]);

  const filteredSupListings = useMemo(() => {
    if (supListingFilter === 'all') return allListingsSup;
    return allListingsSup.filter((l) => l.status === supListingFilter);
  }, [allListingsSup, supListingFilter]);

  const filteredSupBookings = useMemo(() => {
    if (supBookingFilter === 'all') return allBookingsSup;
    if (supBookingFilter === 'active') {
      return allBookingsSup.filter((b) => b.status === 'pending' || b.status === 'contacting_owner');
    }
    if (supBookingFilter === 'confirmed') {
      return allBookingsSup.filter((b) => b.status === 'confirmed' || b.status === 'completed');
    }
    return allBookingsSup.filter((b) => b.status === 'cancelled');
  }, [allBookingsSup, supBookingFilter]);

  // Open detail modal & initialize booking defaults for the selected apartment
  const openApartmentModal = (apt: ApartmentListing) => {
    setSelectedApartment(apt);
    setGalleryIndex(0);
    setBookingFeedback(null);
    const modes = getAvailableBookingPeriods(apt);
    const defaultMode: ApartmentBookingPeriod = modes[0] || 'daily';
    const defaultDuration = defaultMode === 'daily' ? 3 : 1;
    const today = getTodayIsoDate();
    setBookingType(defaultMode);
    setDurationCount(defaultDuration);
    setCheckInDate(today);
    setCheckOutDate(addPeriodToIsoDate(today, defaultMode, defaultDuration));
    setGuestsCount(Math.min(6, Math.max(2, apt.bedrooms * 2)));
    setRenterNotes('');
    setBookingTermsAccepted(false);
  };

  const handleBookingPeriodChange = (nextPeriod: ApartmentBookingPeriod) => {
    const defaultDur = nextPeriod === 'daily' ? 3 : 1;
    setBookingType(nextPeriod);
    setDurationCount(defaultDur);
    setCheckOutDate(addPeriodToIsoDate(checkInDate, nextPeriod, defaultDur));
  };

  const handleBookingCheckInChange = (nextStart: string) => {
    setCheckInDate(nextStart);
    if (/^\d{4}-\d{2}-\d{2}$/.test(nextStart)) {
      setCheckOutDate(addPeriodToIsoDate(nextStart, bookingType, durationCount));
    }
  };

  const handleBookingCheckOutChange = (nextEnd: string) => {
    setCheckOutDate(nextEnd);
    if (/^\d{4}-\d{2}-\d{2}$/.test(checkInDate) && /^\d{4}-\d{2}-\d{2}$/.test(nextEnd)) {
      setDurationCount(diffPeriodBetweenIsoDates(checkInDate, nextEnd, bookingType));
    }
  };

  const handleBookingDurationChange = (nextDurRaw: number) => {
    const maxDur = getPeriodMaxDuration(bookingType);
    const safeDur = Math.max(1, Math.min(maxDur, Math.round(nextDurRaw) || 1));
    setDurationCount(safeDur);
    if (/^\d{4}-\d{2}-\d{2}$/.test(checkInDate)) {
      setCheckOutDate(addPeriodToIsoDate(checkInDate, bookingType, safeDur));
    }
  };

  const selectedUnitPrice = useMemo(() => {
    if (!selectedApartment) return 0;
    return getUnitPriceForPeriod(selectedApartment, bookingType);
  }, [selectedApartment, bookingType]);

  // Hidden automatic 5% renter + 5% owner (10% total) pricing calculation
  const bookingPricing = useMemo(() => {
    const safeCount = Math.max(1, Math.round(Number(durationCount) || 1));
    return calculateApartmentBookingPricing(selectedUnitPrice * safeCount);
  }, [selectedUnitPrice, durationCount]);

  const estimatedBookingTotal = bookingPricing.renterTotalEgp;

  // Photo multi-upload handler (1 to 6 photos)
  const handlePhotoFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const remainingSlots = 6 - formPhotos.length;
    if (remainingSlots <= 0) {
      setFormFeedback({ type: 'error', text: 'الحد الأقصى 6 صور للشقة الواحدة.' });
      return;
    }

    setUploadingPhotos(true);
    setFormFeedback(null);
    try {
      const toProcess = files.slice(0, remainingSlots);
      const compressed: string[] = [];
      for (const file of toProcess) {
        const { dataUrl } = await compressImageFileToDataUrl(file, 88000);
        compressed.push(dataUrl);
      }
      setFormPhotos((prev) => [...prev, ...compressed].slice(0, 6));
    } catch {
      setFormFeedback({
        type: 'error',
        text: 'تعذر معالجة إحدى الصور. يرجى اختيار صور بصيغة JPG أو PNG.',
      });
    } finally {
      setUploadingPhotos(false);
    }
  };

  const toggleAmenity = (amenityId: string) => {
    setFormAmenities((prev) =>
      prev.includes(amenityId)
        ? prev.filter((id) => id !== amenityId)
        : prev.length < 10
          ? [...prev, amenityId]
          : prev
    );
  };

  // Live anti-fraud warning if owner types a phone number in public fields
  const liveContactCheck = useMemo(() => {
    return detectProhibitedContactInfo(`${formTitle} ${formDescription} ${formDistanceToSea}`);
  }, [formTitle, formDescription, formDistanceToSea]);

  // Submit new apartment listing (atomic batch: PII-free apartmentListings + private apartmentContacts)
  const handleSubmitListing = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormFeedback(null);

    if (!userSignedIn || !userUid) {
      onRequireAuth();
      return;
    }

    const cleanTitle = formTitle.trim();
    const cleanDesc = formDescription.trim();
    const cleanDist = formDistanceToSea.trim();
    const cleanOwnerName = formOwnerName.trim();
    const cleanOwnerPhone = formOwnerPhone.trim();

    if (cleanTitle.length < 6) {
      setFormFeedback({ type: 'error', text: 'يرجى كتابة عنوان واضح للشقة (6 أحرف على الأقل).' });
      return;
    }
    if (cleanDesc.length < 15) {
      setFormFeedback({ type: 'error', text: 'يرجى كتابة تفاصيل الشقة بوضوح (15 حرفاً على الأقل).' });
      return;
    }

    const contactCheck = detectProhibitedContactInfo(`${cleanTitle} ${cleanDesc} ${cleanDist}`);
    if (contactCheck.blocked) {
      setFormFeedback({
        type: 'error',
        text: `${contactCheck.reasonAr} اكتب رقم تواصلك فقط في الخانة السرية المخصصة للمشرف بالأسفل.`,
      });
      return;
    }

    if (!allowDaily && !allowMonthly && !allowAnnual) {
      setFormFeedback({ type: 'error', text: 'يرجى تفعيل نظام إيجار واحد على الأقل (يومي أو شهري أو سنوي).' });
      return;
    }

    const dailyPrice = allowDaily ? Math.round(Number(formDailyPrice) || 0) : 0;
    const monthlyPrice = allowMonthly ? Math.round(Number(formMonthlyPrice) || 0) : 0;
    const annualPrice = allowAnnual ? Math.round(Number(formAnnualPrice) || 0) : 0;

    if (allowDaily && (dailyPrice < 100 || dailyPrice > 100000)) {
      setFormFeedback({ type: 'error', text: 'يرجى إدخال سعر اليوم بشكل صحيح (بين 100 و 100,000 ج.م).' });
      return;
    }
    if (allowMonthly && (monthlyPrice < 500 || monthlyPrice > 500000)) {
      setFormFeedback({ type: 'error', text: 'يرجى إدخال سعر الشهر بشكل صحيح (بين 500 و 500,000 ج.م).' });
      return;
    }
    if (allowAnnual && (annualPrice < 5000 || annualPrice > 5000000)) {
      setFormFeedback({ type: 'error', text: 'يرجى إدخال سعر السنة بشكل صحيح (بين 5,000 و 5,000,000 ج.م).' });
      return;
    }

    const areaSqm = Math.round(Number(formAreaSqm) || 0);
    if (areaSqm < 25 || areaSqm > 1000) {
      setFormFeedback({ type: 'error', text: 'يرجى إدخال مساحة الشقة بالمتر المربع (بين 25 و 1000 م²).' });
      return;
    }

    if (formPhotos.length < 1) {
      setFormFeedback({ type: 'error', text: 'يرجى إرفاق صورة واحدة على الأقل للشقة (حتى 6 صور).' });
      return;
    }

    if (cleanOwnerName.length < 2) {
      setFormFeedback({ type: 'error', text: 'يرجى إدخال اسم المالك للمشرف.' });
      return;
    }
    const phoneDigits = cleanOwnerPhone.replace(/[^\d]/g, '');
    if (phoneDigits.length < 8 || cleanOwnerPhone.length > 25) {
      setFormFeedback({
        type: 'error',
        text: 'يرجى إدخال رقم تواصل صحيح في الخانة السرية حتى يتمكن المشرف من التواصل معك.',
      });
      return;
    }

    if (!listingTermsAccepted) {
      setFormFeedback({
        type: 'error',
        text: 'يرجى قراءة والموافقة على شروط وأحكام سند تأجير وإدارة الشقق وسياسة الحجز الحصري قبل إرسال الإعلان.',
      });
      return;
    }

    setSubmittingListing(true);
    try {
      const firstWord = cleanOwnerName.split(/\s+/)[0] || 'مالك';
      const safeOwnerLabel = detectProhibitedContactInfo(firstWord).blocked
        ? 'مالك موثّق'
        : `مالك موثّق · ${firstWord}`.slice(0, 55);

      const newListingRef = doc(collection(db, 'apartmentListings'));
      const contactRef = doc(db, 'apartmentContacts', newListingRef.id);
      const listingNumber = generateListingNumber();

      const batch = writeBatch(db);
      batch.set(newListingRef, {
        listingNumber,
        ownerId: userUid,
        ownerDisplayLabel: safeOwnerLabel,
        title: cleanTitle,
        rentalType: deriveRentalType(allowDaily, allowMonthly, allowAnnual),
        dailyPriceEgp: dailyPrice,
        monthlyPriceEgp: monthlyPrice,
        annualPriceEgp: annualPrice,
        cityArea: formArea,
        distanceToSea: cleanDist,
        bedrooms: formBedrooms,
        bathrooms: formBathrooms,
        areaSqm,
        floorNumber: formFloor,
        furnishing: formFurnishing,
        amenities: formAmenities,
        description: cleanDesc,
        photoUrls: formPhotos,
        status: 'pending',
        supervisorNote: '',
        rejectionReason: '',
        handledByName: '',
        acceptedTerms: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(contactRef, {
        listingId: newListingRef.id,
        ownerId: userUid,
        ownerName: cleanOwnerName,
        ownerPhone: cleanOwnerPhone,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();

      setFormTitle('');
      setFormDailyPrice('');
      setFormMonthlyPrice('');
      setFormAnnualPrice('');
      setFormDescription('');
      setFormPhotos([]);
      setListingTermsAccepted(false);
      setFormFeedback({
        type: 'success',
        text: `تم إرسال إعلان شقتك بنجاح برقم (#${listingNumber}) إلى المشرف المختص للمراجعة والاعتماد. رقم تواصلك محفوظ بسرية تامة ولن يظهر للعملاء.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'apartmentListings');
      setFormFeedback({
        type: 'error',
        text: 'تعذر إرسال الإعلان حالياً. تأكد من عدم وجود أرقام اتصال في العنوان أو الوصف وحاول مجدداً.',
      });
    } finally {
      setSubmittingListing(false);
    }
  };

  // Submit mediated booking request (daily / monthly / annual + from-to date range)
  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApartment) return;
    setBookingFeedback(null);

    if (!userSignedIn || !userUid) {
      onRequireAuth();
      return;
    }

    if (selectedApartment.ownerId === userUid) {
      setBookingFeedback({ type: 'error', text: 'لا يمكنك تقديم طلب حجز على شقتك الخاصة.' });
      return;
    }

    const cleanName = renterName.trim();
    const cleanPhone = renterPhone.trim();
    const cleanNotes = renterNotes.trim();
    const maxDur = getPeriodMaxDuration(bookingType);
    const safeDuration = Math.max(1, Math.min(maxDur, Math.round(Number(durationCount) || 1)));
    const safeGuests = Math.max(1, Math.min(20, Math.round(Number(guestsCount) || 1)));

    if (cleanName.length < 2) {
      setBookingFeedback({ type: 'error', text: 'يرجى إدخال اسمك الكامل.' });
      return;
    }
    if (cleanPhone.replace(/[^\d]/g, '').length < 8) {
      setBookingFeedback({ type: 'error', text: 'يرجى إدخال رقم موبايل صحيح ليتواصل معك المشرف.' });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(checkInDate)) {
      setBookingFeedback({ type: 'error', text: 'يرجى اختيار تاريخ بداية الإيجار.' });
      return;
    }
    const resolvedCheckOut =
      /^\d{4}-\d{2}-\d{2}$/.test(checkOutDate) && checkOutDate > checkInDate
        ? checkOutDate
        : addPeriodToIsoDate(checkInDate, bookingType, safeDuration);

    const unitPrice = getUnitPriceForPeriod(selectedApartment, bookingType);
    const minValid = bookingType === 'daily' ? 100 : bookingType === 'monthly' ? 500 : 5000;
    if (unitPrice < minValid) {
      setBookingFeedback({ type: 'error', text: 'نوع الإيجار المختار غير متاح لهذه الشقة.' });
      return;
    }

    if (hasDateRangeOverlap(checkInDate, resolvedCheckOut, selectedApartmentBlocks)) {
      setBookingFeedback({
        type: 'error',
        text: 'التواريخ المختارة متضاربة مع أيام محجوزة أو مغلقة في تقويم الشقة. يرجى اختيار تواريخ متاحة.',
      });
      return;
    }

    if (!bookingTermsAccepted) {
      setBookingFeedback({
        type: 'error',
        text: 'يرجى الموافقة على شروط وأحكام سند تأجير الشقق وسياسة الحجز الحصري قبل إرسال الطلب.',
      });
      return;
    }

    setSubmittingBooking(true);
    try {
      const bookingNumber = generateBookingNumber();
      const aptPricing = calculateApartmentBookingPricing(unitPrice * safeDuration);
      const bookingRef = doc(collection(db, 'apartmentBookings'));
      const summaryRef = doc(db, 'apartmentBookingSummaries', bookingRef.id);
      const calendarBlockRef = doc(db, 'apartmentCalendarBlocks', bookingRef.id);
      const firstWordName = cleanName.split(/\s+/)[0] || 'مستأجر';
      const safeRenterLabel = `${firstWordName} (عبر سند)`.slice(0, 60);

      const batch = writeBatch(db);
      batch.set(bookingRef, {
        bookingNumber,
        listingId: selectedApartment.id,
        listingNumber: selectedApartment.listingNumber,
        apartmentTitle: selectedApartment.title,
        cityArea: selectedApartment.cityArea,
        ownerId: selectedApartment.ownerId,
        renterId: userUid,
        renterName: cleanName,
        renterPhone: cleanPhone,
        paymentMethod: bookingPaymentMethod,
        bookingType,
        unitPriceEgp: unitPrice,
        checkInDate,
        checkOutDate: resolvedCheckOut,
        durationCount: safeDuration,
        guestsCount: safeGuests,
        baseRentEgp: aptPricing.baseRentEgp,
        renterFeeEgp: aptPricing.renterFeeEgp,
        ownerFeeEgp: aptPricing.ownerFeeEgp,
        totalAppFeeEgp: aptPricing.totalAppFeeEgp,
        ownerNetPayoutEgp: aptPricing.ownerNetPayoutEgp,
        estimatedTotalEgp: aptPricing.renterTotalEgp,
        acceptedTerms: true,
        renterNotes: cleanNotes,
        status: 'pending',
        supervisorNote: '',
        handledByName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      // PII-free owner booking mirror (strictly excludes renterPhone)
      batch.set(summaryRef, {
        bookingNumber,
        listingId: selectedApartment.id,
        listingNumber: selectedApartment.listingNumber,
        apartmentTitle: selectedApartment.title,
        cityArea: selectedApartment.cityArea,
        ownerId: selectedApartment.ownerId,
        renterId: userUid,
        renterDisplayLabel: safeRenterLabel,
        bookingType,
        checkInDate,
        checkOutDate: resolvedCheckOut,
        durationCount: safeDuration,
        guestsCount: safeGuests,
        ownerNetPayoutEgp: aptPricing.ownerNetPayoutEgp,
        status: 'pending',
        supervisorNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      // PII-free public availability calendar block
      batch.set(calendarBlockRef, {
        listingId: selectedApartment.id,
        bookingId: bookingRef.id,
        ownerId: selectedApartment.ownerId,
        renterId: userUid,
        checkInDate,
        checkOutDate: resolvedCheckOut,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      const payOutcome = await finalizeServicePaymentAfterBooking({
        serviceType: 'apartment',
        requestId: bookingRef.id,
        requestNumber: bookingNumber,
        customerId: userUid,
        customerName: cleanName,
        customerPhone: cleanPhone,
        customerEmail: userProfile?.email || '',
        customerAddress: `${selectedApartment.cityArea} - ${selectedApartment.title}`.slice(0, 240),
        paymentMethod: bookingPaymentMethod,
        amountEgp: aptPricing.renterTotalEgp,
        transferDraft: bookingTransferDraft,
      }).catch(() => ({} as { noticeAr?: string }));

      void sendSanadNotification({
        recipientScope: 'sanad_apartments',
        senderUid: userUid,
        category: 'apartments',
        title: `طلب حجز شقة جديد #${bookingNumber}`,
        body: `شقة «${selectedApartment.title}» من ${checkInDate} إلى ${resolvedCheckOut} (${formatEgp(aptPricing.renterTotalEgp)})`,
        targetPage: 'sanad_apartments',
        targetTab: 'supervisor',
        refId: bookingNumber,
      });
      void sendSanadNotification({
        recipientUid: selectedApartment.ownerId,
        senderUid: userUid,
        category: 'apartments',
        title: `طلب حجز جديد على شقتك #${bookingNumber}`,
        body: `فترة الحجز: ${checkInDate} ← ${resolvedCheckOut} لشقة «${selectedApartment.title}» — جاري تنسيق مشرف سند معك.`,
        targetPage: 'sanad_apartments',
        targetTab: 'remote_hub',
        refId: bookingNumber,
      });

      setBookingFeedback({
        type: 'success',
        text: `تم إرسال طلب الحجز بنجاح (#${bookingNumber}) للفترة من ${checkInDate} إلى ${resolvedCheckOut}. ${
          payOutcome.noticeAr ||
          'وصل تنبيه فوري للمشرف المختص وسيتواصل مع صاحب الشقة لتأكيد الحجز وإشعارك فوراً.'
        }`,
      });
      setRenterNotes('');
      setBookingTermsAccepted(false);
      setBookingTransferDraft(DEFAULT_SERVICE_TRANSFER_DRAFT);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'apartmentBookings');
      setBookingFeedback({
        type: 'error',
        text: 'تعذر إرسال طلب الحجز حالياً. يرجى المحاولة مجدداً.',
      });
    } finally {
      setSubmittingBooking(false);
    }
  };

  // Owner toggles own approved listing between available & rented
  const handleOwnerToggleRented = async (listing: ApartmentListing) => {
    const nextStatus: ApartmentListingStatus = listing.status === 'rented' ? 'approved' : 'rented';
    setBusyActionId(listing.id);
    try {
      await updateDoc(doc(db, 'apartmentListings', listing.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `apartmentListings/${listing.id}`);
    } finally {
      setBusyActionId(null);
    }
  };

  const handleDeleteListing = async (listingId: string) => {
    setBusyActionId(listingId);
    try {
      await deleteDoc(doc(db, 'apartmentListings', listingId));
      try {
        await deleteDoc(doc(db, 'apartmentContacts', listingId));
      } catch {
        // Ignore if contact already removed
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `apartmentListings/${listingId}`);
    } finally {
      setBusyActionId(null);
    }
  };

  const handleRenterCancelBooking = async (bookingId: string) => {
    setBusyActionId(bookingId);
    try {
      await updateDoc(doc(db, 'apartmentBookings', bookingId), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      try {
        await updateDoc(doc(db, 'apartmentBookingSummaries', bookingId), {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Legacy booking before summary sync; ignore cleanly
      }
      try {
        await updateDoc(doc(db, 'apartmentCalendarBlocks', bookingId), {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Legacy booking before calendar blocks; ignore cleanly
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `apartmentBookings/${bookingId}`);
    } finally {
      setBusyActionId(null);
    }
  };

  // Supervisor listing decision
  const handleSupervisorListingDecision = async (
    listing: ApartmentListing,
    nextStatus: ApartmentListingStatus
  ) => {
    setBusyActionId(listing.id);
    try {
      const note = (supListingNotes[listing.id] ?? listing.supervisorNote ?? '').trim().slice(0, 400);
      const rejectReason =
        nextStatus === 'rejected'
          ? (supRejectReasons[listing.id] ?? listing.rejectionReason ?? 'لم تستوفِ الشقة شروط المراجعة.').trim().slice(0, 300)
          : '';
      await updateDoc(doc(db, 'apartmentListings', listing.id), {
        status: nextStatus,
        supervisorNote: note,
        rejectionReason: rejectReason,
        handledByName: supervisorDisplayName || 'مشرف سند شقق',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `apartmentListings/${listing.id}`);
    } finally {
      setBusyActionId(null);
    }
  };

  // Supervisor booking decision
  const handleSupervisorBookingDecision = async (
    booking: ApartmentBooking,
    nextStatus: ApartmentBookingStatus,
    alsoMarkApartmentRented = false
  ) => {
    setBusyActionId(booking.id);
    try {
      const note = (supBookingNotes[booking.id] ?? booking.supervisorNote ?? '').trim().slice(0, 400);
      await updateDoc(doc(db, 'apartmentBookings', booking.id), {
        status: nextStatus,
        supervisorNote: note,
        handledByName: supervisorDisplayName || 'مشرف سند شقق',
        updatedAt: serverTimestamp(),
      });
      try {
        await updateDoc(doc(db, 'apartmentBookingSummaries', booking.id), {
          status: nextStatus,
          supervisorNote: note,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Legacy booking before summary sync; ignore cleanly
      }
      try {
        const nextBlockStatus =
          nextStatus === 'confirmed' || nextStatus === 'completed'
            ? 'confirmed'
            : nextStatus === 'cancelled'
              ? 'cancelled'
              : 'pending';
        await updateDoc(doc(db, 'apartmentCalendarBlocks', booking.id), {
          status: nextBlockStatus,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Legacy booking before calendar blocks; ignore cleanly
      }
      if (alsoMarkApartmentRented) {
        await updateDoc(doc(db, 'apartmentListings', booking.listingId), {
          status: 'rented',
          supervisorNote: note || `تم الحجز برقم #${booking.bookingNumber}`,
          rejectionReason: '',
          handledByName: supervisorDisplayName || 'مشرف سند شقق',
          updatedAt: serverTimestamp(),
        });
      }

      const statusLabel = APARTMENT_BOOKING_STATUS_META[nextStatus]?.labelAr || nextStatus;
      if (userUid) {
        void sendSanadNotification({
          recipientUid: booking.renterId,
          senderUid: userUid,
          category: 'apartments',
          title: `تحديث حجز الشقة #${booking.bookingNumber}: ${statusLabel}`,
          body: note
            ? `${booking.apartmentTitle} — ${note}`
            : `تم تحديث حالة حجزك في «${booking.apartmentTitle}» (${booking.checkInDate}) إلى ${statusLabel}.`,
          targetPage: 'sanad_apartments',
          targetTab: 'my_activity',
          refId: booking.bookingNumber,
        });
        void sendSanadNotification({
          recipientUid: booking.ownerId,
          senderUid: userUid,
          category: 'apartments',
          title: `تحديث حجز شقتك #${booking.bookingNumber}: ${statusLabel}`,
          body: `شقة «${booking.apartmentTitle}» (${booking.checkInDate} ← ${booking.checkOutDate || ''}) — ${statusLabel}.`,
          targetPage: 'sanad_apartments',
          targetTab: 'remote_hub',
          refId: booking.bookingNumber,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `apartmentBookings/${booking.id}`);
    } finally {
      setBusyActionId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-5 lg:px-6 pb-16 pt-3 space-y-6" dir="rtl">
      {/* Editorial Mediterranean Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-[#0F2438] text-white border border-slate-200/20">
        <img
          src={apartmentsHeroImg}
          alt="شقق مصيفية وسنوية في مرسى مطروح بإطلالة بحرية"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-l from-[#0B1D2E]/95 via-[#0F2438]/80 to-[#0F2438]/40" />

        <div className="relative z-10 p-5 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-sky-200 tracking-wide">
              <Building2 className="w-4 h-4 text-sky-300 shrink-0" />
              <span>سند شقق إيجار يومي · شهري · سنوي · مرسى مطروح والساحل</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold leading-tight tracking-tight">
              إيجار باليوم أو الشهر أو السنة — أو اطلب شقتك بمواصفاتك
            </h1>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-xl">
              اختر مدتك من تاريخ إلى تاريخ بدقة، أو أرسل مواصفات وإيجار الشقة التي تبحث عنها لتُنشر في صفحة «مطلوب للإيجار» بعد مراجعة المشرف، ويتواصل معك المشرف فور توافرها لدى الملاك بأمان تام.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setActiveTab('browse')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-sm font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Search className="w-4 h-4" />
                <span>تصفح الشقق المعتمدة</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpenWantedFormInitially(true);
                  setActiveTab('wanted');
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ClipboardList className="w-4 h-4" />
                <span>مطلوب للإيجار / اطلب شقة</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('add')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-xs border border-white/25 text-white text-sm font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>اعرض شقتك للإيجار</span>
              </button>
              <button
                type="button"
                onClick={() => setShowTermsModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-sky-100 text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>الشروط والأحكام</span>
              </button>
              <button
                type="button"
                onClick={onBackToStore}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-slate-200 hover:text-white hover:bg-white/10 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>العودة للمتجر</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-5 sm:gap-7 text-xs text-slate-200 border-t lg:border-t-0 lg:border-r border-white/15 pt-4 lg:pt-0 lg:pr-6">
            <div>
              <div className="font-mono-nums text-2xl font-extrabold text-white">
                {publicListings.filter((l) => l.status === 'approved').length}
              </div>
              <div className="text-slate-300 mt-0.5">شقة متاحة الآن</div>
            </div>
            <div>
              <div className="font-mono-nums text-2xl font-extrabold text-amber-300">
                {publicWantedRequests.filter((w) => w.status === 'approved' || w.status === 'matched').length}
              </div>
              <div className="text-slate-300 mt-0.5">مطلوب للإيجار</div>
            </div>
            <div>
              <div className="flex items-center gap-1 text-emerald-300 font-extrabold text-sm">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>100% وساطة</span>
              </div>
              <div className="text-slate-300 mt-0.5">بدون كشف الأرقام</div>
            </div>
          </div>
        </div>
      </section>

      {/* Primary Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('browse')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs sm:text-sm font-extrabold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'browse'
              ? 'border-[#0369A1] text-[#0369A1] bg-sky-50/70'
              : 'border-transparent text-slate-600 hover:text-[#13202C] hover:bg-slate-50'
          }`}
        >
          <Home className="w-4 h-4 shrink-0" />
          <span>تصفح الشقق ({publicListings.length})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setOpenWantedFormInitially(false);
            setActiveTab('wanted');
          }}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs sm:text-sm font-extrabold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'wanted'
              ? 'border-amber-600 text-amber-800 bg-amber-50/80'
              : 'border-transparent text-slate-600 hover:text-[#13202C] hover:bg-slate-50'
          }`}
        >
          <ClipboardList className="w-4 h-4 shrink-0" />
          <span>مطلوب للإيجار ({publicWantedRequests.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('add')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs sm:text-sm font-extrabold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'add'
              ? 'border-[#0369A1] text-[#0369A1] bg-sky-50/70'
              : 'border-transparent text-slate-600 hover:text-[#13202C] hover:bg-slate-50'
          }`}
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>اعرض شقتك للإيجار</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('my_activity')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs sm:text-sm font-extrabold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'my_activity'
              ? 'border-[#0369A1] text-[#0369A1] bg-sky-50/70'
              : 'border-transparent text-slate-600 hover:text-[#13202C] hover:bg-slate-50'
          }`}
        >
          <KeyRound className="w-4 h-4 shrink-0" />
          <span>
            شققي وطلباتي
            {myListings.length + myBookings.length + myWantedRequests.length + myWantedOffers.length > 0
              ? ` (${myListings.length + myBookings.length + myWantedRequests.length + myWantedOffers.length})`
              : ''}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('remote_hub')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs sm:text-sm font-extrabold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'remote_hub'
              ? 'border-[#0F766E] text-[#0F766E] bg-teal-50/70'
              : 'border-transparent text-slate-600 hover:text-[#13202C] hover:bg-slate-50'
          }`}
        >
          <Building2 className="w-4 h-4 shrink-0" />
          <span>إدارة الشقة عن بُعد</span>
        </button>

        {isSupervisor && (
          <button
            type="button"
            onClick={() => setActiveTab('supervisor')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs sm:text-sm font-extrabold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'supervisor'
                ? 'border-amber-600 text-amber-800 bg-amber-50/80'
                : 'border-transparent text-slate-600 hover:text-[#13202C] hover:bg-slate-50'
            }`}
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>لوحة مشرف الشقق</span>
            {totalSupervisorPendingCount > 0 && (
              <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold leading-none">
                {totalSupervisorPendingCount}
              </span>
            )}
          </button>
        )}
      </div>

      {/* ================================================================ */}
      {/* TAB 1: BROWSE APPROVED APARTMENTS                                */}
      {/* ================================================================ */}
      {activeTab === 'browse' && (
        <div className="space-y-5">
          {/* Compact Single-Row Filter Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث باسم المنطقة، الشاطئ، أو وصف الشقة..."
                className="w-full pr-9 pl-3 py-2 rounded-xl border border-slate-200 text-sm text-[#13202C] focus:outline-none focus:border-[#0369A1]"
              />
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <div className="inline-flex rounded-xl bg-slate-100 p-1 shrink-0">
                {(
                  [
                    { id: 'all', label: 'الكل' },
                    { id: 'daily', label: 'يومي' },
                    { id: 'monthly', label: 'شهري' },
                    { id: 'annual', label: 'سنوي' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setFilterRentalType(mode.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
                      filterRentalType === mode.id
                        ? 'bg-white text-[#0369A1] shadow-2xs'
                        : 'text-slate-600 hover:text-[#13202C]'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              <select
                value={filterArea}
                onChange={(e) => setFilterArea(e.target.value)}
                aria-label="تصفية حسب المنطقة"
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-[#13202C] focus:outline-none focus:border-[#0369A1]"
              >
                <option value="all">كل المناطق والشواطئ</option>
                {APARTMENT_AREAS_LIST.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>

              <select
                value={filterMinBedrooms}
                onChange={(e) => setFilterMinBedrooms(Number(e.target.value))}
                aria-label="عدد الغرف"
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-[#13202C] focus:outline-none focus:border-[#0369A1]"
              >
                <option value={0}>كل الغرف</option>
                <option value={1}>1 غرفة فأكثر</option>
                <option value={2}>2 غرفة فأكثر</option>
                <option value={3}>3 غرف فأكثر</option>
                <option value={4}>4 غرف فأكثر</option>
              </select>
            </div>
          </div>

          {/* Apartments Grid */}
          {loadingPublic ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {[1, 2, 3].map((n) => (
                <div key={n} className="bg-white rounded-2xl border border-slate-200 overflow-hidden animate-pulse">
                  <div className="aspect-[16/10] bg-slate-200" />
                  <div className="p-4 space-y-3">
                    <div className="h-4 bg-slate-200 rounded w-3/4" />
                    <div className="h-3 bg-slate-100 rounded w-1/2" />
                    <div className="h-9 bg-slate-100 rounded-xl w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredPublicListings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
              <Building2 className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-base font-extrabold text-[#13202C]">
                لا توجد شقق مطابقة لخيارات البحث حالياً
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                جرّب تغيير المنطقة أو نوع الإيجار، أو كن أول من يعرض شقته المصيفية أو السنوية ليراجعها المشرف وينشرها هنا.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('add')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0369A1] text-white text-xs font-extrabold hover:bg-[#075985] transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>اعرض شقتك الآن</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredPublicListings.map((apt) => {
                const isRented = apt.status === 'rented';
                const cover = apt.photoUrls?.[0] || apartmentsHeroImg;
                return (
                  <article
                    key={apt.id}
                    className="group bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col justify-between hover:border-sky-300 hover:shadow-md transition-all"
                  >
                    <div>
                      <div
                        className="relative aspect-[16/10] bg-slate-100 overflow-hidden cursor-pointer"
                        onClick={() => openApartmentModal(apt)}
                      >
                        <img
                          src={cover}
                          alt={apt.title}
                          loading="lazy"
                          className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
                            isRented ? 'opacity-70 grayscale-[25%]' : ''
                          }`}
                        />
                        <div className="absolute top-3 right-3 flex items-center gap-1.5">
                          <span className="px-2.5 py-1 rounded-lg bg-[#0F2438]/85 text-white text-[11px] font-extrabold backdrop-blur-xs">
                            {APARTMENT_RENTAL_TYPE_LABELS[apt.rentalType]}
                          </span>
                          {isRented && (
                            <span className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-extrabold">
                              تم التأجير
                            </span>
                          )}
                        </div>
                        <div className="absolute bottom-3 left-3 px-2 py-1 rounded-lg bg-black/65 text-white text-[11px] font-bold inline-flex items-center gap-1">
                          <Camera className="w-3.5 h-3.5" />
                          <span className="font-mono-nums">{apt.photoUrls.length}</span>
                        </div>
                      </div>

                      <div className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm sm:text-base font-extrabold text-[#13202C] line-clamp-1">
                            {apt.title}
                          </h3>
                          <span className="font-mono-nums text-[11px] text-slate-400 shrink-0">
                            {apt.listingNumber}
                          </span>
                        </div>

                        <p className="text-xs text-slate-600 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#0369A1] shrink-0" />
                          <span className="truncate">
                            {apt.cityArea}
                            {apt.distanceToSea ? ` · ${apt.distanceToSea}` : ''}
                          </span>
                        </p>

                        <p className="text-xs text-slate-500 font-medium">
                          {apt.bedrooms} غرف · {apt.bathrooms} حمام · {apt.areaSqm} م² · {apt.floorNumber} ·{' '}
                          {APARTMENT_FURNISHING_LABELS[apt.furnishing]}
                        </p>

                        {/* Pricing Strip (Daily, Monthly, and/or Annual) */}
                        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                          {apt.dailyPriceEgp > 0 && (
                            <div>
                              <span className="font-mono-nums text-base font-extrabold text-[#0369A1]">
                                {formatEgp(apt.dailyPriceEgp)}
                              </span>
                              <span className="text-[11px] text-slate-500 mr-1">/ يوم</span>
                            </div>
                          )}
                          {(apt.monthlyPriceEgp ?? 0) > 0 && (
                            <div>
                              <span className="font-mono-nums text-base font-extrabold text-amber-700">
                                {formatEgp(apt.monthlyPriceEgp ?? 0)}
                              </span>
                              <span className="text-[11px] text-slate-500 mr-1">/ شهر</span>
                            </div>
                          )}
                          {apt.annualPriceEgp > 0 && (
                            <div>
                              <span className="font-mono-nums text-base font-extrabold text-emerald-700">
                                {formatEgp(apt.annualPriceEgp)}
                              </span>
                              <span className="text-[11px] text-slate-500 mr-1">/ سنة</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="px-4 pb-4 pt-1 space-y-2">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                        <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span className="truncate">الحجز والتأكيد حصرياً عبر مشرف سند</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openApartmentModal(apt)}
                        className={`w-full py-2.5 px-4 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                          isRented
                            ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            : 'bg-[#13202C] text-white hover:bg-[#0369A1]'
                        }`}
                      >
                        {isRented ? 'عرض تفاصيل الشقة (مؤجّرة حالياً)' : 'عرض الصور وطلب الحجز'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 1B: WANTED FOR RENT (مطلوب للإيجار)                          */}
      {/* ================================================================ */}
      {activeTab === 'wanted' && (
        <ApartmentWantedPublicTab
          userSignedIn={userSignedIn}
          userUid={userUid}
          userProfile={userProfile}
          publicWantedRequests={publicWantedRequests}
          loadingWanted={loadingWanted}
          myListings={myListings}
          myWantedOffers={myWantedOffers}
          defaultShowForm={openWantedFormInitially}
          onRequireAuth={onRequireAuth}
          onOpenTerms={() => setShowTermsModal(true)}
        />
      )}

      {/* ================================================================ */}
      {/* TAB 2: ADD APARTMENT LISTING (OWNER SUBMISSION)                  */}
      {/* ================================================================ */}
      {activeTab === 'add' && (
        <div className="max-w-4xl mx-auto">
          {!userSignedIn ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
              <Lock className="w-9 h-9 text-[#0369A1] mx-auto" />
              <h2 className="text-lg font-extrabold text-[#13202C]">سجّل دخولك أولاً لعرض شقتك للإيجار</h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                لضمان مصداقية الإعلانات وحماية المؤجر والمستأجر، يلزم تسجيل الدخول لحسابك في سند قبل إرسال تفاصيل وصور الشقة للمشرف المختص.
              </p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="px-5 py-2.5 rounded-xl bg-[#0369A1] text-white text-sm font-extrabold hover:bg-[#075985] transition-colors cursor-pointer"
              >
                تسجيل الدخول / إنشاء حساب
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmitListing}
              className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-7 space-y-6"
            >
              <div className="space-y-1.5 border-b border-slate-100 pb-4">
                <h2 className="text-lg sm:text-xl font-extrabold text-[#13202C]">
                  عرض شقة للإيجار (يومي · شهري · سنوي)
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  اختر نظاماً واحداً أو أكثر (باليوم، بالشهر، بالسنة) وأدخل تفاصيل وصور الشقة. سيصل طلبك للمشرف المختص لمراجعته والموافقة عليه قبل ظهوره على التطبيق.
                </p>
              </div>

              {/* Anti-fraud privacy notice & strict no-phone warning */}
              <div className="rounded-xl bg-amber-50 border border-amber-300 p-4 flex items-start gap-3 text-xs text-amber-950">
                <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-1.5 leading-relaxed">
                  <div className="font-extrabold text-amber-950">
                    ملحوظة هامة: يُمنع وضع أي أرقام تليفونات في الإعلان لضمان الحقوق وعدم الاحتيال بين الطرفين
                  </div>
                  <p className="text-amber-900">
                    يُرجى عدم كتابة أي رقم هاتف أو رابط واتساب أو حساب شخصي داخل عنوان الشقة أو وصفها أو على الصور. يُحفظ رقم تواصلك فقط في الخانة السرية بالأسفل ليظهر للمشرف المختص وحده، وتتم جميع الحجوزات والتأكيدات حصرياً عبر تطبيق سند حمايةً لحق المؤجر والمستأجر.
                  </p>
                </div>
              </div>

              {/* Rental Mode Multi-Selection */}
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-[#13202C]">
                  أنظمة الإيجار المتاحة لشقتك (اختر واحداً أو أكثر) *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setAllowDaily((v) => !v)}
                    className={`p-3 rounded-xl border text-right transition-colors cursor-pointer ${
                      allowDaily
                        ? 'border-[#0369A1] bg-sky-50 text-[#0369A1]'
                        : 'border-slate-200 hover:border-slate-300 text-[#13202C]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-extrabold">مصيفي (باليوم)</span>
                      <span className={`text-[10px] font-extrabold ${allowDaily ? 'text-[#0369A1]' : 'text-slate-400'}`}>
                        {allowDaily ? 'مفعّل ✓' : 'غير مفعّل'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">تحديد سعر اليوم</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAllowMonthly((v) => !v)}
                    className={`p-3 rounded-xl border text-right transition-colors cursor-pointer ${
                      allowMonthly
                        ? 'border-amber-600 bg-amber-50 text-amber-900'
                        : 'border-slate-200 hover:border-slate-300 text-[#13202C]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-extrabold">شهري (بالشهر)</span>
                      <span className={`text-[10px] font-extrabold ${allowMonthly ? 'text-amber-700' : 'text-slate-400'}`}>
                        {allowMonthly ? 'مفعّل ✓' : 'غير مفعّل'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">تحديد سعر الشهر</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAllowAnnual((v) => !v)}
                    className={`p-3 rounded-xl border text-right transition-colors cursor-pointer ${
                      allowAnnual
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                        : 'border-slate-200 hover:border-slate-300 text-[#13202C]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-extrabold">سنوي (بالسنة)</span>
                      <span className={`text-[10px] font-extrabold ${allowAnnual ? 'text-emerald-700' : 'text-slate-400'}`}>
                        {allowAnnual ? 'مفعّل ✓' : 'غير مفعّل'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">تحديد سعر السنة</div>
                  </button>
                </div>
              </div>

              {/* Dedicated Daily, Monthly & Annual Price Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className={!allowDaily ? 'opacity-50' : ''}>
                  <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                    سعر اليوم (ج.م / يوم) {allowDaily ? '*' : '(معطّل)'}
                  </label>
                  <input
                    type="number"
                    min={100}
                    max={100000}
                    step={50}
                    disabled={!allowDaily}
                    required={allowDaily}
                    value={allowDaily ? formDailyPrice : ''}
                    onChange={(e) => setFormDailyPrice(e.target.value)}
                    placeholder="مثال: 1500"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono-nums text-[#13202C] focus:outline-none focus:border-[#0369A1] disabled:bg-slate-100"
                  />
                </div>

                <div className={!allowMonthly ? 'opacity-50' : ''}>
                  <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                    سعر الشهر (ج.م / شهر) {allowMonthly ? '*' : '(معطّل)'}
                  </label>
                  <input
                    type="number"
                    min={500}
                    max={500000}
                    step={100}
                    disabled={!allowMonthly}
                    required={allowMonthly}
                    value={allowMonthly ? formMonthlyPrice : ''}
                    onChange={(e) => setFormMonthlyPrice(e.target.value)}
                    placeholder="مثال: 7500"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono-nums text-[#13202C] focus:outline-none focus:border-amber-600 disabled:bg-slate-100"
                  />
                </div>

                <div className={!allowAnnual ? 'opacity-50' : ''}>
                  <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                    سعر السنة (ج.م / سنة) {allowAnnual ? '*' : '(معطّل)'}
                  </label>
                  <input
                    type="number"
                    min={5000}
                    max={5000000}
                    step={500}
                    disabled={!allowAnnual}
                    required={allowAnnual}
                    value={allowAnnual ? formAnnualPrice : ''}
                    onChange={(e) => setFormAnnualPrice(e.target.value)}
                    placeholder="مثال: 72000"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono-nums text-[#13202C] focus:outline-none focus:border-emerald-600 disabled:bg-slate-100"
                  />
                </div>
              </div>

              {/* Title & Area */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                    عنوان الإعلان *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={6}
                    maxLength={120}
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="مثال: شقة 3 غرف بحري مكيفة صف أول شاطئ روميل"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#13202C] focus:outline-none focus:border-[#0369A1]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                    المنطقة / الشاطئ *
                  </label>
                  <select
                    value={formArea}
                    onChange={(e) => setFormArea(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#13202C] focus:outline-none focus:border-[#0369A1]"
                  >
                    {APARTMENT_AREAS_LIST.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Specs Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                <div>
                  <label className="block text-xs font-extrabold text-[#13202C] mb-1">عدد الغرف *</label>
                  <select
                    value={formBedrooms}
                    onChange={(e) => setFormBedrooms(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-[#13202C]"
                  >
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>
                        {n} غرف
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#13202C] mb-1">الحمامات *</label>
                  <select
                    value={formBathrooms}
                    onChange={(e) => setFormBathrooms(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-[#13202C]"
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        {n} حمام
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#13202C] mb-1">المساحة (م²) *</label>
                  <input
                    type="number"
                    required
                    min={25}
                    max={1000}
                    value={formAreaSqm}
                    onChange={(e) => setFormAreaSqm(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-nums text-[#13202C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#13202C] mb-1">الدور *</label>
                  <select
                    value={formFloor}
                    onChange={(e) => setFormFloor(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-[#13202C]"
                  >
                    {APARTMENT_FLOOR_OPTIONS.map((fl) => (
                      <option key={fl} value={fl}>
                        {fl}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-xs font-extrabold text-[#13202C] mb-1">الفرش *</label>
                  <select
                    value={formFurnishing}
                    onChange={(e) => setFormFurnishing(e.target.value as ApartmentFurnishing)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-[#13202C]"
                  >
                    {(Object.keys(APARTMENT_FURNISHING_LABELS) as ApartmentFurnishing[]).map((key) => (
                      <option key={key} value={key}>
                        {APARTMENT_FURNISHING_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Distance to Sea */}
              <div>
                <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                  البعد عن البحر أو أقرب معلم
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={formDistanceToSea}
                  onChange={(e) => setFormDistanceToSea(e.target.value)}
                  placeholder="مثال: صف أول على البحر · 3 دقائق مشي لشاطئ روميل"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#13202C] focus:outline-none focus:border-[#0369A1]"
                />
              </div>

              {/* Amenities Checkboxes */}
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-[#13202C]">
                  المميزات والمرافق المتوفرة
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                  {APARTMENT_AMENITIES_META.map((am) => {
                    const selected = formAmenities.includes(am.id);
                    return (
                      <button
                        key={am.id}
                        type="button"
                        onClick={() => toggleAmenity(am.id)}
                        className={`px-3 py-2 rounded-xl border text-xs font-bold text-center transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#0369A1] bg-sky-50 text-[#0369A1]'
                            : 'border-slate-200 text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        {am.labelAr}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Detailed Description */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-extrabold text-[#13202C]">
                    تفاصيل الشقة بالكامل *
                  </label>
                  <span className="text-[11px] font-bold text-amber-800">
                    تنبيه: بدون كتابة أي أرقام تليفونات في الوصف
                  </span>
                </div>
                <textarea
                  required
                  minLength={15}
                  maxLength={1200}
                  rows={4}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="اكتب كل تفاصيل الشقة: التهوية، عدد السراير، الأجهزة المتوفرة، قربها من الخدمات والمواصلات، شروط التأجير (بدون أرقام هواتف)..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#13202C] focus:outline-none focus:border-[#0369A1]"
                />
                {liveContactCheck.blocked && (
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{liveContactCheck.reasonAr}</span>
                  </div>
                )}
              </div>

              {/* Multi-Photo Upload (1 to 6 photos) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-extrabold text-[#13202C]">
                    صور الشقة ({formPhotos.length}/6 صور) *
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-extrabold text-[#13202C] transition-colors cursor-pointer">
                    <Camera className="w-4 h-4 text-[#0369A1]" />
                    <span>{uploadingPhotos ? 'جاري ضغط الصور...' : 'إضافة صور الشقة'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={uploadingPhotos || formPhotos.length >= 6}
                      onChange={handlePhotoFilesSelected}
                      className="hidden"
                    />
                  </label>
                </div>

                {formPhotos.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {formPhotos.map((src, idx) => (
                      <div
                        key={idx}
                        className="relative aspect-[16/10] rounded-xl overflow-hidden border border-slate-200 bg-slate-100"
                      >
                        <img src={src} alt={`صورة الشقة ${idx + 1}`} className="w-full h-full object-cover" />
                        {idx === 0 && (
                          <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-[#0F2438]/85 text-white text-[10px] font-bold">
                            الصورة الرئيسية
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setFormPhotos((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label="حذف الصورة"
                          className="absolute top-2 left-2 w-7 h-7 rounded-lg bg-rose-600 text-white flex items-center justify-center hover:bg-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center text-xs text-slate-500">
                    ارفع من 1 إلى 6 صور واضحة للغرف، الريسبشن، المطبخ، والبلكونة (تُضغط الصور تلقائياً لسرعة التحميل).
                  </div>
                )}
              </div>

              {/* Strictly Private Owner Contact Box */}
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#13202C]">
                  <Lock className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>بيانات التواصل مع صاحب الشقة (سرية — تظهر للمشرف المختص فقط)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">اسم صاحب الشقة *</label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={120}
                      value={formOwnerName}
                      onChange={(e) => setFormOwnerName(e.target.value)}
                      placeholder="الاسم الثنائي أو الثلاثي"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#13202C]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      رقم الموبايل / واتساب (مخفي عن المستأجرين) *
                    </label>
                    <input
                      type="tel"
                      required
                      dir="ltr"
                      value={formOwnerPhone}
                      onChange={(e) => setFormOwnerPhone(e.target.value)}
                      placeholder="010xxxxxxxx"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono-nums text-left text-[#13202C]"
                    />
                  </div>
                </div>
              </div>

              {/* Mandatory Terms & Conditions Acceptance */}
              <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-3.5 space-y-2">
                <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-800 leading-relaxed">
                  <input
                    type="checkbox"
                    checked={listingTermsAccepted}
                    onChange={(e) => setListingTermsAccepted(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#0369A1] shrink-0"
                  />
                  <span>
                    أقرّ بموافقتي الكاملة على{' '}
                    <button
                      type="button"
                      onClick={() => setShowTermsModal(true)}
                      className="text-[#0369A1] underline font-extrabold hover:text-[#075985] cursor-pointer"
                    >
                      شروط وأحكام سند تأجير وإدارة الشقق
                    </button>{' '}
                    بما في ذلك شرط الحجز الحصري عبر التطبيق، وعدم وضع أي أرقام تليفونات في الإعلان، وسياسة الخصوصية وحماية البيانات.
                  </span>
                </label>
              </div>

              {formFeedback && (
                <div
                  className={`rounded-xl p-3.5 text-xs sm:text-sm font-bold border ${
                    formFeedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  {formFeedback.text}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <button
                  type="submit"
                  disabled={submittingListing || uploadingPhotos || liveContactCheck.blocked || !listingTermsAccepted}
                  className="px-6 py-3 rounded-xl bg-[#0369A1] hover:bg-[#075985] disabled:opacity-50 text-white text-sm font-extrabold transition-colors cursor-pointer"
                >
                  {submittingListing ? 'جاري إرسال الإعلان للمشرف...' : 'إرسال الشقة لمراجعة المشرف'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 3: MY LISTINGS & MY BOOKING REQUESTS                         */}
      {/* ================================================================ */}
      {activeTab === 'my_activity' && (
        <div className="space-y-6">
          {!userSignedIn ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
              <KeyRound className="w-9 h-9 text-[#0369A1] mx-auto" />
              <h2 className="text-lg font-extrabold text-[#13202C]">سجّل دخولك لمتابعة شققك وحجوزاتك</h2>
              <button
                type="button"
                onClick={onRequireAuth}
                className="px-5 py-2.5 rounded-xl bg-[#0369A1] text-white text-sm font-extrabold hover:bg-[#075985] transition-colors cursor-pointer"
              >
                تسجيل الدخول
              </button>
            </div>
          ) : (
            <>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* My Submitted Apartments */}
              <div className="space-y-3">
                <h2 className="text-base font-extrabold text-[#13202C] flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#0369A1]" />
                  <span>الشقق التي عرضتها ({myListings.length})</span>
                </h2>
                {myListings.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-500">
                    لم تقم بعرض أي شقة بعد. يمكنك إضافة شقتك من تبويب «اعرض شقتك للإيجار».
                  </div>
                ) : (
                  <div className="space-y-3">
                    {myListings.map((apt) => {
                      const meta = APARTMENT_LISTING_STATUS_META[apt.status];
                      return (
                        <div
                          key={apt.id}
                          className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="text-sm font-extrabold text-[#13202C] truncate">
                                {apt.title}
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5">
                                {apt.listingNumber} · {apt.cityArea} · {APARTMENT_RENTAL_TYPE_LABELS[apt.rentalType]}
                              </div>
                            </div>
                            <span
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-extrabold shrink-0 ${meta.bgClass} ${meta.textClass}`}
                            >
                              {meta.labelAr}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-4 text-xs font-bold">
                            {apt.dailyPriceEgp > 0 && (
                              <span className="font-mono-nums text-[#0369A1]">
                                اليوم: {formatEgp(apt.dailyPriceEgp)}
                              </span>
                            )}
                            {(apt.monthlyPriceEgp ?? 0) > 0 && (
                              <span className="font-mono-nums text-amber-700">
                                الشهر: {formatEgp(apt.monthlyPriceEgp ?? 0)}
                              </span>
                            )}
                            {apt.annualPriceEgp > 0 && (
                              <span className="font-mono-nums text-emerald-700">
                                السنة: {formatEgp(apt.annualPriceEgp)}
                              </span>
                            )}
                          </div>

                          {apt.rejectionReason && (
                            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800">
                              <span className="font-extrabold">سبب الرفض: </span>
                              {apt.rejectionReason}
                            </div>
                          )}

                          {apt.supervisorNote && (
                            <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700">
                              <span className="font-extrabold">ملاحظة المشرف: </span>
                              {apt.supervisorNote}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {(apt.status === 'approved' || apt.status === 'rented') && (
                              <>
                                <button
                                  type="button"
                                  disabled={busyActionId === apt.id}
                                  onClick={() => handleOwnerToggleRented(apt)}
                                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-extrabold text-[#13202C] cursor-pointer"
                                >
                                  {apt.status === 'rented' ? 'إعادة الإتاحة للإيجار' : 'تحديد الشقة كمؤجّرة'}
                                </button>
                                {onBookCleaningForApartment && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onBookCleaningForApartment({
                                        id: apt.id,
                                        title: apt.title,
                                        cityArea: apt.cityArea,
                                        bedrooms: apt.bedrooms,
                                        areaSqm: apt.areaSqm,
                                      })
                                    }
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-xs font-extrabold text-[#0369A1] cursor-pointer"
                                  >
                                    <Sparkles className="w-3.5 h-3.5" />
                                    <span>طلب تنظيف وتجهيز بين النزلاء</span>
                                  </button>
                                )}
                              </>
                            )}
                            {(apt.status === 'pending' || apt.status === 'rejected') && (
                              <button
                                type="button"
                                disabled={busyActionId === apt.id}
                                onClick={() => handleDeleteListing(apt.id)}
                                className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-xs font-extrabold text-rose-700 cursor-pointer"
                              >
                                حذف الإعلان
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* My Booking Requests */}
              <div className="space-y-3">
                <h2 className="text-base font-extrabold text-[#13202C] flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-700" />
                  <span>طلبات الحجز الخاصة بي ({myBookings.length})</span>
                </h2>
                {myBookings.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-500">
                    لا توجد طلبات حجز حالياً. تصفح الشقق المعتمدة واختر ما يناسبك ليتواصل المشرف مع المالك ويؤكد حجزك.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {myBookings.map((bk) => {
                      const meta = APARTMENT_BOOKING_STATUS_META[bk.status];
                      return (
                        <div
                          key={bk.id}
                          className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="text-sm font-extrabold text-[#13202C] truncate">
                                {bk.apartmentTitle}
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5">
                                #{bk.bookingNumber} · {bk.cityArea} · {APARTMENT_BOOKING_PERIOD_LABELS[bk.bookingType]}
                              </div>
                            </div>
                            <span
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-extrabold shrink-0 ${meta.bgClass} ${meta.textClass}`}
                            >
                              {meta.labelAr}
                            </span>
                          </div>

                          <div className="text-xs text-slate-600 font-medium">
                            الفترة: <span className="font-mono-nums font-bold">{bk.checkInDate}</span>
                            {bk.checkOutDate ? (
                              <>
                                {' '}
                                ← <span className="font-mono-nums font-bold">{bk.checkOutDate}</span>
                              </>
                            ) : null}{' '}
                            · المدة:{' '}
                            <span className="font-mono-nums font-bold">
                              {bk.durationCount} {getPeriodUnitLabel(bk.bookingType, bk.durationCount)}
                            </span>{' '}
                            · الأفراد: <span className="font-mono-nums font-bold">{bk.guestsCount}</span>
                          </div>

                          <ServicePaymentStatusBadge
                            serviceType="apartment"
                            requestId={bk.id}
                            requestNumber={bk.bookingNumber}
                            paymentMethod={bk.paymentMethod}
                            amountEgp={bk.estimatedTotalEgp}
                            customerId={bk.renterId}
                            customerName={bk.renterName}
                            customerPhone={bk.renterPhone}
                            customerEmail={userProfile?.email || ''}
                            customerAddress={`${bk.cityArea} - ${bk.apartmentTitle}`}
                          />

                          <div className="text-xs font-extrabold text-[#0369A1] font-mono-nums">
                            الإجمالي التقديري: {formatEgp(bk.estimatedTotalEgp)}
                          </div>

                          {bk.supervisorNote && (
                            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-900">
                              <span className="font-extrabold">رد وتأكيد المشرف: </span>
                              {bk.supervisorNote}
                            </div>
                          )}

                          <div className="pt-1 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setReceiptModalData({
                                  bookingNumber: bk.bookingNumber,
                                  listingNumber: bk.listingNumber,
                                  apartmentTitle: bk.apartmentTitle,
                                  cityArea: bk.cityArea,
                                  bookingType: bk.bookingType,
                                  checkInDate: bk.checkInDate,
                                  checkOutDate: bk.checkOutDate || '',
                                  durationCount: bk.durationCount,
                                  guestsCount: bk.guestsCount,
                                  status: bk.status,
                                  partyLabel: bk.renterName,
                                  partyRoleTitle: 'اسم المستأجر',
                                  amountLabel: 'الإجمالي النهائي المطلوب',
                                  amountEgp: bk.estimatedTotalEgp,
                                  supervisorNote: bk.supervisorNote,
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-xs font-extrabold text-[#0369A1] cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>إيصال الحجز الرقمي</span>
                            </button>
                            {(bk.status === 'pending' || bk.status === 'contacting_owner') && (
                              <button
                                type="button"
                                disabled={busyActionId === bk.id}
                                onClick={() => handleRenterCancelBooking(bk.id)}
                                className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-xs font-extrabold text-rose-700 cursor-pointer"
                              >
                                إلغاء طلب الحجز
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
            <ApartmentMyWantedActivity
              myWantedRequests={myWantedRequests}
              myWantedOffers={myWantedOffers}
            />
            </>
          )}
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 4: SUPERVISOR MODERATION & BOOKING MEDIATION PORTAL          */}
      {/* ================================================================ */}
      {activeTab === 'remote_hub' && (
        <SanadApartmentRemoteHub
          userSignedIn={userSignedIn}
          userUid={userUid}
          myListings={myListings}
          onRequireAuth={onRequireAuth}
          onAddApartment={() => setActiveTab('add')}
          onBookCleaningForApartment={onBookCleaningForApartment}
          onNavigateToService={onNavigateToService}
        />
      )}

      {activeTab === 'supervisor' && isSupervisor && (
        <div className="space-y-5">
          {/* Supervisor Sub-tabs */}
          <div className="flex flex-col gap-3 bg-white rounded-2xl border border-slate-200 p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSupSubTab('listings')}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-colors cursor-pointer ${
                  supSubTab === 'listings'
                    ? 'bg-[#13202C] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Building2 className="w-4 h-4" />
                <span>إعلانات الشقق</span>
                {pendingListingsCount > 0 && (
                  <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px]">
                    {pendingListingsCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setSupSubTab('bookings')}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-colors cursor-pointer ${
                  supSubTab === 'bookings'
                    ? 'bg-[#0369A1] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Phone className="w-4 h-4" />
                <span>طلبات الحجز</span>
                {pendingBookingsCount > 0 && (
                  <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px]">
                    {pendingBookingsCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setSupSubTab('wanted')}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-colors cursor-pointer ${
                  supSubTab === 'wanted'
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <ClipboardList className="w-4 h-4" />
                <span>طلبات «مطلوب للإيجار»</span>
                {pendingWantedCount > 0 && (
                  <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px]">
                    {pendingWantedCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setSupSubTab('offers')}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-colors cursor-pointer ${
                  supSubTab === 'offers'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Handshake className="w-4 h-4" />
                <span>موافقات الملاك والتنسيق</span>
                {pendingOffersCount > 0 && (
                  <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px]">
                    {pendingOffersCount}
                  </span>
                )}
              </button>
            </div>

            {supSubTab === 'listings' && (
              <div className="flex items-center gap-1.5 overflow-x-auto">
                {(
                  [
                    { id: 'pending', label: `قيد المراجعة (${pendingListingsCount})` },
                    { id: 'approved', label: 'المعتمدة' },
                    { id: 'rented', label: 'المؤجّرة' },
                    { id: 'rejected', label: 'المرفوضة' },
                    { id: 'all', label: 'الكل' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSupListingFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                      supListingFilter === f.id
                        ? 'bg-sky-100 text-[#0369A1]'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}

            {supSubTab === 'bookings' && (
              <div className="flex items-center gap-1.5 overflow-x-auto">
                {(
                  [
                    { id: 'active', label: `جديدة وقيد التنسيق (${pendingBookingsCount})` },
                    { id: 'confirmed', label: 'المؤكدة والمكتملة' },
                    { id: 'cancelled', label: 'الملغية' },
                    { id: 'all', label: 'الكل' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSupBookingFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                      supBookingFilter === f.id
                        ? 'bg-sky-100 text-[#0369A1]'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}

            {supSubTab === 'wanted' && (
              <div className="flex items-center gap-1.5 overflow-x-auto">
                {(
                  [
                    { id: 'pending', label: `بانتظار الاعتماد (${pendingWantedCount})` },
                    { id: 'approved', label: 'المنشورة' },
                    { id: 'matched', label: 'توفرت شقة' },
                    { id: 'fulfilled', label: 'تم الاتفاق' },
                    { id: 'rejected', label: 'المرفوضة' },
                    { id: 'all', label: 'الكل' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSupWantedFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                      supWantedFilter === f.id
                        ? 'bg-amber-100 text-amber-900'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}

            {supSubTab === 'offers' && (
              <div className="flex items-center gap-1.5 overflow-x-auto">
                {(
                  [
                    { id: 'active', label: `بانتظار التنسيق (${pendingOffersCount})` },
                    { id: 'agreed', label: 'تم الاتفاق' },
                    { id: 'declined', label: 'ملغية / لم يتم' },
                    { id: 'all', label: 'الكل' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSupOfferFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                      supOfferFilter === f.id
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Supervisor Sub-tab A: Moderate Submitted Apartment Listings */}
          {supSubTab === 'listings' && (
            <div className="space-y-4">
              {filteredSupListings.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                  لا توجد إعلانات شقق ضمن هذا الفلتر حالياً.
                </div>
              ) : (
                filteredSupListings.map((apt) => {
                  const meta = APARTMENT_LISTING_STATUS_META[apt.status];
                  const contact = allContactsSup[apt.id];
                  const isBusy = busyActionId === apt.id;
                  return (
                    <div
                      key={apt.id}
                      className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-extrabold text-[#13202C]">{apt.title}</h3>
                            <span className="font-mono-nums text-xs text-slate-500">#{apt.listingNumber}</span>
                            <span
                              className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-extrabold ${meta.bgClass} ${meta.textClass}`}
                            >
                              {meta.labelAr}
                            </span>
                          </div>
                          <div className="text-xs text-slate-600">
                            {apt.cityArea} · {apt.distanceToSea || '—'} · {apt.bedrooms} غرف · {apt.bathrooms} حمام ·{' '}
                            {apt.areaSqm} م² · {apt.floorNumber} · {APARTMENT_FURNISHING_LABELS[apt.furnishing]} ·{' '}
                            {formatArabicDate(apt.createdAt)}
                          </div>
                        </div>

                        <div className="text-left space-y-0.5">
                          {apt.dailyPriceEgp > 0 && (
                            <div className="font-mono-nums text-sm font-extrabold text-[#0369A1]">
                              اليوم: {formatEgp(apt.dailyPriceEgp)}
                            </div>
                          )}
                          {(apt.monthlyPriceEgp ?? 0) > 0 && (
                            <div className="font-mono-nums text-sm font-extrabold text-amber-700">
                              الشهر: {formatEgp(apt.monthlyPriceEgp ?? 0)}
                            </div>
                          )}
                          {apt.annualPriceEgp > 0 && (
                            <div className="font-mono-nums text-sm font-extrabold text-emerald-700">
                              السنة: {formatEgp(apt.annualPriceEgp)}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Photos strip */}
                      <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                        {apt.photoUrls.map((src, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setLightboxImage(src)}
                            className="relative w-32 h-22 rounded-xl overflow-hidden border border-slate-200 shrink-0 cursor-pointer group"
                          >
                            <img src={src} alt={`صورة ${idx + 1}`} className="w-full h-full object-cover" />
                            <span className="absolute inset-0 bg-black/0 group-hover:bg-black/30 flex items-center justify-center transition-colors">
                              <Eye className="w-4 h-4 text-white opacity-0 group-hover:opacity-100" />
                            </span>
                          </button>
                        ))}
                      </div>

                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed bg-slate-50 rounded-xl p-3">
                        {apt.description}
                      </p>

                      {apt.amenities.length > 0 && (
                        <div className="text-xs text-slate-600">
                          <span className="font-extrabold text-[#13202C]">المميزات: </span>
                          {apt.amenities.map(getAmenityLabel).join(' · ')}
                        </div>
                      )}

                      {/* Private Owner Contact (Supervisor ONLY) */}
                      <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-xs text-amber-950">
                          <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                          <span>
                            <span className="font-extrabold">بيانات المالك السرية: </span>
                            {contact ? `${contact.ownerName} · ` : `${apt.ownerDisplayLabel} · `}
                            <span className="font-mono-nums font-extrabold" dir="ltr">
                              {contact?.ownerPhone || 'غير متوفر'}
                            </span>
                          </span>
                        </div>
                        {contact?.ownerPhone && (
                          <div className="flex items-center gap-2">
                            <a
                              href={`tel:${contact.ownerPhone}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#13202C] text-white text-xs font-extrabold hover:bg-slate-800"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>اتصال بالمالك</span>
                            </a>
                            <a
                              href={toWhatsappHref(
                                contact.ownerPhone,
                                `مرحباً أ/ ${contact.ownerName}، معك مشرف «سند شقق مصيفية وسنوية» بخصوص إعلان شقتك (#${apt.listingNumber} - ${apt.title}).`
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-extrabold hover:bg-emerald-700"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>واتساب المالك</span>
                            </a>
                          </div>
                        )}
                      </div>

                      {/* Supervisor Review Inputs & Actions */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={supListingNotes[apt.id] ?? apt.supervisorNote ?? ''}
                          onChange={(e) =>
                            setSupListingNotes((prev) => ({ ...prev, [apt.id]: e.target.value }))
                          }
                          placeholder="ملاحظة المشرف (تظهر لصاحب الشقة)..."
                          className="px-3 py-2 rounded-xl border border-slate-200 text-xs text-[#13202C]"
                        />
                        <input
                          type="text"
                          value={supRejectReasons[apt.id] ?? apt.rejectionReason ?? ''}
                          onChange={(e) =>
                            setSupRejectReasons((prev) => ({ ...prev, [apt.id]: e.target.value }))
                          }
                          placeholder="سبب الرفض (في حالة الرفض فقط)..."
                          className="px-3 py-2 rounded-xl border border-slate-200 text-xs text-[#13202C]"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {apt.status !== 'approved' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleSupervisorListingDecision(apt, 'approved')}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>موافقة ونشر على التطبيق</span>
                          </button>
                        )}
                        {apt.status !== 'rented' && apt.status === 'approved' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleSupervisorListingDecision(apt, 'rented')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                          >
                            <KeyRound className="w-4 h-4" />
                            <span>تحديد كمؤجّرة</span>
                          </button>
                        )}
                        {apt.status !== 'rejected' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleSupervisorListingDecision(apt, 'rejected')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="w-4 h-4" />
                            <span>رفض الإعلان</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDeleteListing(apt.id)}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-slate-500 hover:text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer mr-auto"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف نهائي</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Supervisor Sub-tab B: Mediated Customer Booking Requests */}
          {supSubTab === 'bookings' && (
            <div className="space-y-4">
              {filteredSupBookings.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                  لا توجد طلبات حجز ضمن هذا الفلتر حالياً.
                </div>
              ) : (
                filteredSupBookings.map((bk) => {
                  const meta = APARTMENT_BOOKING_STATUS_META[bk.status];
                  const ownerContact = allContactsSup[bk.listingId];
                  const isBusy = busyActionId === bk.id;
                  const periodLabel = APARTMENT_BOOKING_PERIOD_LABELS[bk.bookingType];
                  const durationLabel = `${bk.durationCount} ${getPeriodUnitLabel(bk.bookingType, bk.durationCount)}`;

                  return (
                    <div
                      key={bk.id}
                      className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-extrabold text-[#13202C]">
                              {bk.apartmentTitle}
                            </h3>
                            <span className="font-mono-nums text-xs text-slate-500">
                              #{bk.bookingNumber}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-extrabold ${meta.bgClass} ${meta.textClass}`}
                            >
                              {meta.labelAr}
                            </span>
                          </div>
                          <div className="text-xs text-slate-600">
                            الشقة {bk.listingNumber} · {bk.cityArea} · {periodLabel} · الفترة:{' '}
                            <span className="font-mono-nums font-bold">{bk.checkInDate}</span>
                            {bk.checkOutDate ? (
                              <>
                                {' '}
                                ← <span className="font-mono-nums font-bold">{bk.checkOutDate}</span>
                              </>
                            ) : null}{' '}
                            · المدة: <span className="font-bold">{durationLabel}</span> · الأفراد:{' '}
                            <span className="font-mono-nums font-bold">{bk.guestsCount}</span> ·{' '}
                            {formatArabicDate(bk.createdAt)}
                          </div>
                        </div>

                        <div className="text-left">
                          <div className="font-mono-nums text-base font-extrabold text-[#0369A1]">
                            {formatEgp(bk.estimatedTotalEgp)}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono-nums">
                            المطلوب من المستأجر ({formatEgp(bk.unitPriceEgp)} × {bk.durationCount})
                          </div>
                        </div>
                      </div>

                      {/* Supervisor Internal 10% (5% Owner + 5% Renter) Settlement Strip */}
                      {(() => {
                        const split =
                          typeof bk.baseRentEgp === 'number' && typeof bk.totalAppFeeEgp === 'number'
                            ? {
                                baseRentEgp: bk.baseRentEgp,
                                renterFeeEgp: bk.renterFeeEgp ?? 0,
                                ownerFeeEgp: bk.ownerFeeEgp ?? 0,
                                totalAppFeeEgp: bk.totalAppFeeEgp,
                                ownerNetPayoutEgp: bk.ownerNetPayoutEgp ?? bk.baseRentEgp,
                                renterTotalEgp: bk.estimatedTotalEgp,
                              }
                            : calculateApartmentBookingPricing(bk.unitPriceEgp * bk.durationCount);
                        return (
                          <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                            <div>
                              <span className="text-slate-500 block">الإيجار الأساسي</span>
                              <span className="font-mono-nums font-extrabold text-[#13202C]">
                                {formatEgp(split.baseRentEgp)}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500 block">عمولة التطبيق 10% (5%+5%)</span>
                              <span className="font-mono-nums font-extrabold text-amber-700">
                                {formatEgp(split.totalAppFeeEgp)} ({formatEgp(split.ownerFeeEgp)} + {formatEgp(split.renterFeeEgp)})
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500 block">صافي مستحق المؤجر</span>
                              <span className="font-mono-nums font-extrabold text-emerald-700">
                                {formatEgp(split.ownerNetPayoutEgp)}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500 block">إجمالي تحصيل المستأجر</span>
                              <span className="font-mono-nums font-extrabold text-[#0369A1]">
                                {formatEgp(split.renterTotalEgp)}
                              </span>
                            </div>
                          </div>
                        );
                      })()}

                      {bk.renterNotes && (
                        <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700">
                          <span className="font-extrabold">ملاحظات العميل: </span>
                          {bk.renterNotes}
                        </div>
                      )}

                      {/* Side-by-Side Mediation Contact Cards (Renter + Private Owner) */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {/* Renter Contact */}
                        <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 space-y-2">
                          <div className="text-xs font-extrabold text-sky-950">
                            ١. العميل طالب الحجز (المستأجر)
                          </div>
                          <div className="text-xs text-sky-900">
                            {bk.renterName} ·{' '}
                            <span className="font-mono-nums font-extrabold" dir="ltr">
                              {bk.renterPhone}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <a
                              href={`tel:${bk.renterPhone}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#13202C] text-white text-xs font-extrabold"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>اتصال</span>
                            </a>
                            <a
                              href={toWhatsappHref(
                                bk.renterPhone,
                                `مرحباً أ/ ${bk.renterName}، معك مشرف «سند شقق» بخصوص طلب حجزك (#${bk.bookingNumber}) لشقة «${bk.apartmentTitle}» (${durationLabel} بدءاً من ${bk.checkInDate}).`
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-extrabold"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>واتساب العميل</span>
                            </a>
                          </div>
                        </div>

                        {/* Apartment Owner Private Contact */}
                        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-2">
                          <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-950">
                            <Lock className="w-3.5 h-3.5 text-amber-700" />
                            <span>٢. صاحب الشقة (تأكيد الحجز — سري)</span>
                          </div>
                          <div className="text-xs text-amber-900">
                            {ownerContact ? (
                              <>
                                {ownerContact.ownerName} ·{' '}
                                <span className="font-mono-nums font-extrabold" dir="ltr">
                                  {ownerContact.ownerPhone}
                                </span>
                              </>
                            ) : (
                              'جاري تحميل بيانات المالك...'
                            )}
                          </div>
                          {ownerContact?.ownerPhone && (
                            <div className="flex items-center gap-2">
                              <a
                                href={`tel:${ownerContact.ownerPhone}`}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#13202C] text-white text-xs font-extrabold"
                              >
                                <Phone className="w-3.5 h-3.5" />
                                <span>اتصال بالمالك</span>
                              </a>
                              <a
                                href={toWhatsappHref(
                                  ownerContact.ownerPhone,
                                  `مرحباً أ/ ${ownerContact.ownerName}، معك مشرف «سند شقق». يوجد عميل جاد لحجز شقتك «${bk.apartmentTitle}» (#${bk.listingNumber}) نظام ${periodLabel} لمدة ${durationLabel} بدءاً من ${bk.checkInDate} (عدد الأفراد: ${bk.guestsCount}). يرجى تأكيد إتاحة الشقة.`
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-extrabold"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>واتساب المالك للتأكيد</span>
                              </a>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Supervisor Mediation Note & Status Actions */}
                      <input
                        type="text"
                        value={supBookingNotes[bk.id] ?? bk.supervisorNote ?? ''}
                        onChange={(e) =>
                          setSupBookingNotes((prev) => ({ ...prev, [bk.id]: e.target.value }))
                        }
                        placeholder="اكتب رد التأكيد للمستأجر (مثال: تم التواصل مع المالك وتأكيد الحجز وموعد الاستلام الساعة 2 ظهراً)..."
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-[#13202C]"
                      />

                      <div className="flex flex-wrap items-center gap-2">
                        {bk.status === 'pending' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleSupervisorBookingDecision(bk, 'contacting_owner')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                          >
                            <Clock className="w-3.5 h-3.5" />
                            <span>جاري التواصل مع المالك</span>
                          </button>
                        )}
                        {bk.status !== 'confirmed' && bk.status !== 'completed' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleSupervisorBookingDecision(bk, 'confirmed', false)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>تأكيد الحجز وإشعار العميل</span>
                          </button>
                        )}
                        {bk.status !== 'completed' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleSupervisorBookingDecision(bk, 'completed', true)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#13202C] hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>تم التأجير وإغلاق الشقة كمؤجّرة</span>
                          </button>
                        )}
                        {bk.status !== 'cancelled' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleSupervisorBookingDecision(bk, 'cancelled')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>إلغاء الطلب</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setReceiptModalData({
                              bookingNumber: bk.bookingNumber,
                              listingNumber: bk.listingNumber,
                              apartmentTitle: bk.apartmentTitle,
                              cityArea: bk.cityArea,
                              bookingType: bk.bookingType,
                              checkInDate: bk.checkInDate,
                              checkOutDate: bk.checkOutDate || '',
                              durationCount: bk.durationCount,
                              guestsCount: bk.guestsCount,
                              status: bk.status,
                              partyLabel: bk.renterName,
                              partyRoleTitle: 'اسم المستأجر',
                              amountLabel: 'الإجمالي النهائي المطلوب',
                              amountEgp: bk.estimatedTotalEgp,
                              supervisorNote: bk.supervisorNote,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[#0369A1] text-xs font-extrabold cursor-pointer mr-auto"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>إيصال الحجز الرقمي</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {(supSubTab === 'wanted' || supSubTab === 'offers') && (
            <ApartmentSupervisorWantedPanel
              mode={supSubTab}
              allWantedSup={allWantedSup}
              allWantedOffersSup={allWantedOffersSup}
              allContactsSup={allContactsSup}
              wantedFilter={supWantedFilter}
              offerFilter={supOfferFilter}
              supervisorDisplayName={supervisorDisplayName}
            />
          )}
        </div>
      )}

      {/* ================================================================ */}
      {/* APARTMENT DETAIL & MEDIATED BOOKING MODAL                        */}
      {/* ================================================================ */}
      {selectedApartment && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
          onClick={() => setSelectedApartment(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-5xl max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold text-[#13202C] truncate">
                  {selectedApartment.title}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedApartment.cityArea} · {selectedApartment.listingNumber} ·{' '}
                  {APARTMENT_RENTAL_TYPE_LABELS[selectedApartment.rentalType]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApartment(null)}
                aria-label="إغلاق"
                className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left/Main Column: Photo Gallery & Apartment Specs */}
              <div className="lg:col-span-7 space-y-4">
                {/* Main Image */}
                <div className="relative aspect-[16/10] rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
                  <img
                    src={selectedApartment.photoUrls[galleryIndex] || apartmentsHeroImg}
                    alt={selectedApartment.title}
                    className="w-full h-full object-cover"
                  />
                  {selectedApartment.photoUrls.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setGalleryIndex((i) =>
                            i === 0 ? selectedApartment.photoUrls.length - 1 : i - 1
                          )
                        }
                        aria-label="الصورة السابقة"
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/55 text-white flex items-center justify-center hover:bg-black/75 cursor-pointer"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setGalleryIndex((i) =>
                            i === selectedApartment.photoUrls.length - 1 ? 0 : i + 1
                          )
                        }
                        aria-label="الصورة التالية"
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/55 text-white flex items-center justify-center hover:bg-black/75 cursor-pointer"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                    </>
                  )}
                  <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/65 text-white text-xs font-mono-nums">
                    {galleryIndex + 1} / {selectedApartment.photoUrls.length}
                  </div>
                </div>

                {/* Thumbnails */}
                {selectedApartment.photoUrls.length > 1 && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {selectedApartment.photoUrls.map((url, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setGalleryIndex(idx)}
                        className={`w-20 h-14 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                          idx === galleryIndex ? 'border-[#0369A1]' : 'border-transparent opacity-70 hover:opacity-100'
                        }`}
                      >
                        <img src={url} alt={`معاينة ${idx + 1}`} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}

                {/* Pricing Summary */}
                <div className="flex flex-wrap items-center gap-5 bg-slate-50 rounded-xl border border-slate-200 p-4">
                  {selectedApartment.dailyPriceEgp > 0 && (
                    <div>
                      <div className="text-[11px] font-bold text-slate-500">سعر الإيجار المصيفي (باليوم)</div>
                      <div className="font-mono-nums text-xl font-extrabold text-[#0369A1]">
                        {formatEgp(selectedApartment.dailyPriceEgp)}
                        <span className="text-xs font-normal text-slate-500 mr-1">/ يوم</span>
                      </div>
                    </div>
                  )}
                  {(selectedApartment.monthlyPriceEgp ?? 0) > 0 && (
                    <div>
                      <div className="text-[11px] font-bold text-slate-500">سعر الإيجار الشهري (بالشهر)</div>
                      <div className="font-mono-nums text-xl font-extrabold text-amber-700">
                        {formatEgp(selectedApartment.monthlyPriceEgp ?? 0)}
                        <span className="text-xs font-normal text-slate-500 mr-1">/ شهر</span>
                      </div>
                    </div>
                  )}
                  {selectedApartment.annualPriceEgp > 0 && (
                    <div>
                      <div className="text-[11px] font-bold text-slate-500">سعر الإيجار السنوي (بالسنة)</div>
                      <div className="font-mono-nums text-xl font-extrabold text-emerald-700">
                        {formatEgp(selectedApartment.annualPriceEgp)}
                        <span className="text-xs font-normal text-slate-500 mr-1">/ سنة</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Specs Table */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="text-slate-500">الغرف والحمامات</div>
                    <div className="font-extrabold text-[#13202C] mt-0.5">
                      {selectedApartment.bedrooms} غرف · {selectedApartment.bathrooms} حمام
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="text-slate-500">المساحة والدور</div>
                    <div className="font-extrabold text-[#13202C] mt-0.5">
                      {selectedApartment.areaSqm} م² · {selectedApartment.floorNumber}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 col-span-2 sm:col-span-1">
                    <div className="text-slate-500">حالة الفرش</div>
                    <div className="font-extrabold text-[#13202C] mt-0.5">
                      {APARTMENT_FURNISHING_LABELS[selectedApartment.furnishing]}
                    </div>
                  </div>
                </div>

                {selectedApartment.distanceToSea && (
                  <div className="flex items-center gap-2 text-xs font-bold text-[#0369A1]">
                    <Waves className="w-4 h-4 shrink-0" />
                    <span>{selectedApartment.distanceToSea}</span>
                  </div>
                )}

                {/* Amenities */}
                {selectedApartment.amenities.length > 0 && (
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-extrabold text-[#13202C]">المميزات والمرافق</h4>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-700">
                      {selectedApartment.amenities.map((amId) => (
                        <span key={amId} className="inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>{getAmenityLabel(amId)}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Description */}
                <div className="space-y-1.5">
                  <h4 className="text-xs font-extrabold text-[#13202C]">تفاصيل الشقة</h4>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {selectedApartment.description}
                  </p>
                </div>

                {/* Visual Monthly Availability Calendar */}
                <div className="pt-2">
                  <ApartmentAvailabilityCalendar
                    blocks={selectedApartmentBlocks}
                    selectedCheckIn={checkInDate}
                    selectedCheckOut={checkOutDate}
                    onSelectDate={(iso) => handleBookingCheckInChange(iso)}
                    title="تقويم التوافر البصري للشقة (اضغط على أي يوم متاح لبداية الحجز)"
                    compact
                  />
                </div>
              </div>

              {/* Right Column: Mediated Booking Form */}
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4 sticky top-20">
                  <div className="space-y-1">
                    <h3 className="text-base font-extrabold text-[#13202C]">
                      طلب حجز الشقة عبر مشرف سند
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      بمجرد إرسال الطلب يصل تنبيه فوري للمشرف المختص ليتواصل مع صاحب الشقة ويؤكد لك الحجز رسمياً دون تعامل عشوائي أو كشف للأرقام.
                    </p>
                  </div>

                  {selectedApartment.status === 'rented' ? (
                    <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-xs font-bold text-rose-800 text-center">
                      هذه الشقة مؤجّرة حالياً وغير متاحة للحجز الجديد.
                    </div>
                  ) : !userSignedIn ? (
                    <div className="rounded-xl bg-white border border-slate-200 p-4 text-center space-y-2.5">
                      <p className="text-xs text-slate-600 font-bold">
                        سجّل دخولك لتقديم طلب الحجز ومتابعة تأكيد المشرف لحظياً.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedApartment(null);
                          onRequireAuth();
                        }}
                        className="w-full py-2.5 rounded-xl bg-[#0369A1] text-white text-xs font-extrabold hover:bg-[#075985] cursor-pointer"
                      >
                        تسجيل الدخول الآن
                      </button>
                    </div>
                  ) : selectedApartment.ownerId === userUid ? (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs font-bold text-amber-900">
                      أنت صاحب هذه الشقة. يمكنك متابعة حالتها أو تحديث إتاحتها من تبويب «شققي وحجوزاتي».
                    </div>
                  ) : (
                    <form onSubmit={handleSubmitBooking} className="space-y-3.5">
                      {/* Dynamic Rental Period Selector (Day / Month / Year) */}
                      {(() => {
                        const availableModes = getAvailableBookingPeriods(selectedApartment);
                        if (availableModes.length <= 1) return null;
                        return (
                          <div className="space-y-1.5">
                            <label className="block text-xs font-bold text-slate-700">نظام التأجير *</label>
                            <div
                              className={`grid gap-2 ${
                                availableModes.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
                              }`}
                            >
                              {availableModes.map((mode) => (
                                <button
                                  key={mode}
                                  type="button"
                                  onClick={() => handleBookingPeriodChange(mode)}
                                  className={`py-2 px-2.5 rounded-xl border text-xs font-extrabold cursor-pointer ${
                                    bookingType === mode
                                      ? mode === 'daily'
                                        ? 'border-[#0369A1] bg-sky-50 text-[#0369A1]'
                                        : mode === 'monthly'
                                          ? 'border-amber-600 bg-amber-50 text-amber-900'
                                          : 'border-emerald-600 bg-emerald-50 text-emerald-800'
                                      : 'border-slate-200 bg-white text-slate-600'
                                  }`}
                                >
                                  {mode === 'daily' ? 'باليوم' : mode === 'monthly' ? 'بالشهر' : 'بالسنة'}
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })()}

                      {/* From -> To Date Range + Synced Duration */}
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">من تاريخ *</label>
                          <input
                            type="date"
                            required
                            min={getTodayIsoDate()}
                            value={checkInDate}
                            onChange={(e) => handleBookingCheckInChange(e.target.value)}
                            className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-mono-nums text-[#13202C]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">إلى تاريخ *</label>
                          <input
                            type="date"
                            required
                            min={checkInDate || getTodayIsoDate()}
                            value={checkOutDate}
                            onChange={(e) => handleBookingCheckOutChange(e.target.value)}
                            className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-mono-nums text-[#13202C]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          المدة (
                          {bookingType === 'daily'
                            ? 'عدد الأيام'
                            : bookingType === 'monthly'
                              ? 'عدد الأشهر'
                              : 'عدد السنوات'}
                          ) *
                        </label>
                        <input
                          type="number"
                          required
                          min={1}
                          max={getPeriodMaxDuration(bookingType)}
                          value={durationCount}
                          onChange={(e) => handleBookingDurationChange(Number(e.target.value))}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-mono-nums text-[#13202C]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          عدد الأفراد *
                        </label>
                        <div className="relative">
                          <Users className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="number"
                            required
                            min={1}
                            max={20}
                            value={guestsCount}
                            onChange={(e) => setGuestsCount(Math.max(1, Number(e.target.value) || 1))}
                            className="w-full pr-9 pl-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-mono-nums text-[#13202C]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">اسم المستأجر *</label>
                        <input
                          type="text"
                          required
                          minLength={2}
                          maxLength={120}
                          value={renterName}
                          onChange={(e) => setRenterName(e.target.value)}
                          placeholder="الاسم الكامل"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-[#13202C]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          رقم التواصل (يظهر للمشرف فقط) *
                        </label>
                        <input
                          type="tel"
                          required
                          dir="ltr"
                          value={renterPhone}
                          onChange={(e) => setRenterPhone(e.target.value)}
                          placeholder="010xxxxxxxx"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-mono-nums text-left text-[#13202C]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          ملاحظات إضافية للمشرف (اختياري)
                        </label>
                        <textarea
                          rows={2}
                          maxLength={500}
                          value={renterNotes}
                          onChange={(e) => setRenterNotes(e.target.value)}
                          placeholder="مثال: موعد الوصول المتوقع أو أي استفسار للمالك..."
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-[#13202C]"
                        />
                      </div>

                      {/* Live Total Summary (Automatic Final Amount — No Separate Commission Line) */}
                      <div className="rounded-xl bg-white border border-slate-200 p-3 flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-extrabold text-[#13202C]">الإجمالي النهائي المطلوب</div>
                          <div className="text-[10px] text-slate-500">شامل كافة رسوم التنسيق وحماية الحجز</div>
                        </div>
                        <span className="font-mono-nums text-base font-extrabold text-[#0369A1]">
                          {formatEgp(estimatedBookingTotal)}
                        </span>
                      </div>

                      {/* Mandatory Terms Acceptance for Booking */}
                      <label className="flex items-start gap-2 cursor-pointer text-[11px] text-slate-700 leading-relaxed">
                        <input
                          type="checkbox"
                          checked={bookingTermsAccepted}
                          onChange={(e) => setBookingTermsAccepted(e.target.checked)}
                          className="mt-0.5 w-4 h-4 accent-[#0369A1] shrink-0"
                        />
                        <span>
                          أوافق على{' '}
                          <button
                            type="button"
                            onClick={() => setShowTermsModal(true)}
                            className="text-[#0369A1] underline font-extrabold hover:text-[#075985] cursor-pointer"
                          >
                            شروط وأحكام سند تأجير الشقق
                          </button>{' '}
                          والحجز والدفع الحصري عبر التطبيق فقط.
                        </span>
                      </label>

                      <ServicePaymentSelector
                        paymentMethod={bookingPaymentMethod}
                        onChangePaymentMethod={setBookingPaymentMethod}
                        transferState={bookingTransferDraft}
                        onChangeTransferState={setBookingTransferDraft}
                        amountEgp={estimatedBookingTotal}
                        label="طريقة سداد حجز الشقة"
                      />

                      {bookingFeedback && (
                        <div
                          className={`rounded-xl p-3 text-xs font-bold border ${
                            bookingFeedback.type === 'success'
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                              : 'bg-rose-50 border-rose-200 text-rose-900'
                          }`}
                        >
                          {bookingFeedback.text}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={submittingBooking || !bookingTermsAccepted}
                        className="w-full py-3 rounded-xl bg-[#0369A1] hover:bg-[#075985] disabled:opacity-50 text-white text-sm font-extrabold transition-colors cursor-pointer"
                      >
                        {submittingBooking ? 'جاري إرسال طلب الحجز...' : 'تأكيد وإرسال طلب الحجز للمشرف'}
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Terms & Conditions Modal (شروط وأحكام سند تأجير وإدارة الشقق) */}
      {showTermsModal && (
        <div
          className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          onClick={() => setShowTermsModal(false)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-2xl max-h-[88vh] overflow-y-auto shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-200 text-[#0369A1] flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold text-[#13202C] truncate">
                    شروط وأحكام سند تأجير وإدارة الشقق
                  </h3>
                  <p className="text-[11px] text-slate-500">مرسى مطروح والساحل — ميثاق الحماية والخصوصية</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                aria-label="إغلاق الشروط والأحكام"
                className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-amber-950 font-bold text-xs">
                ملحوظة ملزمة: يُحظر وضع أي أرقام تليفونات أو روابط تواصل داخل إعلانات الشقق أو الصور لضمان حقوق الطرفين ومنع أي محاولات احتيال أو اتفاقات غير موثّقة.
              </div>

              <div className="space-y-1.5 border-b border-slate-100 pb-3.5">
                <h4 className="text-sm font-extrabold text-[#13202C]">١. نطاق الخدمة الحصري</h4>
                <p>
                  يقتصر التعاقد عبر قسم «سند شقق» على حجز وتأجير الشقق والشاليهات المصيفية والسنوية وخدمات إدارة الشقق وتجهيزها في نطاق مرسى مطروح وما حولها. يلتزم المالك (أو مدير الوحدة المفوّض) بمطابقة الصور والمواصفات والأسعار المعلنة للواقع، ويلتزم المستأجر بالمحافظة على الوحدة ومواعيد الاستلام والمغادرة. تعمل منصة «سند» كوسيط منظم وموثّق لتنسيق الحجز وحماية الحقوق في حدود المعاملات المثبتة داخل التطبيق فقط.
                </p>
              </div>

              <div className="space-y-1.5 border-b border-slate-100 pb-3.5">
                <h4 className="text-sm font-extrabold text-[#13202C]">٢. شرط الحجز الحصري ومنع التحايل</h4>
                <p>
                  يلتزم جميع الأطراف (المالك، مدير الوحدة، والمستأجر) بإتمام جميع الحجوزات والتمديدات والمدفوعات حصرياً عبر تطبيق سند وتحت إشراف المشرف المختص. يُحظر نهائياً تبادل أرقام الهواتف أو بيانات التواصل المباشر لإتمام اتفاقات جانبية أو تمديدات خارج المنصة. وفي حال ثبوت المخالفة أو التحايل، يحق لإدارة سند إيقاف الحساب فوراً وإسقاط كافة الضمانات والتعويضات المرتبطة بالحجز.
                </p>
              </div>

              <div className="space-y-1.5 border-b border-slate-100 pb-3.5">
                <h4 className="text-sm font-extrabold text-[#13202C]">٣. العمولة والتسوية المالية</h4>
                <p>
                  تُطبّق رسوم خدمة وتسوية تشغيلية ثابتة بواقع 5% على المستأجر و5% على المؤجر (بإجمالي 10% من قيمة كل حجز أو معاملة تأجير عبر التطبيق)، وتُحتسب تلقائياً ضمن المبلغ الإجمالي الظاهر قبل تأكيد الحجز. تُنظم المدفوعات والتسويات المالية للمالك عبر المنصة، وتخضع حالات الإلغاء أو الاسترداد لتوقيت الإلغاء ومراجعة المشرف المختص بما يضمن العدالة للطرفين.
                </p>
              </div>

              <div className="space-y-1.5">
                <h4 className="text-sm font-extrabold text-[#13202C]">٤. سياسة الخصوصية وحماية البيانات</h4>
                <p>
                  تجمع المنصة البيانات الضرورية فقط لتوثيق الإعلان وتأكيد الحجز (الاسم، رقم التواصل السري، تفاصيل وموقع الوحدة). تُحفظ أرقام التواصل بسرية تامة لدى المشرف المختص ولا تُشارك بيانات التواصل أو الموقع التفصيلي للوحدة إلا بعد تأكيد الحجز رسمياً عبر سند. ويحق لكل مستخدم مراجعة بياناته أو طلب تعديلها أو حذف إعلاناته وحسابه وفقاً لسياسة الخصوصية المعتمدة في التطبيق.
                </p>
              </div>
            </div>

            <div className="sticky bottom-0 bg-slate-50 border-t border-slate-200 px-5 py-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setListingTermsAccepted(true);
                  setBookingTermsAccepted(true);
                  setShowTermsModal(false);
                }}
                className="px-5 py-2 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white text-xs font-extrabold cursor-pointer"
              >
                قرأت وأوافق على الشروط والأحكام
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Digital Booking Receipt Modal */}
      {receiptModalData && (
        <ApartmentBookingReceiptModal
          receipt={receiptModalData}
          onClose={() => setReceiptModalData(null)}
        />
      )}

      {/* Fullscreen Lightbox for Supervisor Photo Inspection */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label="إغلاق الصورة"
            className="absolute top-4 left-4 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxImage}
            alt="معاينة الصورة"
            className="max-w-full max-h-[88vh] rounded-xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};

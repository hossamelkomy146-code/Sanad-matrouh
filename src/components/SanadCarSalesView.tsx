import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Camera,
  CarFront,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Eye,
  FileCheck2,
  Fuel,
  Gauge,
  ImagePlus,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  CAR_SALE_BODY_LABELS,
  CAR_SALE_COMMISSION_1M_PLUS_EGP,
  CAR_SALE_COMMISSION_UNDER_1M_EGP,
  CAR_SALE_FUEL_LABELS,
  CAR_SALE_INQUIRY_STATUS_META,
  CAR_SALE_LISTING_STATUS_META,
  CAR_SALE_PAINT_LABELS,
  CAR_SALE_PRICE_THRESHOLD_EGP,
  CAR_SALE_TRANSMISSION_LABELS,
  CarSaleBodyType,
  CarSaleFuelType,
  CarSaleInquiry,
  CarSaleInquiryStatus,
  CarSaleListing,
  CarSaleListingStatus,
  CarSalePaintCondition,
  CarSaleTransmission,
  UserProfile,
} from '../types';
import {
  calculateCarSaleCommission,
  CAR_SALE_BRANDS,
  CAR_SALE_CITIES,
  CAR_SALE_LEGAL_CLAUSES,
  CAR_SALE_OWNER_PROTECTION_NOTE_AR,
  CAR_SALE_TRUST_CARDS,
  CAR_SALE_VISUALS,
  detectProhibitedContactInfo,
} from '../data/carSalesData';
import { compressImageFileToDataUrl } from '../utils/imageUpload';
import { useLanguage } from '../i18n/LanguageContext';

export type SanadCarSalesTab = 'browse' | 'sell' | 'my_activity' | 'supervisor';

interface SanadCarSalesViewProps {
  userUid: string | null;
  isVerifiedUser: boolean;
  isSupervisor: boolean;
  userDisplayName: string | null;
  userProfile: UserProfile | null;
  initialTab?: SanadCarSalesTab;
  onRequestAuth: () => void;
  onBackToStore: () => void;
}

interface SellerContactSnapshot {
  fullName: string;
  phone: string;
  email: string;
  detailedAddress: string;
}

function getTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'object' && val !== null && 'toMillis' in val) {
    try {
      return (val as { toMillis: () => number }).toMillis();
    } catch {
      return 0;
    }
  }
  if (typeof val === 'number') return val;
  return 0;
}

function formatNumber(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

function generateCarCode(prefix: string): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `${prefix}-${num}`;
}

function normalizeWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('20')) return digits;
  if (digits.startsWith('0')) return `20${digits.slice(1)}`;
  return digits;
}

function deriveSellerDisplayLabel(fullName: string | null | undefined): string {
  const clean = (fullName || '').trim().split(/\s+/)[0] || '';
  if (clean.length >= 2 && !detectProhibitedContactInfo(clean).blocked) {
    return `مالك موثّق · ${clean}`;
  }
  return 'مالك موثّق في سند';
}

export function SanadCarSalesView({
  userUid,
  isVerifiedUser,
  isSupervisor,
  userDisplayName,
  userProfile,
  initialTab = 'browse',
  onRequestAuth,
  onBackToStore,
}: SanadCarSalesViewProps) {
  const { isEn } = useLanguage();
  const [activeTab, setActiveTab] = useState<SanadCarSalesTab>(initialTab);
  const [charterExpanded, setCharterExpanded] = useState(false);

  // Sync external initialTab changes (e.g. clicking supervisor toast)
  useEffect(() => {
    if (initialTab === 'supervisor' && !isSupervisor) {
      setActiveTab('browse');
      return;
    }
    setActiveTab(initialTab);
  }, [initialTab, isSupervisor]);

  // Data feeds
  const [publicListings, setPublicListings] = useState<CarSaleListing[]>([]);
  const [publicLoading, setPublicLoading] = useState(true);
  const [myListings, setMyListings] = useState<CarSaleListing[]>([]);
  const [myInquiries, setMyInquiries] = useState<CarSaleInquiry[]>([]);
  const [allListingsSup, setAllListingsSup] = useState<CarSaleListing[]>([]);
  const [allInquiriesSup, setAllInquiriesSup] = useState<CarSaleInquiry[]>([]);

  // Browse Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [filterBrand, setFilterBrand] = useState<string>('all');
  const [filterTransmission, setFilterTransmission] = useState<'all' | CarSaleTransmission>('all');
  const [filterMaxPrice, setFilterMaxPrice] = useState<string>('');

  // Selected listing modal + buyer mediated inquiry form
  const [selectedListing, setSelectedListing] = useState<CarSaleListing | null>(null);
  const [selectedPhotoIdx, setSelectedPhotoIdx] = useState(0);
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [offeredPriceStr, setOfferedPriceStr] = useState('');
  const [preferredInspectionArea, setPreferredInspectionArea] = useState<string>(CAR_SALE_CITIES[0]);
  const [buyerNotes, setBuyerNotes] = useState('');
  const [buyerAcceptedTerms, setBuyerAcceptedTerms] = useState(false);
  const [submittingInquiry, setSubmittingInquiry] = useState(false);
  const [inquiryFeedback, setInquiryFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(
    null
  );

  // Sell Your Car Form state
  const currentYear = new Date().getFullYear();
  const [brand, setBrand] = useState<string>(CAR_SALE_BRANDS[0]);
  const [model, setModel] = useState('');
  const [yearStr, setYearStr] = useState(String(currentYear - 2));
  const [priceStr, setPriceStr] = useState('');
  const [mileageStr, setMileageStr] = useState('');
  const [transmission, setTransmission] = useState<CarSaleTransmission>('automatic');
  const [fuelType, setFuelType] = useState<CarSaleFuelType>('petrol');
  const [bodyType, setBodyType] = useState<CarSaleBodyType>('sedan');
  const [engineCcStr, setEngineCcStr] = useState('1600');
  const [color, setColor] = useState('');
  const [paintCondition, setPaintCondition] = useState<CarSalePaintCondition>('factory_full');
  const [licenseCity, setLicenseCity] = useState('مرسى مطروح');
  const [licenseValidUntil, setLicenseValidUntil] = useState('سارية لمدة سنة');
  const [cityArea, setCityArea] = useState<string>(CAR_SALE_CITIES[0]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedCommissionProtection, setAcceptedCommissionProtection] = useState(false);
  const [confirmListingModalOpen, setConfirmListingModalOpen] = useState(false);
  const [modalTermsExpanded, setModalTermsExpanded] = useState(false);
  const [modalConfirmError, setModalConfirmError] = useState<string | null>(null);
  const [submittingListing, setSubmittingListing] = useState(false);
  const [sellFeedback, setSellFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Supervisor Moderation & Mediation State
  const [supSubTab, setSupSubTab] = useState<'listings' | 'inquiries'>('listings');
  const [sellerContacts, setSellerContacts] = useState<Record<string, SellerContactSnapshot | 'loading' | 'missing'>>({});
  const [supNotesDraft, setSupNotesDraft] = useState<Record<string, string>>({});
  const [supRejectDraft, setSupRejectDraft] = useState<Record<string, string>>({});
  const [supBusyId, setSupBusyId] = useState<string | null>(null);
  const [supFeedback, setSupFeedback] = useState<string | null>(null);

  // Pre-fill buyer profile fields
  useEffect(() => {
    if (userProfile) {
      if (!buyerName && userProfile.fullName) setBuyerName(userProfile.fullName);
      if (!buyerPhone && userProfile.phone) setBuyerPhone(userProfile.phone);
    } else if (userDisplayName && !buyerName) {
      setBuyerName(userDisplayName);
    }
  }, [userProfile, userDisplayName, buyerName, buyerPhone]);

  // 1. Public approved & reserved listings (open to everyone)
  useEffect(() => {
    const q = query(
      collection(db, 'carSaleListings'),
      where('status', 'in', ['approved', 'reserved'])
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: CarSaleListing[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CarSaleListing, 'id'>) }))
          .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
        setPublicListings(list);
        setPublicLoading(false);
      },
      (err) => {
        setPublicLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'carSaleListings');
      }
    );
    return () => unsub();
  }, []);

  // 2. My listings & my inquiries (signed-in verified user)
  useEffect(() => {
    if (!userUid || !isVerifiedUser) {
      setMyListings([]);
      setMyInquiries([]);
      return;
    }
    const qListings = query(collection(db, 'carSaleListings'), where('sellerId', '==', userUid));
    const unsubListings = onSnapshot(
      qListings,
      (snap) => {
        const list: CarSaleListing[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CarSaleListing, 'id'>) }))
          .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
        setMyListings(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'carSaleListings')
    );

    const qInquiries = query(collection(db, 'carSaleInquiries'), where('buyerId', '==', userUid));
    const unsubInquiries = onSnapshot(
      qInquiries,
      (snap) => {
        const list: CarSaleInquiry[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CarSaleInquiry, 'id'>) }))
          .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
        setMyInquiries(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'carSaleInquiries')
    );

    return () => {
      unsubListings();
      unsubInquiries();
    };
  }, [userUid, isVerifiedUser]);

  // 3. Supervisor full feed (all listings & all buyer inquiries)
  useEffect(() => {
    if (!isSupervisor) {
      setAllListingsSup([]);
      setAllInquiriesSup([]);
      return;
    }
    const unsubAllListings = onSnapshot(
      collection(db, 'carSaleListings'),
      (snap) => {
        const list: CarSaleListing[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CarSaleListing, 'id'>) }))
          .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
        setAllListingsSup(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'carSaleListings')
    );

    const unsubAllInquiries = onSnapshot(
      collection(db, 'carSaleInquiries'),
      (snap) => {
        const list: CarSaleInquiry[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CarSaleInquiry, 'id'>) }))
          .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
        setAllInquiriesSup(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'carSaleInquiries')
    );

    return () => {
      unsubAllListings();
      unsubAllInquiries();
    };
  }, [isSupervisor]);

  const parsedPrice = Number(priceStr.replace(/[^\d]/g, '')) || 0;
  const liveCommission = useMemo(() => calculateCarSaleCommission(parsedPrice), [parsedPrice]);

  // Live contact-info violation check across all seller free-text fields
  const sellContactViolation = useMemo(() => {
    const fields = [title, description, model, color, licenseCity, licenseValidUntil, cityArea];
    for (const f of fields) {
      const check = detectProhibitedContactInfo(f);
      if (check.blocked) return check;
    }
    return { blocked: false, reasonAr: '' };
  }, [title, description, model, color, licenseCity, licenseValidUntil, cityArea]);

  const filteredListings = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const maxP = Number(filterMaxPrice.replace(/[^\d]/g, '')) || 0;
    return publicListings.filter((item) => {
      if (filterBrand !== 'all' && item.brand !== filterBrand) return false;
      if (filterTransmission !== 'all' && item.transmission !== filterTransmission) return false;
      if (maxP > 0 && item.priceEgp > maxP) return false;
      if (q) {
        const haystack =
          `${item.title} ${item.brand} ${item.model} ${item.year} ${item.cityArea} ${item.description} ${item.listingNumber}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [publicListings, searchTerm, filterBrand, filterTransmission, filterMaxPrice]);

  const pendingListingsCount = useMemo(
    () => allListingsSup.filter((l) => l.status === 'pending_review').length,
    [allListingsSup]
  );
  const pendingInquiriesCount = useMemo(
    () => allInquiriesSup.filter((i) => i.status === 'pending_supervisor').length,
    [allInquiriesSup]
  );

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const remaining = 4 - photoUrls.length;
    if (remaining <= 0) {
      setSellFeedback({ type: 'err', msg: 'الحد الأقصى 4 صور للسيارة الواحدة.' });
      return;
    }

    setUploadingPhoto(true);
    setSellFeedback(null);
    try {
      const selected = files.slice(0, remaining);
      const uploaded: string[] = [];
      for (const file of selected) {
        const { dataUrl } = await compressImageFileToDataUrl(file, 88000);
        uploaded.push(dataUrl);
      }
      setPhotoUrls((prev) => [...prev, ...uploaded].slice(0, 4));
    } catch (err) {
      setSellFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'تعذر رفع الصورة. يرجى المحاولة بصورة أخرى.',
      });
    } finally {
      setUploadingPhoto(false);
    }
  }

  function handleRemovePhoto(index: number) {
    setPhotoUrls((prev) => prev.filter((_, idx) => idx !== index));
  }

  function handleMakeCoverPhoto(index: number) {
    setPhotoUrls((prev) => {
      if (index <= 0 || index >= prev.length) return prev;
      const copy = [...prev];
      const [chosen] = copy.splice(index, 1);
      return [chosen, ...copy];
    });
  }

  async function handleSubmitListing(e: React.FormEvent) {
    e.preventDefault();
    setSellFeedback(null);

    if (!userUid || !isVerifiedUser) {
      onRequestAuth();
      return;
    }

    if (!userProfile?.phone || userProfile.phone.trim().length < 8) {
      setSellFeedback({
        type: 'err',
        msg: 'يرجى استكمال رقم الهاتف في ملفك الشخصي أولاً ليتمكن مشرف سند فقط من التواصل معك بسرية تامة عند وجود مشتري جاد.',
      });
      return;
    }

    if (photoUrls.length < 1) {
      setSellFeedback({ type: 'err', msg: 'يرجى رفع صورة واحدة على الأقل لسيارتك (حتى 4 صور).' });
      return;
    }

    const cleanModel = model.trim();
    const cleanColor = color.trim();
    const cleanLicenseCity = licenseCity.trim();
    const cleanLicenseValid = licenseValidUntil.trim();
    const cleanTitle = title.trim();
    const cleanDesc = description.trim();
    const yearNum = Math.round(Number(yearStr) || 0);
    const mileageNum = Math.max(0, Math.round(Number(mileageStr.replace(/[^\d]/g, '')) || 0));
    const engineCcNum = Math.max(600, Math.round(Number(engineCcStr.replace(/[^\d]/g, '')) || 1600));

    if (cleanModel.length < 1) {
      setSellFeedback({ type: 'err', msg: 'يرجى كتابة موديل السيارة (مثال: إلنترا CN7 / سيراتو).' });
      return;
    }
    if (yearNum < 1970 || yearNum > currentYear + 1) {
      setSellFeedback({ type: 'err', msg: `يرجى إدخال سنة صنع صحيحة بين 1970 و ${currentYear + 1}.` });
      return;
    }
    if (parsedPrice < 20000 || parsedPrice > 50000000) {
      setSellFeedback({ type: 'err', msg: 'يرجى إدخال سعر سيارة منطقي بالجنيه المصري.' });
      return;
    }
    if (cleanColor.length < 2 || cleanLicenseCity.length < 2) {
      setSellFeedback({ type: 'err', msg: 'يرجى استكمال اللون وجهة الترخيص (المرور).' });
      return;
    }
    if (cleanTitle.length < 6) {
      setSellFeedback({ type: 'err', msg: 'يرجى كتابة عنوان واضح للسيارة (6 أحرف على الأقل).' });
      return;
    }
    if (cleanDesc.length < 15) {
      setSellFeedback({
        type: 'err',
        msg: 'يرجى كتابة وصف تفصيلي لحالة السيارة الفنية والميكانيكية (15 حرفاً على الأقل) بدون أي أرقام اتصال.',
      });
      return;
    }
    if (sellContactViolation.blocked) {
      setSellFeedback({ type: 'err', msg: sellContactViolation.reasonAr });
      return;
    }

    // All car photos & specifications are valid — now show the commission & terms confirmation notice
    setModalConfirmError(null);
    setModalTermsExpanded(false);
    setConfirmListingModalOpen(true);
  }

  async function handleConfirmSubmitListing() {
    setModalConfirmError(null);
    setSellFeedback(null);

    if (!userUid || !isVerifiedUser) {
      setConfirmListingModalOpen(false);
      onRequestAuth();
      return;
    }
    if (!acceptedTerms || !acceptedCommissionProtection) {
      setModalConfirmError(
        'يرجى تأكيد الموافقة على الشروط والأحكام وملحوظة العمولة وضمان الحق قبل إرسال السيارة.'
      );
      return;
    }

    const cleanModel = model.trim();
    const cleanColor = color.trim();
    const cleanLicenseCity = licenseCity.trim();
    const cleanLicenseValid = licenseValidUntil.trim();
    const cleanTitle = title.trim();
    const cleanDesc = description.trim();
    const yearNum = Math.round(Number(yearStr) || 0);
    const mileageNum = Math.max(0, Math.round(Number(mileageStr.replace(/[^\d]/g, '')) || 0));
    const engineCcNum = Math.max(600, Math.round(Number(engineCcStr.replace(/[^\d]/g, '')) || 1600));

    const sellerLabel = deriveSellerDisplayLabel(userProfile?.fullName || userDisplayName);
    const commissionEgp = calculateCarSaleCommission(parsedPrice);

    setSubmittingListing(true);
    try {
      await addDoc(collection(db, 'carSaleListings'), {
        listingNumber: generateCarCode('CAR'),
        sellerId: userUid,
        sellerDisplayLabel: sellerLabel,
        brand,
        model: cleanModel,
        year: yearNum,
        priceEgp: parsedPrice,
        commissionEgp,
        mileageKm: mileageNum,
        transmission,
        fuelType,
        bodyType,
        engineCc: engineCcNum,
        color: cleanColor,
        paintCondition,
        licenseCity: cleanLicenseCity,
        licenseValidUntil: cleanLicenseValid || 'سارية',
        cityArea,
        title: cleanTitle,
        description: cleanDesc,
        photoUrls,
        acceptedTerms: true,
        acceptedCommissionProtection: true,
        status: 'pending_review',
        supervisorNote: '',
        rejectionReason: '',
        handledByName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Reset form cleanly
      setConfirmListingModalOpen(false);
      setModel('');
      setPriceStr('');
      setMileageStr('');
      setColor('');
      setTitle('');
      setDescription('');
      setPhotoUrls([]);
      setAcceptedTerms(false);
      setAcceptedCommissionProtection(false);
      setSellFeedback({
        type: 'ok',
        msg: 'تم إرسال إعلان عربيتك بنجاح إلى إدارة سند للمراجعة! فور التأكد من البيانات وخلوها من أرقام اتصال سيتم نشر السيارة في المعرض والتواصل معك حصرياً عبر المنصة.',
      });
      setActiveTab('my_activity');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'carSaleListings');
      setModalConfirmError(
        'تعذر إرسال الإعلان. تأكد من خلو جميع الحقول من أرقام الهواتف أو الروابط وحاول مجدداً.'
      );
    } finally {
      setSubmittingListing(false);
    }
  }

  function openListingDetail(car: CarSaleListing) {
    setSelectedListing(car);
    setSelectedPhotoIdx(0);
    setOfferedPriceStr(String(car.priceEgp));
    setPreferredInspectionArea(car.cityArea || CAR_SALE_CITIES[0]);
    setBuyerNotes('');
    setBuyerAcceptedTerms(false);
    setInquiryFeedback(null);
  }

  async function handleSubmitInquiry(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedListing) return;
    setInquiryFeedback(null);

    if (!userUid || !isVerifiedUser) {
      onRequestAuth();
      return;
    }
    if (selectedListing.sellerId === userUid) {
      setInquiryFeedback({ type: 'err', msg: 'لا يمكنك إرسال طلب شراء على سيارتك الخاصة.' });
      return;
    }

    const cleanName = buyerName.trim();
    const cleanPhone = buyerPhone.trim();
    const offered = Math.round(Number(offeredPriceStr.replace(/[^\d]/g, '')) || 0);
    const cleanArea = preferredInspectionArea.trim();
    const cleanNotes = buyerNotes.trim();

    if (cleanName.length < 2) {
      setInquiryFeedback({ type: 'err', msg: 'يرجى كتابة اسمك الكامل.' });
      return;
    }
    if (cleanPhone.length < 8) {
      setInquiryFeedback({
        type: 'err',
        msg: 'يرجى كتابة رقم هاتفك ليقوم مشرف سند فقط بالتواصل معك لتنسيق المعاينة (لا يظهر للبائع مطلقاً).',
      });
      return;
    }
    if (offered < 20000 || offered > 50000000) {
      setInquiryFeedback({ type: 'err', msg: 'يرجى إدخال السعر المقترح أو الموافق عليه بشكل صحيح.' });
      return;
    }
    if (!buyerAcceptedTerms) {
      setInquiryFeedback({
        type: 'err',
        msg: 'يرجى الموافقة على شروط الوساطة والفحص والعمولة وحظر التبادل الخارجي قبل إرسال الطلب.',
      });
      return;
    }

    setSubmittingInquiry(true);
    try {
      await addDoc(collection(db, 'carSaleInquiries'), {
        inquiryNumber: generateCarCode('INQ'),
        listingId: selectedListing.id,
        listingNumber: selectedListing.listingNumber,
        carSummary: `${selectedListing.brand} ${selectedListing.model} ${selectedListing.year}`.slice(
          0,
          155
        ),
        carPriceEgp: selectedListing.priceEgp,
        commissionEgp: selectedListing.commissionEgp,
        sellerId: selectedListing.sellerId,
        buyerId: userUid,
        buyerName: cleanName,
        buyerPhone: cleanPhone,
        offeredPriceEgp: offered,
        preferredInspectionArea: cleanArea || selectedListing.cityArea,
        buyerNotes: cleanNotes,
        acceptedTerms: true,
        status: 'pending_supervisor',
        supervisorNote: '',
        handledByName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setInquiryFeedback({
        type: 'ok',
        msg: 'تم إرسال طلب الوساطة والمعاينة لإدارة سند بنجاح! سيتواصل معك مشرف سند لتنسيق الفحص الفني والقانوني مع البائع بسرية وأمان كامل.',
      });
      setBuyerNotes('');
      setBuyerAcceptedTerms(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'carSaleInquiries');
      setInquiryFeedback({
        type: 'err',
        msg: 'تعذر إرسال طلب الوساطة حالياً. يرجى المحاولة مرة أخرى.',
      });
    } finally {
      setSubmittingInquiry(false);
    }
  }

  async function handleWithdrawMyListing(listingId: string) {
    try {
      await updateDoc(doc(db, 'carSaleListings', listingId), {
        status: 'withdrawn',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `carSaleListings/${listingId}`);
    }
  }

  async function handleCancelMyInquiry(inquiryId: string) {
    try {
      await updateDoc(doc(db, 'carSaleInquiries', inquiryId), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `carSaleInquiries/${inquiryId}`);
    }
  }

  // Supervisor-only on-demand lookup of seller's private contact details from /users/{sellerId}
  async function handleFetchSellerContact(sellerId: string) {
    if (!isSupervisor || !sellerId) return;
    if (sellerContacts[sellerId] && sellerContacts[sellerId] !== 'missing') return;
    setSellerContacts((prev) => ({ ...prev, [sellerId]: 'loading' }));
    try {
      const snap = await getDoc(doc(db, 'users', sellerId));
      if (snap.exists()) {
        const d = snap.data() as Partial<UserProfile>;
        setSellerContacts((prev) => ({
          ...prev,
          [sellerId]: {
            fullName: d.fullName || 'مستخدم سند',
            phone: d.phone || '',
            email: d.email || '',
            detailedAddress: d.detailedAddress || '',
          },
        }));
      } else {
        setSellerContacts((prev) => ({ ...prev, [sellerId]: 'missing' }));
      }
    } catch (err) {
      setSellerContacts((prev) => ({ ...prev, [sellerId]: 'missing' }));
      handleFirestoreError(err, OperationType.GET, `users/${sellerId}`);
    }
  }

  async function handleSupervisorUpdateListing(
    listing: CarSaleListing,
    nextStatus: CarSaleListingStatus
  ) {
    if (!isSupervisor) return;
    setSupBusyId(listing.id);
    setSupFeedback(null);
    const noteText = (supNotesDraft[listing.id] ?? listing.supervisorNote ?? '').trim();
    const rejectText =
      nextStatus === 'rejected'
        ? (supRejectDraft[listing.id] ?? listing.rejectionReason ?? '').trim() ||
          'يرجى مراجعة بيانات وصور السيارة والتأكد من عدم وجود أي أرقام تواصل.'
        : '';
    try {
      await updateDoc(doc(db, 'carSaleListings', listing.id), {
        status: nextStatus,
        supervisorNote: noteText,
        rejectionReason: rejectText,
        handledByName: userProfile?.fullName || userDisplayName || 'مشرف سند',
        updatedAt: serverTimestamp(),
      });
      setSupFeedback(`تم تحديث حالة السيارة #${listing.listingNumber} بنجاح.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `carSaleListings/${listing.id}`);
      setSupFeedback('تعذر تحديث حالة السيارة.');
    } finally {
      setSupBusyId(null);
    }
  }

  async function handleSupervisorDeleteListing(listingId: string) {
    if (!isSupervisor) return;
    setSupBusyId(listingId);
    try {
      await deleteDoc(doc(db, 'carSaleListings', listingId));
      setSupFeedback('تم حذف الإعلان بنجاح.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `carSaleListings/${listingId}`);
    } finally {
      setSupBusyId(null);
    }
  }

  async function handleSupervisorUpdateInquiry(
    inq: CarSaleInquiry,
    nextStatus: CarSaleInquiryStatus
  ) {
    if (!isSupervisor) return;
    setSupBusyId(inq.id);
    setSupFeedback(null);
    const noteText = (supNotesDraft[inq.id] ?? inq.supervisorNote ?? '').trim();
    try {
      await updateDoc(doc(db, 'carSaleInquiries', inq.id), {
        status: nextStatus,
        supervisorNote: noteText,
        handledByName: userProfile?.fullName || userDisplayName || 'مشرف سند',
        updatedAt: serverTimestamp(),
      });
      setSupFeedback(`تم تحديث حالة طلب الوساطة #${inq.inquiryNumber}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `carSaleInquiries/${inq.id}`);
      setSupFeedback('تعذر تحديث طلب الوساطة.');
    } finally {
      setSupBusyId(null);
    }
  }

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* Top Breadcrumb / Back Action */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-[#13202C] transition-colors cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          <span>{isEn ? 'Back to Store' : 'العودة إلى متجر سند'}</span>
        </button>

        <div className="text-xs font-semibold text-slate-500 flex items-center gap-2">
          <Lock className="w-3.5 h-3.5 text-[#C86D24]" />
          <span>
            {isEn
              ? '100% Platform-Mediated · Zero Direct Phone Numbers'
              : 'وساطة حصرية عبر منصة سند · يُحظر وضع أرقام اتصال'}
          </span>
        </div>
      </div>

      {/* Editorial Hero Showcase */}
      <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#C86D24]">
                <CarFront className="w-4 h-4" />
                <span>{isEn ? 'SANAD SELL YOUR CAR' : 'خدمة سند بيع عربيتك'}</span>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#13202C] leading-tight">
                {isEn
                  ? 'Sell or Buy a Used Car Safely — Exclusively Mediated by Sanad'
                  : 'اعرض عربيتك للبيع بأمان كامل — وبوساطة حصرية من منصة سند'}
              </h1>

              <p className="text-sm text-slate-600 leading-relaxed">
                {isEn
                  ? 'Upload your car photos, full specifications, and price. Phone numbers are strictly prohibited — Sanad handles all communication between seller and buyer to keep every deal safe and verified.'
                  : 'ارفع صور عربيتك واكتب مواصفاتها وسعرها بكل وضوح. يُحظر تماماً وضع أي أرقام اتصال؛ منصة سند هي الجهة الوحيدة المسؤولة عن التواصل بين البائع والمشتري لحماية حقك الكامل من التحايل أو النصب.'}
              </p>
            </div>

            {/* Quiet Mediation & Safety Highlights (No upfront commission clutter) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <div className="rounded-xl bg-[#F8F9FA] border border-slate-200/80 p-3.5">
                <div className="text-[11px] font-bold text-slate-500">تواصل حصري عبر المنصة</div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-1">
                  بدون إظهار أرقام هواتف أو إزعاج
                </div>
              </div>
              <div className="rounded-xl bg-[#FFF8F2] border border-[#C86D24]/30 p-3.5">
                <div className="text-[11px] font-bold text-[#9A4E12]">مراجعة ومعاينة موثّقة</div>
                <div className="font-display text-sm font-extrabold text-[#13202C] mt-1">
                  حماية كاملة للبائع والمشتري
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setActiveTab('sell')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#13202C] hover:bg-[#1E3142] text-white text-xs sm:text-sm font-extrabold transition-colors cursor-pointer"
              >
                <Camera className="w-4 h-4 text-[#F59E0B]" />
                <span>اعرض عربيتك للبيع الآن</span>
              </button>
              <button
                type="button"
                onClick={() => setCharterExpanded((v) => !v)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-[#13202C] border border-slate-200 text-xs sm:text-sm font-bold transition-colors cursor-pointer"
              >
                <Scale className="w-4 h-4 text-[#C86D24]" />
                <span>الشروط والأحكام</span>
                {charterExpanded ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 relative bg-[#13202C] min-h-[240px] lg:min-h-full">
            <img
              src={CAR_SALE_VISUALS.hero}
              alt="سند بيع عربيتك — سوق السيارات المستعملة بوساطة سند"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
          </div>
        </div>
      </section>

      {/* Expandable Full Verbatim Legal & Mediation Charter */}
      {charterExpanded && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-xs">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center">
                <Scale className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-extrabold text-[#13202C]">
                  التعليمات والضوابط القانونية لخدمة «سند بيع عربيتك»
                </h2>
                <p className="text-xs text-slate-500">
                  ملزمة للبائع والمشتري قبل عرض السيارة أو طلب المعاينة والوساطة
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCharterExpanded(false)}
              className="p-1.5 text-slate-400 hover:text-[#13202C] rounded-lg cursor-pointer"
              aria-label="إغلاق الشروط"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {CAR_SALE_LEGAL_CLAUSES.map((clause) => (
              <div
                key={clause.numberAr}
                className="rounded-xl bg-[#FAFBFC] border border-slate-200/90 p-4 space-y-3"
              >
                <h3 className="font-display text-sm font-extrabold text-[#13202C]">
                  {clause.titleAr}
                </h3>
                <ul className="space-y-2.5 text-xs text-slate-700 leading-relaxed list-disc ps-4">
                  {clause.pointsAr.map((pt, idx) => (
                    <li key={idx}>{pt}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="rounded-xl bg-[#FFF8F2] border border-[#C86D24]/30 px-4 py-3 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#C86D24] shrink-0 mt-0.5" />
            <p className="text-xs text-[#13202C] leading-relaxed font-semibold">
              {CAR_SALE_OWNER_PROTECTION_NOTE_AR}
            </p>
          </div>
        </section>
      )}

      {/* Segmented Navigation Tabs */}
      <nav
        aria-label="أقسام سند بيع عربيتك"
        className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200"
      >
        <button
          type="button"
          onClick={() => setActiveTab('browse')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-extrabold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'browse'
              ? 'border-[#C86D24] text-[#13202C]'
              : 'border-transparent text-slate-500 hover:text-[#13202C]'
          }`}
        >
          <CarFront className="w-4 h-4" />
          <span>معرض السيارات</span>
          <span className="font-mono-nums text-xs text-slate-400">({publicListings.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('sell')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-extrabold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'sell'
              ? 'border-[#C86D24] text-[#13202C]'
              : 'border-transparent text-slate-500 hover:text-[#13202C]'
          }`}
        >
          <Camera className="w-4 h-4" />
          <span>اعرض عربيتك للبيع</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('my_activity')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-extrabold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'my_activity'
              ? 'border-[#C86D24] text-[#13202C]'
              : 'border-transparent text-slate-500 hover:text-[#13202C]'
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          <span>عربياتي وطلباتي</span>
          {(myListings.length > 0 || myInquiries.length > 0) && (
            <span className="font-mono-nums text-xs text-[#C86D24]">
              ({myListings.length + myInquiries.length})
            </span>
          )}
        </button>

        {isSupervisor && (
          <button
            type="button"
            onClick={() => setActiveTab('supervisor')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-extrabold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'supervisor'
                ? 'border-[#C86D24] text-[#13202C]'
                : 'border-transparent text-slate-500 hover:text-[#13202C]'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-[#C86D24]" />
            <span>إدارة الوساطة والمراجعة</span>
            {pendingListingsCount + pendingInquiriesCount > 0 && (
              <span className="font-mono-nums px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-extrabold">
                {pendingListingsCount + pendingInquiriesCount}
              </span>
            )}
          </button>
        )}
      </nav>

      {/* =====================================================================
          TAB 1: BROWSE MARKETPLACE (معرض السيارات)
         ===================================================================== */}
      {activeTab === 'browse' && (
        <div className="space-y-8">
          {/* Clean Filter Toolbar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 right-3 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ابحث بالموديل، السنة، المنطقة..."
                className="w-full pr-9 pl-3 py-2 text-xs font-medium bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
              />
            </div>

            <select
              value={filterBrand}
              onChange={(e) => setFilterBrand(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
            >
              <option value="all">كل الماركات</option>
              {CAR_SALE_BRANDS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <select
              value={filterTransmission}
              onChange={(e) =>
                setFilterTransmission(e.target.value as 'all' | CarSaleTransmission)
              }
              className="w-full px-3 py-2 text-xs font-semibold bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
            >
              <option value="all">كل أنواع الفتيس</option>
              <option value="automatic">أوتوماتيك</option>
              <option value="manual">مانيوال</option>
            </select>

            <input
              type="text"
              inputMode="numeric"
              value={filterMaxPrice}
              onChange={(e) => setFilterMaxPrice(e.target.value.replace(/[^\d]/g, ''))}
              placeholder="الحد الأقصى للسعر (ج.م)"
              className="w-full px-3 py-2 text-xs font-medium font-mono-nums bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
            />
          </div>

          {/* Vehicle Cards Grid (4:3 uniform imagery, zero-pill clean metadata) */}
          {publicLoading ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-7 h-7 animate-spin text-[#C86D24]" />
              <p className="text-xs font-semibold text-slate-500">جاري تحميل معرض السيارات...</p>
            </div>
          ) : filteredListings.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 text-[#13202C] flex items-center justify-center">
                <CarFront className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-base font-extrabold text-[#13202C]">
                  لا توجد سيارات معروضة مطابقة للبحث حالياً
                </h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                  كن أول من يعرض سيارته للبيع بوساطة سند الموثّقة بدون أرقام اتصال وبضمان كامل ضد
                  التحايل والنصب.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('sell')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-extrabold transition-colors cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>اعرض عربيتك للبيع الآن</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredListings.map((car) => {
                const coverImg = car.photoUrls[0];
                const isReserved = car.status === 'reserved';
                return (
                  <article
                    key={car.id}
                    onClick={() => openListingDetail(car)}
                    className="group bg-white border border-slate-200/90 hover:border-[#13202C]/40 rounded-2xl overflow-hidden flex flex-col transition-all duration-200 cursor-pointer shadow-xs hover:shadow-md"
                  >
                    <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
                      {coverImg ? (
                        <img
                          src={coverImg}
                          alt={car.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400">
                          <CarFront className="w-10 h-10" />
                        </div>
                      )}
                      {isReserved && (
                        <div className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-[#13202C]/90 text-white text-[11px] font-bold">
                          محجوزة للمعاينة
                        </div>
                      )}
                      <div className="absolute bottom-3 left-3 px-2 py-0.5 rounded-md bg-black/65 text-white text-[10px] font-mono-nums">
                        {car.photoUrls.length} صور
                      </div>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-bold text-[#C86D24] truncate">
                          {car.brand} · {car.year}
                        </div>
                        <h3 className="font-display text-sm font-extrabold text-[#13202C] line-clamp-2 leading-snug">
                          {car.title}
                        </h3>
                        {/* Zero-pill quiet metadata line */}
                        <p className="text-xs text-slate-500 font-mono-nums tabular-nums truncate">
                          {formatNumber(car.mileageKm)} كم ·{' '}
                          {CAR_SALE_TRANSMISSION_LABELS[car.transmission]?.ar} ·{' '}
                          {CAR_SALE_FUEL_LABELS[car.fuelType]?.ar} · {car.cityArea}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-end justify-between gap-2">
                        <div>
                          <div className="font-mono-nums text-lg font-extrabold text-[#13202C] tabular-nums leading-none">
                            {formatNumber(car.priceEgp)}{' '}
                            <span className="text-xs font-bold text-slate-500">ج.م</span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-1">
                            تواصل ومعاينة عبر وساطة سند
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#13202C] group-hover:bg-[#C86D24] text-white text-xs font-bold transition-colors shrink-0">
                          <Eye className="w-3.5 h-3.5" />
                          <span>التفاصيل</span>
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Editorial Trust Visuals + Full Verbatim Charter Reference */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
            {CAR_SALE_TRUST_CARDS.map((card) => (
              <div
                key={card.id}
                className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden flex flex-col sm:flex-row"
              >
                <div className="sm:w-44 aspect-[4/3] sm:aspect-auto bg-slate-100 shrink-0">
                  <img
                    src={card.image}
                    alt={card.titleAr}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-4 flex flex-col justify-center space-y-1.5">
                  <h3 className="font-display text-sm font-extrabold text-[#13202C]">
                    {isEn ? card.titleEn : card.titleAr}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {isEn ? card.descEn : card.descAr}
                  </p>
                </div>
              </div>
            ))}
          </section>

          {/* Always-Accessible Legal Clauses Block */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <Scale className="w-5 h-5 text-[#C86D24]" />
              <h2 className="font-display text-base font-extrabold text-[#13202C]">
                ميثاق الوساطة والضمان القانوني في «سند بيع عربيتك»
              </h2>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {CAR_SALE_LEGAL_CLAUSES.map((clause) => (
                <div
                  key={clause.numberAr}
                  className="rounded-xl bg-[#FAFBFC] border border-slate-200/80 p-4 space-y-2.5"
                >
                  <h3 className="font-display text-xs sm:text-sm font-extrabold text-[#13202C]">
                    {clause.titleAr}
                  </h3>
                  <ul className="space-y-2 text-xs text-slate-700 leading-relaxed list-disc ps-4">
                    {clause.pointsAr.map((pt, idx) => (
                      <li key={idx}>{pt}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* =====================================================================
          TAB 2: SELL YOUR CAR FORM (اعرض عربيتك للبيع)
         ===================================================================== */}
      {activeTab === 'sell' && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-6">
          <div className="space-y-2 border-b border-slate-100 pb-4">
            <h2 className="font-display text-xl font-extrabold text-[#13202C]">
              اعرض عربيتك للبيع عبر وساطة سند
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              ارفع صور عربيتك واكتب بياناتها بدقة. ممنوع نهائياً كتابة رقم موبايل أو واتساب أو أي
              وسيلة تواصل داخل العنوان أو الوصف أو على الصور؛ إدارة سند هي الوسيط الوحيد المعتمد
              للتواصل بين البائع والمشتري.
            </p>
          </div>

          {!userUid || !isVerifiedUser ? (
            <div className="rounded-2xl bg-[#F8F9FA] border border-slate-200 p-6 text-center space-y-3">
              <Lock className="w-8 h-8 text-[#C86D24] mx-auto" />
              <h3 className="font-display text-base font-extrabold text-[#13202C]">
                يرجى تسجيل الدخول بحسابك الموثّق أولاً
              </h3>
              <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                لضمان مصداقية الإعلانات وحماية البائع والمشتري من أي عمليات نصب، يتطلب عرض السيارة
                تسجيل الدخول بحساب موثّق في متجر سند.
              </p>
              <button
                type="button"
                onClick={onRequestAuth}
                className="px-5 py-2.5 rounded-xl bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-extrabold cursor-pointer"
              >
                تسجيل الدخول / استكمال الحساب
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitListing} className="space-y-6">
              {/* Strict Zero-Contact Rule Notice */}
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs text-rose-900 leading-relaxed">
                  <div className="font-extrabold">
                    تنبيه صارم: يُحظر تماماً وضع أي أرقام هاتف أو وسائل تواصل مباشرة
                  </div>
                  <p>
                    سيتم رفض أو إيقاف أي إعلان يحتوي على رقم موبايل أو واتساب أو رابط حساب شخصي.
                    رقمك المسجل في حسابك محفوظ بسرية تامة لدى مشرف سند فقط للتواصل معك عند وجود
                    مشتري جاد.
                  </p>
                </div>
              </div>

              {/* Photo Uploader (1 to 4 photos) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-extrabold text-[#13202C]">
                    صور العربية (من 1 إلى 4 صور واضحة بدون كتابة أرقام تليفون عليها) *
                  </label>
                  <span className="font-mono-nums text-xs text-slate-500">
                    {photoUrls.length} / 4
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {photoUrls.map((url, idx) => (
                    <div
                      key={idx}
                      className="relative aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-100 group"
                    >
                      <img
                        src={url}
                        alt={`صورة السيارة ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      {idx === 0 ? (
                        <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-[#13202C]/85 text-white text-[10px] font-bold">
                          الصورة الرئيسية
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleMakeCoverPhoto(idx)}
                          className="absolute top-2 right-2 px-2 py-0.5 rounded bg-white/90 hover:bg-white text-[#13202C] text-[10px] font-bold cursor-pointer"
                        >
                          جعلها رئيسية
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemovePhoto(idx)}
                        aria-label="حذف الصورة"
                        className="absolute top-2 left-2 w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}

                  {photoUrls.length < 4 && (
                    <label className="aspect-[4/3] rounded-xl border-2 border-dashed border-slate-300 hover:border-[#C86D24] bg-[#F8F9FA] flex flex-col items-center justify-center gap-1.5 text-slate-500 hover:text-[#C86D24] transition-colors cursor-pointer">
                      {uploadingPhoto ? (
                        <Loader2 className="w-6 h-6 animate-spin text-[#C86D24]" />
                      ) : (
                        <ImagePlus className="w-6 h-6" />
                      )}
                      <span className="text-[11px] font-bold">
                        {uploadingPhoto ? 'جاري الضغط...' : 'إضافة صورة'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handlePhotoUpload}
                        disabled={uploadingPhoto}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>

              {/* Core Specs Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#13202C]">الماركة *</label>
                  <select
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs font-semibold bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                  >
                    {CAR_SALE_BRANDS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#13202C]">الموديل والفئة *</label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="مثال: إلنترا CN7 الفئة الثالثة"
                    className="w-full px-3 py-2.5 text-xs bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#13202C]">سنة الصنع *</label>
                  <input
                    type="number"
                    required
                    min={1970}
                    max={currentYear + 1}
                    value={yearStr}
                    onChange={(e) => setYearStr(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs font-mono-nums bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#13202C]">
                    السعر المطلوب (جنيه مصري) *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={priceStr}
                    onChange={(e) => setPriceStr(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="مثال: 850000"
                    className="w-full px-3 py-2.5 text-xs font-mono-nums font-bold bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#13202C]">العداد (كيلومتر) *</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={mileageStr}
                    onChange={(e) => setMileageStr(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="مثال: 65000"
                    className="w-full px-3 py-2.5 text-xs font-mono-nums bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#13202C]">ناقل الحركة (الفتيس) *</label>
                  <select
                    value={transmission}
                    onChange={(e) => setTransmission(e.target.value as CarSaleTransmission)}
                    className="w-full px-3 py-2.5 text-xs font-semibold bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                  >
                    <option value="automatic">أوتوماتيك</option>
                    <option value="manual">مانيوال</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#13202C]">نوع الوقود *</label>
                  <select
                    value={fuelType}
                    onChange={(e) => setFuelType(e.target.value as CarSaleFuelType)}
                    className="w-full px-3 py-2.5 text-xs font-semibold bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                  >
                    {(Object.keys(CAR_SALE_FUEL_LABELS) as CarSaleFuelType[]).map((k) => (
                      <option key={k} value={k}>
                        {CAR_SALE_FUEL_LABELS[k].ar}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#13202C]">نوع الهيكل *</label>
                  <select
                    value={bodyType}
                    onChange={(e) => setBodyType(e.target.value as CarSaleBodyType)}
                    className="w-full px-3 py-2.5 text-xs font-semibold bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                  >
                    {(Object.keys(CAR_SALE_BODY_LABELS) as CarSaleBodyType[]).map((k) => (
                      <option key={k} value={k}>
                        {CAR_SALE_BODY_LABELS[k].ar}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#13202C]">سعة الموتور (CC) *</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={engineCcStr}
                    onChange={(e) => setEngineCcStr(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="1600"
                    className="w-full px-3 py-2.5 text-xs font-mono-nums bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#13202C]">اللون الخارجي *</label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    placeholder="مثال: رمادي ميتاليك / أبيض لؤلؤي"
                    className="w-full px-3 py-2.5 text-xs bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#13202C]">حالة الدهان / الفابريكا *</label>
                  <select
                    value={paintCondition}
                    onChange={(e) => setPaintCondition(e.target.value as CarSalePaintCondition)}
                    className="w-full px-3 py-2.5 text-xs font-semibold bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                  >
                    {(Object.keys(CAR_SALE_PAINT_LABELS) as CarSalePaintCondition[]).map((k) => (
                      <option key={k} value={k}>
                        {CAR_SALE_PAINT_LABELS[k].ar}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#13202C]">مكان المعاينة *</label>
                  <select
                    value={cityArea}
                    onChange={(e) => setCityArea(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs font-semibold bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                  >
                    {CAR_SALE_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#13202C]">جهة الترخيص (المرور) *</label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={licenseCity}
                    onChange={(e) => setLicenseCity(e.target.value)}
                    placeholder="مثال: مرور مرسى مطروح"
                    className="w-full px-3 py-2.5 text-xs bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-bold text-[#13202C]">صلاحية الرخصة والأوراق</label>
                  <input
                    type="text"
                    maxLength={30}
                    value={licenseValidUntil}
                    onChange={(e) => setLicenseValidUntil(e.target.value)}
                    placeholder="مثال: رخصة سارية سنتين · باسم المالك"
                    className="w-full px-3 py-2.5 text-xs bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                  />
                </div>
              </div>

              {/* Title & Description */}
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#13202C]">
                    عنوان الإعلان (بدون أرقام اتصال) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="مثال: هيونداي إلنترا CN7 موديل 2022 فابريكا بالكامل صيانات توكيل"
                    className="w-full px-3.5 py-2.5 text-xs bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#13202C]">
                    وصف تفصيلي لحالة السيارة والكماليات والصيانات (يُحظر وضع أرقام هاتف أو روابط) *
                  </label>
                  <textarea
                    required
                    rows={4}
                    maxLength={1200}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="اكتب كل التفاصيل الفنية، حالة الموتور والعفشة، الكاوتش، الصيانات الدورية، حالة التكييف والكماليات... (لا تكتب أي رقم هاتف أو واتساب)"
                    className="w-full px-3.5 py-2.5 text-xs bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] leading-relaxed"
                  />
                </div>

                {sellContactViolation.blocked && (
                  <div className="rounded-xl bg-rose-50 border border-rose-300 p-3.5 flex items-start gap-2.5 text-xs font-bold text-rose-800">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{sellContactViolation.reasonAr}</span>
                  </div>
                )}
              </div>

              {sellFeedback && (
                <div
                  className={`rounded-xl p-3.5 text-xs font-bold flex items-start gap-2 ${
                    sellFeedback.type === 'ok'
                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border border-rose-200 text-rose-800'
                  }`}
                >
                  {sellFeedback.type === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{sellFeedback.msg}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <button
                  type="submit"
                  disabled={submittingListing || sellContactViolation.blocked}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-[#13202C] hover:bg-[#1E3142] disabled:opacity-50 text-white text-sm font-extrabold transition-colors cursor-pointer"
                >
                  <BadgeCheck className="w-4 h-4 text-[#F59E0B]" />
                  <span>متابعة وعرض عربيتك للبيع</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCharterExpanded(true);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="text-xs font-bold text-slate-500 hover:text-[#13202C] underline underline-offset-4 cursor-pointer"
                >
                  الاطلاع على الشروط والأحكام
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* =====================================================================
          TAB 3: MY LISTINGS & MY INQUIRIES (عربياتي وطلباتي)
         ===================================================================== */}
      {activeTab === 'my_activity' && (
        <div className="space-y-6">
          {!userUid || !isVerifiedUser ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
              <Lock className="w-8 h-8 text-[#C86D24] mx-auto" />
              <p className="text-sm font-bold text-[#13202C]">
                سجّل الدخول لمتابعة سياراتك المعروضة وطلبات الشراء الخاصة بك
              </p>
              <button
                type="button"
                onClick={onRequestAuth}
                className="px-5 py-2.5 rounded-xl bg-[#13202C] text-white text-xs font-extrabold cursor-pointer"
              >
                تسجيل الدخول
              </button>
            </div>
          ) : (
            <>
              {/* Seller's Own Cars */}
              <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <h2 className="font-display text-base font-extrabold text-[#13202C]">
                    السيارات التي عرضتها للبيع ({myListings.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('sell')}
                    className="text-xs font-extrabold text-[#C86D24] hover:underline cursor-pointer"
                  >
                    + عرض سيارة جديدة
                  </button>
                </div>

                {myListings.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    لم تعرض أي سيارة للبيع بعد.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {myListings.map((car) => {
                      const st = CAR_SALE_LISTING_STATUS_META[car.status];
                      return (
                        <div
                          key={car.id}
                          className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-4 justify-between"
                        >
                          <div className="flex gap-3.5 min-w-0">
                            <div className="w-24 h-20 rounded-lg overflow-hidden bg-slate-100 shrink-0">
                              {car.photoUrls[0] ? (
                                <img
                                  src={car.photoUrls[0]}
                                  alt={car.title}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-slate-400">
                                  <CarFront className="w-6 h-6" />
                                </div>
                              )}
                            </div>
                            <div className="space-y-1 min-w-0">
                              <div className="text-[11px] font-mono-nums text-slate-400">
                                #{car.listingNumber} · {car.brand} {car.model} ({car.year})
                              </div>
                              <div className="font-display text-sm font-extrabold text-[#13202C] truncate">
                                {car.title}
                              </div>
                              <div className="text-xs font-mono-nums font-bold text-[#13202C] tabular-nums">
                                السعر المطلوب: {formatNumber(car.priceEgp)} ج.م
                              </div>
                              <div
                                className={`inline-block text-[11px] font-bold px-2.5 py-1 rounded-lg border ${st.bgClass} ${st.textClass}`}
                              >
                                {st.labelAr}
                              </div>
                              {car.rejectionReason && (
                                <p className="text-xs text-rose-700 font-semibold pt-1">
                                  سبب الرفض: {car.rejectionReason}
                                </p>
                              )}
                              {car.supervisorNote && (
                                <p className="text-xs text-slate-600 pt-1">
                                  ملاحظة إدارة الوساطة: {car.supervisorNote}
                                </p>
                              )}
                            </div>
                          </div>

                          {(car.status === 'pending_review' || car.status === 'approved') && (
                            <div className="flex items-start shrink-0">
                              <button
                                type="button"
                                onClick={() => handleWithdrawMyListing(car.id)}
                                className="px-3 py-1.5 rounded-lg border border-slate-300 hover:border-rose-400 text-xs font-bold text-slate-700 hover:text-rose-700 cursor-pointer"
                              >
                                سحب الإعلان
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Buyer's Own Mediated Purchase Requests */}
              <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <h2 className="font-display text-base font-extrabold text-[#13202C] border-b border-slate-100 pb-3">
                  طلبات الشراء والمعاينة عبر وساطة سند ({myInquiries.length})
                </h2>

                {myInquiries.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    لا توجد طلبات معاينة أو شراء مسجلة لديك حالياً.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {myInquiries.map((inq) => {
                      const st = CAR_SALE_INQUIRY_STATUS_META[inq.status];
                      return (
                        <div
                          key={inq.id}
                          className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1.5">
                            <div className="text-[11px] font-mono-nums text-slate-400">
                              طلب وساطة #{inq.inquiryNumber} · سيارة #{inq.listingNumber}
                            </div>
                            <div className="font-display text-sm font-extrabold text-[#13202C]">
                              {inq.carSummary}
                            </div>
                            <div className="text-xs text-slate-600 font-mono-nums tabular-nums">
                              سعر العرض: {formatNumber(inq.carPriceEgp)} ج.م · عرضك المقترح:{' '}
                              <strong>{formatNumber(inq.offeredPriceEgp)} ج.م</strong>
                            </div>
                            <div
                              className={`inline-block text-[11px] font-bold px-2.5 py-1 rounded-lg border ${st.bgClass} ${st.textClass}`}
                            >
                              {st.labelAr}
                            </div>
                            {inq.supervisorNote && (
                              <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2.5 mt-1">
                                تحديث من مشرف سند: {inq.supervisorNote}
                              </p>
                            )}
                          </div>

                          {(inq.status === 'pending_supervisor' ||
                            inq.status === 'supervisor_contacting') && (
                            <button
                              type="button"
                              onClick={() => handleCancelMyInquiry(inq.id)}
                              className="px-3 py-1.5 rounded-lg border border-slate-300 hover:border-rose-400 text-xs font-bold text-slate-700 hover:text-rose-700 self-start sm:self-center cursor-pointer"
                            >
                              إلغاء الطلب
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 4: SUPERVISOR MODERATION & MEDIATION PANEL
         ===================================================================== */}
      {activeTab === 'supervisor' && isSupervisor && (
        <section className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSupSubTab('listings')}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                  supSubTab === 'listings'
                    ? 'bg-[#13202C] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                مراجعة إعلانات السيارات ({allListingsSup.length})
                {pendingListingsCount > 0 ? ` · ${pendingListingsCount} بانتظار الاعتماد` : ''}
              </button>
              <button
                type="button"
                onClick={() => setSupSubTab('inquiries')}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                  supSubTab === 'inquiries'
                    ? 'bg-[#13202C] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                طلبات الوساطة بين البائع والمشتري ({allInquiriesSup.length})
                {pendingInquiriesCount > 0 ? ` · ${pendingInquiriesCount} جديد` : ''}
              </button>
            </div>

            {supFeedback && (
              <span className="text-xs font-bold text-emerald-700">{supFeedback}</span>
            )}
          </div>

          {/* Supervisor Sub-tab A: Car Listings Moderation */}
          {supSubTab === 'listings' && (
            <div className="space-y-4">
              {allListingsSup.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
                  لا توجد إعلانات سيارات مرسلة بعد.
                </div>
              ) : (
                allListingsSup.map((car) => {
                  const st = CAR_SALE_LISTING_STATUS_META[car.status];
                  const sellerContact = sellerContacts[car.sellerId];
                  const isBusy = supBusyId === car.id;
                  return (
                    <div
                      key={car.id}
                      className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
                    >
                      <div className="flex flex-col lg:flex-row gap-5">
                        {/* Photos strip */}
                        <div className="grid grid-cols-2 gap-2 lg:w-64 shrink-0">
                          {car.photoUrls.map((url, idx) => (
                            <div
                              key={idx}
                              className="aspect-[4/3] rounded-lg overflow-hidden bg-slate-100 border border-slate-200"
                            >
                              <img
                                src={url}
                                alt={`${car.title} ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ))}
                        </div>

                        <div className="flex-1 space-y-3 min-w-0">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="text-[11px] font-mono-nums text-slate-400">
                                #{car.listingNumber} · {car.brand} {car.model} {car.year}
                              </div>
                              <h3 className="font-display text-base font-extrabold text-[#13202C]">
                                {car.title}
                              </h3>
                            </div>
                            <span
                              className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border ${st.bgClass} ${st.textClass}`}
                            >
                              {st.labelAr}
                            </span>
                          </div>

                          <div className="text-xs text-slate-700 font-mono-nums tabular-nums">
                            السعر: <strong>{formatNumber(car.priceEgp)} ج.م</strong> · عمولة سند:{' '}
                            <strong className="text-[#C86D24]">
                              {formatNumber(car.commissionEgp)} ج.م
                            </strong>{' '}
                            · العداد: {formatNumber(car.mileageKm)} كم ·{' '}
                            {CAR_SALE_TRANSMISSION_LABELS[car.transmission]?.ar} ·{' '}
                            {CAR_SALE_PAINT_LABELS[car.paintCondition]?.ar} · {car.cityArea} ·{' '}
                            {car.licenseCity} ({car.licenseValidUntil})
                          </div>

                          <p className="text-xs text-slate-600 bg-[#F8F9FA] rounded-xl p-3 leading-relaxed border border-slate-100">
                            {car.description}
                          </p>

                          {/* Supervisor-only private seller contact lookup */}
                          <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3 flex flex-wrap items-center justify-between gap-2">
                            <div className="text-xs text-[#13202C]">
                              <span className="font-bold">بيانات صاحب السيارة (سرية للمشرف فقط): </span>
                              {!sellerContact && (
                                <span className="text-slate-600">{car.sellerDisplayLabel}</span>
                              )}
                              {sellerContact === 'loading' && (
                                <span className="text-slate-500">جاري جلب بيانات البائع...</span>
                              )}
                              {sellerContact === 'missing' && (
                                <span className="text-rose-700">ملف المستخدم غير مكتمل</span>
                              )}
                              {sellerContact &&
                                typeof sellerContact === 'object' && (
                                  <span className="font-bold">
                                    {sellerContact.fullName} ·{' '}
                                    <span className="font-mono-nums">{sellerContact.phone}</span>
                                  </span>
                                )}
                            </div>
                            {!sellerContact ? (
                              <button
                                type="button"
                                onClick={() => handleFetchSellerContact(car.sellerId)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#13202C] text-white text-xs font-bold cursor-pointer"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>عرض رقم البائع للمشرف</span>
                              </button>
                            ) : (
                              typeof sellerContact === 'object' &&
                              sellerContact.phone && (
                                <div className="flex items-center gap-1.5">
                                  <a
                                    href={`tel:${sellerContact.phone}`}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold"
                                  >
                                    <Phone className="w-3.5 h-3.5" />
                                    <span>اتصال</span>
                                  </a>
                                  <a
                                    href={`https://wa.me/${normalizeWhatsAppPhone(sellerContact.phone)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                    <span>واتساب</span>
                                  </a>
                                </div>
                              )
                            )}
                          </div>

                          {/* Moderation Controls */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <input
                              type="text"
                              value={supNotesDraft[car.id] ?? car.supervisorNote ?? ''}
                              onChange={(e) =>
                                setSupNotesDraft((p) => ({ ...p, [car.id]: e.target.value }))
                              }
                              placeholder="ملاحظة المشرف الداخلية / للعميل..."
                              className="px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-200 rounded-lg"
                            />
                            <input
                              type="text"
                              value={supRejectDraft[car.id] ?? car.rejectionReason ?? ''}
                              onChange={(e) =>
                                setSupRejectDraft((p) => ({ ...p, [car.id]: e.target.value }))
                              }
                              placeholder="سبب الرفض (في حالة وجود رقم هاتف على الصورة أو مخالفة)"
                              className="px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-200 rounded-lg"
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSupervisorUpdateListing(car, 'approved')}
                              className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                              اعتماد ونشر في المعرض
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSupervisorUpdateListing(car, 'reserved')}
                              className="px-3.5 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                              حجز للمعاينة
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSupervisorUpdateListing(car, 'sold')}
                              className="px-3.5 py-1.5 rounded-lg bg-[#13202C] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                              تم البيع وتحصيل العمولة
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSupervisorUpdateListing(car, 'rejected')}
                              className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                              رفض الإعلان
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSupervisorDeleteListing(car.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>حذف</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Supervisor Sub-tab B: Buyer-Seller Mediation Inquiries */}
          {supSubTab === 'inquiries' && (
            <div className="space-y-4">
              {allInquiriesSup.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
                  لا توجد طلبات وساطة وشراء من المشترين حالياً.
                </div>
              ) : (
                allInquiriesSup.map((inq) => {
                  const st = CAR_SALE_INQUIRY_STATUS_META[inq.status];
                  const sellerContact = sellerContacts[inq.sellerId];
                  const isBusy = supBusyId === inq.id;
                  return (
                    <div
                      key={inq.id}
                      className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-mono-nums text-slate-400">
                            طلب وساطة #{inq.inquiryNumber} · سيارة #{inq.listingNumber}
                          </div>
                          <h3 className="font-display text-base font-extrabold text-[#13202C]">
                            {inq.carSummary}
                          </h3>
                        </div>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border ${st.bgClass} ${st.textClass}`}
                        >
                          {st.labelAr}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {/* Buyer Side */}
                        <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-3.5 space-y-2">
                          <div className="text-xs font-extrabold text-sky-900">
                            الطرف الأول: المشتري
                          </div>
                          <div className="text-xs text-[#13202C]">
                            الاسم: <strong>{inq.buyerName}</strong> · الهاتف:{' '}
                            <strong className="font-mono-nums">{inq.buyerPhone}</strong>
                          </div>
                          <div className="text-xs text-slate-700 font-mono-nums tabular-nums">
                            السعر المعروض: {formatNumber(inq.carPriceEgp)} ج.م · العرض المقترح:{' '}
                            <strong>{formatNumber(inq.offeredPriceEgp)} ج.م</strong> · العمولة:{' '}
                            <strong className="text-[#C86D24]">
                              {formatNumber(inq.commissionEgp)} ج.م
                            </strong>
                          </div>
                          <div className="text-xs text-slate-600">
                            منطقة المعاينة المفضلة: {inq.preferredInspectionArea}
                          </div>
                          {inq.buyerNotes && (
                            <p className="text-xs text-slate-700 bg-white/80 rounded-lg p-2">
                              ملاحظات المشتري: {inq.buyerNotes}
                            </p>
                          )}
                          <div className="flex items-center gap-2 pt-1">
                            <a
                              href={`tel:${inq.buyerPhone}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#13202C] text-white text-xs font-bold"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>اتصال بالمشتري</span>
                            </a>
                            <a
                              href={`https://wa.me/${normalizeWhatsAppPhone(inq.buyerPhone)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>واتساب المشتري</span>
                            </a>
                          </div>
                        </div>

                        {/* Seller Side (On-Demand Private Lookup) */}
                        <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3.5 space-y-2 flex flex-col justify-between">
                          <div className="space-y-1.5">
                            <div className="text-xs font-extrabold text-[#9A4E12]">
                              الطرف الثاني: البائع (محجوب عن المشتري)
                            </div>
                            {!sellerContact && (
                              <p className="text-xs text-slate-600">
                                اضغط الزر أدناه لإظهار رقم هاتف البائع للمشرف فقط لتنسيق التفاوض
                                وموعد الفحص.
                              </p>
                            )}
                            {sellerContact === 'loading' && (
                              <p className="text-xs text-slate-500">جاري جلب بيانات البائع...</p>
                            )}
                            {sellerContact === 'missing' && (
                              <p className="text-xs text-rose-700">تعذر العثور على ملف البائع.</p>
                            )}
                            {sellerContact && typeof sellerContact === 'object' && (
                              <div className="text-xs text-[#13202C] space-y-1">
                                <div>
                                  الاسم: <strong>{sellerContact.fullName}</strong>
                                </div>
                                <div>
                                  الهاتف:{' '}
                                  <strong className="font-mono-nums">{sellerContact.phone}</strong>
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-2 pt-2">
                            {!sellerContact ? (
                              <button
                                type="button"
                                onClick={() => handleFetchSellerContact(inq.sellerId)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C86D24] text-white text-xs font-bold cursor-pointer"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>إظهار رقم البائع للمشرف</span>
                              </button>
                            ) : (
                              typeof sellerContact === 'object' &&
                              sellerContact.phone && (
                                <>
                                  <a
                                    href={`tel:${sellerContact.phone}`}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#13202C] text-white text-xs font-bold"
                                  >
                                    <Phone className="w-3.5 h-3.5" />
                                    <span>اتصال بالبائع</span>
                                  </a>
                                  <a
                                    href={`https://wa.me/${normalizeWhatsAppPhone(sellerContact.phone)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                    <span>واتساب البائع</span>
                                  </a>
                                </>
                              )
                            )}
                          </div>
                        </div>
                      </div>

                      <input
                        type="text"
                        value={supNotesDraft[inq.id] ?? inq.supervisorNote ?? ''}
                        onChange={(e) =>
                          setSupNotesDraft((p) => ({ ...p, [inq.id]: e.target.value }))
                        }
                        placeholder="تحديث وملاحظة للمشتري (موعد المعاينة، مركز الفحص، حالة التفاوض...)"
                        className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-200 rounded-lg"
                      />

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSupervisorUpdateInquiry(inq, 'supervisor_contacting')}
                          className="px-3.5 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          جاري التواصل مع الطرفين
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSupervisorUpdateInquiry(inq, 'inspection_scheduled')}
                          className="px-3.5 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          تحديد موعد الفحص والمعاينة
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSupervisorUpdateInquiry(inq, 'deal_closed')}
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          إتمام الصفقة بنجاح
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSupervisorUpdateInquiry(inq, 'cancelled')}
                          className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          إلغاء الطلب
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </section>
      )}

      {/* =====================================================================
          CAR DETAIL & PLATFORM-MEDIATED INQUIRY MODAL
         ===================================================================== */}
      {selectedListing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedListing.title}
          onClick={() => setSelectedListing(null)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl max-h-[92vh] overflow-y-auto shadow-2xl"
          >
            {/* Modal Header */}
            <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-5 py-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-mono-nums text-slate-400">
                  #{selectedListing.listingNumber} · {selectedListing.brand} {selectedListing.model}{' '}
                  {selectedListing.year}
                </div>
                <h2 className="font-display text-base font-extrabold text-[#13202C] truncate">
                  {selectedListing.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedListing(null)}
                aria-label="إغلاق"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Gallery + Specs */}
              <div className="lg:col-span-7 space-y-5">
                <div className="space-y-2.5">
                  <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
                    {selectedListing.photoUrls[selectedPhotoIdx] ? (
                      <img
                        src={selectedListing.photoUrls[selectedPhotoIdx]}
                        alt={selectedListing.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">
                        <CarFront className="w-12 h-12" />
                      </div>
                    )}
                  </div>
                  {selectedListing.photoUrls.length > 1 && (
                    <div className="grid grid-cols-4 gap-2">
                      {selectedListing.photoUrls.map((url, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedPhotoIdx(idx)}
                          className={`aspect-[4/3] rounded-lg overflow-hidden border-2 cursor-pointer ${
                            idx === selectedPhotoIdx ? 'border-[#C86D24]' : 'border-slate-200'
                          }`}
                        >
                          <img src={url} alt="" className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Asking Price Box */}
                <div className="rounded-xl bg-[#F8F9FA] border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-bold text-slate-500">السعر المطلوب</div>
                    <div className="font-mono-nums text-2xl font-extrabold text-[#13202C] tabular-nums">
                      {formatNumber(selectedListing.priceEgp)}{' '}
                      <span className="text-xs font-bold text-slate-500">ج.م</span>
                    </div>
                  </div>
                  <div className="text-xs font-bold text-[#0F766E] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>المعاينة والتواصل بوساطة سند</span>
                  </div>
                </div>

                {/* Spec Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="rounded-xl border border-slate-200/80 p-3">
                    <div className="text-slate-400 flex items-center gap-1">
                      <Gauge className="w-3.5 h-3.5" />
                      <span>العداد</span>
                    </div>
                    <div className="font-mono-nums font-bold text-[#13202C] mt-1 tabular-nums">
                      {formatNumber(selectedListing.mileageKm)} كم
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 p-3">
                    <div className="text-slate-400">ناقل الحركة</div>
                    <div className="font-bold text-[#13202C] mt-1">
                      {CAR_SALE_TRANSMISSION_LABELS[selectedListing.transmission]?.ar}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 p-3">
                    <div className="text-slate-400 flex items-center gap-1">
                      <Fuel className="w-3.5 h-3.5" />
                      <span>الوقود</span>
                    </div>
                    <div className="font-bold text-[#13202C] mt-1">
                      {CAR_SALE_FUEL_LABELS[selectedListing.fuelType]?.ar}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 p-3">
                    <div className="text-slate-400">الهيكل / الموتور</div>
                    <div className="font-bold text-[#13202C] mt-1 font-mono-nums">
                      {CAR_SALE_BODY_LABELS[selectedListing.bodyType]?.ar} ·{' '}
                      {selectedListing.engineCc} CC
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 p-3">
                    <div className="text-slate-400">اللون</div>
                    <div className="font-bold text-[#13202C] mt-1">{selectedListing.color}</div>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 p-3">
                    <div className="text-slate-400 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>مكان المعاينة</span>
                    </div>
                    <div className="font-bold text-[#13202C] mt-1">{selectedListing.cityArea}</div>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 p-3 col-span-2 sm:col-span-3">
                    <div className="text-slate-400">حالة الدهان والترخيص</div>
                    <div className="font-bold text-[#13202C] mt-1">
                      {CAR_SALE_PAINT_LABELS[selectedListing.paintCondition]?.ar} ·{' '}
                      {selectedListing.licenseCity} ({selectedListing.licenseValidUntil})
                    </div>
                  </div>
                </div>

                {/* Description */}
                <div className="space-y-1.5">
                  <h3 className="text-xs font-extrabold text-[#13202C]">وصف السيارة</h3>
                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line bg-[#FAFBFC] border border-slate-200/80 rounded-xl p-3.5">
                    {selectedListing.description}
                  </p>
                </div>
              </div>

              {/* Right Column: Mediated Purchase & Inspection Request Form */}
              <div className="lg:col-span-5 space-y-4">
                <div className="rounded-2xl bg-[#13202C] text-white p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[#F59E0B]">
                    <Lock className="w-4 h-4" />
                    <span>التواصل حصرياً عبر وساطة منصة سند</span>
                  </div>
                  <p className="text-[11px] text-slate-200 leading-relaxed">
                    حفاظاً على حق البائع والمشتري ومنعاً لأي تحايل أو نصب، لا تظهر أرقام الاتصال
                    مباشرة. أرسل طلب المعاينة وسيقوم مشرف سند بالتنسيق بينك وبين المالك وإجراء
                    الفحص الفني والقانوني بضمان المنصة.
                  </p>
                </div>

                {!userUid || !isVerifiedUser ? (
                  <div className="rounded-xl border border-slate-200 p-5 text-center space-y-3">
                    <p className="text-xs font-bold text-[#13202C]">
                      سجّل الدخول لتقديم طلب شراء ومعاينة عبر مشرف سند
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedListing(null);
                        onRequestAuth();
                      }}
                      className="w-full py-2.5 rounded-xl bg-[#C86D24] text-white text-xs font-extrabold cursor-pointer"
                    >
                      تسجيل الدخول الآن
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitInquiry} className="space-y-3.5">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#13202C]">اسم المشتري *</label>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={buyerName}
                        onChange={(e) => setBuyerName(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-200 rounded-xl"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#13202C]">
                        رقم هاتفك (يظهر لمشرف سند فقط لتنسيق المعاينة) *
                      </label>
                      <input
                        type="tel"
                        required
                        maxLength={25}
                        value={buyerPhone}
                        onChange={(e) => setBuyerPhone(e.target.value)}
                        placeholder="01xxxxxxxxx"
                        className="w-full px-3 py-2 text-xs font-mono-nums bg-[#F8F9FA] border border-slate-200 rounded-xl"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#13202C]">
                        السعر المقترح / الموافق عليه (ج.م) *
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        value={offeredPriceStr}
                        onChange={(e) => setOfferedPriceStr(e.target.value.replace(/[^\d]/g, ''))}
                        className="w-full px-3 py-2 text-xs font-mono-nums font-bold bg-[#F8F9FA] border border-slate-200 rounded-xl"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#13202C]">
                        منطقة المعاينة والفحص المفضلة
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={preferredInspectionArea}
                        onChange={(e) => setPreferredInspectionArea(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-200 rounded-xl"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#13202C]">
                        ملاحظات لمشرف الوساطة (اختياري)
                      </label>
                      <textarea
                        rows={2}
                        maxLength={500}
                        value={buyerNotes}
                        onChange={(e) => setBuyerNotes(e.target.value)}
                        placeholder="مثال: أرغب في المعاينة يوم الجمعة بمركز فحص معتمد..."
                        className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-200 rounded-xl"
                      />
                    </div>

                    {/* Verbatim Legal Clauses Summary inside Buyer Modal */}
                    <div className="rounded-xl bg-[#FAFBFC] border border-slate-200 p-3 space-y-2 max-h-40 overflow-y-auto">
                      {CAR_SALE_LEGAL_CLAUSES.map((clause) => (
                        <div key={clause.numberAr} className="space-y-1">
                          <div className="text-[11px] font-extrabold text-[#13202C]">
                            {clause.titleAr}
                          </div>
                          {clause.pointsAr.map((pt, i) => (
                            <p key={i} className="text-[11px] text-slate-600 leading-relaxed">
                              • {pt}
                            </p>
                          ))}
                        </div>
                      ))}
                    </div>

                    <label className="flex items-start gap-2 text-[11px] text-[#13202C] font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={buyerAcceptedTerms}
                        onChange={(e) => setBuyerAcceptedTerms(e.target.checked)}
                        className="mt-0.5 rounded border-slate-300 text-[#C86D24]"
                      />
                      <span className="leading-relaxed">
                        أوافق على الشروط والأحكام القانونية الموضّحة أعلاه، وأتعهد بإجراء الفحص
                        الفني والقانوني وعدم تبادل أرقام اتصال خارج منصة سند.
                      </span>
                    </label>

                    {inquiryFeedback && (
                      <div
                        className={`rounded-xl p-3 text-xs font-bold ${
                          inquiryFeedback.type === 'ok'
                            ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                            : 'bg-rose-50 border border-rose-200 text-rose-800'
                        }`}
                      >
                        {inquiryFeedback.msg}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submittingInquiry}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] disabled:opacity-50 text-white text-xs font-extrabold transition-colors cursor-pointer"
                    >
                      {submittingInquiry
                        ? 'جاري إرسال طلب الوساطة...'
                        : 'إرسال طلب شراء ومعاينة عبر إدارة سند'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          PRE-SUBMISSION COMMISSION & TERMS CONFIRMATION MODAL (FOR SELLER)
          Shown ONLY after the seller uploads photos + car details and clicks submit
         ===================================================================== */}
      {confirmListingModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ملحوظة العمولة وتأكيد عرض السيارة للبيع"
          className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          onClick={() => {
            if (!submittingListing) setConfirmListingModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 bg-white">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-sm sm:text-base font-extrabold text-[#13202C] truncate">
                    ملحوظة هامة قبل إرسال عربيتك للبيع
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    مراجعة تفاصيل العمولة وضمان الحق والشروط والأحكام
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={submittingListing}
                onClick={() => setConfirmListingModalOpen(false)}
                aria-label="إغلاق"
                className="p-1.5 rounded-lg text-slate-400 hover:text-[#13202C] hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-4">
              {/* Car Summary Mini Card */}
              <div className="rounded-xl bg-[#F8F9FA] border border-slate-200/90 p-3.5 flex items-center gap-3">
                {photoUrls[0] && (
                  <img
                    src={photoUrls[0]}
                    alt={title}
                    className="w-16 h-14 rounded-lg object-cover border border-slate-200 shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold text-[#C86D24]">
                    {brand} {model} · {yearStr}
                  </div>
                  <div className="font-display text-sm font-extrabold text-[#13202C] truncate">
                    {title}
                  </div>
                  <div className="font-mono-nums text-xs font-extrabold text-[#13202C] mt-0.5 tabular-nums">
                    السعر المطلوب: {formatNumber(parsedPrice)} ج.م
                  </div>
                </div>
              </div>

              {/* Commission Notice & Fraud Protection */}
              <div className="rounded-2xl bg-[#FFF8F2] border border-[#C86D24]/35 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display text-sm font-extrabold text-[#13202C]">
                    عمولة منصة سند لسيارتك
                  </span>
                  <span className="font-mono-nums text-lg font-extrabold text-[#C86D24] tabular-nums">
                    {formatNumber(liveCommission)} ج.م
                  </span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {parsedPrice >= CAR_SALE_PRICE_THRESHOLD_EGP
                    ? `بما أن سعر السيارة يبلغ مليون جنيه فأكثر، تبلغ عمولة المنصة ${formatNumber(CAR_SALE_COMMISSION_1M_PLUS_EGP)} جنيه مصري عند إتمام البيع.`
                    : `بما أن سعر السيارة أقل من مليون جنيه، تبلغ عمولة المنصة ${formatNumber(CAR_SALE_COMMISSION_UNDER_1M_EGP)} جنيه مصري عند إتمام البيع (وتكون ${formatNumber(CAR_SALE_COMMISSION_1M_PLUS_EGP)} جنيه للسيارات بمليون جنيه فأكثر).`}
                </p>
                <p className="text-xs font-bold text-[#13202C] leading-relaxed bg-white/85 rounded-xl p-3 border border-amber-200/80">
                  هذه العمولة هي التي تضمن لك حقك في البيع والشراء عبر وساطة موثّقة من إدارة سند،
                  وتحميك من التحايل أو عمليات النصب، ويكون التواصل مع المشترين حصرياً من خلال
                  المنصة.
                </p>
              </div>

              {/* Expandable Terms & Conditions inside Confirmation Modal */}
              <div className="rounded-xl bg-[#FAFBFC] border border-slate-200 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setModalTermsExpanded((v) => !v)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-2 text-xs font-extrabold text-[#13202C] hover:bg-slate-100/70 transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <FileCheck2 className="w-4 h-4 text-[#C86D24]" />
                    <span>الشروط والأحكام القانونية الكاملة (٣ بنود)</span>
                  </span>
                  {modalTermsExpanded ? (
                    <ChevronUp className="w-4 h-4 text-slate-500" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500" />
                  )}
                </button>
                {modalTermsExpanded && (
                  <div className="px-4 pb-4 pt-1 border-t border-slate-200/80 space-y-3 max-h-56 overflow-y-auto">
                    {CAR_SALE_LEGAL_CLAUSES.map((clause) => (
                      <div key={clause.numberAr} className="space-y-1">
                        <div className="text-xs font-extrabold text-[#13202C]">
                          {clause.titleAr}
                        </div>
                        <ul className="space-y-1 text-[11px] text-slate-700 leading-relaxed list-disc ps-4">
                          {clause.pointsAr.map((pt, idx) => (
                            <li key={idx}>{pt}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Explicit Agreements */}
              <div className="space-y-2.5 pt-1">
                <label className="flex items-start gap-2.5 text-xs text-[#13202C] font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptedCommissionProtection}
                    onChange={(e) => setAcceptedCommissionProtection(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-[#C86D24] focus:ring-[#C86D24]"
                  />
                  <span className="leading-relaxed">
                    أعلم وأوافق على عمولة منصة سند ({formatNumber(liveCommission)} ج.م) كضمان لحقي
                    في البيع والشراء وحمايتي من التحايل أو النصب، وأن التواصل يتم حصرياً عبر سند.
                  </span>
                </label>

                <label className="flex items-start gap-2.5 text-xs text-[#13202C] font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-[#C86D24] focus:ring-[#C86D24]"
                  />
                  <span className="leading-relaxed">
                    أوافق على جميع الشروط والأحكام القانونية (دور الوسيط، الفحص وفض النزاعات، وحظر
                    تبادل أرقام الهواتف أو إتمام الصفقات خارج المنصة).
                  </span>
                </label>
              </div>

              {modalConfirmError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-bold text-rose-800 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{modalConfirmError}</span>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3.5 border-t border-slate-100 bg-[#FAFBFC] flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={submittingListing}
                onClick={() => setConfirmListingModalOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
              >
                رجوع لتعديل البيانات
              </button>
              <button
                type="button"
                disabled={submittingListing}
                onClick={handleConfirmSubmitListing}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#13202C] hover:bg-[#1E3142] disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold transition-colors cursor-pointer"
              >
                {submittingListing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري إرسال السيارة...</span>
                  </>
                ) : (
                  <>
                    <BadgeCheck className="w-4 h-4 text-[#F59E0B]" />
                    <span>أوافق — إرسال السيارة للمراجعة والنشر</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

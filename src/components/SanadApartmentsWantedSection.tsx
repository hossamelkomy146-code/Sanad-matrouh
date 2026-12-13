import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Handshake,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Send,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  APARTMENT_AREAS_LIST,
  APARTMENT_BOOKING_PERIOD_LABELS,
  APARTMENT_FURNISHING_LABELS,
  APARTMENT_WANTED_OFFER_STATUS_META,
  APARTMENT_WANTED_STATUS_META,
  ApartmentBookingPeriod,
  ApartmentFurnishing,
  ApartmentListing,
  ApartmentOwnerContact,
  ApartmentWantedOffer,
  ApartmentWantedOfferStatus,
  ApartmentWantedRequest,
  ApartmentWantedStatus,
  UserProfile,
} from '../types';
import { detectProhibitedContactInfo } from '../data/carSalesData';
import { formatEGP as formatEgp } from '../utils/pricing';
import { sendSanadNotification } from '../utils/sanadNotifications';

export function formatDateObjToIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getTodayIsoDateStr(): string {
  return formatDateObjToIso(new Date());
}

function parseIsoDateSafe(iso: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

export function addPeriodToIsoDate(
  startIso: string,
  period: ApartmentBookingPeriod,
  count: number
): string {
  const base = parseIsoDateSafe(startIso) || new Date();
  const safeCount = Math.max(1, Math.round(count) || 1);
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  if (period === 'daily') next.setDate(next.getDate() + safeCount);
  else if (period === 'monthly') next.setMonth(next.getMonth() + safeCount);
  else next.setFullYear(next.getFullYear() + safeCount);
  return formatDateObjToIso(next);
}

export function diffPeriodBetweenIsoDates(
  startIso: string,
  endIso: string,
  period: ApartmentBookingPeriod
): number {
  const s = parseIsoDateSafe(startIso);
  const e = parseIsoDateSafe(endIso);
  if (!s || !e || e <= s) return 1;
  const diffDays = Math.max(1, Math.round((e.getTime() - s.getTime()) / 86400000));
  if (period === 'daily') return Math.max(1, Math.min(365, diffDays));
  if (period === 'monthly') return Math.max(1, Math.min(36, Math.round(diffDays / 30)));
  return Math.max(1, Math.min(5, Math.round(diffDays / 365)));
}

export function getPeriodMaxDuration(period: ApartmentBookingPeriod): number {
  if (period === 'daily') return 365;
  if (period === 'monthly') return 36;
  return 5;
}

export function getPeriodUnitLabel(period: ApartmentBookingPeriod, count: number): string {
  if (period === 'daily') {
    return count === 1 ? 'يوم' : count === 2 ? 'يومين' : count <= 10 ? 'أيام' : 'يوم';
  }
  if (period === 'monthly') {
    return count === 1 ? 'شهر' : count === 2 ? 'شهرين' : count <= 10 ? 'أشهر' : 'شهر';
  }
  return count === 1 ? 'سنة' : count === 2 ? 'سنتين' : 'سنوات';
}

export function getAvailableBookingPeriods(apt: ApartmentListing): ApartmentBookingPeriod[] {
  const modes: ApartmentBookingPeriod[] = [];
  if (apt.dailyPriceEgp >= 100) modes.push('daily');
  if ((apt.monthlyPriceEgp ?? 0) >= 500) modes.push('monthly');
  if (apt.annualPriceEgp >= 5000) modes.push('annual');
  return modes;
}

export function getUnitPriceForPeriod(
  apt: ApartmentListing,
  period: ApartmentBookingPeriod
): number {
  if (period === 'daily') return apt.dailyPriceEgp || 0;
  if (period === 'monthly') return apt.monthlyPriceEgp || 0;
  return apt.annualPriceEgp || 0;
}

function generateWantedNumber(): string {
  return `AWT-${Math.floor(100000 + Math.random() * 900000)}`;
}

function generateOfferNumber(): string {
  return `AOF-${Math.floor(100000 + Math.random() * 900000)}`;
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

function formatArabicDate(val: unknown): string {
  if (!val || typeof val !== 'object') return 'الآن';
  let ms = 0;
  if ('toMillis' in val && typeof (val as { toMillis: unknown }).toMillis === 'function') {
    ms = (val as { toMillis: () => number }).toMillis();
  } else if ('seconds' in val && typeof (val as { seconds: unknown }).seconds === 'number') {
    ms = (val as { seconds: number }).seconds * 1000;
  }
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

interface WantedPublicTabProps {
  userSignedIn: boolean;
  userUid: string | null;
  userProfile: UserProfile | null;
  publicWantedRequests: ApartmentWantedRequest[];
  loadingWanted: boolean;
  myListings: ApartmentListing[];
  myWantedOffers: ApartmentWantedOffer[];
  defaultShowForm: boolean;
  onRequireAuth: () => void;
  onOpenTerms: () => void;
}

export const ApartmentWantedPublicTab: React.FC<WantedPublicTabProps> = ({
  userSignedIn,
  userUid,
  userProfile,
  publicWantedRequests,
  loadingWanted,
  myListings,
  myWantedOffers,
  defaultShowForm,
  onRequireAuth,
  onOpenTerms,
}) => {
  const [showForm, setShowForm] = useState(defaultShowForm);
  const [search, setSearch] = useState('');
  const [filterPeriod, setFilterPeriod] = useState<'all' | ApartmentBookingPeriod>('all');
  const [filterArea, setFilterArea] = useState('all');

  // Wanted request form state
  const [title, setTitle] = useState('');
  const [period, setPeriod] = useState<ApartmentBookingPeriod>('monthly');
  const [budget, setBudget] = useState('');
  const [fromDate, setFromDate] = useState(getTodayIsoDateStr());
  const [toDate, setToDate] = useState(addPeriodToIsoDate(getTodayIsoDateStr(), 'monthly', 1));
  const [duration, setDuration] = useState(1);
  const [area, setArea] = useState<string>(APARTMENT_AREAS_LIST[0]);
  const [bedrooms, setBedrooms] = useState(2);
  const [furnishing, setFurnishing] = useState<ApartmentFurnishing>('fully_furnished');
  const [guests, setGuests] = useState(4);
  const [specs, setSpecs] = useState('');
  const [reqName, setReqName] = useState(userProfile?.fullName || '');
  const [reqPhone, setReqPhone] = useState(userProfile?.phone || '');
  const [termsOk, setTermsOk] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Owner availability approval modal state
  const [selectedReq, setSelectedReq] = useState<ApartmentWantedRequest | null>(null);
  const [linkedListingId, setLinkedListingId] = useState('');
  const [offerSummary, setOfferSummary] = useState('');
  const [offerPrice, setOfferPrice] = useState('');
  const [offerNotes, setOfferNotes] = useState('');
  const [ownerName, setOwnerName] = useState(userProfile?.fullName || '');
  const [ownerPhone, setOwnerPhone] = useState(userProfile?.phone || '');
  const [offerTermsOk, setOfferTermsOk] = useState(false);
  const [submittingOffer, setSubmittingOffer] = useState(false);
  const [offerFeedback, setOfferFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  React.useEffect(() => {
    if (defaultShowForm) setShowForm(true);
  }, [defaultShowForm]);

  React.useEffect(() => {
    if (userProfile) {
      setReqName((p) => p || userProfile.fullName || '');
      setReqPhone((p) => p || userProfile.phone || '');
      setOwnerName((p) => p || userProfile.fullName || '');
      setOwnerPhone((p) => p || userProfile.phone || '');
    }
  }, [userProfile]);

  const liveContactCheck = useMemo(
    () => detectProhibitedContactInfo(`${title} ${specs}`),
    [title, specs]
  );

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return publicWantedRequests.filter((item) => {
      if (filterPeriod !== 'all' && item.rentalPeriod !== filterPeriod) return false;
      if (filterArea !== 'all' && item.cityArea !== filterArea) return false;
      if (q) {
        const hay = `${item.title} ${item.cityArea} ${item.specifications} ${item.requestNumber}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [publicWantedRequests, filterPeriod, filterArea, search]);

  const handlePeriodChange = (p: ApartmentBookingPeriod) => {
    const d = p === 'daily' ? 3 : 1;
    setPeriod(p);
    setDuration(d);
    setToDate(addPeriodToIsoDate(fromDate, p, d));
  };

  const handleFromChange = (nextFrom: string) => {
    setFromDate(nextFrom);
    if (/^\d{4}-\d{2}-\d{2}$/.test(nextFrom)) {
      setToDate(addPeriodToIsoDate(nextFrom, period, duration));
    }
  };

  const handleToChange = (nextTo: string) => {
    setToDate(nextTo);
    if (/^\d{4}-\d{2}-\d{2}$/.test(fromDate) && /^\d{4}-\d{2}-\d{2}$/.test(nextTo)) {
      setDuration(diffPeriodBetweenIsoDates(fromDate, nextTo, period));
    }
  };

  const handleDurationChange = (raw: number) => {
    const safe = Math.max(1, Math.min(getPeriodMaxDuration(period), Math.round(raw) || 1));
    setDuration(safe);
    if (/^\d{4}-\d{2}-\d{2}$/.test(fromDate)) {
      setToDate(addPeriodToIsoDate(fromDate, period, safe));
    }
  };

  const handleSubmitWanted = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!userSignedIn || !userUid) {
      onRequireAuth();
      return;
    }

    const cleanTitle = title.trim();
    const cleanSpecs = specs.trim();
    const cleanName = reqName.trim();
    const cleanPhone = reqPhone.trim();
    const numBudget = Math.round(Number(budget) || 0);
    const safeDuration = Math.max(1, Math.min(getPeriodMaxDuration(period), Math.round(duration) || 1));
    const safeGuests = Math.max(1, Math.min(20, Math.round(guests) || 1));

    if (cleanTitle.length < 6) {
      setFeedback({ type: 'error', text: 'يرجى كتابة عنوان واضح لطلبك (6 أحرف على الأقل).' });
      return;
    }
    if (cleanSpecs.length < 10) {
      setFeedback({ type: 'error', text: 'يرجى كتابة المواصفات المطلوبة بالتفصيل (10 أحرف على الأقل).' });
      return;
    }
    const check = detectProhibitedContactInfo(`${cleanTitle} ${cleanSpecs}`);
    if (check.blocked) {
      setFeedback({ type: 'error', text: `${check.reasonAr} اكتب رقمك فقط في الخانة السرية للمشرف.` });
      return;
    }
    if (numBudget < 100 || numBudget > 5000000) {
      setFeedback({ type: 'error', text: 'يرجى إدخال الإيجار المطلوب بشكل صحيح (بين 100 و 5,000,000 ج.م).' });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDate)) {
      setFeedback({ type: 'error', text: 'يرجى اختيار تاريخ البداية.' });
      return;
    }
    const resolvedTo =
      /^\d{4}-\d{2}-\d{2}$/.test(toDate) && toDate > fromDate
        ? toDate
        : addPeriodToIsoDate(fromDate, period, safeDuration);

    if (cleanName.length < 2 || cleanPhone.replace(/[^\d]/g, '').length < 8 || cleanPhone.length > 25) {
      setFeedback({ type: 'error', text: 'يرجى إدخال اسمك ورقم موبايل صحيح في الخانة السرية للمشرف.' });
      return;
    }
    if (!termsOk) {
      setFeedback({ type: 'error', text: 'يرجى الموافقة على شروط وأحكام سند تأجير الشقق قبل الإرسال.' });
      return;
    }

    setSubmitting(true);
    try {
      const firstWord = cleanName.split(/\s+/)[0] || 'عميل';
      const safeLabel = detectProhibitedContactInfo(firstWord).blocked
        ? 'عميل موثّق'
        : `عميل موثّق · ${firstWord}`.slice(0, 55);

      const newReqRef = doc(collection(db, 'apartmentWantedRequests'));
      const contactRef = doc(db, 'apartmentContacts', newReqRef.id);
      const requestNumber = generateWantedNumber();

      const batch = writeBatch(db);
      batch.set(newReqRef, {
        requestNumber,
        requesterId: userUid,
        requesterDisplayLabel: safeLabel,
        title: cleanTitle,
        rentalPeriod: period,
        budgetEgp: numBudget,
        fromDate,
        toDate: resolvedTo,
        durationCount: safeDuration,
        cityArea: area,
        bedrooms,
        furnishing,
        guestsCount: safeGuests,
        specifications: cleanSpecs,
        acceptedTerms: true,
        status: 'pending',
        supervisorNote: '',
        rejectionReason: '',
        handledByName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(contactRef, {
        listingId: newReqRef.id,
        ownerId: userUid,
        ownerName: cleanName,
        ownerPhone: cleanPhone,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      void sendSanadNotification({
        recipientScope: 'sanad_apartments',
        senderUid: userUid,
        category: 'wanted_apartment',
        title: `طلب «مطلوب للإيجار» جديد #${requestNumber}`,
        body: `${cleanTitle} في ${area} بميزانية ${formatEgp(numBudget)}`,
        targetPage: 'sanad_apartments',
        targetTab: 'supervisor',
        refId: requestNumber,
      });

      setTitle('');
      setBudget('');
      setSpecs('');
      setTermsOk(false);
      setFeedback({
        type: 'success',
        text: `تم إرسال طلبك (#${requestNumber}) للمشرف المختص لمراجعته ونشره في صفحة «مطلوب للإيجار». رقمك محفوظ بسرية تامة.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'apartmentWantedRequests');
      setFeedback({
        type: 'error',
        text: 'تعذر إرسال الطلب حالياً. تأكد من عدم كتابة أرقام هواتف في العنوان أو المواصفات.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openOfferModal = (req: ApartmentWantedRequest) => {
    if (!userSignedIn || !userUid) {
      onRequireAuth();
      return;
    }
    setSelectedReq(req);
    setLinkedListingId('');
    setOfferSummary('');
    setOfferPrice(String(req.budgetEgp));
    setOfferNotes('');
    setOfferTermsOk(false);
    setOfferFeedback(null);
  };

  const handleSelectOwnListing = (listingId: string) => {
    setLinkedListingId(listingId);
    const apt = myListings.find((l) => l.id === listingId);
    if (apt && selectedReq) {
      const p = getUnitPriceForPeriod(apt, selectedReq.rentalPeriod);
      setOfferSummary(
        `${apt.title} — ${apt.cityArea} (${apt.bedrooms} غرف، ${apt.areaSqm} م²، ${apt.floorNumber}، ${APARTMENT_FURNISHING_LABELS[apt.furnishing]})`.slice(0, 580)
      );
      if (p >= 100) setOfferPrice(String(p));
    }
  };

  const handleSubmitOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReq) return;
    setOfferFeedback(null);
    if (!userSignedIn || !userUid) {
      onRequireAuth();
      return;
    }
    if (selectedReq.requesterId === userUid) {
      setOfferFeedback({ type: 'error', text: 'لا يمكنك الموافقة على طلبك الشخصي.' });
      return;
    }
    const cleanSummary = offerSummary.trim();
    const cleanNotes = offerNotes.trim();
    const cleanOwnerName = ownerName.trim();
    const cleanOwnerPhone = ownerPhone.trim();
    const price = Math.round(Number(offerPrice) || 0);

    if (cleanSummary.length < 8) {
      setOfferFeedback({ type: 'error', text: 'يرجى كتابة وصف مختصر للشقة المتوفرة لديك (8 أحرف على الأقل).' });
      return;
    }
    if (price < 100 || price > 5000000) {
      setOfferFeedback({ type: 'error', text: 'يرجى إدخال السعر المقترح بشكل صحيح.' });
      return;
    }
    if (cleanOwnerName.length < 2 || cleanOwnerPhone.replace(/[^\d]/g, '').length < 8 || cleanOwnerPhone.length > 25) {
      setOfferFeedback({ type: 'error', text: 'يرجى إدخال اسمك ورقم موبايل صحيح ليتواصل معك المشرف فوراً.' });
      return;
    }
    if (!offerTermsOk) {
      setOfferFeedback({ type: 'error', text: 'يرجى الموافقة على شروط وأحكام سند والحجز الحصري عبر التطبيق.' });
      return;
    }

    setSubmittingOffer(true);
    try {
      const offerNumber = generateOfferNumber();
      await addDoc(collection(db, 'apartmentWantedOffers'), {
        offerNumber,
        wantedRequestId: selectedReq.id,
        wantedRequestNumber: selectedReq.requestNumber,
        wantedTitle: selectedReq.title,
        requesterId: selectedReq.requesterId,
        ownerId: userUid,
        ownerName: cleanOwnerName,
        ownerPhone: cleanOwnerPhone,
        linkedListingId: linkedListingId || '',
        apartmentSummary: cleanSummary,
        offeredPriceEgp: price,
        ownerNotes: cleanNotes,
        acceptedTerms: true,
        status: 'pending_supervisor',
        supervisorNote: '',
        handledByName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      void sendSanadNotification({
        recipientScope: 'sanad_apartments',
        senderUid: userUid,
        category: 'wanted_apartment',
        title: `موافقة مالك على طلب #${selectedReq.requestNumber}`,
        body: `توفرت شقة بعرض ${formatEgp(price)} لطلب «${selectedReq.title}» (#${offerNumber}).`,
        targetPage: 'sanad_apartments',
        targetTab: 'supervisor',
        refId: offerNumber,
      });
      void sendSanadNotification({
        recipientUid: selectedReq.requesterId,
        senderUid: userUid,
        category: 'wanted_apartment',
        title: `بشرى سارة: مالك وافق على طلبك في «مطلوب للإيجار»`,
        body: `توفرت شقة مطابقة لطلبك #${selectedReq.requestNumber} (${selectedReq.title}) بسعر ${formatEgp(price)} — سيتواصل معك مشرف سند قريباً.`,
        targetPage: 'sanad_apartments',
        targetTab: 'my_activity',
        refId: offerNumber,
      });

      setOfferFeedback({
        type: 'success',
        text: `تمت موافقتك بنجاح (#${offerNumber}) ووصل إشعار فوري للمشرف المختص للتواصل معك ومع العميل لاستكمال الإجراءات والاتفاق الرسمي.`,
      });
      setOfferTermsOk(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'apartmentWantedOffers');
      setOfferFeedback({ type: 'error', text: 'تعذر إرسال الموافقة حالياً. يرجى المحاولة مجدداً.' });
    } finally {
      setSubmittingOffer(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Action Strip */}
      <div className="bg-white rounded-2xl border border-amber-200 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-amber-800 text-xs font-extrabold">
            <ClipboardList className="w-4 h-4 shrink-0" />
            <span>صفحة «مطلوب للإيجار» المعتمدة من المشرف</span>
          </div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#13202C]">
            اطلب شقة بميزانيتك ومدتك — أو وافق كمالك إذا كانت الشقة متوفرة لديك
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
            يقدّم العميل مواصفات الشقة والإيجار المطلوب والمدة (من تاريخ إلى تاريخ) فتُرسل للمشرف ليراجعها وينشرها هنا. وعند ضغط أي مالك على «الشقة متوفرة لدي — أوافق على الطلب» يصل إشعار فوري للمشرف لاستكمال الإجراءات والتوصل لاتفاق بين الطرفين.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!userSignedIn) {
              onRequireAuth();
              return;
            }
            setShowForm((v) => !v);
            setFeedback(null);
          }}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{showForm ? 'إغلاق نموذج الطلب' : 'اطلب شقة بمواصفات محددة'}</span>
        </button>
      </div>

      {/* Collapsible Wanted Request Form */}
      {showForm && (
        <form
          onSubmit={handleSubmitWanted}
          className="bg-white rounded-2xl border border-amber-300 p-5 sm:p-6 space-y-5 shadow-xs"
        >
          <div className="space-y-1 border-b border-slate-100 pb-3.5">
            <h3 className="text-base sm:text-lg font-extrabold text-[#13202C]">
              تقديم طلب شقة «مطلوب للإيجار»
            </h3>
            <p className="text-xs text-slate-600">
              يُرسل طلبك للمشرف المختص لمراجعته ونشره في صفحة «مطلوب للإيجار». يُحظر كتابة أي أرقام هواتف في الوصف.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">عنوان الطلب *</label>
              <input
                type="text"
                required
                minLength={6}
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: مطلوب شقة غرفتين مكيفة قرب شاطئ روميل لعائلة"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#13202C]"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">المنطقة / الشاطئ المفضل *</label>
              <select
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#13202C]"
              >
                {APARTMENT_AREAS_LIST.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">نوع الإيجار المطلوب *</label>
              <div className="grid grid-cols-3 gap-2">
                {(['daily', 'monthly', 'annual'] as ApartmentBookingPeriod[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => handlePeriodChange(p)}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-extrabold cursor-pointer ${
                      period === p
                        ? 'border-amber-600 bg-amber-50 text-amber-900'
                        : 'border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {p === 'daily' ? 'باليوم' : p === 'monthly' ? 'بالشهر' : 'بالسنة'}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                الإيجار المحدد / الميزانية (ج.م /{' '}
                {period === 'daily' ? 'يوم' : period === 'monthly' ? 'شهر' : 'سنة'}) *
              </label>
              <input
                type="number"
                required
                min={100}
                max={5000000}
                step={50}
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder={period === 'daily' ? '1200' : period === 'monthly' ? '6500' : '60000'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono-nums text-[#13202C]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-extrabold text-[#13202C] mb-1">من تاريخ *</label>
              <input
                type="date"
                required
                min={getTodayIsoDateStr()}
                value={fromDate}
                onChange={(e) => handleFromChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono-nums text-[#13202C]"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold text-[#13202C] mb-1">إلى تاريخ *</label>
              <input
                type="date"
                required
                min={fromDate || getTodayIsoDateStr()}
                value={toDate}
                onChange={(e) => handleToChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono-nums text-[#13202C]"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold text-[#13202C] mb-1">
                المدة ({period === 'daily' ? 'أيام' : period === 'monthly' ? 'أشهر' : 'سنوات'}) *
              </label>
              <input
                type="number"
                required
                min={1}
                max={getPeriodMaxDuration(period)}
                value={duration}
                onChange={(e) => handleDurationChange(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono-nums text-[#13202C]"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-extrabold text-[#13202C] mb-1">عدد الغرف *</label>
              <select
                value={bedrooms}
                onChange={(e) => setBedrooms(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-[#13202C]"
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n} غرف
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-extrabold text-[#13202C] mb-1">الفرش *</label>
              <select
                value={furnishing}
                onChange={(e) => setFurnishing(e.target.value as ApartmentFurnishing)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-[#13202C]"
              >
                {(Object.keys(APARTMENT_FURNISHING_LABELS) as ApartmentFurnishing[]).map((k) => (
                  <option key={k} value={k}>
                    {APARTMENT_FURNISHING_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-extrabold text-[#13202C] mb-1">عدد الأفراد *</label>
              <input
                type="number"
                required
                min={1}
                max={20}
                value={guests}
                onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm font-mono-nums text-[#13202C]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-extrabold text-[#13202C]">المواصفات المطلوبة بالتفصيل *</label>
              <span className="text-[11px] font-bold text-amber-800">بدون كتابة أي أرقام تليفونات</span>
            </div>
            <textarea
              required
              minLength={10}
              maxLength={1000}
              rows={3}
              value={specs}
              onChange={(e) => setSpecs(e.target.value)}
              placeholder="مثال: الدور لا يزيد عن الثالث أو يوجد أسانسير، تكييف، قريبة من البحر والخدمات، مناسبة لعائلة..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#13202C]"
            />
            {liveContactCheck.blocked && (
              <div className="flex items-center gap-2 text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{liveContactCheck.reasonAr}</span>
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#13202C]">
              <Lock className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>بيانات التواصل الخاصة بك (سرية — تظهر للمشرف المختص فقط)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">اسمك الكامل *</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={reqName}
                  onChange={(e) => setReqName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#13202C]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">رقم الموبايل / واتساب *</label>
                <input
                  type="tel"
                  required
                  dir="ltr"
                  value={reqPhone}
                  onChange={(e) => setReqPhone(e.target.value)}
                  placeholder="010xxxxxxxx"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono-nums text-left text-[#13202C]"
                />
              </div>
            </div>
          </div>

          <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-800 leading-relaxed">
            <input
              type="checkbox"
              checked={termsOk}
              onChange={(e) => setTermsOk(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-amber-600 shrink-0"
            />
            <span>
              أوافق على{' '}
              <button
                type="button"
                onClick={onOpenTerms}
                className="text-[#0369A1] underline font-extrabold cursor-pointer"
              >
                شروط وأحكام سند تأجير الشقق
              </button>{' '}
              وإتمام التواصل والتأجير حصرياً عبر مشرف سند دون نشر أرقام هواتف.
            </span>
          </label>

          {feedback && (
            <div
              className={`rounded-xl p-3.5 text-xs sm:text-sm font-bold border ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={submitting || liveContactCheck.blocked || !termsOk}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-sm font-extrabold cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'جاري إرسال الطلب للمشرف...' : 'إرسال الطلب لمراجعة المشرف'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث في طلبات «مطلوب للإيجار» حسب المنطقة أو المواصفات..."
            className="w-full pr-9 pl-3 py-2 rounded-xl border border-slate-200 text-sm text-[#13202C]"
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
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setFilterPeriod(m.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap cursor-pointer ${
                  filterPeriod === m.id ? 'bg-white text-amber-800 shadow-2xs' : 'text-slate-600'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <select
            value={filterArea}
            onChange={(e) => setFilterArea(e.target.value)}
            aria-label="تصفية الطلبات حسب المنطقة"
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-[#13202C]"
          >
            <option value="all">كل المناطق</option>
            {APARTMENT_AREAS_LIST.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Published Wanted Cards */}
      {loadingWanted ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((n) => (
            <div key={n} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 animate-pulse">
              <div className="h-4 bg-slate-200 rounded w-2/3" />
              <div className="h-3 bg-slate-100 rounded w-1/2" />
              <div className="h-12 bg-slate-100 rounded-xl w-full" />
            </div>
          ))}
        </div>
      ) : filteredRequests.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
          <ClipboardList className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-extrabold text-[#13202C]">
            لا توجد طلبات منشورة في «مطلوب للإيجار» حالياً
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
            قدّم مواصفات الشقة والإيجار الذي يناسبك ليراجعها المشرف وينشرها هنا ليوافق عليها أصحاب الشقق المتوفرة.
          </p>
          <button
            type="button"
            onClick={() => {
              if (!userSignedIn) {
                onRequireAuth();
                return;
              }
              setShowForm(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-extrabold hover:bg-amber-700 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>قدّم طلب إيجار الآن</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredRequests.map((req) => {
            const statusMeta = APARTMENT_WANTED_STATUS_META[req.status];
            const isFulfilled = req.status === 'fulfilled';
            const isOwnRequest = userUid === req.requesterId;
            const alreadyOffered = myWantedOffers.some(
              (o) => o.wantedRequestId === req.id && o.status !== 'declined'
            );
            return (
              <article
                key={req.id}
                className="bg-white rounded-2xl border border-slate-200 hover:border-amber-300 transition-colors p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-extrabold">
                          {APARTMENT_BOOKING_PERIOD_LABELS[req.rentalPeriod]}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-extrabold ${statusMeta.bgClass} ${statusMeta.textClass}`}
                        >
                          {statusMeta.labelAr}
                        </span>
                        <span className="font-mono-nums text-[11px] text-slate-400">#{req.requestNumber}</span>
                      </div>
                      <h3 className="text-sm sm:text-base font-extrabold text-[#13202C] leading-snug">
                        {req.title}
                      </h3>
                    </div>
                    <div className="text-left shrink-0">
                      <div className="text-[10px] text-slate-500 font-bold">الإيجار المطلوب</div>
                      <div className="font-mono-nums text-base font-extrabold text-[#0369A1]">
                        {formatEgp(req.budgetEgp)}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        / {req.rentalPeriod === 'daily' ? 'يوم' : req.rentalPeriod === 'monthly' ? 'شهر' : 'سنة'}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 rounded-xl p-3 border border-slate-100">
                    <div>
                      <span className="text-slate-500 block text-[11px]">الفترة (من — إلى)</span>
                      <span className="font-mono-nums font-extrabold text-[#13202C]">
                        {req.fromDate} ← {req.toDate}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px]">المدة المطلوبة</span>
                      <span className="font-extrabold text-[#13202C]">
                        {req.durationCount} {getPeriodUnitLabel(req.rentalPeriod, req.durationCount)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 font-medium">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#0369A1]" />
                      <span>{req.cityArea}</span>
                    </span>
                    <span>· {req.bedrooms} غرف</span>
                    <span>· {APARTMENT_FURNISHING_LABELS[req.furnishing]}</span>
                    <span>· {req.guestsCount} أفراد</span>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed bg-slate-50/80 rounded-xl p-3">
                    {req.specifications}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{req.requesterDisplayLabel} · التواصل عبر المشرف</span>
                    </span>
                    <span>{formatArabicDate(req.createdAt)}</span>
                  </div>

                  {isFulfilled ? (
                    <div className="w-full py-2.5 px-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-extrabold text-center">
                      تم توفير الشقة والاتفاق على هذا الطلب
                    </div>
                  ) : isOwnRequest ? (
                    <div className="w-full py-2.5 px-4 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold text-center">
                      هذا طلبك الشخصي — سيصلك رد المشرف فور موافقة أي مالك
                    </div>
                  ) : alreadyOffered ? (
                    <div className="w-full py-2.5 px-4 rounded-xl bg-sky-50 border border-sky-200 text-[#0369A1] text-xs font-extrabold text-center">
                      تم إرسال موافقتك على هذا الطلب — جاري تنسيق المشرف معك
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openOfferModal(req)}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#13202C] hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold transition-colors cursor-pointer"
                    >
                      <Handshake className="w-4 h-4" />
                      <span>الشقة متوفرة لدي — أوافق على الطلب</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Owner Availability Approval Modal */}
      {selectedReq && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          onClick={() => setSelectedReq(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-xl max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-5 py-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-[#13202C] truncate">
                  موافقة مالك: الشقة متوفرة لدي
                </h3>
                <p className="text-xs text-slate-500 truncate">
                  للطلب #{selectedReq.requestNumber} · {selectedReq.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReq(null)}
                aria-label="إغلاق"
                className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitOffer} className="p-5 space-y-4">
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-950 space-y-1">
                <div className="font-extrabold">
                  ملخص طلب العميل ({APARTMENT_BOOKING_PERIOD_LABELS[selectedReq.rentalPeriod]}):
                </div>
                <div>
                  المنطقة: {selectedReq.cityArea} · المدة:{' '}
                  <span className="font-mono-nums font-bold">
                    {selectedReq.fromDate} ← {selectedReq.toDate}
                  </span>{' '}
                  · الميزانية:{' '}
                  <span className="font-mono-nums font-extrabold">{formatEgp(selectedReq.budgetEgp)}</span>
                </div>
                <div className="text-amber-800">
                  فور إرسال موافقتك يصل إشعار فوري للمشرف المختص للتواصل معك ومع العميل لاستكمال الإجراءات والاتفاق.
                </div>
              </div>

              {myListings.length > 0 && (
                <div>
                  <label className="block text-xs font-extrabold text-[#13202C] mb-1">
                    اختر من شققك المسجلة على سند (اختياري)
                  </label>
                  <select
                    value={linkedListingId}
                    onChange={(e) => handleSelectOwnListing(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-[#13202C]"
                  >
                    <option value="">— أو اكتب تفاصيل الشقة المتوفرة يدوياً بالأسفل —</option>
                    {myListings.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title} ({l.cityArea} · #{l.listingNumber})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-extrabold text-[#13202C] mb-1">
                  وصف الشقة المتوفرة لديك *
                </label>
                <textarea
                  required
                  minLength={8}
                  maxLength={600}
                  rows={3}
                  value={offerSummary}
                  onChange={(e) => setOfferSummary(e.target.value)}
                  placeholder="مثال: شقة غرفتين وصالة مكيفة بالدور الثاني بحري وجاهزة في نفس الفترة المطلوبة..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm text-[#13202C]"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#13202C] mb-1">
                  السعر المقترح (ج.م /{' '}
                  {selectedReq.rentalPeriod === 'daily'
                    ? 'يوم'
                    : selectedReq.rentalPeriod === 'monthly'
                      ? 'شهر'
                      : 'سنة'}
                  ) *
                </label>
                <input
                  type="number"
                  required
                  min={100}
                  max={5000000}
                  value={offerPrice}
                  onChange={(e) => setOfferPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-nums text-[#13202C]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">اسم المالك *</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm text-[#13202C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    رقم موبايل المالك (للمشرف فقط) *
                  </label>
                  <input
                    type="tel"
                    required
                    dir="ltr"
                    value={ownerPhone}
                    onChange={(e) => setOwnerPhone(e.target.value)}
                    placeholder="010xxxxxxxx"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm font-mono-nums text-left text-[#13202C]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ملاحظات إضافية للمشرف (اختياري)
                </label>
                <input
                  type="text"
                  maxLength={400}
                  value={offerNotes}
                  onChange={(e) => setOfferNotes(e.target.value)}
                  placeholder="مثال: الشقة متاحة للمعاينة والاستلام الفوري..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-[#13202C]"
                />
              </div>

              <label className="flex items-start gap-2 cursor-pointer text-[11px] text-slate-700 leading-relaxed">
                <input
                  type="checkbox"
                  checked={offerTermsOk}
                  onChange={(e) => setOfferTermsOk(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-emerald-600 shrink-0"
                />
                <span>
                  أوافق على{' '}
                  <button
                    type="button"
                    onClick={onOpenTerms}
                    className="text-[#0369A1] underline font-extrabold cursor-pointer"
                  >
                    شروط وأحكام سند تأجير الشقق
                  </button>{' '}
                  وإتمام الاتفاق حصرياً عبر مشرف سند.
                </span>
              </label>

              {offerFeedback && (
                <div
                  className={`rounded-xl p-3 text-xs font-bold border ${
                    offerFeedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  {offerFeedback.text}
                </div>
              )}

              <button
                type="submit"
                disabled={submittingOffer || !offerTermsOk}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-extrabold cursor-pointer"
              >
                {submittingOffer ? 'جاري إرسال الموافقة للمشرف...' : 'تأكيد توفر الشقة وإرسال إشعار فوري للمشرف'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

interface MyWantedActivityProps {
  myWantedRequests: ApartmentWantedRequest[];
  myWantedOffers: ApartmentWantedOffer[];
}

export const ApartmentMyWantedActivity: React.FC<MyWantedActivityProps> = ({
  myWantedRequests,
  myWantedOffers,
}) => {
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleDeleteWanted = async (id: string) => {
    setBusyId(id);
    try {
      await deleteDoc(doc(db, 'apartmentWantedRequests', id));
      try {
        await deleteDoc(doc(db, 'apartmentContacts', id));
      } catch {
        // Ignore if contact already removed
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `apartmentWantedRequests/${id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleWithdrawOffer = async (id: string) => {
    setBusyId(id);
    try {
      await updateDoc(doc(db, 'apartmentWantedOffers', id), {
        status: 'declined',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `apartmentWantedOffers/${id}`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="space-y-3">
        <h2 className="text-base font-extrabold text-[#13202C] flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-amber-700" />
          <span>طلباتي في «مطلوب للإيجار» ({myWantedRequests.length})</span>
        </h2>
        {myWantedRequests.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-500">
            لم تقدّم أي طلب شقة بمواصفات محددة بعد. يمكنك التقديم من تبويب «مطلوب للإيجار».
          </div>
        ) : (
          <div className="space-y-3">
            {myWantedRequests.map((req) => {
              const meta = APARTMENT_WANTED_STATUS_META[req.status];
              return (
                <div key={req.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-[#13202C] truncate">{req.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        #{req.requestNumber} · {req.cityArea} · {APARTMENT_BOOKING_PERIOD_LABELS[req.rentalPeriod]}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-extrabold shrink-0 ${meta.bgClass} ${meta.textClass}`}
                    >
                      {meta.labelAr}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 font-medium">
                    من <span className="font-mono-nums font-bold">{req.fromDate}</span> إلى{' '}
                    <span className="font-mono-nums font-bold">{req.toDate}</span> · الإيجار المطلوب:{' '}
                    <span className="font-mono-nums font-extrabold text-[#0369A1]">
                      {formatEgp(req.budgetEgp)}
                    </span>
                  </div>
                  {req.rejectionReason && (
                    <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800">
                      <span className="font-extrabold">سبب الرفض: </span>
                      {req.rejectionReason}
                    </div>
                  )}
                  {req.supervisorNote && (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-900">
                      <span className="font-extrabold">متابعة المشرف: </span>
                      {req.supervisorNote}
                    </div>
                  )}
                  {(req.status === 'pending' || req.status === 'rejected') && (
                    <div className="pt-1">
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => handleDeleteWanted(req.id)}
                        className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-xs font-extrabold text-rose-700 cursor-pointer"
                      >
                        حذف الطلب
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="space-y-3">
        <h2 className="text-base font-extrabold text-[#13202C] flex items-center gap-2">
          <Handshake className="w-4 h-4 text-emerald-700" />
          <span>موافقاتي كمالك على «مطلوب للإيجار» ({myWantedOffers.length})</span>
        </h2>
        {myWantedOffers.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-500">
            عند موافقتك على أي طلب في صفحة «مطلوب للإيجار» ستظهر هنا متابعة تنسيق المشرف بينك وبين العميل.
          </div>
        ) : (
          <div className="space-y-3">
            {myWantedOffers.map((off) => {
              const meta = APARTMENT_WANTED_OFFER_STATUS_META[off.status];
              return (
                <div key={off.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-[#13202C] truncate">{off.wantedTitle}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        عرض #{off.offerNumber} · للطلب #{off.wantedRequestNumber}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-extrabold shrink-0 ${meta.bgClass} ${meta.textClass}`}
                    >
                      {meta.labelAr}
                    </span>
                  </div>
                  <div className="text-xs text-slate-700">{off.apartmentSummary}</div>
                  <div className="text-xs font-extrabold text-emerald-700 font-mono-nums">
                    السعر المقترح: {formatEgp(off.offeredPriceEgp)}
                  </div>
                  {off.supervisorNote && (
                    <div className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 text-xs text-sky-900">
                      <span className="font-extrabold">رد المشرف: </span>
                      {off.supervisorNote}
                    </div>
                  )}
                  {off.status === 'pending_supervisor' && (
                    <div className="pt-1">
                      <button
                        type="button"
                        disabled={busyId === off.id}
                        onClick={() => handleWithdrawOffer(off.id)}
                        className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-xs font-extrabold text-rose-700 cursor-pointer"
                      >
                        سحب الموافقة
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

interface SupervisorWantedPortalProps {
  mode: 'wanted' | 'offers';
  allWantedSup: ApartmentWantedRequest[];
  allWantedOffersSup: ApartmentWantedOffer[];
  allContactsSup: Record<string, ApartmentOwnerContact>;
  wantedFilter: 'pending' | 'approved' | 'matched' | 'fulfilled' | 'rejected' | 'all';
  offerFilter: 'active' | 'agreed' | 'declined' | 'all';
  supervisorDisplayName: string;
}

export const ApartmentSupervisorWantedPanel: React.FC<SupervisorWantedPortalProps> = ({
  mode,
  allWantedSup,
  allWantedOffersSup,
  allContactsSup,
  wantedFilter,
  offerFilter,
  supervisorDisplayName,
}) => {
  const [wantedNotes, setWantedNotes] = useState<Record<string, string>>({});
  const [wantedRejects, setWantedRejects] = useState<Record<string, string>>({});
  const [offerNotes, setOfferNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredWanted = useMemo(() => {
    if (wantedFilter === 'all') return allWantedSup;
    return allWantedSup.filter((w) => w.status === wantedFilter);
  }, [allWantedSup, wantedFilter]);

  const filteredOffers = useMemo(() => {
    if (offerFilter === 'all') return allWantedOffersSup;
    if (offerFilter === 'active') {
      return allWantedOffersSup.filter(
        (o) => o.status === 'pending_supervisor' || o.status === 'contacting_parties'
      );
    }
    return allWantedOffersSup.filter((o) => o.status === offerFilter);
  }, [allWantedOffersSup, offerFilter]);

  const handleWantedDecision = async (req: ApartmentWantedRequest, nextStatus: ApartmentWantedStatus) => {
    setBusyId(req.id);
    try {
      const note = (wantedNotes[req.id] ?? req.supervisorNote ?? '').trim().slice(0, 400);
      const rejectReason =
        nextStatus === 'rejected'
          ? (wantedRejects[req.id] ?? req.rejectionReason ?? 'لم يستوفِ الطلب شروط النشر.').trim().slice(0, 300)
          : '';
      await updateDoc(doc(db, 'apartmentWantedRequests', req.id), {
        status: nextStatus,
        supervisorNote: note,
        rejectionReason: rejectReason,
        handledByName: supervisorDisplayName || 'مشرف سند شقق',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `apartmentWantedRequests/${req.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteWanted = async (id: string) => {
    setBusyId(id);
    try {
      await deleteDoc(doc(db, 'apartmentWantedRequests', id));
      try {
        await deleteDoc(doc(db, 'apartmentContacts', id));
      } catch {
        // Ignore
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `apartmentWantedRequests/${id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleOfferDecision = async (off: ApartmentWantedOffer, nextStatus: ApartmentWantedOfferStatus) => {
    setBusyId(off.id);
    try {
      const note = (offerNotes[off.id] ?? off.supervisorNote ?? '').trim().slice(0, 400);
      await updateDoc(doc(db, 'apartmentWantedOffers', off.id), {
        status: nextStatus,
        supervisorNote: note,
        handledByName: supervisorDisplayName || 'مشرف سند شقق',
        updatedAt: serverTimestamp(),
      });
      if (nextStatus === 'contacting_parties' || nextStatus === 'agreed') {
        const nextWantedStatus: ApartmentWantedStatus = nextStatus === 'agreed' ? 'fulfilled' : 'matched';
        try {
          await updateDoc(doc(db, 'apartmentWantedRequests', off.wantedRequestId), {
            status: nextWantedStatus,
            supervisorNote:
              note ||
              (nextStatus === 'agreed'
                ? `تم توفير الشقة والاتفاق الرسمي عبر عرض #${off.offerNumber}`
                : `توفرت شقة مطابقة وجاري التنسيق مع المالك (#${off.offerNumber})`),
            rejectionReason: '',
            handledByName: supervisorDisplayName || 'مشرف سند شقق',
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Ignore if wanted request deleted
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `apartmentWantedOffers/${off.id}`);
    } finally {
      setBusyId(null);
    }
  };

  if (mode === 'wanted') {
    return (
      <div className="space-y-4">
        {filteredWanted.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            لا توجد طلبات «مطلوب للإيجار» ضمن هذا الفلتر حالياً.
          </div>
        ) : (
          filteredWanted.map((req) => {
            const meta = APARTMENT_WANTED_STATUS_META[req.status];
            const contact = allContactsSup[req.id];
            const isBusy = busyId === req.id;
            return (
              <div key={req.id} className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-extrabold text-[#13202C]">{req.title}</h3>
                      <span className="font-mono-nums text-xs text-slate-500">#{req.requestNumber}</span>
                      <span
                        className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-extrabold ${meta.bgClass} ${meta.textClass}`}
                      >
                        {meta.labelAr}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">
                      {req.cityArea} · {APARTMENT_BOOKING_PERIOD_LABELS[req.rentalPeriod]} · من{' '}
                      <span className="font-mono-nums font-bold">{req.fromDate}</span> إلى{' '}
                      <span className="font-mono-nums font-bold">{req.toDate}</span> ({req.durationCount}{' '}
                      {getPeriodUnitLabel(req.rentalPeriod, req.durationCount)}) · {req.bedrooms} غرف ·{' '}
                      {APARTMENT_FURNISHING_LABELS[req.furnishing]} · {req.guestsCount} أفراد ·{' '}
                      {formatArabicDate(req.createdAt)}
                    </div>
                  </div>
                  <div className="text-left">
                    <div className="text-[11px] text-slate-500">الإيجار المطلوب</div>
                    <div className="font-mono-nums text-base font-extrabold text-[#0369A1]">
                      {formatEgp(req.budgetEgp)}
                    </div>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed bg-slate-50 rounded-xl p-3">
                  {req.specifications}
                </p>

                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-amber-950">
                    <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>
                      <span className="font-extrabold">بيانات العميل طالب الشقة (سري): </span>
                      {contact ? `${contact.ownerName} · ` : `${req.requesterDisplayLabel} · `}
                      <span className="font-mono-nums font-extrabold" dir="ltr">
                        {contact?.ownerPhone || 'غير متوفر'}
                      </span>
                    </span>
                  </div>
                  {contact?.ownerPhone && (
                    <div className="flex items-center gap-2">
                      <a
                        href={`tel:${contact.ownerPhone}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#13202C] text-white text-xs font-extrabold"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>اتصال بالعميل</span>
                      </a>
                      <a
                        href={toWhatsappHref(
                          contact.ownerPhone,
                          `مرحباً أ/ ${contact.ownerName}، معك مشرف «سند شقق» بخصوص طلبك في مطلوب للإيجار (#${req.requestNumber} - ${req.title}).`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-extrabold"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>واتساب العميل</span>
                      </a>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={wantedNotes[req.id] ?? req.supervisorNote ?? ''}
                    onChange={(e) => setWantedNotes((p) => ({ ...p, [req.id]: e.target.value }))}
                    placeholder="ملاحظة المشرف للعميل..."
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs text-[#13202C]"
                  />
                  <input
                    type="text"
                    value={wantedRejects[req.id] ?? req.rejectionReason ?? ''}
                    onChange={(e) => setWantedRejects((p) => ({ ...p, [req.id]: e.target.value }))}
                    placeholder="سبب الرفض (في حالة الرفض فقط)..."
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs text-[#13202C]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {req.status !== 'approved' && req.status !== 'fulfilled' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleWantedDecision(req, 'approved')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>اعتماد ونشر في «مطلوب للإيجار»</span>
                    </button>
                  )}
                  {req.status !== 'fulfilled' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleWantedDecision(req, 'fulfilled')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                    >
                      <Handshake className="w-4 h-4" />
                      <span>تحديد كمكتمل (تم التوفير)</span>
                    </button>
                  )}
                  {req.status !== 'rejected' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleWantedDecision(req, 'rejected')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>رفض الطلب</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleDeleteWanted(req.id)}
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
    );
  }

  // mode === 'offers'
  return (
    <div className="space-y-4">
      {filteredOffers.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          لا توجد موافقات ملاك على طلبات «مطلوب للإيجار» ضمن هذا الفلتر حالياً.
        </div>
      ) : (
        filteredOffers.map((off) => {
          const meta = APARTMENT_WANTED_OFFER_STATUS_META[off.status];
          const requesterContact = allContactsSup[off.wantedRequestId];
          const linkedWanted = allWantedSup.find((w) => w.id === off.wantedRequestId);
          const isBusy = busyId === off.id;
          return (
            <div key={off.id} className="bg-white rounded-2xl border border-emerald-200 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-extrabold text-[#13202C]">{off.wantedTitle}</h3>
                    <span className="font-mono-nums text-xs text-slate-500">
                      عرض #{off.offerNumber} · طلب #{off.wantedRequestNumber}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-extrabold ${meta.bgClass} ${meta.textClass}`}
                    >
                      {meta.labelAr}
                    </span>
                  </div>
                  {linkedWanted && (
                    <div className="text-xs text-slate-600">
                      {linkedWanted.cityArea} · {APARTMENT_BOOKING_PERIOD_LABELS[linkedWanted.rentalPeriod]} · الفترة:{' '}
                      <span className="font-mono-nums font-bold">{linkedWanted.fromDate}</span> ←{' '}
                      <span className="font-mono-nums font-bold">{linkedWanted.toDate}</span> · ميزانية العميل:{' '}
                      <span className="font-mono-nums font-bold">{formatEgp(linkedWanted.budgetEgp)}</span>
                    </div>
                  )}
                </div>
                <div className="text-left">
                  <div className="text-[11px] text-slate-500">السعر المقترح من المالك</div>
                  <div className="font-mono-nums text-base font-extrabold text-emerald-700">
                    {formatEgp(off.offeredPriceEgp)}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs sm:text-sm text-slate-700 space-y-1">
                <div className="font-extrabold text-[#13202C]">الشقة المتوفرة لدى المالك:</div>
                <p>{off.apartmentSummary}</p>
                {off.ownerNotes && (
                  <p className="text-xs text-slate-600 pt-1">
                    <span className="font-extrabold">ملاحظات المالك: </span>
                    {off.ownerNotes}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-sky-950">
                    <Lock className="w-3.5 h-3.5 text-sky-700" />
                    <span>١. العميل طالب الشقة (سري)</span>
                  </div>
                  <div className="text-xs text-sky-900">
                    {requesterContact ? (
                      <>
                        {requesterContact.ownerName} ·{' '}
                        <span className="font-mono-nums font-extrabold" dir="ltr">
                          {requesterContact.ownerPhone}
                        </span>
                      </>
                    ) : (
                      'جاري تحميل بيانات العميل...'
                    )}
                  </div>
                  {requesterContact?.ownerPhone && (
                    <div className="flex items-center gap-2">
                      <a
                        href={`tel:${requesterContact.ownerPhone}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#13202C] text-white text-xs font-extrabold"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>اتصال بالعميل</span>
                      </a>
                      <a
                        href={toWhatsappHref(
                          requesterContact.ownerPhone,
                          `مرحباً أ/ ${requesterContact.ownerName}، معك مشرف «سند شقق». توفرت شقة مطابقة لطلبك (#${off.wantedRequestNumber} - ${off.wantedTitle}) بسعر مقترح ${formatEgp(off.offeredPriceEgp)}. يرجى التواصل معنا لاستكمال الاتفاق.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-extrabold"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>واتساب العميل</span>
                      </a>
                    </div>
                  )}
                </div>

                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-950">
                    <Lock className="w-3.5 h-3.5 text-amber-700" />
                    <span>٢. صاحب الشقة الموافق (سري)</span>
                  </div>
                  <div className="text-xs text-amber-900">
                    {off.ownerName} ·{' '}
                    <span className="font-mono-nums font-extrabold" dir="ltr">
                      {off.ownerPhone}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={`tel:${off.ownerPhone}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#13202C] text-white text-xs font-extrabold"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>اتصال بالمالك</span>
                    </a>
                    <a
                      href={toWhatsappHref(
                        off.ownerPhone,
                        `مرحباً أ/ ${off.ownerName}، معك مشرف «سند شقق» بخصوص موافقتك (#${off.offerNumber}) على طلب الإيجار (#${off.wantedRequestNumber} - ${off.wantedTitle}). يرجى التنسيق معنا لإتمام الاتفاق مع العميل.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-extrabold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>واتساب المالك</span>
                    </a>
                  </div>
                </div>
              </div>

              <input
                type="text"
                value={offerNotes[off.id] ?? off.supervisorNote ?? ''}
                onChange={(e) => setOfferNotes((p) => ({ ...p, [off.id]: e.target.value }))}
                placeholder="ملاحظة التنسيق بين الطرفين (تظهر للعميل وللمالك)..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-[#13202C]"
              />

              <div className="flex flex-wrap items-center gap-2">
                {off.status === 'pending_supervisor' && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleOfferDecision(off, 'contacting_parties')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>جاري التنسيق بين الطرفين</span>
                  </button>
                )}
                {off.status !== 'agreed' && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleOfferDecision(off, 'agreed')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>تم الاتفاق وتأكيد الإيجار</span>
                  </button>
                )}
                {off.status !== 'declined' && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleOfferDecision(off, 'declined')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>إلغاء / لم يتم الاتفاق</span>
                  </button>
                )}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};

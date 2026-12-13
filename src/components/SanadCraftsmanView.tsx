import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  Droplets,
  Flame,
  Hammer,
  Home,
  Layers,
  MapPin,
  MessageCircle,
  Navigation,
  Paintbrush,
  Phone,
  Power,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  Tv,
  UserPlus,
  Wind,
  Wrench,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  CRAFTSMAN_APP_FEE_PERCENT,
  CRAFTSMAN_AREAS,
  CRAFTSMAN_PROVIDER_STATUS_META,
  CRAFTSMAN_STATUS_META,
  CRAFTSMAN_TIME_SLOTS,
  CRAFTSMAN_TRADE_META,
  CraftsmanDirectoryCard,
  CraftsmanProvider,
  CraftsmanRequest,
  CraftsmanRequestUrgency,
  CraftsmanTrade,
  PaymentMethod,
  UserProfile,
} from '../types';
import { ServicePaymentSelector } from './ServicePaymentSelector';
import { ServicePaymentStatusBadge } from './ServicePaymentStatusBadge';
import { ProviderCollectionBadge } from './ProviderCollectionBadge';
import {
  DEFAULT_SERVICE_TRANSFER_DRAFT,
  ServiceTransferDraft,
  finalizeServicePaymentAfterBooking,
} from '../utils/servicePayments';
import { SanadCraftsmanStatusIndicator } from './SanadCraftsmanStatusIndicator';
import { IssuePhotosGallery, IssuePhotosPicker } from './IssuePhotosPicker';

interface SanadCraftsmanViewProps {
  currentUser: { uid: string; email: string; displayName: string } | null;
  userProfile: UserProfile | null;
  onRequestSignIn: () => void;
  onBackToStore: () => void;
}

const TRADE_KEYS: CraftsmanTrade[] = [
  'plumbing',
  'electrical',
  'ac_refrigeration',
  'appliances',
  'carpentry',
  'painting_gypsum',
  'alumetal_glass',
  'ceramic_tiling',
  'satellite_cctv',
  'general_handyman',
];

function getTradeIcon(trade: CraftsmanTrade): React.ComponentType<{ className?: string }> {
  switch (trade) {
    case 'plumbing':
      return Droplets;
    case 'electrical':
      return Zap;
    case 'ac_refrigeration':
      return Wind;
    case 'appliances':
      return Flame;
    case 'carpentry':
      return Hammer;
    case 'painting_gypsum':
      return Paintbrush;
    case 'alumetal_glass':
      return Home;
    case 'ceramic_tiling':
      return Layers;
    case 'satellite_cctv':
      return Tv;
    default:
      return Wrench;
  }
}

function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toTimestampMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function formatEgyptWhatsApp(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('20')) return digits;
  if (digits.startsWith('0')) return `2${digits}`;
  return `20${digits}`;
}

export const SanadCraftsmanView: React.FC<SanadCraftsmanViewProps> = ({
  currentUser,
  userProfile,
  onRequestSignIn,
  onBackToStore,
}) => {
  const [activeTab, setActiveTab] = useState<'request' | 'provider'>('request');

  // Public approved craftsmen directory (PII-free)
  const [directoryCards, setDirectoryCards] = useState<CraftsmanDirectoryCard[]>([]);
  const [directoryTradeFilter, setDirectoryTradeFilter] = useState<CraftsmanTrade | 'all'>('all');

  // Customer request form state
  const [selectedTrade, setSelectedTrade] = useState<CraftsmanTrade>('plumbing');
  const [areaLabel, setAreaLabel] = useState<string>(CRAFTSMAN_AREAS[0]);
  const [detailedAddress, setDetailedAddress] = useState<string>('');
  const [urgency, setUrgency] = useState<CraftsmanRequestUrgency>('urgent');
  const [preferredDate, setPreferredDate] = useState<string>(getTodayIso());
  const [preferredTimeSlot, setPreferredTimeSlot] = useState<string>(CRAFTSMAN_TIME_SLOTS[0]);
  const [problemDescription, setProblemDescription] = useState<string>('');
  const [issuePhotoUrls, setIssuePhotoUrls] = useState<string[]>([]);
  const [preferredCraftsmanId, setPreferredCraftsmanId] = useState<string>('');
  const [preferredCraftsmanName, setPreferredCraftsmanName] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [transferDraft, setTransferDraft] = useState<ServiceTransferDraft>(
    DEFAULT_SERVICE_TRANSFER_DRAFT
  );

  // Customer's own requests
  const [myRequests, setMyRequests] = useState<CraftsmanRequest[]>([]);
  const [ratingDrafts, setRatingDrafts] = useState<Record<string, number>>({});
  const [ratingNotes, setRatingNotes] = useState<Record<string, string>>({});
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState<string>('');

  // Craftsman provider profile & assigned jobs
  const [myProvider, setMyProvider] = useState<CraftsmanProvider | null>(null);
  const [providerLoaded, setProviderLoaded] = useState(false);
  const [assignedJobs, setAssignedJobs] = useState<CraftsmanRequest[]>([]);
  const [togglingAvailability, setTogglingAvailability] = useState(false);

  // Provider registration / resubmission form
  const [regName, setRegName] = useState<string>('');
  const [regPhone, setRegPhone] = useState<string>('');
  const [regTrade, setRegTrade] = useState<CraftsmanTrade>('plumbing');
  const [regSkills, setRegSkills] = useState<string>('');
  const [regArea, setRegArea] = useState<string>(CRAFTSMAN_AREAS[0]);
  const [regYears, setRegYears] = useState<string>('3');
  const [regNotes, setRegNotes] = useState<string>('');
  const [submittingProvider, setSubmittingProvider] = useState(false);

  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Auto-fill customer & registration profile fields
  useEffect(() => {
    if (userProfile) {
      setCustomerName((prev) => prev || userProfile.fullName || currentUser?.displayName || '');
      setCustomerPhone((prev) => prev || userProfile.phone || '');
      setDetailedAddress((prev) => prev || userProfile.detailedAddress || '');
      setRegName((prev) => prev || userProfile.fullName || currentUser?.displayName || '');
      setRegPhone((prev) => prev || userProfile.phone || '');
    } else if (currentUser) {
      setCustomerName((prev) => prev || currentUser.displayName || '');
      setRegName((prev) => prev || currentUser.displayName || '');
    }
  }, [userProfile, currentUser]);

  // 1. Live listener: PII-free Public Approved Craftsmen Directory
  useEffect(() => {
    const q = query(collection(db, 'craftsmanDirectory'), where('active', '==', true));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: CraftsmanDirectoryCard[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CraftsmanDirectoryCard, 'id'>),
        }));
        list.sort((a, b) => {
          if (a.isAvailable !== b.isAvailable) return a.isAvailable ? -1 : 1;
          return (b.jobsCount || 0) - (a.jobsCount || 0);
        });
        setDirectoryCards(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'craftsmanDirectory')
    );
    return () => unsub();
  }, []);

  // 2. Live listener: Customer's own Craftsman Requests
  useEffect(() => {
    if (!currentUser?.uid) {
      setMyRequests([]);
      return;
    }
    const q = query(
      collection(db, 'craftsmanRequests'),
      where('customerId', '==', currentUser.uid)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: CraftsmanRequest[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CraftsmanRequest, 'id'>),
        }));
        list.sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setMyRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'craftsmanRequests')
    );
    return () => unsub();
  }, [currentUser?.uid]);

  // 3. Live listener: My Craftsman Provider profile
  useEffect(() => {
    if (!currentUser?.uid) {
      setMyProvider(null);
      setProviderLoaded(true);
      return;
    }
    const ref = doc(db, 'craftsmanProviders', currentUser.uid);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = { id: snap.id, ...(snap.data() as Omit<CraftsmanProvider, 'id'>) };
          setMyProvider(data);
          if (data.status === 'rejected') {
            setRegName(data.craftsmanName || '');
            setRegPhone(data.craftsmanPhone || '');
            setRegTrade(data.primaryTrade || 'plumbing');
            setRegSkills(data.skillsSummary || '');
            setRegArea(data.coverageArea || CRAFTSMAN_AREAS[0]);
            setRegYears(String(data.yearsExperience ?? 3));
            setRegNotes(data.notes || '');
          }
        } else {
          setMyProvider(null);
        }
        setProviderLoaded(true);
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `craftsmanProviders/${currentUser.uid}`);
        setProviderLoaded(true);
      }
    );
    return () => unsub();
  }, [currentUser?.uid]);

  // 4. Live listener: Assigned Jobs (when approved craftsman)
  useEffect(() => {
    if (!currentUser?.uid || myProvider?.status !== 'approved' || !myProvider.active) {
      setAssignedJobs([]);
      return;
    }
    const q = query(
      collection(db, 'craftsmanRequests'),
      where('assignedCraftsmanId', '==', currentUser.uid)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: CraftsmanRequest[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CraftsmanRequest, 'id'>),
        }));
        list.sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
        setAssignedJobs(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'craftsmanRequests')
    );
    return () => unsub();
  }, [currentUser?.uid, myProvider?.status, myProvider?.active]);

  const filteredDirectory = useMemo(() => {
    if (directoryTradeFilter === 'all') return directoryCards;
    return directoryCards.filter((c) => c.primaryTrade === directoryTradeFilter);
  }, [directoryCards, directoryTradeFilter]);

  const availableCount = useMemo(
    () => directoryCards.filter((c) => c.isAvailable).length,
    [directoryCards]
  );

  // Submit new Customer Craftsman Request
  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!currentUser) {
      onRequestSignIn();
      return;
    }
    const cleanName = customerName.trim();
    const cleanPhone = customerPhone.trim();
    const cleanAddress = detailedAddress.trim();
    const cleanProblem = problemDescription.trim();

    if (cleanName.length < 2) {
      setFeedback({ type: 'error', text: 'يرجى إدخال اسمك الكامل.' });
      return;
    }
    if (cleanPhone.length < 7) {
      setFeedback({ type: 'error', text: 'يرجى إدخال رقم تليفون صحيح للتواصل.' });
      return;
    }
    if (cleanAddress.length < 5) {
      setFeedback({ type: 'error', text: 'يرجى كتابة العنوان بالتفصيل (الشارع، العمارة، الدور، علامة مميزة).' });
      return;
    }
    if (cleanProblem.length < 4) {
      setFeedback({ type: 'error', text: 'يرجى وصف العطل أو العمل المطلوب بوضوح.' });
      return;
    }

    const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(preferredDate) ? preferredDate : getTodayIso();

    setSubmittingRequest(true);
    try {
      const reqId = `cr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const reqNumber = `SNF-${String(Date.now()).slice(-6)}`;
      await setDoc(doc(db, 'craftsmanRequests', reqId), {
        requestNumber: reqNumber,
        customerId: currentUser.uid,
        customerName: cleanName.slice(0, 120),
        customerPhone: cleanPhone.slice(0, 25),
        paymentMethod,
        trade: selectedTrade,
        areaLabel: areaLabel.slice(0, 160),
        detailedAddress: cleanAddress.slice(0, 350),
        urgency,
        preferredDate: cleanDate,
        preferredTimeSlot: preferredTimeSlot.slice(0, 80),
        problemDescription: cleanProblem.slice(0, 600),
        ...(issuePhotoUrls.length > 0 ? { issuePhotoUrls: issuePhotoUrls.slice(0, 2) } : {}),
        preferredCraftsmanId: preferredCraftsmanId.slice(0, 128),
        preferredCraftsmanName: preferredCraftsmanName.slice(0, 120),
        status: 'pending_review',
        craftsmanNetPriceEgp: 0,
        appFeePercent: CRAFTSMAN_APP_FEE_PERCENT,
        appFeeAmountEgp: 0,
        customerTotalEgp: 0,
        assignedCraftsmanId: '',
        assignedCraftsmanName: '',
        assignedCraftsmanPhone: '',
        assignedCraftsmanTradeLabel: '',
        handledByUid: '',
        handledByName: '',
        supervisorNote: '',
        supervisorSeen: false,
        craftsmanSeen: false,
        customerNotified: true,
        cancellationReason: '',
        cancelledByRole: '',
        customerRating: 0,
        customerRatingNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const payOutcome = await finalizeServicePaymentAfterBooking({
        serviceType: 'craftsman',
        requestId: reqId,
        requestNumber: reqNumber,
        customerId: currentUser.uid,
        customerName: cleanName.slice(0, 120),
        customerPhone: cleanPhone.slice(0, 25),
        customerEmail: userProfile?.email || currentUser.email || '',
        customerAddress: `${areaLabel} - ${cleanAddress}`.slice(0, 240),
        paymentMethod,
        amountEgp: 0,
        transferDraft,
      }).catch(() => ({} as { noticeAr?: string }));

      setProblemDescription('');
      setIssuePhotoUrls([]);
      setPreferredCraftsmanId('');
      setPreferredCraftsmanName('');
      setTransferDraft(DEFAULT_SERVICE_TRANSFER_DRAFT);
      setFeedback({
        type: 'success',
        text: `تم إرسال طلبك رقم ${reqNumber} بنجاح! ${
          payOutcome.noticeAr || 'سيقوم فريق الإشراف بمراجعته وتأكيد التكلفة وتوجيه الصنايعي المناسب فوراً.'
        }`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'craftsmanRequests');
      setFeedback({ type: 'error', text: 'تعذر إرسال الطلب حالياً. يرجى المحاولة مرة أخرى.' });
    } finally {
      setSubmittingRequest(false);
    }
  };

  // Customer confirms supervisor's quote (customer ONLY sees customerTotalEgp)
  const handleCustomerConfirmQuote = async (req: CraftsmanRequest) => {
    setFeedback(null);
    setBusyActionId(req.id);
    try {
      await updateDoc(doc(db, 'craftsmanRequests', req.id), {
        status: 'assigned',
        supervisorSeen: false,
        craftsmanSeen: false,
        customerNotified: true,
        assignedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setFeedback({
        type: 'success',
        text: `تم تأكيد الحجز للطلب #${req.requestNumber} وإبلاغ الصنايعي للتحرك في الموعد المحدد.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `craftsmanRequests/${req.id}`);
      setFeedback({ type: 'error', text: 'تعذر تأكيد الحجز. حاول مرة أخرى.' });
    } finally {
      setBusyActionId(null);
    }
  };

  // Customer cancels request before work starts
  const handleCustomerCancel = async (req: CraftsmanRequest) => {
    setFeedback(null);
    setBusyActionId(req.id);
    try {
      await updateDoc(doc(db, 'craftsmanRequests', req.id), {
        status: 'cancelled',
        cancellationReason: (cancelReason.trim() || 'تم الإلغاء بواسطة العميل').slice(0, 250),
        cancelledByRole: 'customer',
        supervisorSeen: false,
        cancelledAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCancellingId(null);
      setCancelReason('');
      setFeedback({ type: 'success', text: `تم إلغاء الطلب #${req.requestNumber}.` });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `craftsmanRequests/${req.id}`);
      setFeedback({ type: 'error', text: 'تعذر إلغاء الطلب في هذه المرحلة.' });
    } finally {
      setBusyActionId(null);
    }
  };

  // Customer rates completed job
  const handleSubmitRating = async (req: CraftsmanRequest) => {
    const stars = ratingDrafts[req.id] || 5;
    const note = (ratingNotes[req.id] || '').trim().slice(0, 300);
    setBusyActionId(req.id);
    try {
      await updateDoc(doc(db, 'craftsmanRequests', req.id), {
        customerRating: Math.max(1, Math.min(5, Math.round(stars))),
        customerRatingNote: note,
        updatedAt: serverTimestamp(),
      });
      setFeedback({ type: 'success', text: 'شكراً لتقييمك! يساعدنا رأيك في تحسين جودة الصنايعية.' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `craftsmanRequests/${req.id}`);
      setFeedback({ type: 'error', text: 'تعذر حفظ التقييم.' });
    } finally {
      setBusyActionId(null);
    }
  };

  // Provider submits or resubmits craftsman application
  const handleSubmitProviderApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!currentUser) {
      onRequestSignIn();
      return;
    }
    const cleanName = regName.trim();
    const cleanPhone = regPhone.trim();
    const cleanSkills = regSkills.trim();
    const cleanArea = regArea.trim();
    const cleanYears = Math.max(0, Math.min(60, Math.round(Number(regYears) || 0)));

    if (cleanName.length < 2) {
      setFeedback({ type: 'error', text: 'يرجى إدخال اسمك الكامل.' });
      return;
    }
    if (cleanPhone.length < 7) {
      setFeedback({ type: 'error', text: 'يرجى إدخال رقم تليفون صحيح للتواصل.' });
      return;
    }
    if (cleanSkills.length < 3) {
      setFeedback({ type: 'error', text: 'يرجى كتابة نبذة مختصرة عن خبراتك والأعمال التي تنفذها.' });
      return;
    }

    setSubmittingProvider(true);
    try {
      const ref = doc(db, 'craftsmanProviders', currentUser.uid);
      if (myProvider && myProvider.status === 'rejected') {
        await updateDoc(ref, {
          craftsmanName: cleanName.slice(0, 120),
          craftsmanPhone: cleanPhone.slice(0, 25),
          primaryTrade: regTrade,
          skillsSummary: cleanSkills.slice(0, 300),
          coverageArea: cleanArea.slice(0, 160),
          yearsExperience: cleanYears,
          notes: regNotes.trim().slice(0, 400),
          status: 'pending',
          active: false,
          isAvailable: false,
          rejectionReason: '',
          approvedByUid: '',
          approvedByName: '',
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ownerUid: currentUser.uid,
          email: (currentUser.email || '').slice(0, 160),
          craftsmanName: cleanName.slice(0, 120),
          craftsmanPhone: cleanPhone.slice(0, 25),
          primaryTrade: regTrade,
          skillsSummary: cleanSkills.slice(0, 300),
          coverageArea: cleanArea.slice(0, 160),
          yearsExperience: cleanYears,
          notes: regNotes.trim().slice(0, 400),
          status: 'pending',
          active: false,
          isAvailable: false,
          rejectionReason: '',
          approvedByUid: '',
          approvedByName: '',
          ratingSum: 0,
          ratingCount: 0,
          jobsCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setFeedback({
        type: 'success',
        text: 'تم إرسال طلب انضمامك كصنايعي بنجاح! سيتم مراجعته واعتمادك من قبل المشرفين قريباً.',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `craftsmanProviders/${currentUser.uid}`);
      setFeedback({ type: 'error', text: 'تعذر إرسال طلب الانضمام. يرجى المحاولة لاحقاً.' });
    } finally {
      setSubmittingProvider(false);
    }
  };

  // Approved craftsman toggles availability ON/OFF (syncs provider + public directory)
  const handleToggleAvailability = async () => {
    if (!currentUser || !myProvider || myProvider.status !== 'approved' || !myProvider.active) return;
    setTogglingAvailability(true);
    setFeedback(null);
    const nextAvailable = !myProvider.isAvailable;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'craftsmanProviders', currentUser.uid), {
        isAvailable: nextAvailable,
        updatedAt: serverTimestamp(),
      });
      const avgRating =
        myProvider.ratingCount > 0
          ? Math.round((myProvider.ratingSum / myProvider.ratingCount) * 10) / 10
          : 5;
      batch.set(doc(db, 'craftsmanDirectory', currentUser.uid), {
        craftsmanUid: currentUser.uid,
        craftsmanName: myProvider.craftsmanName,
        primaryTrade: myProvider.primaryTrade,
        skillsSummary: myProvider.skillsSummary,
        coverageArea: myProvider.coverageArea,
        yearsExperience: myProvider.yearsExperience,
        isAvailable: nextAvailable,
        active: true,
        ratingAvg: Math.max(0, Math.min(5, avgRating)),
        ratingCount: myProvider.ratingCount || 0,
        jobsCount: myProvider.jobsCount || 0,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setFeedback({
        type: 'success',
        text: nextAvailable
          ? 'تم تفعيل حالتك كـ «متاح اليوم» وظهرت للعملاء والإشراف.'
          : 'تم تحويل حالتك إلى «مشغول حالياً».',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `craftsmanProviders/${currentUser.uid}`);
      setFeedback({ type: 'error', text: 'تعذر تحديث حالة التوفر.' });
    } finally {
      setTogglingAvailability(false);
    }
  };

  // Approved craftsman advances assigned job stage
  const handleAdvanceJobStage = async (
    job: CraftsmanRequest,
    nextStatus: 'on_the_way' | 'working' | 'completed'
  ) => {
    if (!currentUser || !myProvider) return;
    setBusyActionId(job.id);
    setFeedback(null);
    try {
      const batch = writeBatch(db);
      const reqPatch: Record<string, unknown> = {
        status: nextStatus,
        craftsmanSeen: true,
        customerNotified: false,
        updatedAt: serverTimestamp(),
      };
      if (nextStatus === 'on_the_way') reqPatch.onTheWayAt = serverTimestamp();
      if (nextStatus === 'working') reqPatch.workingAt = serverTimestamp();
      if (nextStatus === 'completed') {
        reqPatch.completedAt = serverTimestamp();
        const nextCount = (myProvider.jobsCount || 0) + 1;
        batch.update(doc(db, 'craftsmanProviders', currentUser.uid), {
          jobsCount: nextCount,
          updatedAt: serverTimestamp(),
        });
        const avgRating =
          myProvider.ratingCount > 0
            ? Math.round((myProvider.ratingSum / myProvider.ratingCount) * 10) / 10
            : 5;
        batch.set(doc(db, 'craftsmanDirectory', currentUser.uid), {
          craftsmanUid: currentUser.uid,
          craftsmanName: myProvider.craftsmanName,
          primaryTrade: myProvider.primaryTrade,
          skillsSummary: myProvider.skillsSummary,
          coverageArea: myProvider.coverageArea,
          yearsExperience: myProvider.yearsExperience,
          isAvailable: myProvider.isAvailable,
          active: true,
          ratingAvg: Math.max(0, Math.min(5, avgRating)),
          ratingCount: myProvider.ratingCount || 0,
          jobsCount: nextCount,
          updatedAt: serverTimestamp(),
        });
      }
      batch.update(doc(db, 'craftsmanRequests', job.id), reqPatch);
      await batch.commit();

      setFeedback({
        type: 'success',
        text:
          nextStatus === 'on_the_way'
            ? 'تم إبلاغ العميل أنك في الطريق الآن.'
            : nextStatus === 'working'
              ? 'تم تحديث الحالة إلى: جاري تنفيذ العمل الآن.'
              : 'تم إنهاء المهمة بنجاح! يعطيك العافية.',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `craftsmanRequests/${job.id}`);
      setFeedback({ type: 'error', text: 'تعذر تحديث حالة الطلب.' });
    } finally {
      setBusyActionId(null);
    }
  };

  const handleSelectCraftsmanFromDirectory = (card: CraftsmanDirectoryCard) => {
    setSelectedTrade(card.primaryTrade);
    setPreferredCraftsmanId(card.craftsmanUid);
    setPreferredCraftsmanName(card.craftsmanName);
    setFeedback({
      type: 'success',
      text: `تم اختيار الصنايعي «${card.craftsmanName}» (${CRAFTSMAN_TRADE_META[card.primaryTrade].shortLabel}) — أكمل بيانات العنوان ووصف العطل بالأسفل.`,
    });
  };

  return (
    <div className="mx-auto max-w-6xl px-3 sm:px-5 py-6 sm:py-8" dir="rtl">
      {/* Top Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-[#13202C] via-[#1C3042] to-[#274056] p-5 sm:p-7 text-white shadow-xl">
        <div className="absolute -left-16 -top-16 h-52 w-52 rounded-full bg-[#C86D24]/20 blur-3xl" />
        <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-extrabold text-amber-300 backdrop-blur-xs">
              <Wrench className="h-3.5 w-3.5" />
              <span>خدمة سند صنايعي — فنيون معتمدون</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              سند صنايعي للصيانة المنزلية والمكتبية
            </h1>
            <p className="max-w-2xl text-xs sm:text-sm text-slate-200 leading-relaxed">
              اطلب سباك، كهربائي، فني تكييف، نجار، نقاش أو فني أجهزة منزلية معتمد يصلك حتى باب البيت في
              مطروح والساحل الشمالي مع متابعة فورية لكل خطوة وتأكيد التكلفة قبل بدء العمل.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-center backdrop-blur-xs">
              <div className="text-lg font-black text-amber-300">{availableCount}</div>
              <div className="text-[10px] font-bold text-slate-200">صنايعي متاح اليوم</div>
            </div>
            <button
              type="button"
              onClick={onBackToStore}
              className="rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-white/20"
            >
              العودة للمتجر
            </button>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="relative z-10 mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={() => {
              setActiveTab('request');
              setFeedback(null);
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-extrabold transition ${
              activeTab === 'request'
                ? 'bg-[#C86D24] text-white shadow-md'
                : 'bg-white/10 text-slate-200 hover:bg-white/15'
            }`}
          >
            <Wrench className="h-4 w-4" />
            <span>اطلب صنايعي الآن</span>
            {myRequests.length > 0 && (
              <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px]">
                {myRequests.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('provider');
              setFeedback(null);
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-extrabold transition ${
              activeTab === 'provider'
                ? 'bg-emerald-600 text-white shadow-md'
                : 'bg-white/10 text-slate-200 hover:bg-white/15'
            }`}
          >
            <UserPlus className="h-4 w-4" />
            <span>
              {myProvider?.status === 'approved' ? 'لوحة الصنايعي والطلبات' : 'انضم كصنايعي معنا'}
            </span>
            {assignedJobs.filter((j) => ['assigned', 'on_the_way', 'working'].includes(j.status)).length > 0 && (
              <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-[#13202C]">
                {assignedJobs.filter((j) => ['assigned', 'on_the_way', 'working'].includes(j.status)).length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Feedback Alert */}
      {feedback && (
        <div
          className={`mt-4 flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs sm:text-sm font-bold ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 1: CUSTOMER REQUEST & DIRECTORY                              */}
      {/* ================================================================ */}
      {activeTab === 'request' && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Request Form */}
            <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
                <div>
                  <h2 className="text-lg font-black text-[#13202C]">طلب صنايعي أو فني صيانة</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    اختر التخصص واكتب تفاصيل العطل ليصلك تأكيد التكلفة وتوجيه أقرب صنايعي معتمد.
                  </p>
                </div>
                <ShieldCheck className="h-7 w-7 text-[#0F766E] shrink-0" />
              </div>

              <form onSubmit={handleSubmitRequest} className="mt-4 space-y-4">
                {/* Trade Selector Grid */}
                <div>
                  <label className="block text-xs font-extrabold text-[#13202C] mb-2">
                    1. اختر نوع الصيانة / التخصص المطلوب
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {TRADE_KEYS.map((tradeKey) => {
                      const meta = CRAFTSMAN_TRADE_META[tradeKey];
                      const Icon = getTradeIcon(tradeKey);
                      const isSelected = selectedTrade === tradeKey;
                      return (
                        <button
                          key={tradeKey}
                          type="button"
                          onClick={() => {
                            setSelectedTrade(tradeKey);
                            if (preferredCraftsmanId) {
                              const matched = directoryCards.find((c) => c.craftsmanUid === preferredCraftsmanId);
                              if (matched && matched.primaryTrade !== tradeKey) {
                                setPreferredCraftsmanId('');
                                setPreferredCraftsmanName('');
                              }
                            }
                          }}
                          className={`flex items-start gap-2 rounded-2xl border p-2.5 text-right transition ${
                            isSelected
                              ? 'border-[#C86D24] bg-amber-50/80 text-[#13202C] ring-2 ring-[#C86D24]/25'
                              : 'border-slate-200 bg-slate-50/50 text-slate-700 hover:border-slate-300 hover:bg-white'
                          }`}
                        >
                          <span
                            className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl ${
                              isSelected ? 'bg-[#C86D24] text-white' : 'bg-white text-slate-600 border border-slate-200'
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold leading-tight truncate">
                              {meta.shortLabel}
                            </div>
                            <div className="text-[10px] text-slate-500 line-clamp-1 mt-0.5">
                              {meta.label}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-1.5 text-[11px] font-semibold text-slate-500">
                    {CRAFTSMAN_TRADE_META[selectedTrade].description}
                  </p>
                </div>

                {/* Selected Preferred Craftsman Pill (if any) */}
                {preferredCraftsmanName && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-bold text-teal-900">
                    <span className="flex items-center gap-1.5">
                      <Award className="h-4 w-4 text-teal-700" />
                      صنايعي مفضّل مختار: <strong>{preferredCraftsmanName}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPreferredCraftsmanId('');
                        setPreferredCraftsmanName('');
                      }}
                      className="text-[11px] font-extrabold text-rose-700 hover:underline"
                    >
                      إلغاء الاختيار
                    </button>
                  </div>
                )}

                {/* Urgency + Date + Time Slot */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                      الأولوية
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setUrgency('urgent');
                          setPreferredDate(getTodayIso());
                          setPreferredTimeSlot(CRAFTSMAN_TIME_SLOTS[0]);
                        }}
                        className={`rounded-xl border px-2 py-2 text-xs font-extrabold transition ${
                          urgency === 'urgent'
                            ? 'border-rose-400 bg-rose-50 text-rose-800'
                            : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        عاجل اليوم
                      </button>
                      <button
                        type="button"
                        onClick={() => setUrgency('scheduled')}
                        className={`rounded-xl border px-2 py-2 text-xs font-extrabold transition ${
                          urgency === 'scheduled'
                            ? 'border-sky-400 bg-sky-50 text-sky-800'
                            : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        موعد محدد
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                      التاريخ المناسب
                    </label>
                    <input
                      type="date"
                      value={preferredDate}
                      min={getTodayIso()}
                      onChange={(e) => setPreferredDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-[#13202C] focus:border-[#C86D24] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                      الفترة المناسبة
                    </label>
                    <select
                      value={preferredTimeSlot}
                      onChange={(e) => setPreferredTimeSlot(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-[#13202C] focus:border-[#C86D24] focus:bg-white focus:outline-none"
                    >
                      {CRAFTSMAN_TIME_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Area & Detailed Address */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                      المنطقة
                    </label>
                    <select
                      value={areaLabel}
                      onChange={(e) => setAreaLabel(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-[#13202C] focus:border-[#C86D24] focus:bg-white focus:outline-none"
                    >
                      {CRAFTSMAN_AREAS.map((area) => (
                        <option key={area} value={area}>
                          {area}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                      العنوان بالتفصيل وعلامة مميزة *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={350}
                      value={detailedAddress}
                      onChange={(e) => setDetailedAddress(e.target.value)}
                      placeholder="مثال: شارع الإسكندرية، عمارة 12، الدور الثالث، بجوار صيدلية..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-[#13202C] focus:border-[#C86D24] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {/* Problem Description */}
                <div>
                  <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                    وصف العطل أو العمل المطلوب *
                  </label>
                  <textarea
                    rows={3}
                    required
                    maxLength={600}
                    value={problemDescription}
                    onChange={(e) => setProblemDescription(e.target.value)}
                    placeholder="اشرح المشكلة باختصار (مثال: تسريب مياه تحت حوض المطبخ / تكييف شارب 1.5 حصان يحتاج غسيل وشحن فريون / تغيير كالون باب الشقة...)"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-[#13202C] focus:border-[#C86D24] focus:bg-white focus:outline-none"
                  />
                </div>

                {/* Optional Breakdown / Repair Photos (up to 2) */}
                <IssuePhotosPicker
                  photos={issuePhotoUrls}
                  onChange={setIssuePhotoUrls}
                  label="صور العطل أو المكان المطلوب صيانته (اختياري — حتى صورتين)"
                  helperText="إرفاق صورة واضحة للعطل يساعد الإشراف والصنايعي في التسعير الدقيق وتجهيز القطع اللازمة قبل الزيارة."
                />

                {/* Customer Name & Phone */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                      اسم العميل *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="الاسم الكامل"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-[#13202C] focus:border-[#C86D24] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                      رقم الموبايل للتواصل *
                    </label>
                    <input
                      type="tel"
                      required
                      maxLength={25}
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="01xxxxxxxxx"
                      dir="ltr"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-[#13202C] focus:border-[#C86D24] focus:bg-white focus:outline-none text-right"
                    />
                  </div>
                </div>

                <ServicePaymentSelector
                  paymentMethod={paymentMethod}
                  onChangePaymentMethod={setPaymentMethod}
                  transferState={transferDraft}
                  onChangeTransferState={setTransferDraft}
                  amountEgp={0}
                  label="طريقة الدفع المفضلة"
                />

                {!currentUser ? (
                  <button
                    type="button"
                    onClick={onRequestSignIn}
                    className="w-full rounded-2xl bg-[#13202C] py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-[#1E3245]"
                  >
                    سجّل الدخول لإرسال طلب الصيانة
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={submittingRequest}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#C86D24] py-3.5 text-sm font-extrabold text-white shadow-md transition hover:bg-[#B35D19] disabled:opacity-60"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>{submittingRequest ? 'جاري إرسال الطلب...' : 'إرسال طلب الصنايعي الآن'}</span>
                  </button>
                )}
              </form>
            </div>

            {/* Approved Craftsmen Public Directory (PII-Free) */}
            <div className="lg:col-span-5 rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs flex flex-col">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="text-base font-black text-[#13202C]">الصنايعية المعتمدون في سند</h2>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    يمكنك اختيار صنايعي محدد أو ترك الإشراف يوجه لك الأقرب والأسرع.
                  </p>
                </div>
                <span className="rounded-xl bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-extrabold text-emerald-800">
                  {directoryCards.length} معتمد
                </span>
              </div>

              {/* Filter Chips */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setDirectoryTradeFilter('all')}
                  className={`rounded-xl px-2.5 py-1 text-[11px] font-extrabold transition ${
                    directoryTradeFilter === 'all'
                      ? 'bg-[#13202C] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  الكل ({directoryCards.length})
                </button>
                {TRADE_KEYS.map((tk) => {
                  const cnt = directoryCards.filter((c) => c.primaryTrade === tk).length;
                  if (cnt === 0) return null;
                  return (
                    <button
                      key={tk}
                      type="button"
                      onClick={() => setDirectoryTradeFilter(tk)}
                      className={`rounded-xl px-2.5 py-1 text-[11px] font-extrabold transition ${
                        directoryTradeFilter === tk
                          ? 'bg-[#C86D24] text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {CRAFTSMAN_TRADE_META[tk].shortLabel} ({cnt})
                    </button>
                  );
                })}
              </div>

              {/* Directory Cards List */}
              <div className="mt-4 space-y-2.5 max-h-[540px] overflow-y-auto pl-1">
                {filteredDirectory.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                    <Wrench className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-2 text-xs font-extrabold text-slate-600">
                      لا يوجد صنايعية معروضون في هذا التخصص حالياً
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      أرسل طلبك مباشرة من النموذج وسيقوم فريق الإشراف بتوفير الصنايعي المناسب لك فوراً.
                    </p>
                  </div>
                ) : (
                  filteredDirectory.map((card) => {
                    const TradeIcon = getTradeIcon(card.primaryTrade);
                    const isPicked = preferredCraftsmanId === card.craftsmanUid;
                    return (
                      <div
                        key={card.id}
                        className={`rounded-2xl border p-3.5 transition ${
                          isPicked
                            ? 'border-[#C86D24] bg-amber-50/70'
                            : 'border-slate-200 bg-slate-50/50 hover:bg-white'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#13202C] text-amber-300">
                              <TradeIcon className="h-5 w-5" />
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-black text-[#13202C] truncate">
                                {card.craftsmanName}
                              </div>
                              <div className="text-[11px] font-bold text-[#C86D24]">
                                {CRAFTSMAN_TRADE_META[card.primaryTrade]?.label || card.primaryTrade}
                              </div>
                            </div>
                          </div>

                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                              card.isAvailable
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {card.isAvailable ? 'متاح اليوم' : 'مشغول حالياً'}
                          </span>
                        </div>

                        <p className="mt-2 text-[11px] text-slate-600 line-clamp-2">
                          {card.skillsSummary}
                        </p>

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="inline-flex items-center gap-1 font-bold text-slate-700">
                              <MapPin className="h-3 w-3 text-slate-400" />
                              {card.coverageArea}
                            </span>
                            <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              {card.ratingAvg > 0 ? card.ratingAvg.toFixed(1) : '5.0'}
                            </span>
                            <span className="inline-flex items-center gap-1 font-semibold">
                              <Briefcase className="h-3 w-3 text-slate-400" />
                              خبرة {card.yearsExperience} سنة
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleSelectCraftsmanFromDirectory(card)}
                            className={`rounded-xl px-3 py-1 text-[11px] font-extrabold transition ${
                              isPicked
                                ? 'bg-[#C86D24] text-white'
                                : 'bg-[#13202C] text-white hover:bg-[#1E3245]'
                            }`}
                          >
                            {isPicked ? 'تم الاختيار ✓' : 'اطلب هذا الصنايعي'}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Customer's Requests History & Live Tracker */}
          {currentUser && (
            <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
                <div>
                  <h2 className="text-lg font-black text-[#13202C]">طلباتي في سند صنايعي</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    تابع حالة كل طلب مباشرة، وافق على التكلفة، وتواصل مع الصنايعي المكلّف.
                  </p>
                </div>
                <span className="rounded-xl bg-slate-100 px-3 py-1 text-xs font-extrabold text-[#13202C]">
                  {myRequests.length} طلب
                </span>
              </div>

              {myRequests.length === 0 ? (
                <div className="py-10 text-center text-xs font-bold text-slate-500">
                  لم ترسل أي طلبات صيانة بعد. استخدم النموذج بالأعلى لطلب صنايعي في أي وقت.
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  {myRequests.map((req) => {
                    const tradeMeta = CRAFTSMAN_TRADE_META[req.trade] || CRAFTSMAN_TRADE_META.general_handyman;
                    const statusMeta = CRAFTSMAN_STATUS_META[req.status] || CRAFTSMAN_STATUS_META.pending_review;
                    const canCancel = ['pending_review', 'quoted', 'assigned', 'on_the_way'].includes(req.status);
                    const waDigits = formatEgyptWhatsApp(req.assignedCraftsmanPhone);

                    return (
                      <div
                        key={req.id}
                        className="rounded-2xl border border-slate-200 bg-slate-50/40 p-4 space-y-3"
                      >
                        {/* Top Summary Row */}
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-black text-[#13202C]">
                                #{req.requestNumber}
                              </span>
                              <span className="rounded-lg bg-[#13202C] px-2 py-0.5 text-[11px] font-extrabold text-amber-300">
                                {tradeMeta.label}
                              </span>
                              {req.urgency === 'urgent' && (
                                <span className="rounded-lg bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-800">
                                  عاجل
                                </span>
                              )}
                              <span
                                className={`rounded-lg border px-2 py-0.5 text-[10px] font-extrabold ${statusMeta.bgClass} ${statusMeta.textClass}`}
                              >
                                {statusMeta.label}
                              </span>
                            </div>
                            <p className="mt-1.5 text-xs font-bold text-slate-700">
                              {req.problemDescription}
                            </p>
                            <ServicePaymentStatusBadge
                              serviceType="craftsman"
                              requestId={req.id}
                              requestNumber={req.requestNumber}
                              paymentMethod={req.paymentMethod}
                              amountEgp={req.customerTotalEgp}
                              customerId={req.customerId}
                              customerName={req.customerName}
                              customerPhone={req.customerPhone}
                              customerEmail={userProfile?.email || currentUser?.email || ''}
                              customerAddress={`${req.areaLabel} - ${req.detailedAddress}`}
                            />
                            <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 font-semibold">
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                                {req.areaLabel} — {req.detailedAddress}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                {req.preferredDate} ({req.preferredTimeSlot})
                              </span>
                            </div>
                          </div>

                          {/* Customer Price Display: ONLY customerTotalEgp — ZERO mention of 10% commission */}
                          {req.customerTotalEgp > 0 && (
                            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-center">
                              <div className="text-[10px] font-bold text-emerald-800">
                                التكلفة الإجمالية للخدمة
                              </div>
                              <div className="text-base font-black text-emerald-900">
                                {req.customerTotalEgp.toLocaleString('ar-EG')} ج.م
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Live 6-Stage Tracker */}
                        <SanadCraftsmanStatusIndicator request={req} viewerRole="customer" />

                        {/* Customer Attached Issue Photos */}
                        <IssuePhotosGallery photos={req.issuePhotoUrls} compact />

                        {/* Supervisor Note (if any) */}
                        {req.supervisorNote && (
                          <div className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-bold text-sky-900">
                            ملاحظة الإشراف: {req.supervisorNote}
                          </div>
                        )}

                        {/* Quote Confirmation Box (Customer ONLY sees customerTotalEgp) */}
                        {req.status === 'quoted' && req.customerTotalEgp > 0 && (
                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-300 bg-sky-50 p-3.5">
                            <div className="text-xs font-bold text-sky-950">
                              تم تحديد التكلفة الإجمالية بقيمة{' '}
                              <span className="font-black text-base text-sky-900">
                                {req.customerTotalEgp.toLocaleString('ar-EG')} ج.م
                              </span>
                              {req.assignedCraftsmanName
                                ? ` مع الصنايعي ${req.assignedCraftsmanName}.`
                                : '.'}{' '}
                              اضغط للتأكيد وتوجيه الصنايعي.
                            </div>
                            <button
                              type="button"
                              disabled={busyActionId === req.id}
                              onClick={() => handleCustomerConfirmQuote(req)}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              <span>موافقة وتأكيد الحجز</span>
                            </button>
                          </div>
                        )}

                        {/* Customer Actions Row */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {req.assignedCraftsmanPhone &&
                              ['assigned', 'on_the_way', 'working'].includes(req.status) && (
                                <>
                                  <a
                                    href={`tel:${req.assignedCraftsmanPhone}`}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#13202C] px-3 py-1.5 text-xs font-extrabold text-white hover:bg-[#1E3245]"
                                  >
                                    <Phone className="h-3.5 w-3.5" />
                                    <span>اتصال بالصنايعي</span>
                                  </a>
                                  {waDigits && (
                                    <a
                                      href={`https://wa.me/${waDigits}?text=${encodeURIComponent(
                                        `مرحباً ${req.assignedCraftsmanName}، بخصوص طلب سند صنايعي رقم ${req.requestNumber}`
                                      )}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-700"
                                    >
                                      <MessageCircle className="h-3.5 w-3.5" />
                                      <span>واتساب</span>
                                    </a>
                                  )}
                                </>
                              )}
                          </div>

                          {canCancel && (
                            <div>
                              {cancellingId === req.id ? (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <input
                                    type="text"
                                    value={cancelReason}
                                    onChange={(e) => setCancelReason(e.target.value)}
                                    placeholder="سبب الإلغاء (اختياري)"
                                    className="rounded-xl border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                                  />
                                  <button
                                    type="button"
                                    disabled={busyActionId === req.id}
                                    onClick={() => handleCustomerCancel(req)}
                                    className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-rose-700"
                                  >
                                    تأكيد الإلغاء
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCancellingId(null);
                                      setCancelReason('');
                                    }}
                                    className="rounded-xl bg-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-700"
                                  >
                                    تراجع
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setCancellingId(req.id)}
                                  className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-extrabold text-rose-700 hover:bg-rose-50"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  <span>إلغاء الطلب</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Customer Rating Box when Completed */}
                        {req.status === 'completed' && (
                          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5">
                            {req.customerRating > 0 ? (
                              <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-amber-900">
                                <span>تقييمك للخدمة:</span>
                                <span className="inline-flex items-center gap-0.5 text-amber-500">
                                  {[1, 2, 3, 4, 5].map((s) => (
                                    <Star
                                      key={s}
                                      className={`h-4 w-4 ${
                                        s <= req.customerRating ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
                                      }`}
                                    />
                                  ))}
                                </span>
                                {req.customerRatingNote && (
                                  <span className="font-semibold text-amber-800">
                                    — {req.customerRatingNote}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <div className="space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-xs font-extrabold text-amber-950">
                                    قيّم جودة العمل والالتزام بالموعد:
                                  </span>
                                  <div className="flex items-center gap-1">
                                    {[1, 2, 3, 4, 5].map((s) => {
                                      const cur = ratingDrafts[req.id] || 5;
                                      return (
                                        <button
                                          key={s}
                                          type="button"
                                          onClick={() =>
                                            setRatingDrafts((prev) => ({ ...prev, [req.id]: s }))
                                          }
                                          className="p-0.5"
                                        >
                                          <Star
                                            className={`h-5 w-5 ${
                                              s <= cur
                                                ? 'fill-amber-400 text-amber-500'
                                                : 'text-slate-300'
                                            }`}
                                          />
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  <input
                                    type="text"
                                    maxLength={300}
                                    value={ratingNotes[req.id] || ''}
                                    onChange={(e) =>
                                      setRatingNotes((prev) => ({
                                        ...prev,
                                        [req.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="اكتب رأيك في الصنايعي (اختياري)..."
                                    className="flex-1 min-w-[200px] rounded-xl border border-amber-200 bg-white px-3 py-1.5 text-xs font-semibold"
                                  />
                                  <button
                                    type="button"
                                    disabled={busyActionId === req.id}
                                    onClick={() => handleSubmitRating(req)}
                                    className="rounded-xl bg-[#C86D24] px-4 py-1.5 text-xs font-extrabold text-white hover:bg-[#B35D19]"
                                  >
                                    إرسال التقييم
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 2: CRAFTSMAN PROVIDER PORTAL & LIVE JOBS COCKPIT             */}
      {/* ================================================================ */}
      {activeTab === 'provider' && (
        <div className="mt-6 space-y-6">
          {!currentUser ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xs">
              <UserPlus className="mx-auto h-10 w-10 text-[#C86D24]" />
              <h2 className="mt-3 text-lg font-black text-[#13202C]">
                انضم لفريق صنايعية سند المعتمدين
              </h2>
              <p className="mt-1 text-xs text-slate-600 max-w-md mx-auto">
                سجّل الدخول بحسابك لتقديم طلب الانضمام واستقبال طلبات الصيانة اليومية في تخصصك ومنطقتك.
              </p>
              <button
                type="button"
                onClick={onRequestSignIn}
                className="mt-4 rounded-2xl bg-[#13202C] px-6 py-3 text-xs font-extrabold text-white hover:bg-[#1E3245]"
              >
                تسجيل الدخول الآن
              </button>
            </div>
          ) : !providerLoaded ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-xs font-bold text-slate-500">
              جاري تحميل بيانات حساب الصنايعي...
            </div>
          ) : !myProvider || myProvider.status === 'rejected' ? (
            /* Registration / Resubmission Form */
            <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs max-w-3xl mx-auto">
              {myProvider?.status === 'rejected' && (
                <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900">
                  <div className="font-black">تم رفض الطلب السابق — يمكنك التعديل وإعادة التقديم</div>
                  {myProvider.rejectionReason && (
                    <p className="mt-1 font-semibold">السبب: {myProvider.rejectionReason}</p>
                  )}
                </div>
              )}

              <h2 className="text-lg font-black text-[#13202C]">
                {myProvider?.status === 'rejected'
                  ? 'تعديل وإعادة تقديم طلب الانضمام كصنايعي'
                  : 'التسجيل كصنايعي / فني صيانة في سند'}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                تحصل على 100% من أجرك المتفق عليه بدون أي خصم، وبعد اعتماد المشرفين ستتمكن من تفعيل حالتك
                واستقبال الطلبات مباشرة.
              </p>

              <form onSubmit={handleSubmitProviderApplication} className="mt-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                      الاسم الكامل / اسم الشهرة *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="مثال: الأسطى محمود أحمد"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold focus:border-[#C86D24] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                      رقم الموبايل (واتساب ومكالمات) *
                    </label>
                    <input
                      type="tel"
                      required
                      maxLength={25}
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="01xxxxxxxxx"
                      dir="ltr"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-right focus:border-[#C86D24] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                      التخصص الأساسي *
                    </label>
                    <select
                      value={regTrade}
                      onChange={(e) => setRegTrade(e.target.value as CraftsmanTrade)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold focus:border-[#C86D24] focus:bg-white focus:outline-none"
                    >
                      {TRADE_KEYS.map((tk) => (
                        <option key={tk} value={tk}>
                          {CRAFTSMAN_TRADE_META[tk].label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                      منطقة العمل والتغطية *
                    </label>
                    <select
                      value={regArea}
                      onChange={(e) => setRegArea(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold focus:border-[#C86D24] focus:bg-white focus:outline-none"
                    >
                      {CRAFTSMAN_AREAS.map((area) => (
                        <option key={area} value={area}>
                          {area}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                      سنوات الخبرة
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={regYears}
                      onChange={(e) => setRegYears(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold focus:border-[#C86D24] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                    الأعمال والمهارات التي تتقنها *
                  </label>
                  <textarea
                    rows={3}
                    required
                    maxLength={300}
                    value={regSkills}
                    onChange={(e) => setRegSkills(e.target.value)}
                    placeholder="مثال: صيانة وغسيل وشحن جميع أنواع التكييفات، تركيب تكييفات جديدة، صيانة ثلاجات..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold focus:border-[#C86D24] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#13202C] mb-1.5">
                    ملاحظات إضافية للإشراف (اختياري)
                  </label>
                  <input
                    type="text"
                    maxLength={400}
                    value={regNotes}
                    onChange={(e) => setRegNotes(e.target.value)}
                    placeholder="مواعيد عملك أو المعدات المتوفرة لديك..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold focus:border-[#C86D24] focus:bg-white focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingProvider}
                  className="w-full rounded-2xl bg-emerald-600 py-3.5 text-sm font-extrabold text-white shadow-md transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  {submittingProvider
                    ? 'جاري إرسال الطلب...'
                    : myProvider?.status === 'rejected'
                      ? 'إعادة إرسال طلب الانضمام للمراجعة'
                      : 'إرسال طلب الانضمام كصنايعي'}
                </button>
              </form>
            </div>
          ) : myProvider.status === 'pending' ? (
            <div className="rounded-3xl border border-amber-200 bg-amber-50 p-6 text-center max-w-xl mx-auto">
              <Clock className="mx-auto h-10 w-10 text-amber-600" />
              <h2 className="mt-3 text-lg font-black text-amber-950">
                طلبك قيد مراجعة المشرفين حالياً
              </h2>
              <p className="mt-1.5 text-xs font-semibold text-amber-900">
                الاسم: {myProvider.craftsmanName} • التخصص:{' '}
                {CRAFTSMAN_TRADE_META[myProvider.primaryTrade]?.label} • المنطقة:{' '}
                {myProvider.coverageArea}
              </p>
              <p className="mt-2 text-xs text-amber-800">
                بمجرد اعتماد حسابك ستظهر لك لوحة التحكم وزر تفعيل التوفر واستقبال طلبات الصيانة فوراً.
              </p>
            </div>
          ) : myProvider.status === 'suspended' || !myProvider.active ? (
            <div className="rounded-3xl border border-slate-300 bg-slate-100 p-6 text-center max-w-xl mx-auto">
              <AlertCircle className="mx-auto h-10 w-10 text-slate-600" />
              <h2 className="mt-3 text-lg font-black text-slate-900">
                حساب الصنايعي موقوف مؤقتاً
              </h2>
              <p className="mt-1.5 text-xs font-semibold text-slate-600">
                يرجى التواصل مع مشرفي سند لإعادة التفعيل.
              </p>
            </div>
          ) : (
            /* Approved Active Craftsman Cockpit */
            <div className="space-y-6">
              {/* Availability & Stats Banner */}
              <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-black text-[#13202C]">
                      أهلاً يا {myProvider.craftsmanName}
                    </h2>
                    <span
                      className={`rounded-lg border px-2 py-0.5 text-[10px] font-extrabold ${
                        CRAFTSMAN_PROVIDER_STATUS_META[myProvider.status].bgClass
                      } ${CRAFTSMAN_PROVIDER_STATUS_META[myProvider.status].textClass}`}
                    >
                      {CRAFTSMAN_PROVIDER_STATUS_META[myProvider.status].label}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-600">
                    {CRAFTSMAN_TRADE_META[myProvider.primaryTrade]?.label} • {myProvider.coverageArea} •
                    المهام المكتملة: <strong>{myProvider.jobsCount || 0}</strong>
                  </p>
                </div>

                <button
                  type="button"
                  disabled={togglingAvailability}
                  onClick={handleToggleAvailability}
                  className={`inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-3 text-xs sm:text-sm font-extrabold shadow-md transition ${
                    myProvider.isAvailable
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'bg-slate-800 text-white hover:bg-slate-900'
                  } disabled:opacity-60`}
                >
                  {togglingAvailability ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <Power className="h-4 w-4" />
                  )}
                  <span>
                    {myProvider.isAvailable
                      ? 'متاح الآن (اضغط لتحويلك لمشغول)'
                      : 'غير متاح (اضغط لتفعيل الوردية)'}
                  </span>
                </button>
              </div>

              {/* Assigned Jobs List */}
              <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
                <h3 className="text-base font-black text-[#13202C]">
                  الطلبات المكلّف بها ({assignedJobs.length})
                </h3>
                {assignedJobs.length === 0 ? (
                  <div className="py-10 text-center text-xs font-bold text-slate-500">
                    لا توجد طلبات صيانة موجهة لك حالياً. تأكد من تفعيل حالة «متاح الآن».
                  </div>
                ) : (
                  <div className="mt-4 space-y-4">
                    {assignedJobs.map((job) => {
                      const waCustomer = formatEgyptWhatsApp(job.customerPhone);
                      return (
                        <div
                          key={job.id}
                          className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-black text-[#13202C]">
                                  #{job.requestNumber}
                                </span>
                                <span className="rounded-lg bg-[#13202C] px-2 py-0.5 text-[10px] font-extrabold text-amber-300">
                                  {CRAFTSMAN_TRADE_META[job.trade]?.label}
                                </span>
                                {job.urgency === 'urgent' && (
                                  <span className="rounded-lg bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-800">
                                    عاجل
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 text-xs font-extrabold text-slate-800">
                                العميل: {job.customerName}
                              </div>
                              <p className="mt-1 text-xs font-semibold text-slate-700">
                                العطل: {job.problemDescription}
                              </p>
                              <div className="mt-1 flex flex-wrap gap-3 text-[11px] font-semibold text-slate-500">
                                <span>
                                  <MapPin className="inline h-3.5 w-3.5 ml-0.5" />
                                  {job.areaLabel} — {job.detailedAddress}
                                </span>
                                <span>
                                  <Calendar className="inline h-3.5 w-3.5 ml-0.5" />
                                  {job.preferredDate} ({job.preferredTimeSlot})
                                </span>
                              </div>
                            </div>

                            {/* Craftsman ONLY sees their 100% net payout */}
                            {job.craftsmanNetPriceEgp > 0 && (
                              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-center">
                                <div className="text-[10px] font-bold text-emerald-800">
                                  صافي مستحقك (100%)
                                </div>
                                <div className="text-base font-black text-emerald-900">
                                  {job.craftsmanNetPriceEgp.toLocaleString('ar-EG')} ج.م
                                </div>
                              </div>
                            )}
                          </div>

                          <div>
                            <ProviderCollectionBadge
                              paymentMethod={job.paymentMethod}
                              amountEgp={job.customerTotalEgp}
                              serviceType="craftsman"
                              requestId={job.id}
                            />
                          </div>

                          <SanadCraftsmanStatusIndicator request={job} viewerRole="craftsman" />

                          {/* Customer Attached Issue Photos for Craftsman Inspection */}
                          <IssuePhotosGallery
                            photos={job.issuePhotoUrls}
                            title="صور العطل المرفقة من العميل"
                          />

                          {/* One-Tap Stage Progression + Contact */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <div className="flex flex-wrap gap-2">
                              {job.customerPhone && (
                                <a
                                  href={`tel:${job.customerPhone}`}
                                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#13202C] px-3 py-2 text-xs font-extrabold text-white hover:bg-[#1E3245]"
                                >
                                  <Phone className="h-3.5 w-3.5" />
                                  <span dir="ltr">{job.customerPhone}</span>
                                </a>
                              )}
                              {waCustomer && (
                                <a
                                  href={`https://wa.me/${waCustomer}?text=${encodeURIComponent(
                                    `مرحباً ${job.customerName}، معك ${myProvider.craftsmanName} من خدمة سند صنايعي بخصوص الطلب رقم ${job.requestNumber}`
                                  )}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-extrabold text-white hover:bg-emerald-700"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" />
                                  <span>واتساب العميل</span>
                                </a>
                              )}
                            </div>

                            <div className="flex flex-wrap gap-2">
                              {job.status === 'assigned' && (
                                <button
                                  type="button"
                                  disabled={busyActionId === job.id}
                                  onClick={() => handleAdvanceJobStage(job, 'on_the_way')}
                                  className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-orange-700 disabled:opacity-60"
                                >
                                  <Navigation className="h-3.5 w-3.5" />
                                  <span>تحركت وفي الطريق للعميل</span>
                                </button>
                              )}
                              {job.status === 'on_the_way' && (
                                <button
                                  type="button"
                                  disabled={busyActionId === job.id}
                                  onClick={() => handleAdvanceJobStage(job, 'working')}
                                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-teal-700 disabled:opacity-60"
                                >
                                  <Hammer className="h-3.5 w-3.5" />
                                  <span>وصلت وبدأت الشغل</span>
                                </button>
                              )}
                              {job.status === 'working' && (
                                <button
                                  type="button"
                                  disabled={busyActionId === job.id}
                                  onClick={() => handleAdvanceJobStage(job, 'completed')}
                                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  <span>تم إنهاء العمل بنجاح</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

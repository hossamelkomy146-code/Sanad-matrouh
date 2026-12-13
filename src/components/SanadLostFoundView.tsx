import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  CreditCard,
  Glasses,
  KeyRound,
  Loader2,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  PlusCircle,
  Search,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  LOST_FOUND_CATEGORY_META,
  LOST_FOUND_CLAIM_STATUS_META,
  LOST_FOUND_REPORT_STATUS_META,
  LostFoundCategory,
  LostFoundClaim,
  LostFoundClaimStatus,
  LostFoundReport,
  LostFoundReportStatus,
  LostFoundReportType,
  UserProfile,
} from '../types';
import {
  containsSensitiveIdNumber,
  LOST_FOUND_SAFETY_GUIDELINES,
  LOST_FOUND_VISUALS,
  MATROUH_LOST_FOUND_AREAS,
} from '../data/lostFoundData';
import { compressImageFileToDataUrl } from '../utils/imageUpload';
import { useLanguage } from '../i18n/LanguageContext';

export type SanadLostFoundTab = 'board' | 'report' | 'my_activity' | 'supervisor';

interface SanadLostFoundViewProps {
  userUid: string | null;
  isVerifiedUser: boolean;
  isSupervisor: boolean;
  userDisplayName: string | null;
  userProfile: UserProfile | null;
  initialTab?: SanadLostFoundTab;
  onRequestAuth: () => void;
  onBackToStore: () => void;
}

const CATEGORIES_ORDER: LostFoundCategory[] = [
  'id_cards',
  'wallet',
  'keys',
  'phone',
  'bag',
  'jewelry',
  'other',
];

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function generateReportNumber(): string {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rnd = Math.floor(1000 + Math.random() * 9000);
  return `LF-${y}${m}${d}-${rnd}`;
}

function generateClaimNumber(): string {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rnd = Math.floor(1000 + Math.random() * 9000);
  return `LFC-${y}${m}${d}-${rnd}`;
}

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    const fn = (ts as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn();
  }
  return 0;
}

function sanitizeDisplayFirstName(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed) return 'عضو من مطروح';
  const parts = trimmed.split(' ');
  const label = parts.slice(0, 2).join(' ').slice(0, 60);
  return label.length >= 2 ? label : 'عضو من مطروح';
}

function formatEgyptWhatsApp(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (digits.startsWith('20')) return digits;
  if (digits.startsWith('0')) return `2${digits}`;
  return digits;
}

function renderCategoryIcon(cat: LostFoundCategory, className = 'w-5 h-5') {
  switch (cat) {
    case 'id_cards':
      return <CreditCard className={className} />;
    case 'wallet':
      return <Wallet className={className} />;
    case 'keys':
      return <KeyRound className={className} />;
    case 'phone':
      return <Smartphone className={className} />;
    case 'bag':
      return <Briefcase className={className} />;
    case 'jewelry':
      return <Glasses className={className} />;
    default:
      return <Package className={className} />;
  }
}

export function SanadLostFoundView({
  userUid,
  isVerifiedUser,
  isSupervisor,
  userDisplayName,
  userProfile,
  initialTab = 'board',
  onRequestAuth,
  onBackToStore,
}: SanadLostFoundViewProps) {
  const { isEn } = useLanguage();
  const [activeTab, setActiveTab] = useState<SanadLostFoundTab>(initialTab);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Data feeds
  const [publicReports, setPublicReports] = useState<LostFoundReport[]>([]);
  const [myReports, setMyReports] = useState<LostFoundReport[]>([]);
  const [allReportsForSupervisor, setAllReportsForSupervisor] = useState<LostFoundReport[]>([]);
  const [incomingClaims, setIncomingClaims] = useState<LostFoundClaim[]>([]);
  const [outgoingClaims, setOutgoingClaims] = useState<LostFoundClaim[]>([]);
  const [supervisorClaims, setSupervisorClaims] = useState<LostFoundClaim[]>([]);
  const [loadingReports, setLoadingReports] = useState(true);

  // Board filters
  const [filterType, setFilterType] = useState<'all' | 'lost' | 'found' | 'returned'>('all');
  const [filterCategory, setFilterCategory] = useState<LostFoundCategory | 'all'>('all');
  const [filterArea, setFilterArea] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Report creation form
  const [formType, setFormType] = useState<LostFoundReportType>('found');
  const [formCategory, setFormCategory] = useState<LostFoundCategory>('id_cards');
  const [formTitle, setFormTitle] = useState('');
  const [formArea, setFormArea] = useState<string>(MATROUH_LOST_FOUND_AREAS[0]);
  const [formLandmark, setFormLandmark] = useState('');
  const [formIncidentDate, setFormIncidentDate] = useState<string>(getTodayIsoDate());
  const [formDescription, setFormDescription] = useState('');
  const [formVerificationQuestion, setFormVerificationQuestion] = useState('');
  const [formPhotoUrl, setFormPhotoUrl] = useState('');
  const [formPreferSanadHandover, setFormPreferSanadHandover] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submittingReport, setSubmittingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportSuccess, setReportSuccess] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Claim / Handover modal
  const [selectedReportForClaim, setSelectedReportForClaim] = useState<LostFoundReport | null>(
    null
  );
  const [claimantName, setClaimantName] = useState('');
  const [claimantPhone, setClaimantPhone] = useState('');
  const [verificationAnswer, setVerificationAnswer] = useState('');
  const [preferredHandoverNote, setPreferredHandoverNote] = useState('');
  const [viaSanadSupervisor, setViaSanadSupervisor] = useState(false);
  const [submittingClaim, setSubmittingClaim] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [claimSuccessBanner, setClaimSuccessBanner] = useState<string | null>(null);

  // Activity & Supervisor state
  const [busyDocId, setBusyDocId] = useState<string | null>(null);
  const [responseNoteDrafts, setResponseNoteDrafts] = useState<Record<string, string>>({});
  const [supervisorNoteDrafts, setSupervisorNoteDrafts] = useState<Record<string, string>>({});
  const [authorPrivateContacts, setAuthorPrivateContacts] = useState<
    Record<string, { fullName?: string; phone?: string; loading?: boolean }>
  >({});

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Pre-fill claimant details when opening modal
  useEffect(() => {
    if (!selectedReportForClaim) return;
    setClaimantName(userProfile?.fullName || userDisplayName || '');
    setClaimantPhone(userProfile?.phone || '');
    setVerificationAnswer('');
    setPreferredHandoverNote('');
    setViaSanadSupervisor(Boolean(selectedReportForClaim.preferSanadHandover));
    setClaimError(null);
  }, [selectedReportForClaim, userProfile, userDisplayName]);

  // 1. Live public reports ('active' & 'returned')
  useEffect(() => {
    setLoadingReports(true);
    const q = query(
      collection(db, 'lostFoundReports'),
      where('status', 'in', ['active', 'returned']),
      limit(120)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<LostFoundReport, 'id'>) }))
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setPublicReports(list);
        setLoadingReports(false);
      },
      (err) => {
        setLoadingReports(false);
        handleFirestoreError(err, OperationType.LIST, 'lostFoundReports');
      }
    );
    return () => unsub();
  }, []);

  // 2. Signed-in user's own reports & incoming/outgoing handover claims
  useEffect(() => {
    if (!userUid || !isVerifiedUser) {
      setMyReports([]);
      setIncomingClaims([]);
      setOutgoingClaims([]);
      return;
    }

    const qMyReports = query(
      collection(db, 'lostFoundReports'),
      where('authorId', '==', userUid),
      limit(60)
    );
    const unsubReports = onSnapshot(
      qMyReports,
      (snap) => {
        setMyReports(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<LostFoundReport, 'id'>) }))
            .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'lostFoundReports/mine')
    );

    const qIncoming = query(
      collection(db, 'lostFoundClaims'),
      where('reportAuthorId', '==', userUid),
      limit(80)
    );
    const unsubIncoming = onSnapshot(
      qIncoming,
      (snap) => {
        setIncomingClaims(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<LostFoundClaim, 'id'>) }))
            .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'lostFoundClaims/incoming')
    );

    const qOutgoing = query(
      collection(db, 'lostFoundClaims'),
      where('claimantId', '==', userUid),
      limit(80)
    );
    const unsubOutgoing = onSnapshot(
      qOutgoing,
      (snap) => {
        setOutgoingClaims(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<LostFoundClaim, 'id'>) }))
            .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'lostFoundClaims/outgoing')
    );

    return () => {
      unsubReports();
      unsubIncoming();
      unsubOutgoing();
    };
  }, [userUid, isVerifiedUser]);

  // 3. Supervisor full feed & handover support queue
  useEffect(() => {
    if (!isSupervisor || !userUid) {
      setAllReportsForSupervisor([]);
      setSupervisorClaims([]);
      return;
    }

    const unsubAllReports = onSnapshot(
      query(collection(db, 'lostFoundReports'), limit(150)),
      (snap) => {
        setAllReportsForSupervisor(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<LostFoundReport, 'id'>) }))
            .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'lostFoundReports/supervisor')
    );

    const unsubAllClaims = onSnapshot(
      query(collection(db, 'lostFoundClaims'), limit(150)),
      (snap) => {
        setSupervisorClaims(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<LostFoundClaim, 'id'>) }))
            .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'lostFoundClaims/supervisor')
    );

    return () => {
      unsubAllReports();
      unsubAllClaims();
    };
  }, [isSupervisor, userUid]);

  // Live metrics
  const metrics = useMemo(() => {
    const activeLost = publicReports.filter((r) => r.status === 'active' && r.type === 'lost').length;
    const activeFound = publicReports.filter(
      (r) => r.status === 'active' && r.type === 'found'
    ).length;
    const returned = publicReports.filter((r) => r.status === 'returned').length;
    return { activeLost, activeFound, returned };
  }, [publicReports]);

  const pendingIncomingCount = useMemo(
    () => incomingClaims.filter((c) => c.status === 'pending').length,
    [incomingClaims]
  );

  const pendingSanadAssistCount = useMemo(
    () => supervisorClaims.filter((c) => c.viaSanadSupervisor && c.status === 'pending').length,
    [supervisorClaims]
  );

  // Filtered board items
  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publicReports.filter((item) => {
      if (filterType === 'lost' && !(item.status === 'active' && item.type === 'lost')) {
        return false;
      }
      if (filterType === 'found' && !(item.status === 'active' && item.type === 'found')) {
        return false;
      }
      if (filterType === 'returned' && item.status !== 'returned') {
        return false;
      }
      if (filterCategory !== 'all' && item.category !== filterCategory) {
        return false;
      }
      if (filterArea !== 'all' && item.areaName !== filterArea) {
        return false;
      }
      if (q) {
        const haystack =
          `${item.title} ${item.description} ${item.areaName} ${item.exactLandmark} ${item.reportNumber} ${LOST_FOUND_CATEGORY_META[item.category]?.ar ?? ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [publicReports, filterType, filterCategory, filterArea, searchQuery]);

  const liveSensitiveIdWarning = useMemo(
    () =>
      containsSensitiveIdNumber(formTitle) ||
      containsSensitiveIdNumber(formDescription) ||
      containsSensitiveIdNumber(formLandmark) ||
      containsSensitiveIdNumber(formVerificationQuestion),
    [formTitle, formDescription, formLandmark, formVerificationQuestion]
  );

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setReportError(null);
    setUploadingPhoto(true);
    try {
      const compressed = await compressImageFileToDataUrl(file, 88000);
      setFormPhotoUrl(compressed.dataUrl);
    } catch (err) {
      setReportError(
        err instanceof Error ? err.message : 'تعذر ضغط الصورة، يرجى اختيار صورة أخرى أصغر.'
      );
    } finally {
      setUploadingPhoto(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  }

  async function handleSubmitReport(e: React.FormEvent) {
    e.preventDefault();
    setReportError(null);
    setReportSuccess(null);

    if (!userUid || !isVerifiedUser) {
      onRequestAuth();
      return;
    }

    const title = formTitle.trim();
    const areaName = formArea.trim();
    const exactLandmark = formLandmark.trim();
    const description = formDescription.trim();
    const verificationQuestion = formVerificationQuestion.trim();

    if (title.length < 3 || title.length > 120) {
      setReportError('يرجى كتابة عنوان واضح للبلاغ (من 3 إلى 120 حرفاً).');
      return;
    }
    if (description.length < 10 || description.length > 800) {
      setReportError('يرجى كتابة وصف واضح يساعد في التعرّف على الحاجة (10 أحرف على الأقل).');
      return;
    }
    if (liveSensitiveIdWarning) {
      setReportError(
        'حفاظاً على خصوصية المواطنين، يُمنع كتابة الرقم القومي الكامل (14 رقماً) أو أرقام البطاقات البنكية. يرجى مسح الرقم والاكتفاء بالاسم الأول أو وصف عام.'
      );
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(formIncidentDate)) {
      setReportError('يرجى اختيار تاريخ صحيح للفقد أو العثور.');
      return;
    }

    setSubmittingReport(true);
    try {
      const reportNumber = generateReportNumber();
      const authorDisplayName = sanitizeDisplayFirstName(
        userProfile?.fullName || userDisplayName || 'عضو من مطروح'
      );

      await addDoc(collection(db, 'lostFoundReports'), {
        reportNumber,
        type: formType,
        category: formCategory,
        title: title.slice(0, 120),
        areaName: areaName.slice(0, 80),
        exactLandmark: exactLandmark.slice(0, 180),
        incidentDate: formIncidentDate,
        description: description.slice(0, 800),
        verificationQuestion: verificationQuestion.slice(0, 200),
        photoUrl: formPhotoUrl.slice(0, 100000),
        preferSanadHandover: formPreferSanadHandover,
        authorId: userUid,
        authorDisplayName,
        status: 'active' as LostFoundReportStatus,
        returnedNote: '',
        supervisorNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setReportSuccess(
        `تم نشر بلاغك المجاني بنجاح برقم #${reportNumber} على لوحة مفقودات ومعثورات مطروح. سيصلك إشعار فوري عند تواصل أي شخص بخصوصه.`
      );
      setFormTitle('');
      setFormLandmark('');
      setFormDescription('');
      setFormVerificationQuestion('');
      setFormPhotoUrl('');
      setFormPreferSanadHandover(false);
      setActiveTab('board');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'lostFoundReports');
      setReportError('تعذر نشر البلاغ حالياً. يرجى التأكد من اكتمال البيانات والمحاولة مجدداً.');
    } finally {
      setSubmittingReport(false);
    }
  }

  async function handleSubmitClaim(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedReportForClaim) return;
    setClaimError(null);

    if (!userUid || !isVerifiedUser) {
      onRequestAuth();
      return;
    }
    if (selectedReportForClaim.authorId === userUid) {
      setClaimError('لا يمكنك إرسال طلب استلام على بلاغك الشخصي.');
      return;
    }

    const name = claimantName.trim();
    const phone = claimantPhone.trim();
    const answer = verificationAnswer.trim();
    const handoverNote = preferredHandoverNote.trim();

    if (name.length < 2 || name.length > 100) {
      setClaimError('يرجى كتابة اسمك الكامل بشكل واضح.');
      return;
    }
    if (phone.replace(/[^\d]/g, '').length < 7 || phone.length > 25) {
      setClaimError('يرجى كتابة رقم هاتف أو واتساب صحيح للتواصل.');
      return;
    }
    if (answer.length < 5 || answer.length > 500) {
      setClaimError(
        selectedReportForClaim.type === 'found'
          ? 'يرجى كتابة العلامة المميزة أو إجابة سؤال التحقق للتأكد من ملكيتك للحاجة.'
          : 'يرجى كتابة تفاصيل مكان أو حالة الحاجة التي عثرت عليها لمساعدة صاحبها.'
      );
      return;
    }

    setSubmittingClaim(true);
    try {
      const claimNumber = generateClaimNumber();
      await addDoc(collection(db, 'lostFoundClaims'), {
        claimNumber,
        reportId: selectedReportForClaim.id,
        reportNumber: selectedReportForClaim.reportNumber,
        reportTitle: selectedReportForClaim.title.slice(0, 120),
        reportType: selectedReportForClaim.type,
        reportAuthorId: selectedReportForClaim.authorId,
        claimantId: userUid,
        claimantName: name.slice(0, 100),
        claimantPhone: phone.slice(0, 25),
        verificationAnswer: answer.slice(0, 500),
        preferredHandoverNote: handoverNote.slice(0, 240),
        viaSanadSupervisor,
        status: 'pending' as LostFoundClaimStatus,
        authorResponseNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setSelectedReportForClaim(null);
      setClaimSuccessBanner(
        `تم إرسال طلب التواصل والتسليم بنجاح (#${claimNumber}) — سيصل إشعار فوري لصاحب البلاغ${
          viaSanadSupervisor ? ' ولإشراف متجر سند' : ''
        } لمراجعة التفاصيل والتواصل معك.`
      );
      setActiveTab('my_activity');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'lostFoundClaims');
      setClaimError('تعذر إرسال الطلب حالياً. يرجى المحاولة مرة أخرى.');
    } finally {
      setSubmittingClaim(false);
    }
  }

  async function handleUpdateReportStatus(
    report: LostFoundReport,
    nextStatus: LostFoundReportStatus,
    note?: string
  ) {
    setBusyDocId(report.id);
    try {
      const updates: Record<string, unknown> = {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      };
      if (nextStatus === 'returned') {
        updates.returnedNote = (
          note ??
          report.returnedNote ??
          'تم تسليم الأمانة بحمد الله لصاحبها الأصلي'
        ).slice(0, 240);
      }
      if (isSupervisor && supervisorNoteDrafts[report.id] !== undefined) {
        updates.supervisorNote = supervisorNoteDrafts[report.id].trim().slice(0, 300);
      }
      await updateDoc(doc(db, 'lostFoundReports', report.id), updates);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `lostFoundReports/${report.id}`);
    } finally {
      setBusyDocId(null);
    }
  }

  async function handleDeleteReport(reportId: string) {
    setBusyDocId(reportId);
    try {
      await deleteDoc(doc(db, 'lostFoundReports', reportId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `lostFoundReports/${reportId}`);
    } finally {
      setBusyDocId(null);
    }
  }

  async function handleUpdateClaimStatus(
    claim: LostFoundClaim,
    nextStatus: LostFoundClaimStatus,
    markReportReturned = false
  ) {
    setBusyDocId(claim.id);
    try {
      const responseNote = (responseNoteDrafts[claim.id] ?? claim.authorResponseNote ?? '')
        .trim()
        .slice(0, 300);
      if (markReportReturned) {
        const batch = writeBatch(db);
        batch.update(doc(db, 'lostFoundClaims', claim.id), {
          status: 'handed_over',
          authorResponseNote:
            responseNote || 'تم التأكد من الهوية وتسليم الأمانة بنجاح بحمد الله.',
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'lostFoundReports', claim.reportId), {
          status: 'returned',
          returnedNote: 'تم التسليم بحمد الله لصاحبها الأصلي عبر سند مفقودات مطروح.',
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      } else {
        await updateDoc(doc(db, 'lostFoundClaims', claim.id), {
          status: nextStatus,
          authorResponseNote: responseNote,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `lostFoundClaims/${claim.id}`);
    } finally {
      setBusyDocId(null);
    }
  }

  async function handleWithdrawClaim(claimId: string) {
    setBusyDocId(claimId);
    try {
      await updateDoc(doc(db, 'lostFoundClaims', claimId), {
        status: 'declined',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `lostFoundClaims/${claimId}`);
    } finally {
      setBusyDocId(null);
    }
  }

  async function handleRevealAuthorContactForSupervisor(authorId: string) {
    if (!isSupervisor) return;
    setAuthorPrivateContacts((prev) => ({
      ...prev,
      [authorId]: { ...prev[authorId], loading: true },
    }));
    try {
      const snap = await getDoc(doc(db, 'users', authorId));
      const data = snap.exists() ? (snap.data() as Partial<UserProfile>) : null;
      setAuthorPrivateContacts((prev) => ({
        ...prev,
        [authorId]: {
          fullName: data?.fullName || 'غير مسجل',
          phone: data?.phone || 'غير مسجل',
          loading: false,
        },
      }));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${authorId}`);
      setAuthorPrivateContacts((prev) => ({
        ...prev,
        [authorId]: { fullName: 'تعذر الجلب', phone: '—', loading: false },
      }));
    }
  }

  return (
    <div className="space-y-8" dir={isEn ? 'ltr' : 'rtl'}>
      {/* Top Back Navigation */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[#13202C] transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowRight className={`w-4 h-4 ${isEn ? 'rotate-180' : ''}`} />
          <span>{isEn ? 'Back to SANAD Store' : 'العودة إلى متجر سند'}</span>
        </button>
        <div className="text-xs font-medium text-slate-500 whitespace-nowrap">
          {isEn ? 'Matrouh Community Noticeboard · 100% Free' : 'مبادرة مجتمعية لأهالي مطروح · مجانية ١٠٠٪'}
        </div>
      </div>

      {/* Editorial Split Hero (2-column items-stretch, 1 focal anchor CTA) */}
      <section className="rounded-2xl overflow-hidden bg-white border border-slate-200 grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="text-xs font-semibold text-[#0F766E] tracking-wide">
              {isEn
                ? 'SANAD MATROUH COMMUNITY SERVICE · ZERO FEES'
                : 'خدمة مجتمعية مجانية لأهالي وزوار مرسى مطروح'}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#13202C] leading-tight text-balance max-w-2xl">
              {isEn
                ? 'Sanad Lost & Found Matrouh'
                : 'سند مفقودات ومعثورات مطروح — نردّ الأمانات لأصحابها'}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
              {isEn
                ? 'A fast, free community board to report lost or found IDs, wallets, keys, phones, and bags across Marsa Matrouh — keeping phone numbers private until verified.'
                : 'قسم سريع ومجاني تماماً للإعلان عن البطاقات الشخصية والمحافظ والمفاتيح والموبايلات المفقودة أو المعثور عليها في شوارع ومناطق مطروح، بخصوصية تامة ودون كشف أرقام الهواتف للعامة.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                if (!userUid || !isVerifiedUser) {
                  onRequestAuth();
                  return;
                }
                setReportSuccess(null);
                setReportError(null);
                setActiveTab('report');
              }}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D625B] text-white text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <PlusCircle className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Post Lost or Found Item Free' : 'أضف بلاغ مفقود أو معثور مجاناً'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('board')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#13202C] text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Search className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Browse Active Notices' : 'تصفّح البلاغات الآن'}</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[240px] lg:min-h-full bg-slate-100">
          {!failedImages.hero ? (
            <img
              src={LOST_FOUND_VISUALS.hero}
              alt="سند مفقودات ومعثورات مطروح — محفظة ومفاتيح وبطاقة على كورنيش مطروح"
              referrerPolicy="no-referrer"
              onError={() => setFailedImages((prev) => ({ ...prev, hero: true }))}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-teal-900 to-slate-900 text-white p-6 text-center gap-2">
              <KeyRound className="w-10 h-10 text-teal-300" />
              <span className="font-display font-bold text-base">سند مفقودات ومعثورات مطروح</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent flex items-end p-5">
            <div className="text-white space-y-0.5">
              <div className="text-xs font-medium text-teal-200">
                {isEn ? 'Verified Handover · Zero Commission' : 'أمانة وتكافل · بدون أي رسوم أو عمولات'}
              </div>
              <div className="text-sm font-bold">
                {isEn
                  ? 'Cards, Wallets, Keys & Personal Belongings Across Matrouh'
                  : 'بطاقات · محافظ · مفاتيح · موبايلات في جميع أحياء مطروح'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column Live Community Metrics Strip */}
      <section className="rounded-2xl bg-white border border-slate-200 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-200">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">
            {isEn ? 'Active Lost Notices' : 'مفقودات يبحث عنها أصحابها'}
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold text-[#13202C] tabular-nums">
            {metrics.activeLost}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">
            {isEn ? 'Found Items Awaiting Owners' : 'معثورات بانتظار أصحابها'}
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold text-[#0F766E] tabular-nums">
            {metrics.activeFound}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">
            {isEn ? 'Reunited Successfully' : 'أمانات عادت لأصحابها بحمد الله'}
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold text-emerald-700 tabular-nums">
            {metrics.returned}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">
            {isEn ? 'Community Service Fee' : 'رسوم الإعلان والتسليم'}
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold text-[#13202C] tabular-nums">
            {isEn ? '0 EGP · Free' : '0 ج.م · مجاناً'}
          </div>
        </div>
      </section>

      {/* Segmented View Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 rounded-xl w-full sm:w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('board')}
          className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'board'
              ? 'bg-white text-[#13202C] shadow-xs'
              : 'text-slate-600 hover:text-[#13202C]'
          }`}
        >
          {isEn ? 'Noticeboard' : 'لوحة البلاغات'}
        </button>
        <button
          type="button"
          onClick={() => {
            if (!userUid || !isVerifiedUser) {
              onRequestAuth();
              return;
            }
            setActiveTab('report');
          }}
          className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'report'
              ? 'bg-white text-[#0F766E] shadow-xs'
              : 'text-slate-600 hover:text-[#13202C]'
          }`}
        >
          {isEn ? 'Post Free Report' : 'أضف بلاغاً مجانياً'}
        </button>
        <button
          type="button"
          onClick={() => {
            if (!userUid || !isVerifiedUser) {
              onRequestAuth();
              return;
            }
            setActiveTab('my_activity');
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'my_activity'
              ? 'bg-white text-[#13202C] shadow-xs'
              : 'text-slate-600 hover:text-[#13202C]'
          }`}
        >
          <span>{isEn ? 'My Reports & Handovers' : 'بلاغاتي وتواصل التسليم'}</span>
          {pendingIncomingCount > 0 && (
            <span className="tabular-nums text-[11px] font-extrabold text-rose-600">
              ({pendingIncomingCount})
            </span>
          )}
        </button>
        {isSupervisor && (
          <button
            type="button"
            onClick={() => setActiveTab('supervisor')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'supervisor'
                ? 'bg-[#13202C] text-white shadow-xs'
                : 'text-slate-600 hover:text-[#13202C]'
            }`}
          >
            <span>{isEn ? 'Supervisor Desk' : 'إشراف سند'}</span>
            {pendingSanadAssistCount > 0 && (
              <span className="tabular-nums text-[11px] font-extrabold text-amber-400">
                ({pendingSanadAssistCount})
              </span>
            )}
          </button>
        )}
      </div>

      {/* Global Success Notices */}
      {reportSuccess && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-emerald-900">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <span>{reportSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setReportSuccess(null)}
            aria-label="إغلاق"
            className="text-emerald-700 hover:text-emerald-900 p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {claimSuccessBanner && (
        <div className="rounded-xl bg-teal-50 border border-teal-200 p-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-teal-900">
            <CheckCircle2 className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
            <span>{claimSuccessBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setClaimSuccessBanner(null)}
            aria-label="إغلاق"
            className="text-teal-700 hover:text-teal-900 p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 1: PUBLIC MATROUH LOST & FOUND BOARD                            */}
      {/* =================================================================== */}
      {activeTab === 'board' && (
        <div className="space-y-8">
          {/* Filter Controls */}
          <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
              {/* Search */}
              <div className="md:col-span-5 relative">
                <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 right-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Search by item, name, street, or report #...'
                      : 'ابحث عن بطاقة، محفظة، مفتاح، شارع أو رقم بلاغ...'
                  }
                  className="w-full pr-10 pl-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0F766E] focus:outline-none text-sm text-[#13202C]"
                />
              </div>

              {/* Area selector */}
              <div className="md:col-span-4">
                <select
                  value={filterArea}
                  onChange={(e) => setFilterArea(e.target.value)}
                  aria-label="تصفية حسب المنطقة في مطروح"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0F766E] focus:outline-none text-sm text-[#13202C]"
                >
                  <option value="all">{isEn ? 'All Matrouh Areas' : 'كل مناطق محافظة مطروح'}</option>
                  {MATROUH_LOST_FOUND_AREAS.map((area) => (
                    <option key={area} value={area}>
                      {area}
                    </option>
                  ))}
                </select>
              </div>

              {/* Type Segmented Control */}
              <div className="md:col-span-3 flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                {(
                  [
                    { key: 'all', label: 'الكل' },
                    { key: 'found', label: 'معثور' },
                    { key: 'lost', label: 'مفقود' },
                    { key: 'returned', label: 'سُلّمت' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setFilterType(opt.key)}
                    className={`flex-1 py-1.5 px-2 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      filterType === opt.key
                        ? 'bg-white text-[#13202C] shadow-xs'
                        : 'text-slate-600 hover:text-[#13202C]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Category Bar */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setFilterCategory('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  filterCategory === 'all'
                    ? 'bg-[#13202C] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {isEn ? 'All Categories' : 'جميع الفئات'}
              </button>
              {CATEGORIES_ORDER.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilterCategory(cat)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    filterCategory === cat
                      ? 'bg-[#0F766E] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {renderCategoryIcon(cat, 'w-3.5 h-3.5')}
                  <span>{isEn ? LOST_FOUND_CATEGORY_META[cat].en : LOST_FOUND_CATEGORY_META[cat].ar}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Board Results Grid */}
          {loadingReports ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-12 flex flex-col items-center justify-center gap-3 text-slate-500">
              <Loader2 className="w-7 h-7 animate-spin text-[#0F766E]" />
              <span className="text-sm font-medium">جاري تحميل أحدث بلاغات مطروح...</span>
            </div>
          ) : filteredReports.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-4">
              <div className="w-12 h-12 rounded-xl bg-teal-50 text-[#0F766E] flex items-center justify-center mx-auto">
                <KeyRound className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-md mx-auto">
                <h3 className="font-display text-lg font-bold text-[#13202C]">
                  {searchQuery || filterCategory !== 'all' || filterArea !== 'all' || filterType !== 'all'
                    ? 'لا توجد بلاغات مطابقة لبحثك حالياً'
                    : 'لوحة مفقودات ومعثورات مطروح جاهزة لأول بلاغ'}
                </h3>
                <p className="text-sm text-slate-500">
                  هل فقدت بطاقة أو محفظة أو مفتاحاً، أو عثرت على أمانة تريد إعادتها لصاحبها في مطروح؟ أضف بلاغك مجاناً في أقل من دقيقة.
                </p>
              </div>
              <div className="flex items-center justify-center gap-3">
                {(searchQuery ||
                  filterCategory !== 'all' ||
                  filterArea !== 'all' ||
                  filterType !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setFilterCategory('all');
                      setFilterArea('all');
                      setFilterType('all');
                    }}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    إعادة ضبط البحث
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (!userUid || !isVerifiedUser) {
                      onRequestAuth();
                      return;
                    }
                    setActiveTab('report');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#0D625B] text-white text-xs font-bold cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>أضف بلاغاً مجانياً الآن</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredReports.map((item) => {
                const isReturned = item.status === 'returned';
                const isOwn = Boolean(userUid && item.authorId === userUid);
                const catMeta = LOST_FOUND_CATEGORY_META[item.category];
                const typeLabel =
                  item.type === 'found'
                    ? isEn
                      ? 'Found Item'
                      : 'معثور عليه'
                    : isEn
                      ? 'Lost Item'
                      : 'مفقود';

                return (
                  <article
                    key={item.id}
                    className="rounded-2xl bg-white border border-slate-200 overflow-hidden flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5"
                  >
                    <div>
                      {/* Uniform 4:3 Media Frame */}
                      <div className="aspect-[4/3] bg-slate-100 relative overflow-hidden">
                        {item.photoUrl && !failedImages[item.id] ? (
                          <img
                            src={item.photoUrl}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                            }
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-100 to-teal-50/60 text-slate-600 p-6 text-center">
                            <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#0F766E]">
                              {renderCategoryIcon(item.category, 'w-6 h-6')}
                            </div>
                            <span className="text-xs font-semibold text-slate-600">
                              {catMeta.ar}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Card Body — Clean Unboxed Metadata (Zero Pills) */}
                      <div className="p-5 space-y-3">
                        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs font-semibold">
                          <span
                            className={
                              isReturned
                                ? 'text-emerald-700'
                                : item.type === 'found'
                                  ? 'text-[#0F766E]'
                                  : 'text-amber-700'
                            }
                          >
                            {isReturned ? 'تم التسليم بحمد الله' : typeLabel}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-slate-500">{catMeta.ar}</span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-slate-500 font-mono-nums">{item.incidentDate}</span>
                        </div>

                        <h3 className="font-display text-base font-bold text-[#13202C] leading-snug">
                          {item.title}
                        </h3>

                        <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">
                          {item.description}
                        </p>

                        <div className="pt-2 border-t border-slate-100 space-y-1 text-xs text-slate-500">
                          <div className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">
                              {item.areaName}
                              {item.exactLandmark ? ` — ${item.exactLandmark}` : ''}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                            <span>المُعلن: {item.authorDisplayName}</span>
                            <span className="font-mono-nums">#{item.reportNumber}</span>
                          </div>
                          {item.preferSanadHandover && !isReturned && (
                            <div className="text-[11px] font-semibold text-[#0F766E] pt-0.5">
                              يدعم التسليم المنسّق عبر مشرفي سند مجاناً
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Card Action Footer */}
                    <div className="px-5 pb-5 pt-1">
                      {isReturned ? (
                        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-bold text-emerald-800 flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span className="truncate">
                            {item.returnedNote || 'تم تسليم الأمانة بحمد الله لصاحبها'}
                          </span>
                        </div>
                      ) : isOwn ? (
                        <button
                          type="button"
                          onClick={() => setActiveTab('my_activity')}
                          className="w-full py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#13202C] transition-colors cursor-pointer"
                        >
                          إدارة بلاغك ومراجعة طلبات التسليم
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (!userUid || !isVerifiedUser) {
                              onRequestAuth();
                              return;
                            }
                            setSelectedReportForClaim(item);
                          }}
                          className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white transition-colors cursor-pointer ${
                            item.type === 'found'
                              ? 'bg-[#0F766E] hover:bg-[#0D625B]'
                              : 'bg-[#13202C] hover:bg-[#1E3142]'
                          }`}
                        >
                          {item.type === 'found'
                            ? 'أنا صاحبها — إرسال طلب استلام موثّق'
                            : 'وجدتها أو لدي معلومة — تواصل مع صاحبها'}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Editorial Community Safety & Trust Guide */}
          <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 grid grid-cols-2 lg:grid-cols-1 gap-px bg-slate-200">
              <div className="relative min-h-[170px] bg-slate-100 overflow-hidden">
                {!failedImages.handover ? (
                  <img
                    src={LOST_FOUND_VISUALS.handover}
                    alt="تسليم آمن لمحفظة ومفاتيح في مطروح"
                    referrerPolicy="no-referrer"
                    onError={() => setFailedImages((prev) => ({ ...prev, handover: true }))}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-teal-50 text-[#0F766E]">
                    <ShieldCheck className="w-8 h-8" />
                  </div>
                )}
              </div>
              <div className="relative min-h-[170px] bg-slate-100 overflow-hidden">
                {!failedImages.essentials ? (
                  <img
                    src={LOST_FOUND_VISUALS.essentials}
                    alt="بطاقات ومحافظ ومفاتيح ونظارات وموبايلات"
                    referrerPolicy="no-referrer"
                    onError={() => setFailedImages((prev) => ({ ...prev, essentials: true }))}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-600">
                    <Wallet className="w-8 h-8" />
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-6">
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[#0F766E]">
                  إرشادات الأمان والخصوصية في مطروح
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#13202C]">
                  كيف نضمن وصول الأمانة لصاحبها الحقيقي بأمان؟
                </h2>
              </div>

              <div className="divide-y divide-slate-200">
                {LOST_FOUND_SAFETY_GUIDELINES.map((rule, idx) => (
                  <div key={rule.id} className="py-4 first:pt-0 last:pb-0 space-y-1">
                    <h3 className="text-sm font-bold text-[#13202C]">
                      0{idx + 1}. {isEn ? rule.titleEn : rule.titleAr}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {isEn ? rule.bodyEn : rule.bodyAr}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: POST A FREE LOST / FOUND REPORT                              */}
      {/* =================================================================== */}
      {activeTab === 'report' && (
        <section className="max-w-3xl mx-auto rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5 border-b border-slate-200 pb-5">
            <div className="text-xs font-semibold text-[#0F766E]">نشر فوري مجاني · 0 ج.م</div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#13202C]">
              أضف بلاغ مفقود أو معثور عليه في مطروح
            </h2>
            <p className="text-sm text-slate-600">
              لا يظهر رقم هاتفك في الإعلان العام؛ ستصلك طلبات الاستلام أو المعلومات بشكل خاص وموثّق داخل حسابك.
            </p>
          </div>

          <form onSubmit={handleSubmitReport} className="space-y-5">
            {/* Lost vs Found Toggle */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#13202C]">نوع البلاغ</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setFormType('found')}
                  className={`p-4 rounded-xl border text-start transition-colors cursor-pointer ${
                    formType === 'found'
                      ? 'border-[#0F766E] bg-teal-50/70 text-[#13202C]'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700'
                  }`}
                >
                  <div className="text-sm font-extrabold">عثرت على أمانة (معثور عليه)</div>
                  <div className="text-xs text-slate-500 mt-1">
                    وجدت بطاقة أو محفظة أو مفتاحاً وأبحث عن صاحبه
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setFormType('lost')}
                  className={`p-4 rounded-xl border text-start transition-colors cursor-pointer ${
                    formType === 'lost'
                      ? 'border-amber-600 bg-amber-50/70 text-[#13202C]'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700'
                  }`}
                >
                  <div className="text-sm font-extrabold">فقدت حاجة شخصية (مفقود)</div>
                  <div className="text-xs text-slate-500 mt-1">
                    أبحث عن بطاقة أو محفظة أو مفتاح أو موبايل ضاع مني في مطروح
                  </div>
                </button>
              </div>
            </div>

            {/* Category & Incident Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#13202C]">الفئة</label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value as LostFoundCategory)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:border-[#0F766E] focus:outline-none text-sm text-[#13202C]"
                >
                  {CATEGORIES_ORDER.map((cat) => (
                    <option key={cat} value={cat}>
                      {LOST_FOUND_CATEGORY_META[cat].ar}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500">
                  {LOST_FOUND_CATEGORY_META[formCategory].hintAr}
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#13202C]">
                  {formType === 'found' ? 'تاريخ العثور' : 'تاريخ الفقد'}
                </label>
                <input
                  type="date"
                  required
                  value={formIncidentDate}
                  max={getTodayIsoDate()}
                  onChange={(e) => setFormIncidentDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:border-[#0F766E] focus:outline-none text-sm text-[#13202C] font-mono-nums"
                />
              </div>
            </div>

            {/* Title */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#13202C]">عنوان مختصر وواضح *</label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={120}
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder={
                  formType === 'found'
                    ? 'مثال: محفظة جلد بني بها بطاقة باسم أحمد على كورنيش مطروح'
                    : 'مثال: فقدت ميدالية مفاتيح سيارة هيونداي في شارع إسكندرية'
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:border-[#0F766E] focus:outline-none text-sm text-[#13202C]"
              />
            </div>

            {/* Area & Exact Landmark */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#13202C]">المنطقة في مطروح *</label>
                <select
                  value={formArea}
                  onChange={(e) => setFormArea(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:border-[#0F766E] focus:outline-none text-sm text-[#13202C]"
                >
                  {MATROUH_LOST_FOUND_AREAS.map((area) => (
                    <option key={area} value={area}>
                      {area}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#13202C]">
                  أقرب معلم أو شارع (اختياري)
                </label>
                <input
                  type="text"
                  maxLength={180}
                  value={formLandmark}
                  onChange={(e) => setFormLandmark(e.target.value)}
                  placeholder="مثال: أمام مسجد العوام أو بجوار محطة القطار"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:border-[#0F766E] focus:outline-none text-sm text-[#13202C]"
                />
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#13202C]">تفاصيل البلاغ *</label>
              <textarea
                required
                minLength={10}
                maxLength={800}
                rows={4}
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="اكتب وصفاً عاماً للحاجة وتوقيت الفقد أو العثور بدون ذكر الرقم القومي الكامل أو أرقام الكروت البنكية..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:border-[#0F766E] focus:outline-none text-sm text-[#13202C]"
              />
              {liveSensitiveIdWarning && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 flex items-start gap-2 text-xs font-semibold text-rose-800">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    تنبيه خصوصية: تم رصد رقم طويل (رقم قومي أو بطاقة بنكية). يُرجى حذفه والاكتفاء بالاسم الأول أو وصف عام لحماية بيانات المواطنين.
                  </span>
                </div>
              )}
            </div>

            {/* Secret Verification Hint */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#13202C]">
                سؤال أو علامة التحقق للتأكد من صاحب الأمانة (اختياري ومُوصى به)
              </label>
              <input
                type="text"
                maxLength={200}
                value={formVerificationQuestion}
                onChange={(e) => setFormVerificationQuestion(e.target.value)}
                placeholder={
                  formType === 'found'
                    ? 'مثال: ما لون الميدالية أو عدد الكروت داخل المحفظة؟'
                    : 'مثال: علامة مميزة يعرفها من وجدها...'
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:border-[#0F766E] focus:outline-none text-sm text-[#13202C]"
              />
            </div>

            {/* Optional Photo Upload */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#13202C]">
                صورة توضيحية (اختيارية — لا تصوّر الرقم القومي أو الكروت البنكية مكشوفة)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => photoInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 hover:border-[#0F766E] text-xs font-bold text-[#13202C] cursor-pointer disabled:opacity-60"
                >
                  {uploadingPhoto ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4 text-[#0F766E]" />
                  )}
                  <span>{formPhotoUrl ? 'تغيير الصورة' : 'رفع صورة من الجهاز'}</span>
                </button>
                {formPhotoUrl && (
                  <div className="flex items-center gap-2">
                    <img
                      src={formPhotoUrl}
                      alt="معاينة الصورة المرفقة"
                      className="w-14 h-14 rounded-lg object-cover border border-slate-200"
                    />
                    <button
                      type="button"
                      onClick={() => setFormPhotoUrl('')}
                      className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                    >
                      إزالة
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Optional Sanad Handover Toggle */}
            <label className="flex items-start gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={formPreferSanadHandover}
                onChange={(e) => setFormPreferSanadHandover(e.target.checked)}
                className="mt-1 w-4 h-4 accent-[#0F766E] rounded"
              />
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-[#13202C]">
                  أفضّل تنسيق التسليم عبر مشرفي متجر سند مجاناً
                </div>
                <div className="text-xs text-slate-500">
                  يساعدك مشرفو سند في التواصل الآمن والتحقق بين الطرفين داخل مطروح دون أي رسوم.
                </div>
              </div>
            </label>

            {reportError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs font-bold text-rose-800">
                {reportError}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActiveTab('board')}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={submittingReport || liveSensitiveIdWarning}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-50 text-white text-sm font-bold transition-colors cursor-pointer"
              >
                {submittingReport && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>نشر البلاغ مجاناً على لوحة مطروح</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* =================================================================== */}
      {/* TAB 3: MY REPORTS & INCOMING / OUTGOING HANDOVER CLAIMS             */}
      {/* =================================================================== */}
      {activeTab === 'my_activity' && (
        <div className="space-y-8">
          {/* A. Incoming Claims on My Reports */}
          <section className="space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#13202C]">
                طلبات الاستلام والمعلومات الواردة على بلاغاتك
              </h2>
              <p className="text-xs text-slate-500">
                راجع العلامة المميزة، ثم تواصل هاتفياً أو عبر واتساب لتسليم الأمانة وتأكيد الإغلاق.
              </p>
            </div>

            {incomingClaims.length === 0 ? (
              <div className="rounded-2xl bg-white border border-slate-200 p-6 text-sm text-slate-500">
                لم تصلك طلبات استلام أو معلومات على بلاغاتك حتى الآن.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {incomingClaims.map((claim) => {
                  const st = LOST_FOUND_CLAIM_STATUS_META[claim.status];
                  const waNumber = formatEgyptWhatsApp(claim.claimantPhone);
                  return (
                    <div
                      key={claim.id}
                      className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="text-xs font-semibold text-slate-500 font-mono-nums">
                            #{claim.claimNumber} · بلاغ #{claim.reportNumber}
                          </div>
                          <h3 className="text-sm font-bold text-[#13202C]">{claim.reportTitle}</h3>
                        </div>
                        <span className={`text-xs font-bold shrink-0 ${st.textClass}`}>
                          {st.labelAr}
                        </span>
                      </div>

                      <div className="space-y-2 text-xs text-slate-700 border-t border-slate-100 pt-3">
                        <div>
                          <span className="font-bold text-[#13202C]">مُرسل الطلب: </span>
                          <span>{claim.claimantName}</span>
                          <span className="text-slate-300 mx-1.5">·</span>
                          <span className="font-mono-nums font-bold text-[#0F766E]">
                            {claim.claimantPhone}
                          </span>
                        </div>
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                          <div className="font-bold text-[#13202C]">
                            إجابة التحقق / تفاصيل المعلومة:
                          </div>
                          <p className="text-slate-700 leading-relaxed">
                            {claim.verificationAnswer}
                          </p>
                        </div>
                        {claim.preferredHandoverNote && (
                          <div>
                            <span className="font-bold text-[#13202C]">ملاحظة التسليم: </span>
                            <span>{claim.preferredHandoverNote}</span>
                          </div>
                        )}
                      </div>

                      {/* Direct Call & WhatsApp */}
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={`tel:${claim.claimantPhone}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#13202C] text-xs font-bold"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>اتصال</span>
                        </a>
                        <a
                          href={`https://wa.me/${waNumber}?text=${encodeURIComponent(
                            `مرحباً ${claim.claimantName}، أتواصل معك بخصوص بلاغ سند مفقودات مطروح #${claim.reportNumber} (${claim.reportTitle})`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>واتساب</span>
                        </a>
                      </div>

                      {claim.status !== 'handed_over' && claim.status !== 'declined' && (
                        <div className="space-y-2.5 pt-2 border-t border-slate-100">
                          <input
                            type="text"
                            maxLength={300}
                            value={responseNoteDrafts[claim.id] ?? claim.authorResponseNote ?? ''}
                            onChange={(e) =>
                              setResponseNoteDrafts((prev) => ({
                                ...prev,
                                [claim.id]: e.target.value,
                              }))
                            }
                            placeholder="رد مختصر لصاحب الطلب (اختياري)..."
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-[#13202C]"
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={busyDocId === claim.id}
                              onClick={() => handleUpdateClaimStatus(claim, 'handed_over', true)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F766E] hover:bg-[#0D625B] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>تم التسليم بحمد الله</span>
                            </button>
                            <button
                              type="button"
                              disabled={busyDocId === claim.id}
                              onClick={() => handleUpdateClaimStatus(claim, 'contacted', false)}
                              className="px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#13202C] cursor-pointer disabled:opacity-60"
                            >
                              جاري التواصل
                            </button>
                            <button
                              type="button"
                              disabled={busyDocId === claim.id}
                              onClick={() => handleUpdateClaimStatus(claim, 'declined', false)}
                              className="px-3.5 py-2 rounded-lg border border-rose-200 hover:bg-rose-50 text-xs font-bold text-rose-700 cursor-pointer disabled:opacity-60"
                            >
                              غير مطابق
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* B. My Published Reports */}
          <section className="space-y-4">
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#13202C]">
              بلاغاتك المنشورة ({myReports.length})
            </h2>
            {myReports.length === 0 ? (
              <div className="rounded-2xl bg-white border border-slate-200 p-6 text-sm text-slate-500 flex flex-wrap items-center justify-between gap-3">
                <span>لم تنشر أي بلاغات حتى الآن.</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('report')}
                  className="px-4 py-2 rounded-xl bg-[#0F766E] text-white text-xs font-bold cursor-pointer"
                >
                  أضف بلاغاً جديداً
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {myReports.map((rep) => {
                  const st = LOST_FOUND_REPORT_STATUS_META[rep.status];
                  return (
                    <div
                      key={rep.id}
                      className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="text-xs text-slate-500 font-mono-nums">
                            #{rep.reportNumber} · {rep.type === 'found' ? 'معثور عليه' : 'مفقود'} ·{' '}
                            {rep.areaName}
                          </div>
                          <h3 className="text-sm font-bold text-[#13202C]">{rep.title}</h3>
                        </div>
                        <span className={`text-xs font-bold shrink-0 ${st.textClass}`}>
                          {st.labelAr}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                        {rep.status === 'active' && (
                          <button
                            type="button"
                            disabled={busyDocId === rep.id}
                            onClick={() => handleUpdateReportStatus(rep, 'returned')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>تأكيد التسليم بحمد الله</span>
                          </button>
                        )}
                        {rep.status !== 'active' && (
                          <button
                            type="button"
                            disabled={busyDocId === rep.id}
                            onClick={() => handleUpdateReportStatus(rep, 'active')}
                            className="px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#13202C] cursor-pointer"
                          >
                            إعادة فتح البلاغ
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyDocId === rep.id}
                          onClick={() => handleDeleteReport(rep.id)}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-rose-200 hover:bg-rose-50 text-xs font-bold text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* C. Outgoing Claims Sent by User */}
          <section className="space-y-4">
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#13202C]">
              طلبات الاستلام والمعلومات التي أرسلتها ({outgoingClaims.length})
            </h2>
            {outgoingClaims.length === 0 ? (
              <div className="rounded-2xl bg-white border border-slate-200 p-6 text-sm text-slate-500">
                لم ترسل أي طلبات استلام على بلاغات أخرى بعد.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {outgoingClaims.map((claim) => {
                  const st = LOST_FOUND_CLAIM_STATUS_META[claim.status];
                  return (
                    <div
                      key={claim.id}
                      className="rounded-2xl bg-white border border-slate-200 p-5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-xs text-slate-500 font-mono-nums">
                            #{claim.claimNumber} · بلاغ #{claim.reportNumber}
                          </div>
                          <div className="text-sm font-bold text-[#13202C] mt-0.5">
                            {claim.reportTitle}
                          </div>
                        </div>
                        <span className={`text-xs font-bold shrink-0 ${st.textClass}`}>
                          {st.labelAr}
                        </span>
                      </div>
                      {claim.authorResponseNote && (
                        <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-900">
                          <span className="font-bold">رد صاحب البلاغ: </span>
                          {claim.authorResponseNote}
                        </div>
                      )}
                      {claim.status === 'pending' && (
                        <button
                          type="button"
                          disabled={busyDocId === claim.id}
                          onClick={() => handleWithdrawClaim(claim.id)}
                          className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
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
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 4: SUPERVISOR MODERATION & COMMUNITY HANDOVER DESK              */}
      {/* =================================================================== */}
      {activeTab === 'supervisor' && isSupervisor && (
        <div className="space-y-8">
          <section className="space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#13202C]">
                طلبات تنسيق التسليم والإشراف ({supervisorClaims.length})
              </h2>
              <p className="text-xs text-slate-500">
                يمكن للمشرفين جلب رقم صاحب البلاغ عند الحاجة لمساعدة الطرفين في تسليم الأمانة مجاناً.
              </p>
            </div>
            {supervisorClaims.length === 0 ? (
              <div className="rounded-2xl bg-white border border-slate-200 p-6 text-sm text-slate-500">
                لا توجد طلبات استلام مسجّلة حتى الآن.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {supervisorClaims.map((claim) => {
                  const st = LOST_FOUND_CLAIM_STATUS_META[claim.status];
                  const authorContact = authorPrivateContacts[claim.reportAuthorId];
                  return (
                    <div
                      key={claim.id}
                      className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-mono-nums text-slate-500">
                            #{claim.claimNumber} · بلاغ #{claim.reportNumber}
                            {claim.viaSanadSupervisor ? ' · مطلوب تنسيق عبر مشرف سند' : ''}
                          </div>
                          <div className="text-sm font-bold text-[#13202C] mt-0.5">
                            {claim.reportTitle}
                          </div>
                        </div>
                        <span className={`text-xs font-bold shrink-0 ${st.textClass}`}>
                          {st.labelAr}
                        </span>
                      </div>

                      <div className="text-xs text-slate-700 space-y-1.5 border-t border-slate-100 pt-2.5">
                        <div>
                          <span className="font-bold">مقدم الطلب: </span>
                          {claim.claimantName} —{' '}
                          <span className="font-mono-nums font-bold text-[#0F766E]">
                            {claim.claimantPhone}
                          </span>
                        </div>
                        <div>
                          <span className="font-bold">إجابة التحقق: </span>
                          {claim.verificationAnswer}
                        </div>
                        <div>
                          {authorContact ? (
                            <span className="font-bold text-[#13202C]">
                              صاحب البلاغ: {authorContact.fullName} ·{' '}
                              <span className="font-mono-nums">{authorContact.phone}</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                handleRevealAuthorContactForSupervisor(claim.reportAuthorId)
                              }
                              className="text-xs font-bold text-[#0F766E] hover:underline cursor-pointer"
                            >
                              إظهار رقم صاحب البلاغ للتنسيق
                            </button>
                          )}
                        </div>
                      </div>

                      {claim.status !== 'handed_over' && (
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                          <button
                            type="button"
                            disabled={busyDocId === claim.id}
                            onClick={() => handleUpdateClaimStatus(claim, 'handed_over', true)}
                            className="px-3.5 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-bold cursor-pointer"
                          >
                            اعتماد التسليم وإغلاق البلاغ
                          </button>
                          <button
                            type="button"
                            disabled={busyDocId === claim.id}
                            onClick={() => handleUpdateClaimStatus(claim, 'contacted', false)}
                            className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-bold text-[#13202C] cursor-pointer"
                          >
                            جاري التنسيق
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#13202C]">
              إدارة ومراجعة كافة البلاغات ({allReportsForSupervisor.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {allReportsForSupervisor.map((rep) => {
                const st = LOST_FOUND_REPORT_STATUS_META[rep.status];
                return (
                  <div
                    key={rep.id}
                    className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-mono-nums text-slate-500">
                          #{rep.reportNumber} · {rep.type === 'found' ? 'معثور عليه' : 'مفقود'} ·{' '}
                          {rep.areaName}
                        </div>
                        <div className="text-sm font-bold text-[#13202C] mt-0.5">{rep.title}</div>
                      </div>
                      <span className={`text-xs font-bold shrink-0 ${st.textClass}`}>
                        {st.labelAr}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2">{rep.description}</p>
                    <input
                      type="text"
                      maxLength={300}
                      value={supervisorNoteDrafts[rep.id] ?? rep.supervisorNote ?? ''}
                      onChange={(e) =>
                        setSupervisorNoteDrafts((prev) => ({ ...prev, [rep.id]: e.target.value }))
                      }
                      placeholder="ملاحظة إشرافية (اختيارية)..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      {rep.status !== 'returned' && (
                        <button
                          type="button"
                          disabled={busyDocId === rep.id}
                          onClick={() => handleUpdateReportStatus(rep, 'returned')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                        >
                          تم التسليم
                        </button>
                      )}
                      {rep.status !== 'archived' && (
                        <button
                          type="button"
                          disabled={busyDocId === rep.id}
                          onClick={() => handleUpdateReportStatus(rep, 'archived')}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                        >
                          أرشفة / إخفاء
                        </button>
                      )}
                      {rep.status !== 'active' && (
                        <button
                          type="button"
                          disabled={busyDocId === rep.id}
                          onClick={() => handleUpdateReportStatus(rep, 'active')}
                          className="px-3 py-1.5 rounded-lg border border-teal-200 text-xs font-bold text-[#0F766E] cursor-pointer"
                        >
                          تنشيط
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyDocId === rep.id}
                        onClick={() => handleDeleteReport(rep.id)}
                        className="px-3 py-1.5 rounded-lg border border-rose-200 text-xs font-bold text-rose-700 cursor-pointer"
                      >
                        حذف نهائي
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: VERIFIED HANDOVER / SIGHTING CLAIM                           */}
      {/* =================================================================== */}
      {selectedReportForClaim && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 space-y-5 my-auto shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#0F766E]">
                  {selectedReportForClaim.type === 'found'
                    ? 'طلب استلام أمانة موثّق'
                    : 'إبلاغ صاحب المفقود بوجود معلومة'}
                </div>
                <h3 className="font-display text-lg font-extrabold text-[#13202C]">
                  {selectedReportForClaim.title}
                </h3>
                <div className="text-xs text-slate-500 font-mono-nums">
                  #{selectedReportForClaim.reportNumber} · {selectedReportForClaim.areaName}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReportForClaim(null)}
                aria-label="إغلاق"
                className="p-1.5 text-slate-400 hover:text-[#13202C] rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedReportForClaim.verificationQuestion && (
              <div className="rounded-xl bg-teal-50 border border-teal-200 p-3.5 space-y-1">
                <div className="text-xs font-bold text-[#0F766E]">سؤال التحقق من صاحب البلاغ:</div>
                <div className="text-sm font-semibold text-[#13202C]">
                  {selectedReportForClaim.verificationQuestion}
                </div>
              </div>
            )}

            <form onSubmit={handleSubmitClaim} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#13202C]">الاسم الكامل *</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={claimantName}
                    onChange={(e) => setClaimantName(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm text-[#13202C]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#13202C]">
                    رقم الموبايل / الواتساب *
                  </label>
                  <input
                    type="tel"
                    required
                    minLength={7}
                    maxLength={25}
                    value={claimantPhone}
                    onChange={(e) => setClaimantPhone(e.target.value)}
                    placeholder="01xxxxxxxxx"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm text-[#13202C] font-mono-nums"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#13202C]">
                  {selectedReportForClaim.type === 'found'
                    ? 'اكتب العلامة المميزة أو إجابة سؤال التحقق *'
                    : 'أين ومتى شاهدت أو عثرت على الحاجة؟ *'}
                </label>
                <textarea
                  required
                  minLength={5}
                  maxLength={500}
                  rows={3}
                  value={verificationAnswer}
                  onChange={(e) => setVerificationAnswer(e.target.value)}
                  placeholder={
                    selectedReportForClaim.type === 'found'
                      ? 'اذكر تفاصيل دقيقة تثبت ملكيتك (اللون، المحتويات، الاسم على البطاقة)...'
                      : 'اكتب تفاصيل المكان أو الوقت ليتمكن صاحب الحاجة من التواصل معك فوراً...'
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm text-[#13202C]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#13202C]">
                  مكان أو وقت التسليم المقترح في مطروح (اختياري)
                </label>
                <input
                  type="text"
                  maxLength={240}
                  value={preferredHandoverNote}
                  onChange={(e) => setPreferredHandoverNote(e.target.value)}
                  placeholder="مثال: اليوم عصراً في شارع إسكندرية أو أمام مسجد العوام"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm text-[#13202C]"
                />
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={viaSanadSupervisor}
                  onChange={(e) => setViaSanadSupervisor(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#0F766E] rounded"
                />
                <span className="text-xs text-slate-700 leading-relaxed">
                  أرغب أيضاً في إشعار مشرفي متجر سند للمساعدة في تنسيق التسليم مجاناً.
                </span>
              </label>

              {claimError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-bold text-rose-800">
                  {claimError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedReportForClaim(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submittingClaim}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                >
                  {submittingClaim && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>إرسال الطلب بأمان</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

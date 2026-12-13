import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AlertCircle,
  Award,
  BadgeCheck,
  BellRing,
  Building2,
  Calendar,
  CalendarCheck2,
  CalendarOff,
  CheckCircle2,
  ClipboardCopy,
  Clock,
  FileText,
  FlaskConical,
  Hash,
  HeartHandshake,
  Link2,
  MapPin,
  MessageCircle,
  MessageSquare,
  Mic,
  Percent,
  Phone,
  Pill,
  PlusCircle,
  RefreshCw,
  Search,
  Send,
  Settings2,
  Sparkles,
  Stethoscope,
  UserPlus,
  Users,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  CLINIC_BOOKING_STATUS_META,
  CLINIC_DOCTOR_STATUS_META,
  CLINIC_SPECIALTIES,
  CLINIC_VISIT_TYPE_LABELS,
  CLINIC_WORKING_DAYS,
  ClinicBooking,
  ClinicBookingStatus,
  ClinicChat,
  ClinicDoctor,
  ClinicVisitType,
  ClinicWorkingDay,
  UserProfile,
} from '../types';
import type { PaymentMethod } from '../types';
import { triggerHaptic } from '../utils/appExperience';
import { buildWhatsAppUrl } from '../utils/whatsappMessages';
import { ServicePaymentSelector } from './ServicePaymentSelector';
import { ServicePaymentStatusBadge } from './ServicePaymentStatusBadge';
import {
  DEFAULT_SERVICE_TRANSFER_DRAFT,
  ServiceTransferDraft,
  finalizeServicePaymentAfterBooking,
} from '../utils/servicePayments';
import { ClinicChatTarget, ClinicLiveChatModal } from './ClinicLiveChatModal';
import { ClinicVoiceRecorder } from './ClinicVoiceRecorder';
import {
  computeDiscountedPrice,
  formatDoctorTitle,
  formatDurationBadge,
  getTodayIsoDate,
  getUpcomingReminderInfo,
  getWorkingDayKeyForIsoDate,
  PATIENT_CANCEL_REASONS,
  QUICK_VISIT_TIME_SLOTS,
} from '../utils/clinicHelpers';
import { ClinicDoctorRegisterTab } from './clinic/ClinicDoctorRegisterTab';
import { ClinicChatsTab } from './clinic/ClinicChatsTab';
import {
  MATROUH_CLINICS_DIRECTORY,
  MatrouhDirectoryDoctor,
  normalizeClinicEntityName,
} from '../data/matrouhClinicsDirectory';

export type ClinicSubTab = 'browse' | 'register_doctor' | 'my_bookings' | 'clinic_chats';

interface SanadClinicViewProps {
  userUid: string | null;
  userProfile: UserProfile | null;
  isSupervisor: boolean;
  initialSubTab?: ClinicSubTab;
  focusBookingId?: string | null;
  onClearFocusBooking?: () => void;
  onRequestAuth: (actionLabel?: string) => void;
  onOpenPharmacy?: (prescriptionText?: string) => void;
  onBack: () => void;
}

export function SanadClinicView({
  userUid,
  userProfile,
  isSupervisor,
  initialSubTab,
  focusBookingId,
  onClearFocusBooking,
  onRequestAuth,
  onOpenPharmacy,
  onBack,
}: SanadClinicViewProps) {
  const [subTab, setSubTab] = useState<ClinicSubTab>(initialSubTab || 'browse');

  // Approved public doctors list
  const [approvedDoctors, setApprovedDoctors] = useState<ClinicDoctor[]>([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);

  // User's own submitted doctor applications
  const [mySubmittedDoctors, setMySubmittedDoctors] = useState<ClinicDoctor[]>([]);

  // User's own patient bookings & incoming clinic bookings
  const [myBookings, setMyBookings] = useState<ClinicBooking[]>([]);
  const [incomingClinicBookings, setIncomingClinicBookings] = useState<ClinicBooking[]>([]);

  // Live clinic chats (as patient & as clinic doctor)
  const [patientChats, setPatientChats] = useState<ClinicChat[]>([]);
  const [doctorChats, setDoctorChats] = useState<ClinicChat[]>([]);
  const [activeChatTarget, setActiveChatTarget] = useState<ClinicChatTarget | null>(null);

  // Search & specialty filter on browse tab
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>('all');
  const [directoryFilter, setDirectoryFilter] = useState<'all' | 'linked' | 'directory'>('all');
  const [prefillDirectoryDoctor, setPrefillDirectoryDoctor] = useState<ClinicDoctor | null>(null);

  // Booking Modal state
  const [bookingDoctor, setBookingDoctor] = useState<ClinicDoctor | null>(null);
  const [visitType, setVisitType] = useState<ClinicVisitType>('new_visit');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [preferredDate, setPreferredDate] = useState<string>(() => getTodayIsoDate());
  const [patientNotes, setPatientNotes] = useState('');
  const [bookingVoiceDataUrl, setBookingVoiceDataUrl] = useState('');
  const [bookingVoiceDurationSec, setBookingVoiceDurationSec] = useState(0);
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [bookingPaymentMethod, setBookingPaymentMethod] = useState<PaymentMethod>('cod');
  const [bookingTransferDraft, setBookingTransferDraft] = useState<ServiceTransferDraft>(
    DEFAULT_SERVICE_TRANSFER_DRAFT
  );
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<ClinicBooking | null>(null);
  const [updatingBookingId, setUpdatingBookingId] = useState<string | null>(null);

  // Patient Voice Note Attach Modal (for existing bookings)
  const [voiceAttachBooking, setVoiceAttachBooking] = useState<ClinicBooking | null>(null);
  const [attachVoiceDataUrl, setAttachVoiceDataUrl] = useState('');
  const [attachVoiceDurationSec, setAttachVoiceDurationSec] = useState(0);

  // Patient Cancellation Modal state (supports pending AND confirmed)
  const [cancellingBooking, setCancellingBooking] = useState<ClinicBooking | null>(null);
  const [cancelReasonDraft, setCancelReasonDraft] = useState('');

  // Doctor Appointment Confirmation Modal state (visit date, time, sequential queueNumber)
  const [confirmingBooking, setConfirmingBooking] = useState<ClinicBooking | null>(null);
  const [confirmVisitDate, setConfirmVisitDate] = useState('');
  const [confirmVisitTime, setConfirmVisitTime] = useState('');
  const [confirmQueueNumber, setConfirmQueueNumber] = useState<number>(1);
  const [confirmDoctorNote, setConfirmDoctorNote] = useState('');
  const [confirmFormError, setConfirmFormError] = useState<string | null>(null);
  const [doctorConfirmedResult, setDoctorConfirmedResult] = useState<ClinicBooking | null>(null);

  // Doctor Post-Visit Digital Prescription / Summary Modal state
  const [prescriptionBooking, setPrescriptionBooking] = useState<ClinicBooking | null>(null);
  const [postVisitSummaryDraft, setPostVisitSummaryDraft] = useState('');
  const [prescriptionTextDraft, setPrescriptionTextDraft] = useState('');
  const [followUpDateDraft, setFollowUpDateDraft] = useState('');
  const [prescriptionError, setPrescriptionError] = useState<string | null>(null);

  // Clipboard toast feedback for prescription copy
  const [copiedBookingId, setCopiedBookingId] = useState<string | null>(null);

  // Sync subTab when navigated from a live notification toast
  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  // Pre-fill patient info from profile when opening booking modal
  useEffect(() => {
    if (!bookingDoctor) return;
    setPatientName((prev) => prev || userProfile?.fullName || '');
    setPatientPhone((prev) => prev || userProfile?.phone || '');
  }, [bookingDoctor, userProfile?.fullName, userProfile?.phone]);

  // 1. Live Approved & Active Doctors Directory
  useEffect(() => {
    setLoadingDoctors(true);
    const q = query(
      collection(db, 'clinicDoctors'),
      where('status', '==', 'approved'),
      where('active', '==', true)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ClinicDoctor[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ClinicDoctor, 'id'>) }))
          .sort((a, b) => a.doctorName.localeCompare(b.doctorName, 'ar'));
        setApprovedDoctors(list);
        setLoadingDoctors(false);
      },
      (err) => {
        setLoadingDoctors(false);
        handleFirestoreError(err, OperationType.LIST, 'clinicDoctors');
      }
    );
    return () => unsub();
  }, []);

  // 2. Logged-in user's own submitted doctor listings
  useEffect(() => {
    if (!userUid) {
      setMySubmittedDoctors([]);
      return;
    }
    const q = query(collection(db, 'clinicDoctors'), where('submittedByUid', '==', userUid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ClinicDoctor[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ClinicDoctor, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setMySubmittedDoctors(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'clinicDoctors')
    );
    return () => unsub();
  }, [userUid]);

  // 3. Logged-in user's own patient bookings
  useEffect(() => {
    if (!userUid) {
      setMyBookings([]);
      return;
    }
    const q = query(collection(db, 'clinicBookings'), where('patientId', '==', userUid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ClinicBooking[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ClinicBooking, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setMyBookings(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'clinicBookings')
    );
    return () => unsub();
  }, [userUid]);

  // 4. Incoming patient bookings for clinics owned by this doctor user
  useEffect(() => {
    if (!userUid) {
      setIncomingClinicBookings([]);
      return;
    }
    const q = query(collection(db, 'clinicBookings'), where('doctorOwnerUid', '==', userUid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ClinicBooking[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ClinicBooking, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setIncomingClinicBookings(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'clinicBookings')
    );
    return () => unsub();
  }, [userUid]);

  // 5a. Live Clinic Chats where current user is the patient
  useEffect(() => {
    if (!userUid) {
      setPatientChats([]);
      return;
    }
    const q = query(collection(db, 'clinicChats'), where('patientId', '==', userUid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ClinicChat[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ClinicChat, 'id'>),
        }));
        setPatientChats(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'clinicChats')
    );
    return () => unsub();
  }, [userUid]);

  // 5b. Live Clinic Chats where current user is the clinic owner doctor
  useEffect(() => {
    if (!userUid) {
      setDoctorChats([]);
      return;
    }
    const q = query(collection(db, 'clinicChats'), where('doctorOwnerUid', '==', userUid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ClinicChat[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ClinicChat, 'id'>),
        }));
        setDoctorChats(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'clinicChats')
    );
    return () => unsub();
  }, [userUid]);

  const hasApprovedOwnClinic = useMemo(
    () => mySubmittedDoctors.some((d) => d.status === 'approved') || incomingClinicBookings.length > 0,
    [mySubmittedDoctors, incomingClinicBookings.length]
  );

  // Merge all chats sorted by latest updatedAt
  const mergedChats = useMemo(() => {
    const map = new Map<string, { chat: ClinicChat; viewerRole: 'patient' | 'doctor' }>();
    patientChats.forEach((c) => {
      map.set(c.id, { chat: c, viewerRole: 'patient' });
    });
    doctorChats.forEach((c) => {
      // If user is doctor owner (and not chatting with themselves as patient), prioritize doctor role
      if (c.doctorOwnerUid === userUid && c.patientId !== userUid) {
        map.set(c.id, { chat: c, viewerRole: 'doctor' });
      } else if (!map.has(c.id)) {
        map.set(c.id, { chat: c, viewerRole: 'doctor' });
      }
    });
    return Array.from(map.values()).sort((a, b) => {
      const ta = (a.chat.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
      const tb = (b.chat.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
      return tb - ta;
    });
  }, [patientChats, doctorChats, userUid]);

  const totalUnreadChats = useMemo(() => {
    return mergedChats.reduce((sum, item) => {
      const unread =
        item.viewerRole === 'doctor' ? item.chat.unreadForDoctor : item.chat.unreadForPatient;
      return sum + (unread > 0 ? unread : 0);
    }, 0);
  }, [mergedChats]);

  // Automatic upcoming appointment reminders (within 24h / today or tomorrow)
  const upcomingReminders = useMemo(() => {
    return myBookings
      .map((bk) => ({ booking: bk, info: getUpcomingReminderInfo(bk) }))
      .filter((x): x is { booking: ClinicBooking; info: { urgency: 'today' | 'tomorrow'; label: string } } =>
        x.info !== null
      );
  }, [myBookings]);

  // Compute next sequential queue number for a given doctor & visit date
  function suggestNextQueueNumber(doctorId: string, visitDate: string, excludeBookingId?: string): number {
    const existingNums = incomingClinicBookings
      .filter(
        (b) =>
          b.doctorId === doctorId &&
          b.id !== excludeBookingId &&
          (b.status === 'confirmed' || b.status === 'completed') &&
          (b.confirmedVisitDate || b.preferredDate) === visitDate
      )
      .map((b) => b.queueNumber || 0);
    const maxNum = existingNums.length > 0 ? Math.max(...existingNums) : 0;
    return Math.min(500, Math.max(1, maxNum + 1));
  }

  // Auto-open doctor's confirmation dialog when clicking a live booking alert toast
  useEffect(() => {
    if (!focusBookingId || incomingClinicBookings.length === 0) return;
    const match = incomingClinicBookings.find((b) => b.id === focusBookingId);
    if (match && (match.status === 'pending' || match.status === 'confirmed')) {
      const targetDate = match.confirmedVisitDate || match.preferredDate || getTodayIsoDate();
      setSubTab('my_bookings');
      setConfirmingBooking(match);
      setConfirmVisitDate(targetDate);
      setConfirmVisitTime(match.confirmedVisitTime || '');
      setConfirmQueueNumber(
        match.queueNumber && match.queueNumber > 0
          ? match.queueNumber
          : suggestNextQueueNumber(match.doctorId, targetDate, match.id)
      );
      setConfirmDoctorNote(match.statusNote || '');
      setConfirmFormError(null);
      setDoctorConfirmedResult(null);
      onClearFocusBooking?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusBookingId, incomingClinicBookings, onClearFocusBooking]);

  // Merge live account-linked Firestore doctors first + unlinked Matrouh medical directory entries
  const allClinicDoctors = useMemo<Array<ClinicDoctor | MatrouhDirectoryDoctor>>(() => {
    const linkedNames = new Set(
      approvedDoctors.map((d) => normalizeClinicEntityName(d.doctorName))
    );
    const unlinkedDirectory = MATROUH_CLINICS_DIRECTORY.filter(
      (dirDoc) => !linkedNames.has(normalizeClinicEntityName(dirDoc.doctorName))
    );
    return [...approvedDoctors, ...unlinkedDirectory];
  }, [approvedDoctors]);

  const directoryOnlyCount = allClinicDoctors.length - approvedDoctors.length;

  const availableSpecialties = useMemo(() => {
    const set = new Set<string>();
    allClinicDoctors.forEach((d) => {
      if (d.specialty.trim()) set.add(d.specialty.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ar'));
  }, [allClinicDoctors]);

  const filteredDoctors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allClinicDoctors.filter((docItem) => {
      const isDir = 'isDirectoryEntry' in docItem && docItem.isDirectoryEntry;
      if (directoryFilter === 'linked' && isDir) return false;
      if (directoryFilter === 'directory' && !isDir) return false;
      if (selectedSpecialty !== 'all' && docItem.specialty.trim() !== selectedSpecialty) {
        return false;
      }
      if (!q) return true;
      const extraPhonesStr =
        'extraPhones' in docItem && docItem.extraPhones ? docItem.extraPhones.join(' ') : '';
      const haystack =
        `${docItem.doctorName} ${docItem.specialty} ${docItem.address} ${docItem.clinicPhone} ${extraPhonesStr} ${docItem.bookingHours} ${docItem.notes}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [allClinicDoctors, directoryFilter, searchQuery, selectedSpecialty]);

  function handleLinkDirectoryDoctor(doctor: ClinicDoctor) {
    setPrefillDirectoryDoctor(doctor);
    setSubTab('register_doctor');
  }

  // Booking Modal selected date validation against doctor's closedDates & workingDays
  const selectedDateStatus = useMemo(() => {
    if (!bookingDoctor || !preferredDate) {
      return { isClosed: false, isOffDay: false, offDayLabel: '' };
    }
    const isClosed = (bookingDoctor.closedDates || []).includes(preferredDate);
    const dayKey = getWorkingDayKeyForIsoDate(preferredDate);
    const working = bookingDoctor.workingDays || [];
    const isOffDay = working.length > 0 && dayKey !== null && !working.includes(dayKey);
    const offDayLabel =
      CLINIC_WORKING_DAYS.find((d) => d.key === dayKey)?.label || '';
    return { isClosed, isOffDay, offDayLabel };
  }, [bookingDoctor, preferredDate]);

  function openBookingModal(doctor: ClinicDoctor, initialType: ClinicVisitType) {
    if (!userUid) {
      onRequestAuth('حجز كشف أو استشارة في سند عيادة');
      return;
    }
    setConfirmedBooking(null);
    setBookingError(null);
    setVisitType(initialType);
    setPatientName(userProfile?.fullName || '');
    setPatientPhone(userProfile?.phone || '');
    setPreferredDate(getTodayIsoDate());
    setPatientNotes('');
    setBookingVoiceDataUrl('');
    setBookingVoiceDurationSec(0);
    setBookingDoctor(doctor);
  }

  function openLiveChatWithDoctor(doctor: ClinicDoctor) {
    if (!userUid) {
      onRequestAuth('الدردشة الحية وإرسال رسالة صوتية للعيادة');
      return;
    }
    setActiveChatTarget({
      doctorId: doctor.id,
      doctorName: doctor.doctorName,
      doctorSpecialty: doctor.specialty,
      doctorOwnerUid: doctor.submittedByUid,
      clinicPhone: doctor.clinicPhone,
      patientId: userUid,
      patientName: userProfile?.fullName || 'عميل سند',
      patientPhone: userProfile?.phone || '',
      viewerRole: 'patient',
    });
  }

  function openLiveChatFromBooking(bk: ClinicBooking, viewerRole: 'patient' | 'doctor') {
    if (!userUid) {
      onRequestAuth('الدردشة الحية مع العيادة');
      return;
    }
    setActiveChatTarget({
      doctorId: bk.doctorId,
      doctorName: bk.doctorName,
      doctorSpecialty: bk.doctorSpecialty,
      doctorOwnerUid: bk.doctorOwnerUid,
      clinicPhone: bk.clinicPhone,
      patientId: bk.patientId,
      patientName: bk.patientName,
      patientPhone: bk.patientPhone,
      viewerRole,
    });
  }

  async function handleSubmitBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!bookingDoctor) return;
    if (!userUid) {
      onRequestAuth('حجز كشف في سند عيادة');
      return;
    }

    const cleanName = patientName.trim().slice(0, 120);
    const cleanPhone = patientPhone.trim().slice(0, 25);
    const cleanDate = preferredDate.trim().slice(0, 20);
    const cleanNotes = patientNotes.trim().slice(0, 400);

    if (cleanName.length < 2) {
      setBookingError('يرجى إدخال اسم المريض (حرفين على الأقل).');
      return;
    }
    if (cleanPhone.length < 7) {
      setBookingError('يرجى إدخال رقم هاتف صحيح للتواصل وتأكيد الموعد.');
      return;
    }
    if (cleanDate.length < 8) {
      setBookingError('يرجى اختيار تاريخ الحجز المناسب.');
      return;
    }
    if ((bookingDoctor.closedDates || []).includes(cleanDate)) {
      setBookingError('هذا التاريخ مغلق من قِبل العيادة (إجازة أو اكتمال العدد). يرجى اختيار يوم آخر.');
      return;
    }

    setSubmittingBooking(true);
    setBookingError(null);
    const bookingId = `cbk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const bookingNumber = `CLN-${Math.floor(100000 + Math.random() * 900000)}`;
    const path = `clinicBookings/${bookingId}`;

    try {
      const payload: Record<string, unknown> = {
        bookingNumber,
        doctorId: bookingDoctor.id,
        doctorName: bookingDoctor.doctorName.trim().slice(0, 120),
        doctorSpecialty: bookingDoctor.specialty.trim().slice(0, 80),
        clinicAddress: bookingDoctor.address.trim().slice(0, 300),
        clinicPhone: bookingDoctor.clinicPhone.trim().slice(0, 25),
        doctorOwnerUid: bookingDoctor.submittedByUid,
        patientId: userUid,
        patientName: cleanName,
        patientPhone: cleanPhone,
        paymentMethod: bookingPaymentMethod,
        visitType,
        preferredDate: cleanDate,
        patientNotes: cleanNotes,
        status: 'pending' as const,
        statusNote: '',
        confirmedVisitDate: '',
        confirmedVisitTime: '',
        queueNumber: 0,
        attendanceStatus: 'unconfirmed' as const,
        doctorSeen: false,
        patientConfirmationSeen: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (bookingVoiceDataUrl) {
        payload.voiceNoteDataUrl = bookingVoiceDataUrl;
        payload.voiceNoteDurationSec = Math.max(1, Math.min(60, Math.round(bookingVoiceDurationSec)));
      }
      await setDoc(doc(db, 'clinicBookings', bookingId), payload);
      const rawClinicFee =
        visitType === 'consultation'
          ? (bookingDoctor.consultationFeeEgp ?? 0)
          : (bookingDoctor.checkupFeeEgp ?? 0);
      const clinicVisitAmountEgp =
        rawClinicFee > 0
          ? computeDiscountedPrice(rawClinicFee, bookingDoctor.sanadDiscountPercent ?? 0)
          : 0;
      await finalizeServicePaymentAfterBooking({
        serviceType: 'clinic',
        requestId: bookingId,
        requestNumber: bookingNumber,
        customerId: userUid,
        customerName: cleanName,
        customerPhone: cleanPhone,
        customerEmail: userProfile?.email || '',
        customerAddress: bookingDoctor.address.trim().slice(0, 240),
        paymentMethod: bookingPaymentMethod,
        amountEgp: clinicVisitAmountEgp,
        transferDraft: bookingTransferDraft,
      }).catch(() => {});
      setBookingTransferDraft(DEFAULT_SERVICE_TRANSFER_DRAFT);
      triggerHaptic('success');
      setConfirmedBooking({
        id: bookingId,
        bookingNumber,
        doctorId: bookingDoctor.id,
        doctorName: bookingDoctor.doctorName.trim().slice(0, 120),
        doctorSpecialty: bookingDoctor.specialty.trim().slice(0, 80),
        clinicAddress: bookingDoctor.address.trim().slice(0, 300),
        clinicPhone: bookingDoctor.clinicPhone.trim().slice(0, 25),
        doctorOwnerUid: bookingDoctor.submittedByUid,
        patientId: userUid,
        patientName: cleanName,
        patientPhone: cleanPhone,
        paymentMethod: bookingPaymentMethod,
        visitType,
        preferredDate: cleanDate,
        patientNotes: cleanNotes,
        status: 'pending',
        statusNote: '',
        confirmedVisitDate: '',
        confirmedVisitTime: '',
        queueNumber: 0,
        attendanceStatus: 'unconfirmed',
        voiceNoteDataUrl: bookingVoiceDataUrl || undefined,
        voiceNoteDurationSec: bookingVoiceDataUrl ? bookingVoiceDurationSec : undefined,
        doctorSeen: false,
        patientConfirmationSeen: false,
      });
    } catch (err) {
      setBookingError('تعذر إتمام الحجز حالياً. يرجى المحاولة مرة أخرى.');
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setSubmittingBooking(false);
    }
  }

  function openPatientCancelModal(booking: ClinicBooking) {
    setCancellingBooking(booking);
    setCancelReasonDraft('');
  }

  async function handleConfirmPatientCancel(e: React.FormEvent) {
    e.preventDefault();
    if (!userUid || !cancellingBooking) return;
    if (
      cancellingBooking.patientId !== userUid ||
      (cancellingBooking.status !== 'pending' && cancellingBooking.status !== 'confirmed')
    ) {
      return;
    }

    setUpdatingBookingId(cancellingBooking.id);
    const path = `clinicBookings/${cancellingBooking.id}`;
    try {
      await updateDoc(doc(db, 'clinicBookings', cancellingBooking.id), {
        status: 'cancelled',
        cancellationReason:
          cancelReasonDraft.trim().slice(0, 200) || 'تم إلغاء الحجز بواسطة المريض',
        cancelledByRole: 'patient',
        doctorSeen: false,
        updatedAt: serverTimestamp(),
      });
      triggerHaptic('light');
      setCancellingBooking(null);
      setCancelReasonDraft('');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setUpdatingBookingId(null);
    }
  }

  async function handlePatientConfirmAttendance(booking: ClinicBooking) {
    if (!userUid || booking.patientId !== userUid || booking.status !== 'confirmed') return;
    setUpdatingBookingId(booking.id);
    const path = `clinicBookings/${booking.id}`;
    try {
      await updateDoc(doc(db, 'clinicBookings', booking.id), {
        attendanceStatus: 'confirmed_coming',
        patientConfirmationSeen: true,
        doctorSeen: false,
        updatedAt: serverTimestamp(),
      });
      triggerHaptic('success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setUpdatingBookingId(null);
    }
  }

  async function handleMarkPatientConfirmationSeen(booking: ClinicBooking) {
    if (!userUid || booking.patientId !== userUid || booking.patientConfirmationSeen) return;
    setUpdatingBookingId(booking.id);
    const path = `clinicBookings/${booking.id}`;
    try {
      await updateDoc(doc(db, 'clinicBookings', booking.id), {
        patientConfirmationSeen: true,
        updatedAt: serverTimestamp(),
      });
      triggerHaptic('light');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setUpdatingBookingId(null);
    }
  }

  async function handleSaveAttachedVoiceNote() {
    if (!userUid || !voiceAttachBooking || !attachVoiceDataUrl) return;
    setUpdatingBookingId(voiceAttachBooking.id);
    const path = `clinicBookings/${voiceAttachBooking.id}`;
    try {
      await updateDoc(doc(db, 'clinicBookings', voiceAttachBooking.id), {
        voiceNoteDataUrl: attachVoiceDataUrl,
        voiceNoteDurationSec: Math.max(1, Math.min(60, Math.round(attachVoiceDurationSec))),
        doctorSeen: false,
        updatedAt: serverTimestamp(),
      });
      triggerHaptic('success');
      setVoiceAttachBooking(null);
      setAttachVoiceDataUrl('');
      setAttachVoiceDurationSec(0);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setUpdatingBookingId(null);
    }
  }

  function openDoctorConfirmModal(booking: ClinicBooking) {
    const targetDate = booking.confirmedVisitDate || booking.preferredDate || getTodayIsoDate();
    setConfirmingBooking(booking);
    setConfirmVisitDate(targetDate);
    setConfirmVisitTime(booking.confirmedVisitTime || '');
    setConfirmQueueNumber(
      booking.queueNumber && booking.queueNumber > 0
        ? booking.queueNumber
        : suggestNextQueueNumber(booking.doctorId, targetDate, booking.id)
    );
    setConfirmDoctorNote(booking.statusNote || '');
    setConfirmFormError(null);
    setDoctorConfirmedResult(null);
  }

  async function handleSubmitDoctorConfirmation(e: React.FormEvent) {
    e.preventDefault();
    if (!userUid || !confirmingBooking) return;

    const cleanDate = confirmVisitDate.trim().slice(0, 30);
    const cleanTime = confirmVisitTime.trim().slice(0, 100);
    const cleanNote = confirmDoctorNote.trim().slice(0, 300);
    const safeQueue = Math.max(0, Math.min(500, Math.round(Number(confirmQueueNumber) || 0)));

    if (cleanDate.length < 6) {
      setConfirmFormError('يرجى تحديد تاريخ الزيارة المؤكد.');
      return;
    }
    if (cleanTime.length < 2) {
      setConfirmFormError('يرجى إدخال ميعاد الزيارة (مثال: الساعة 6:30 مساءً).');
      return;
    }

    setUpdatingBookingId(confirmingBooking.id);
    setConfirmFormError(null);
    const path = `clinicBookings/${confirmingBooking.id}`;
    const resolvedNote =
      cleanNote ||
      `تم تأكيد الحجز وميعاد الزيارة يوم ${cleanDate} الساعة ${cleanTime}${
        safeQueue > 0 ? ` — رقم الدور #${safeQueue}` : ''
      }`;

    try {
      await updateDoc(doc(db, 'clinicBookings', confirmingBooking.id), {
        status: 'confirmed',
        confirmedVisitDate: cleanDate,
        confirmedVisitTime: cleanTime,
        queueNumber: safeQueue,
        statusNote: resolvedNote,
        confirmedAt: serverTimestamp(),
        doctorSeen: true,
        patientConfirmationSeen: false,
        updatedAt: serverTimestamp(),
      });
      triggerHaptic('success');
      setDoctorConfirmedResult({
        ...confirmingBooking,
        status: 'confirmed',
        confirmedVisitDate: cleanDate,
        confirmedVisitTime: cleanTime,
        queueNumber: safeQueue,
        statusNote: resolvedNote,
        doctorSeen: true,
        patientConfirmationSeen: false,
      });
    } catch (err) {
      setConfirmFormError('تعذر تأكيد الحجز حالياً. يرجى المحاولة مرة أخرى.');
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setUpdatingBookingId(null);
    }
  }

  function openPrescriptionModal(booking: ClinicBooking) {
    setPrescriptionBooking(booking);
    setPostVisitSummaryDraft(booking.postVisitSummary || '');
    setPrescriptionTextDraft(booking.prescriptionText || '');
    setFollowUpDateDraft(booking.followUpDate || '');
    setPrescriptionError(null);
  }

  async function handleSubmitPrescription(e: React.FormEvent) {
    e.preventDefault();
    if (!userUid || !prescriptionBooking) return;
    setUpdatingBookingId(prescriptionBooking.id);
    setPrescriptionError(null);
    const path = `clinicBookings/${prescriptionBooking.id}`;

    try {
      await updateDoc(doc(db, 'clinicBookings', prescriptionBooking.id), {
        status: 'completed',
        postVisitSummary: postVisitSummaryDraft.trim().slice(0, 800),
        prescriptionText: prescriptionTextDraft.trim().slice(0, 1000),
        followUpDate: followUpDateDraft.trim().slice(0, 30),
        statusNote: 'تم إتمام الكشف وحفظ الملخص الطبي والروشتة في حساب المريض',
        doctorSeen: true,
        updatedAt: serverTimestamp(),
      });
      triggerHaptic('success');
      setPrescriptionBooking(null);
    } catch (err) {
      setPrescriptionError('تعذر حفظ الروشتة والملخص الطبي حالياً.');
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setUpdatingBookingId(null);
    }
  }

  async function handleDoctorUpdateBookingStatus(
    booking: ClinicBooking,
    nextStatus: ClinicBookingStatus
  ) {
    if (!userUid) return;
    setUpdatingBookingId(booking.id);
    const path = `clinicBookings/${booking.id}`;
    try {
      const payload: Record<string, unknown> = {
        status: nextStatus,
        doctorSeen: true,
        statusNote:
          nextStatus === 'confirmed'
            ? 'تم تأكيد الموعد من العيادة'
            : nextStatus === 'completed'
              ? 'تم إتمام الكشف بنجاح'
              : 'تم إلغاء الموعد من العيادة',
        updatedAt: serverTimestamp(),
      };
      if (nextStatus === 'cancelled') {
        payload.cancelledByRole = 'doctor';
        payload.cancellationReason = 'تم إلغاء الموعد من قِبل العيادة';
      }
      await updateDoc(doc(db, 'clinicBookings', booking.id), payload);
      triggerHaptic('success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setUpdatingBookingId(null);
    }
  }

  // Doctor registration, schedule editing, and off-days toggling live inside ClinicDoctorRegisterTab.

  function handleCopyPrescription(booking: ClinicBooking) {
    const text = [booking.prescriptionText, booking.postVisitSummary]
      .filter(Boolean)
      .join('\n');
    if (!text) return;
    try {
      void navigator.clipboard?.writeText(text);
    } catch {
      // ignore clipboard restriction
    }
    setCopiedBookingId(booking.id);
    window.setTimeout(() => {
      setCopiedBookingId((prev) => (prev === booking.id ? null : prev));
    }, 2500);
  }

  function handleOrderFromSanadPharmacy(booking: ClinicBooking) {
    handleCopyPrescription(booking);
    onOpenPharmacy?.(booking.prescriptionText || booking.postVisitSummary || '');
  }

  const todayIso = getTodayIsoDate();

  return (
    <div className="space-y-6">
      {/* Hero Banner with Free Community Service Reminder */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-l from-[#13202C] via-[#173242] to-[#0F4C5C] text-white border border-teal-900/40 shadow-sm p-6 sm:p-8">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-extrabold">
                <HeartHandshake className="w-3.5 h-3.5" />
                <span>خدمة مجتمعية مجانية تماماً 100%</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 text-amber-200 text-[11px] font-bold">
                <Sparkles className="w-3 h-3" />
                <span>دردشة حية · رسائل صوتية · روشتة رقمية</span>
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
                <Stethoscope className="w-6 h-6 text-emerald-300" />
              </div>
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                  سند عيادة
                </h1>
                <p className="text-xs sm:text-sm text-teal-100/90 mt-0.5">
                  احجز كشفك الجديد أو استشارتك الطبية عند نخبة الأطباء المعتمدين مع رقم دور مؤكد
                  ودردشة حية ورسائل صوتية مجاناً
                </p>
              </div>
            </div>

            {/* Mandatory Free Community Role Reminder Box */}
            <div className="rounded-xl bg-white/10 backdrop-blur-xs border border-emerald-300/30 p-3.5 text-xs sm:text-sm leading-relaxed text-emerald-50 flex items-start gap-2.5">
              <HeartHandshake className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
              <div>
                <strong className="text-white font-extrabold">
                  تذكير هام: خدمة «سند عيادة» مجانية تماماً!
                </strong>{' '}
                حجز الكشف والاستشارة للمستخدمين وتسجيل العيادات للأطباء عبر «سند عيادة»{' '}
                <strong className="text-amber-300">بدون أي رسوم أو عمولات نهائياً</strong>، وذلك
                انطلاقاً من <strong className="text-white">الدور المجتمعي الذي يقدمه سند</strong>{' '}
                لخدمة الموظفين وأسرهم والمجتمع.
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSubTab('register_doctor')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs sm:text-sm font-extrabold shadow-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              <span>هل أنت طبيب؟ أضف عيادتك مجاناً</span>
            </button>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/20 transition-colors cursor-pointer"
            >
              <span>العودة للمتجر الرئيسي</span>
            </button>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* AUTOMATIC UPCOMING APPOINTMENT REMINDER BANNER (TODAY / TOMORROW) */}
      {/* ================================================================= */}
      {upcomingReminders.length > 0 && (
        <section className="space-y-2.5">
          {upcomingReminders.map(({ booking: bk, info }) => (
            <div
              key={`rem_${bk.id}`}
              className={`rounded-2xl border-2 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs ${
                info.urgency === 'today'
                  ? 'bg-amber-50 border-amber-400 text-[#13202C]'
                  : 'bg-emerald-50 border-emerald-300 text-[#13202C]'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                    info.urgency === 'today'
                      ? 'bg-amber-500 text-white'
                      : 'bg-emerald-600 text-white'
                  }`}
                >
                  <BellRing className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-[11px] font-extrabold ${
                        info.urgency === 'today'
                          ? 'bg-amber-500 text-white'
                          : 'bg-emerald-700 text-white'
                      }`}
                    >
                      تذكير تلقائي: {info.label}
                    </span>
                    {(bk.queueNumber ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#13202C] text-amber-300 text-[11px] font-extrabold font-mono-nums">
                        <Hash className="w-3 h-3" />
                        <span>رقم الدور: {bk.queueNumber}</span>
                      </span>
                    )}
                    {bk.attendanceStatus === 'confirmed_coming' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 border border-emerald-300 text-emerald-900 text-[11px] font-extrabold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>تم تأكيد حضورك ✓</span>
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-extrabold text-[#13202C]">
                    موعدك مع {formatDoctorTitle(bk.doctorName)} ({bk.doctorSpecialty}) —{' '}
                    <span className="font-mono-nums">
                      {bk.confirmedVisitDate || bk.preferredDate}
                    </span>
                    {bk.confirmedVisitTime ? ` · الساعة ${bk.confirmedVisitTime}` : ''}
                  </div>
                  <div className="text-xs text-slate-600">
                    العنوان: {bk.clinicAddress}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {bk.attendanceStatus !== 'confirmed_coming' && (
                  <button
                    type="button"
                    disabled={updatingBookingId === bk.id}
                    onClick={() => void handlePatientConfirmAttendance(bk)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold disabled:opacity-50 cursor-pointer transition-colors"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>تأكيد الحضور ✓</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={updatingBookingId === bk.id}
                  onClick={() => openPatientCancelModal(bk)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-300 text-xs font-extrabold disabled:opacity-50 cursor-pointer transition-colors"
                >
                  <XCircle className="w-4 h-4" />
                  <span>الاعتذار المبكر / إلغاء</span>
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Internal Sanad Clinic Sub-Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('browse')}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
              subTab === 'browse'
                ? 'bg-[#13202C] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#13202C]'
            }`}
          >
            <Stethoscope className="w-4 h-4" />
            <span>الأطباء والعيادات ({allClinicDoctors.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('register_doctor')}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
              subTab === 'register_doctor'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            <span>إضافة دكتور / إدارة عيادتي</span>
            {mySubmittedDoctors.length > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full font-mono-nums text-[10px] font-bold leading-none ${
                  subTab === 'register_doctor'
                    ? 'bg-white/20 text-white'
                    : 'bg-emerald-700 text-white'
                }`}
              >
                {mySubmittedDoctors.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (!userUid) {
                onRequestAuth('عرض حجوزاتك في سند عيادة');
                return;
              }
              setSubTab('my_bookings');
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
              subTab === 'my_bookings'
                ? 'bg-[#C86D24] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#13202C]'
            }`}
          >
            <CalendarCheck2 className="w-4 h-4" />
            <span>
              حجوزاتي {myBookings.length > 0 ? `(${myBookings.length})` : ''}
            </span>
            {incomingClinicBookings.filter((b) => b.status === 'pending').length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white font-mono-nums text-[10px] font-bold leading-none">
                {incomingClinicBookings.filter((b) => b.status === 'pending').length} جديد لعيادتك
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (!userUid) {
                onRequestAuth('الدردشة الحية مع العيادات');
                return;
              }
              setSubTab('clinic_chats');
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
              subTab === 'clinic_chats'
                ? 'bg-teal-700 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#13202C]'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>دردشات العيادة ({mergedChats.length})</span>
            {totalUnreadChats > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white font-mono-nums text-[10px] font-bold leading-none">
                {totalUnreadChats}
              </span>
            )}
          </button>
        </div>

        <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
          <HeartHandshake className="w-3.5 h-3.5 shrink-0" />
          <span>الحجز مجاني تماماً · دور مجتمعي من سند</span>
        </div>
      </div>

      {/* ======================================================== */}
      {/* SUB-TAB 1: BROWSE APPROVED DOCTORS & BOOK APPOINTMENT    */}
      {/* ======================================================== */}
      {subTab === 'browse' && (
        <div className="space-y-5">
          {/* Search & Specialty Filter Bar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث باسم الدكتور، التخصص (باطنة، أطفال، أسنان...)، أو العنوان..."
                  className="w-full pr-10 pl-4 py-2.5 text-sm bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 focus:bg-white transition-colors"
                />
              </div>
              {availableSpecialties.length > 0 && (
                <select
                  value={selectedSpecialty}
                  onChange={(e) => setSelectedSpecialty(e.target.value)}
                  aria-label="تصفية حسب التخصص"
                  className="px-3.5 py-2.5 text-xs font-bold bg-[#F8F9FA] border border-slate-200 rounded-xl text-[#13202C] focus:outline-none focus:border-emerald-600 cursor-pointer"
                >
                  <option value="all">جميع التخصصات ({allClinicDoctors.length})</option>
                  {availableSpecialties.map((spec) => (
                    <option key={spec} value={spec}>
                      {spec}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Account Status Filter (Live Linked vs Matrouh Directory) */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDirectoryFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer ${
                    directoryFilter === 'all'
                      ? 'bg-[#13202C] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  الكل ({allClinicDoctors.length})
                </button>
                {approvedDoctors.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setDirectoryFilter('linked')}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer ${
                      directoryFilter === 'linked'
                        ? 'bg-emerald-700 text-white'
                        : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                    }`}
                  >
                    حجز إلكتروني مباشر ({approvedDoctors.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDirectoryFilter('directory')}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer ${
                    directoryFilter === 'directory'
                      ? 'bg-sky-700 text-white'
                      : 'bg-sky-50 text-sky-800 border border-sky-200 hover:bg-sky-100'
                  }`}
                >
                  دليل مطروح الطبي ({directoryOnlyCount})
                </button>
              </div>
              <span className="text-[11px] text-slate-500 font-semibold">
                يتم تفعيل تنبيهات الحجز الفوري لكل طبيب فور ربط حسابه
              </span>
            </div>

            {availableSpecialties.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedSpecialty('all')}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    selectedSpecialty === 'all'
                      ? 'bg-[#13202C] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  كل التخصصات ({allClinicDoctors.length})
                </button>
                {availableSpecialties.map((spec) => (
                  <button
                    key={spec}
                    type="button"
                    onClick={() => setSelectedSpecialty(spec)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      selectedSpecialty === spec
                        ? 'bg-emerald-700 text-white'
                        : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                    }`}
                  >
                    {spec}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Approved & Matrouh Directory Doctors Grid */}
          {loadingDoctors && allClinicDoctors.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3">
              <div className="w-8 h-8 rounded-full border-2 border-slate-200 border-t-emerald-600 animate-spin mx-auto" />
              <p className="text-xs font-semibold text-slate-500">جاري تحميل قائمة الأطباء المعتمدين...</p>
            </div>
          ) : filteredDoctors.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
                <Stethoscope className="w-7 h-7" />
              </div>
              <div className="space-y-1 max-w-md mx-auto">
                <h2 className="font-display text-lg font-bold text-[#13202C]">
                  {approvedDoctors.length === 0
                    ? 'قريباً — بانتظار اعتماد أول الأطباء في سند عيادة'
                    : 'لا توجد نتائج مطابقة لبحثك حالياً'}
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {approvedDoctors.length === 0
                    ? 'إذا كنت طبيباً وترغب في الانضمام لخدمة «سند عيادة» المجتمعية المجانية، يمكنك تسجيل بيانات عيادتك الآن ليتم اعتمادها وإظهارها للمستخدمين للحجز.'
                    : 'جرّب تغيير كلمة البحث أو اختيار «الكل» لعرض جميع التخصصات المتاحة.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {allClinicDoctors.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedSpecialty('all');
                      setDirectoryFilter('all');
                    }}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#13202C] text-xs font-bold cursor-pointer"
                  >
                    عرض جميع الأطباء والعيادات
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSubTab('register_doctor')}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>إضافة دكتور الآن (مجاناً)</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredDoctors.map((doctor) => {
                const isDirectory = 'isDirectoryEntry' in doctor && doctor.isDirectoryEntry;
                const entityType =
                  'entityType' in doctor ? doctor.entityType : ('doctor' as const);
                const extraPhones =
                  'extraPhones' in doctor && doctor.extraPhones ? doctor.extraPhones : [];
                const allPhones = [doctor.clinicPhone, ...extraPhones].filter((p) =>
                  Boolean(p && p.trim())
                );
                const primaryMobile = allPhones.find((p) => /^01\d{9}$/.test(p.trim()));
                const checkupFee = doctor.checkupFeeEgp ?? 0;
                const consultationFee = doctor.consultationFeeEgp ?? 0;
                const discountPct = doctor.sanadDiscountPercent ?? 0;
                const checkupAfterDiscount = computeDiscountedPrice(checkupFee, discountPct);
                const consultAfterDiscount = computeDiscountedPrice(consultationFee, discountPct);
                const isClosedToday = (doctor.closedDates || []).includes(todayIso);
                const workingDayLabels = (doctor.workingDays || [])
                  .map((k) => CLINIC_WORKING_DAYS.find((w) => w.key === k)?.label)
                  .filter(Boolean);

                return (
                  <article
                    key={doctor.id}
                    className={`bg-white border rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-2xs hover:shadow-md transition-all ${
                      isDirectory
                        ? 'border-slate-200 hover:border-sky-400'
                        : 'border-slate-200 hover:border-emerald-400'
                    }`}
                  >
                    <div className="space-y-3.5">
                      {/* Top Status Badge Strip */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {isDirectory ? (
                          <>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-sky-50 border border-sky-200 text-sky-900 text-[10px] font-extrabold">
                              <Building2 className="w-3 h-3 text-sky-700" />
                              <span>دليل مطروح الطبي</span>
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-[10px] font-bold shrink-0">
                              بانتظار ربط حساب الطبيب
                            </span>
                          </>
                        ) : (
                          <>
                            {doctor.communityPartnerBadge !== false ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-gradient-to-l from-amber-50 to-emerald-50 border border-amber-300/80 text-[#9A4E12] text-[10px] font-extrabold">
                                <Award className="w-3.5 h-3.5 text-[#C86D24]" />
                                <span>شريك سند المجتمعي</span>
                              </span>
                            ) : (
                              <span />
                            )}
                            <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-extrabold shrink-0">
                              حجز التطبيق مجاني
                            </span>
                          </>
                        )}
                      </div>

                      {/* Doctor / Facility Header */}
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 ${
                            entityType === 'hospital' || entityType === 'center'
                              ? 'bg-gradient-to-br from-sky-50 to-blue-100 border-sky-200 text-sky-700'
                              : entityType === 'lab'
                                ? 'bg-gradient-to-br from-violet-50 to-indigo-100 border-violet-200 text-violet-700'
                                : 'bg-gradient-to-br from-emerald-50 to-teal-100 border-emerald-200 text-emerald-700'
                          }`}
                        >
                          {entityType === 'hospital' || entityType === 'center' ? (
                            <Building2 className="w-6 h-6" />
                          ) : entityType === 'lab' ? (
                            <FlaskConical className="w-6 h-6" />
                          ) : (
                            <Stethoscope className="w-6 h-6" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h3 className="font-display text-base font-extrabold text-[#13202C] leading-snug">
                              {formatDoctorTitle(doctor.doctorName)}
                            </h3>
                            {!isDirectory && (
                              <BadgeCheck
                                className="w-4 h-4 text-emerald-600 shrink-0"
                                aria-label="طبيب معتمد ومربوط بحساب في سند"
                              />
                            )}
                          </div>
                          <span className="inline-block mt-1 px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                            {doctor.specialty}
                          </span>
                        </div>
                      </div>

                      {/* Clinic Fees & Optional Sanad User Discount */}
                      {(checkupFee > 0 || consultationFee > 0 || discountPct > 0) && (
                        <div className="rounded-xl bg-amber-50/70 border border-amber-200/90 p-3 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                              {checkupFee > 0 && (
                                <span className="font-bold text-[#13202C]">
                                  الكشف:{' '}
                                  {discountPct > 0 ? (
                                    <>
                                      <span className="line-through text-slate-400 font-mono-nums text-[11px] ml-1">
                                        {checkupFee}
                                      </span>
                                      <strong className="font-mono-nums text-emerald-800">
                                        {checkupAfterDiscount} ج.م
                                      </strong>
                                    </>
                                  ) : (
                                    <strong className="font-mono-nums">{checkupFee} ج.م</strong>
                                  )}
                                </span>
                              )}
                              {consultationFee > 0 && (
                                <span className="font-bold text-[#13202C]">
                                  الاستشارة:{' '}
                                  {discountPct > 0 ? (
                                    <>
                                      <span className="line-through text-slate-400 font-mono-nums text-[11px] ml-1">
                                        {consultationFee}
                                      </span>
                                      <strong className="font-mono-nums text-emerald-800">
                                        {consultAfterDiscount} ج.م
                                      </strong>
                                    </>
                                  ) : (
                                    <strong className="font-mono-nums">{consultationFee} ج.م</strong>
                                  )}
                                </span>
                              )}
                            </div>

                            {discountPct > 0 && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#C86D24] text-white text-[10px] font-extrabold font-mono-nums">
                                <Percent className="w-3 h-3" />
                                <span>خصم عملاء سند {discountPct}%</span>
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-amber-900/90">
                            الدفع في العيادة عند الحضور · الحجز عبر تطبيق سند مجاني 100%
                          </div>
                        </div>
                      )}

                      {/* Clinic Details */}
                      <div className="space-y-2 text-xs text-slate-600 bg-[#F8F9FA] rounded-xl p-3 border border-slate-100">
                        <div className="flex items-start gap-2">
                          <MapPin className="w-4 h-4 text-[#C86D24] shrink-0 mt-0.5" />
                          <span className="leading-relaxed">
                            <strong className="text-[#13202C]">العنوان:</strong> {doctor.address}
                          </span>
                        </div>
                        <div className="flex items-start gap-2">
                          <Phone className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <strong className="text-[#13202C]">رقم الهاتف:</strong>
                            {allPhones.length > 0 ? (
                              allPhones.map((ph) => (
                                <a
                                  key={ph}
                                  href={`tel:${ph}`}
                                  dir="ltr"
                                  className="font-mono-nums font-bold text-emerald-700 hover:underline inline-block"
                                >
                                  {ph}
                                </a>
                              ))
                            ) : (
                              <span className="text-slate-400 font-semibold">غير متوفر حالياً</span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-start gap-2">
                          <Clock className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                          <span className="leading-relaxed">
                            <strong className="text-[#13202C]">
                              {isDirectory ? 'المواعيد:' : 'مواعيد فتح الحجز:'}
                            </strong>{' '}
                            {doctor.bookingHours}
                          </span>
                        </div>
                        {workingDayLabels.length > 0 && (
                          <div className="flex items-start gap-2 pt-0.5">
                            <Calendar className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                            <span className="leading-relaxed">
                              <strong className="text-[#13202C]">أيام العمل:</strong>{' '}
                              {workingDayLabels.join(' · ')}
                              {(doctor.dailyBookingLimit ?? 0) > 0 && (
                                <span className="text-[11px] text-slate-500">
                                  {' '}
                                  (حد يومي: {doctor.dailyBookingLimit} كشف)
                                </span>
                              )}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Vacation / Closed Today Notice */}
                      {(isClosedToday || doctor.vacationNote) && (
                        <div className="rounded-lg bg-rose-50 border border-rose-200 p-2.5 text-[11px] text-rose-800 flex items-start gap-2">
                          <CalendarOff className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                          <div className="space-y-0.5">
                            {isClosedToday && (
                              <div className="font-extrabold">
                                حجز اليوم مغلق (إجازة أو اكتمال العدد) — يمكنك الحجز ليوم آخر
                              </div>
                            )}
                            {doctor.vacationNote && <div>{doctor.vacationNote}</div>}
                          </div>
                        </div>
                      )}

                      {doctor.notes && (
                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                          {doctor.notes}
                        </p>
                      )}
                    </div>

                    {/* Card Actions */}
                    {isDirectory ? (
                      <div className="space-y-2 pt-2 border-t border-slate-100">
                        {allPhones.length > 0 ? (
                          <div
                            className={`grid gap-2 ${primaryMobile ? 'grid-cols-2' : 'grid-cols-1'}`}
                          >
                            <a
                              href={`tel:${allPhones[0]}`}
                              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-extrabold transition-colors"
                            >
                              <Phone className="w-3.5 h-3.5 text-amber-400" />
                              <span>اتصال للحجز</span>
                            </a>
                            {primaryMobile && (
                              <a
                                href={buildWhatsAppUrl(
                                  primaryMobile,
                                  `مرحباً، أرغب في الاستفسار عن مواعيد الحجز في ${formatDoctorTitle(doctor.doctorName)} عبر تطبيق سند.`
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-extrabold transition-colors"
                              >
                                <MessageCircle className="w-3.5 h-3.5 text-emerald-700" />
                                <span>واتساب العيادة</span>
                              </a>
                            )}
                          </div>
                        ) : (
                          <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-600 text-center">
                            الحجز الإلكتروني سيتفعّل فور ربط حساب الطبيب في سند
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => handleLinkDirectoryDoctor(doctor)}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-[11px] font-extrabold transition-colors cursor-pointer"
                        >
                          <Link2 className="w-3.5 h-3.5 text-sky-700" />
                          <span>ربط حساب الطبيب لتفعيل تنبيهات الحجز</span>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2 pt-2 border-t border-slate-100">
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => openBookingModal(doctor, 'new_visit')}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-extrabold transition-colors cursor-pointer"
                          >
                            <Calendar className="w-3.5 h-3.5 text-amber-400" />
                            <span>حجز كشف جديد</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openBookingModal(doctor, 'consultation')}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-extrabold transition-colors cursor-pointer"
                          >
                            <CalendarCheck2 className="w-3.5 h-3.5 text-emerald-700" />
                            <span>حجز استشارة</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => openLiveChatWithDoctor(doctor)}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 text-xs font-extrabold transition-colors cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5 text-teal-700" />
                          <Mic className="w-3.5 h-3.5 text-teal-700" />
                          <span>دردشة حية / رسالة صوتية مع العيادة</span>
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* SUB-TAB 2: ADD DOCTOR & MANAGE MY CLINIC SCHEDULE        */}
      {/* ======================================================== */}
      {subTab === 'register_doctor' && (
        <ClinicDoctorRegisterTab
          userUid={userUid}
          userProfile={userProfile}
          isSupervisor={isSupervisor}
          todayIso={todayIso}
          mySubmittedDoctors={mySubmittedDoctors}
          prefillDirectoryDoctor={prefillDirectoryDoctor}
          onClearPrefill={() => setPrefillDirectoryDoctor(null)}
          onRequestAuth={onRequestAuth}
        />
      )}

      {/* ======================================================== */}
      {/* SUB-TAB 3: MY BOOKINGS & MY CLINIC INCOMING BOOKINGS     */}
      {/* ======================================================== */}
      {subTab === 'my_bookings' && (
        <div className="space-y-6">
          {/* Doctor's Incoming Bookings Section */}
          {hasApprovedOwnClinic && (
            <section className="bg-white border-2 border-emerald-300 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-extrabold text-[#13202C] flex items-center gap-2 flex-wrap">
                      <span>حجوزات المرضى في عيادتي ({incomingClinicBookings.length})</span>
                      {incomingClinicBookings.filter((b) => b.status === 'pending').length > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white font-mono-nums text-[11px] font-extrabold">
                          {incomingClinicBookings.filter((b) => b.status === 'pending').length}{' '}
                          بانتظار التأكيد
                        </span>
                      )}
                    </h2>
                    <p className="text-xs text-slate-500">
                      أكّد الموعد مع رقم الدور المتسلسل، واستمع لرسائل المرضى الصوتية، واحفظ الروشتة
                      الرقمية بعد الكشف
                    </p>
                  </div>
                </div>
              </div>

              {incomingClinicBookings.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">
                  لا توجد حجوزات واردة لعيادتك حتى الآن.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {incomingClinicBookings.map((bk) => {
                    const statusMeta = CLINIC_BOOKING_STATUS_META[bk.status];
                    const visitMeta = CLINIC_VISIT_TYPE_LABELS[bk.visitType];
                    return (
                      <div
                        key={bk.id}
                        className={`rounded-xl border p-4 space-y-3 ${
                          bk.status === 'pending'
                            ? 'border-amber-300 bg-amber-50/40'
                            : bk.status === 'cancelled'
                              ? 'border-rose-200 bg-rose-50/30'
                              : 'border-emerald-200/80 bg-emerald-50/30'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono-nums text-xs font-extrabold text-[#C86D24]">
                                {bk.bookingNumber}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-white border border-emerald-200 text-emerald-900 text-[11px] font-bold">
                                {visitMeta.label}
                              </span>
                              {(bk.queueNumber ?? 0) > 0 && (
                                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-[#13202C] text-amber-300 font-mono-nums text-[11px] font-extrabold">
                                  <Hash className="w-3 h-3" />
                                  <span>دور {bk.queueNumber}</span>
                                </span>
                              )}
                              {bk.status === 'pending' && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-extrabold">
                                  <BellRing className="w-3 h-3" />
                                  <span>طلب جديد</span>
                                </span>
                              )}
                              {bk.attendanceStatus === 'confirmed_coming' &&
                                bk.status === 'confirmed' && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>المريض أكد حضوره ✓</span>
                                  </span>
                                )}
                            </div>
                            <div className="text-sm font-extrabold text-[#13202C] mt-1">
                              المريض: {bk.patientName}
                            </div>
                            <div className="text-xs text-slate-600 mt-0.5">
                              الهاتف:{' '}
                              <a
                                href={`tel:${bk.patientPhone}`}
                                dir="ltr"
                                className="font-mono-nums font-bold text-emerald-700 hover:underline inline-block"
                              >
                                {bk.patientPhone}
                              </a>{' '}
                              · التاريخ المطلوب:{' '}
                              <strong className="font-mono-nums">{bk.preferredDate}</strong>
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${statusMeta.bgClass} ${statusMeta.textClass}`}
                          >
                            {statusMeta.label}
                          </span>
                        </div>

                        {(bk.confirmedVisitDate || bk.confirmedVisitTime) && (
                          <div className="rounded-lg bg-emerald-100/70 border border-emerald-300 p-2.5 text-xs text-emerald-950 space-y-0.5">
                            <div className="font-extrabold flex items-center gap-1.5 text-emerald-900">
                              <CalendarCheck2 className="w-3.5 h-3.5 text-emerald-700" />
                              <span>ميعاد الزيارة المؤكد والمُرسل للمريض:</span>
                            </div>
                            <div>
                              التاريخ:{' '}
                              <strong className="font-mono-nums">
                                {bk.confirmedVisitDate || bk.preferredDate}
                              </strong>
                              {bk.confirmedVisitTime && (
                                <>
                                  {' '}
                                  · الساعة: <strong>{bk.confirmedVisitTime}</strong>
                                </>
                              )}
                              {(bk.queueNumber ?? 0) > 0 && (
                                <>
                                  {' '}
                                  · الدور: <strong className="font-mono-nums">#{bk.queueNumber}</strong>
                                </>
                              )}
                            </div>
                            {bk.statusNote && (
                              <div className="text-[11px] text-emerald-900/90">{bk.statusNote}</div>
                            )}
                          </div>
                        )}

                        {bk.status === 'cancelled' && bk.cancellationReason && (
                          <div className="rounded-lg bg-rose-50 border border-rose-200 p-2.5 text-xs text-rose-800">
                            <strong>
                              سبب الإلغاء (
                              {bk.cancelledByRole === 'patient' ? 'بواسطة المريض' : 'العيادة'}):
                            </strong>{' '}
                            {bk.cancellationReason}
                          </div>
                        )}

                        {bk.patientNotes && (
                          <div className="text-xs text-slate-700 bg-white rounded-lg p-2.5 border border-slate-100">
                            ملاحظات المريض: {bk.patientNotes}
                          </div>
                        )}

                        {/* Voice Note from Patient */}
                        {bk.voiceNoteDataUrl && (
                          <div className="rounded-lg bg-teal-50 border border-teal-200 p-2.5 space-y-1.5">
                            <div className="text-[11px] font-extrabold text-teal-900 flex items-center gap-1.5">
                              <Volume2 className="w-3.5 h-3.5 text-teal-700" />
                              <span>
                                رسالة صوتية من المريض ({formatDurationBadge(bk.voiceNoteDurationSec)})
                              </span>
                            </div>
                            <audio
                              controls
                              src={bk.voiceNoteDataUrl}
                              className="w-full h-9"
                              preload="metadata"
                            />
                          </div>
                        )}

                        {/* Saved Digital Prescription Preview for Doctor */}
                        {(bk.postVisitSummary || bk.prescriptionText) && (
                          <div className="rounded-lg bg-sky-50 border border-sky-200 p-2.5 text-xs text-sky-950 space-y-1">
                            <div className="font-extrabold flex items-center gap-1.5 text-sky-900">
                              <FileText className="w-3.5 h-3.5" />
                              <span>الملخص الطبي والروشتة المحفوظة للمريض</span>
                            </div>
                            {bk.postVisitSummary && <div>{bk.postVisitSummary}</div>}
                            {bk.prescriptionText && (
                              <div className="whitespace-pre-wrap font-semibold text-slate-800 bg-white/80 rounded p-2 border border-sky-100">
                                {bk.prescriptionText}
                              </div>
                            )}
                            {bk.followUpDate && (
                              <div className="text-[11px] text-sky-800">
                                موعد المتابعة المقترح: <strong className="font-mono-nums">{bk.followUpDate}</strong>
                              </div>
                            )}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {bk.status !== 'completed' && bk.status !== 'cancelled' && (
                            <>
                              <button
                                type="button"
                                disabled={updatingBookingId === bk.id}
                                onClick={() => openDoctorConfirmModal(bk)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-extrabold disabled:opacity-50 cursor-pointer"
                              >
                                <Send className="w-3.5 h-3.5" />
                                <span>
                                  {bk.status === 'pending'
                                    ? 'تأكيد الحجز ورقم الدور'
                                    : 'تعديل الميعاد / الدور'}
                                </span>
                              </button>
                              <button
                                type="button"
                                disabled={updatingBookingId === bk.id}
                                onClick={() => openPrescriptionModal(bk)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold disabled:opacity-50 cursor-pointer"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                <span>تم الكشف / الروشتة</span>
                              </button>
                              <button
                                type="button"
                                disabled={updatingBookingId === bk.id}
                                onClick={() => void handleDoctorUpdateBookingStatus(bk, 'cancelled')}
                                className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold disabled:opacity-50 cursor-pointer"
                              >
                                إلغاء
                              </button>
                            </>
                          )}
                          {bk.status === 'completed' && (
                            <button
                              type="button"
                              onClick={() => openPrescriptionModal(bk)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-[11px] font-bold cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>تعديل الملخص والروشتة</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openLiveChatFromBooking(bk, 'doctor')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 text-[11px] font-bold cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>دردشة / صوت</span>
                          </button>
                          <a
                            href={buildWhatsAppUrl(
                              bk.patientPhone,
                              bk.status === 'confirmed'
                                ? `السلام عليكم ${bk.patientName}، تم تأكيد حجزك في عيادة ${bk.doctorName} عبر «سند عيادة» رقم ${bk.bookingNumber} (${visitMeta.label}). ميعاد الزيارة: يوم ${bk.confirmedVisitDate || bk.preferredDate}${bk.confirmedVisitTime ? ` الساعة ${bk.confirmedVisitTime}` : ''}${(bk.queueNumber ?? 0) > 0 ? ` — رقم الدور #${bk.queueNumber}` : ''}. العنوان: ${bk.clinicAddress}.`
                                : `السلام عليكم ${bk.patientName}، بخصوص طلب حجزك في عيادة ${bk.doctorName} عبر «سند عيادة» رقم ${bk.bookingNumber}.`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>واتساب</span>
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Patient's own bookings */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#13202C]">
                  حجوزاتي الطبية ({myBookings.length})
                </h2>
                <p className="text-xs text-slate-500">
                  سجل حجوزاتك وأرقام الأدوار والروشتات الرقمية مع إمكانية الإلغاء أو التواصل الصوتي
                  المباشر مع العيادة
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubTab('browse')}
                className="px-3.5 py-2 rounded-xl bg-[#13202C] text-white text-xs font-bold hover:bg-[#1E3142] cursor-pointer"
              >
                حجز موعد جديد
              </button>
            </div>

            {myBookings.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <Calendar className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-xs text-slate-500">لم تقم بأي حجوزات في سند عيادة حتى الآن.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {myBookings.map((bk) => {
                  const statusMeta = CLINIC_BOOKING_STATUS_META[bk.status];
                  const visitMeta = CLINIC_VISIT_TYPE_LABELS[bk.visitType];
                  const isNewlyConfirmed =
                    bk.status === 'confirmed' && bk.patientConfirmationSeen !== true;
                  const canCancel = bk.status === 'pending' || bk.status === 'confirmed';
                  const hasPrescription = Boolean(bk.prescriptionText || bk.postVisitSummary);

                  return (
                    <div
                      key={bk.id}
                      className={`rounded-xl border p-4 space-y-3 ${
                        isNewlyConfirmed
                          ? 'border-emerald-400 bg-emerald-50/40 ring-1 ring-emerald-300'
                          : 'border-slate-200 bg-[#F8F9FA]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono-nums text-xs font-extrabold text-[#C86D24]">
                              {bk.bookingNumber}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[#13202C] text-[11px] font-bold">
                              {visitMeta.label}
                            </span>
                            {isNewlyConfirmed && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">
                                <BellRing className="w-3 h-3" />
                                <span>تم تأكيد ميعادك</span>
                              </span>
                            )}
                          </div>
                          <h3 className="font-display text-sm font-extrabold text-[#13202C] mt-1">
                            {formatDoctorTitle(bk.doctorName)}{' '}
                            <span className="text-xs font-semibold text-emerald-700">
                              ({bk.doctorSpecialty})
                            </span>
                          </h3>
                          <ServicePaymentStatusBadge
                            serviceType="clinic"
                            requestId={bk.id}
                            requestNumber={bk.bookingNumber}
                            paymentMethod={bk.paymentMethod}
                            amountEgp={(() => {
                              const docInfo = approvedDoctors.find((d) => d.id === bk.doctorId);
                              if (!docInfo) return 0;
                              const fee =
                                bk.visitType === 'consultation'
                                  ? (docInfo.consultationFeeEgp ?? 0)
                                  : (docInfo.checkupFeeEgp ?? 0);
                              return fee > 0
                                ? computeDiscountedPrice(fee, docInfo.sanadDiscountPercent ?? 0)
                                : 0;
                            })()}
                            customerId={bk.patientId}
                            customerName={bk.patientName}
                            customerPhone={bk.patientPhone}
                            customerEmail={userProfile?.email || ''}
                            customerAddress={bk.clinicAddress}
                          />
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold shrink-0 ${statusMeta.bgClass} ${statusMeta.textClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>

                      {/* Highlighted Confirmed Visit Date, Time & Sequential Queue Number */}
                      {bk.status === 'confirmed' && (bk.confirmedVisitDate || bk.confirmedVisitTime) && (
                        <div className="rounded-xl bg-emerald-700 text-white p-3.5 space-y-2 shadow-xs">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-100">
                              <CalendarCheck2 className="w-4 h-4 shrink-0" />
                              <span>ميعاد الزيارة المؤكد من الدكتور</span>
                            </div>
                            {(bk.queueNumber ?? 0) > 0 && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400 text-[#13202C] text-xs font-extrabold font-mono-nums shadow-xs">
                                <Hash className="w-3.5 h-3.5" />
                                <span>الدور رقم {bk.queueNumber}</span>
                              </span>
                            )}
                          </div>
                          <div className="text-sm font-extrabold flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span>
                              التاريخ:{' '}
                              <span className="font-mono-nums">
                                {bk.confirmedVisitDate || bk.preferredDate}
                              </span>
                            </span>
                            {bk.confirmedVisitTime && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/15 text-amber-200">
                                <Clock className="w-3.5 h-3.5" />
                                <span>{bk.confirmedVisitTime}</span>
                              </span>
                            )}
                          </div>
                          {bk.statusNote && (
                            <div className="text-[11px] text-emerald-50/95 pt-0.5">
                              رسالة العيادة: {bk.statusNote}
                            </div>
                          )}

                          {/* Attendance Confirmation Action inside Confirmed Card */}
                          <div className="pt-1 flex flex-wrap items-center gap-2">
                            {bk.attendanceStatus === 'confirmed_coming' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 text-emerald-100 text-[11px] font-extrabold">
                                <CheckCircle2 className="w-3.5 h-3.5 text-amber-300" />
                                <span>تم تأكيد حضورك للعيادة ✓</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={updatingBookingId === bk.id}
                                onClick={() => void handlePatientConfirmAttendance(bk)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white text-emerald-900 hover:bg-emerald-50 text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                                <span>تأكيد الحضور ✓</span>
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Post-Visit Digital Prescription & Medical Summary + Sanad Pharmacy Link */}
                      {(bk.status === 'completed' || hasPrescription) && (
                        <div className="rounded-xl bg-sky-50 border border-sky-200 p-3.5 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-xs font-extrabold text-sky-900">
                              <FileText className="w-4 h-4 text-sky-700" />
                              <span>الروشتة الرقمية والملخص الطبي</span>
                            </div>
                            {hasPrescription && (
                              <button
                                type="button"
                                onClick={() => handleCopyPrescription(bk)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-sky-200 text-sky-800 hover:bg-sky-100 text-[10px] font-bold cursor-pointer"
                              >
                                <ClipboardCopy className="w-3 h-3" />
                                <span>{copiedBookingId === bk.id ? 'تم النسخ ✓' : 'نسخ الروشتة'}</span>
                              </button>
                            )}
                          </div>

                          {bk.postVisitSummary ? (
                            <div className="text-xs text-slate-700 leading-relaxed">
                              <strong className="text-[#13202C]">ملخص الكشف:</strong>{' '}
                              {bk.postVisitSummary}
                            </div>
                          ) : (
                            <div className="text-xs text-slate-500">
                              تم إتمام الكشف بنجاح. يمكنك طلب الأدوية مباشرة من صيدلية سند.
                            </div>
                          )}

                          {bk.prescriptionText && (
                            <div className="rounded-lg bg-white border border-sky-200/80 p-2.5 text-xs text-[#13202C] whitespace-pre-wrap leading-relaxed font-semibold">
                              {bk.prescriptionText}
                            </div>
                          )}

                          {bk.followUpDate && (
                            <div className="text-[11px] font-bold text-sky-900">
                              موعد الاستشارة / المتابعة المقترح:{' '}
                              <span className="font-mono-nums">{bk.followUpDate}</span>
                            </div>
                          )}

                          {onOpenPharmacy && (
                            <button
                              type="button"
                              onClick={() => handleOrderFromSanadPharmacy(bk)}
                              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-extrabold shadow-xs transition-colors cursor-pointer"
                            >
                              <Pill className="w-4 h-4" />
                              <span>اطلب أدوية الروشتة من صيدلية سند (كاش / يوم القبض / تقسيط)</span>
                            </button>
                          )}
                        </div>
                      )}

                      {/* Cancellation Details */}
                      {bk.status === 'cancelled' && bk.cancellationReason && (
                        <div className="rounded-lg bg-rose-50 border border-rose-200 p-2.5 text-xs text-rose-800">
                          <strong>
                            تم الإلغاء ({bk.cancelledByRole === 'patient' ? 'بواسطتك' : 'من العيادة'}):
                          </strong>{' '}
                          {bk.cancellationReason}
                        </div>
                      )}

                      <div className="text-xs text-slate-600 space-y-1.5 bg-white rounded-lg p-3 border border-slate-100">
                        <div>
                          <strong className="text-[#13202C]">التاريخ المطلوب:</strong>{' '}
                          <span className="font-mono-nums font-bold">{bk.preferredDate}</span>
                        </div>
                        <div>
                          <strong className="text-[#13202C]">المريض:</strong> {bk.patientName} ·{' '}
                          <span dir="ltr" className="font-mono-nums">
                            {bk.patientPhone}
                          </span>
                        </div>
                        <div>
                          <strong className="text-[#13202C]">عنوان العيادة:</strong>{' '}
                          {bk.clinicAddress}
                        </div>
                        <div>
                          <strong className="text-[#13202C]">رقم العيادة:</strong>{' '}
                          <a
                            href={`tel:${bk.clinicPhone}`}
                            dir="ltr"
                            className="font-mono-nums font-bold text-emerald-700 hover:underline inline-block"
                          >
                            {bk.clinicPhone}
                          </a>
                        </div>
                        {bk.patientNotes && (
                          <div>
                            <strong className="text-[#13202C]">ملاحظاتك:</strong> {bk.patientNotes}
                          </div>
                        )}
                        {bk.statusNote && bk.status !== 'confirmed' && (
                          <div className="text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-2 py-1 mt-1">
                            <strong>ملاحظة العيادة:</strong> {bk.statusNote}
                          </div>
                        )}
                      </div>

                      {/* Patient's Recorded Voice Note */}
                      {bk.voiceNoteDataUrl && (
                        <div className="rounded-lg bg-teal-50 border border-teal-200 p-2.5 space-y-1.5">
                          <div className="text-[11px] font-extrabold text-teal-900 flex items-center gap-1.5">
                            <Volume2 className="w-3.5 h-3.5 text-teal-700" />
                            <span>
                              رسالتك الصوتية المرفقة للدكتور (
                              {formatDurationBadge(bk.voiceNoteDurationSec)})
                            </span>
                          </div>
                          <audio
                            controls
                            src={bk.voiceNoteDataUrl}
                            className="w-full h-9"
                            preload="metadata"
                          />
                        </div>
                      )}

                      {/* Action Footer */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openLiveChatFromBooking(bk, 'patient')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-bold cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>دردشة حية مع العيادة</span>
                          </button>

                          {canCancel && (
                            <button
                              type="button"
                              onClick={() => {
                                setVoiceAttachBooking(bk);
                                setAttachVoiceDataUrl(bk.voiceNoteDataUrl || '');
                                setAttachVoiceDurationSec(bk.voiceNoteDurationSec || 0);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-[11px] font-bold cursor-pointer"
                            >
                              <Mic className="w-3.5 h-3.5" />
                              <span>{bk.voiceNoteDataUrl ? 'تحديث الصوت' : 'رسالة صوتية'}</span>
                            </button>
                          )}

                          <a
                            href={buildWhatsAppUrl(
                              bk.clinicPhone,
                              `السلام عليكم، لدي حجز عبر «سند عيادة» رقم ${bk.bookingNumber} (${visitMeta.label}) باسم ${bk.patientName} بتاريخ ${bk.confirmedVisitDate || bk.preferredDate}${bk.confirmedVisitTime ? ` الساعة ${bk.confirmedVisitTime}` : ''}${(bk.queueNumber ?? 0) > 0 ? ` — الدور رقم #${bk.queueNumber}` : ''}.`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>واتساب</span>
                          </a>
                        </div>

                        <div className="flex items-center gap-2">
                          {isNewlyConfirmed && (
                            <button
                              type="button"
                              disabled={updatingBookingId === bk.id}
                              onClick={() => void handleMarkPatientConfirmationSeen(bk)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-300 text-[11px] font-extrabold disabled:opacity-50 cursor-pointer"
                            >
                              تم الاطلاع ✓
                            </button>
                          )}

                          {canCancel && (
                            <button
                              type="button"
                              disabled={updatingBookingId === bk.id}
                              onClick={() => openPatientCancelModal(bk)}
                              className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold disabled:opacity-50 cursor-pointer"
                            >
                              إلغاء الحجز
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ======================================================== */}
      {/* SUB-TAB 4: LIVE CLINIC CHATS INBOX (TEXT + VOICE)        */}
      {/* ======================================================== */}
      {subTab === 'clinic_chats' && (
        <ClinicChatsTab
          mergedChats={mergedChats}
          onSelectChat={setActiveChatTarget}
          onBrowseDoctors={() => setSubTab('browse')}
        />
      )}

      {/* ======================================================== */}
      {/* APPOINTMENT BOOKING MODAL (WITH VOICE NOTE & SCHEDULE)   */}
      {/* ======================================================== */}
      {bookingDoctor && (
        <div
          className="fixed inset-0 z-50 bg-[#13202C]/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          onClick={() => setBookingDoctor(null)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="bg-gradient-to-l from-[#13202C] to-[#0F4C5C] text-white px-5 py-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] text-emerald-300 font-bold">
                  سند عيادة · حجز مجاني تماماً
                </div>
                <h2 className="font-display text-base sm:text-lg font-extrabold truncate">
                  {formatDoctorTitle(bookingDoctor.doctorName)}
                </h2>
                <p className="text-xs text-teal-100/90 truncate">
                  {bookingDoctor.specialty} · {bookingDoctor.bookingHours}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingDoctor(null)}
                aria-label="إغلاق نافذة الحجز"
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {confirmedBooking ? (
              <div className="p-6 space-y-4 text-center">
                <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-display text-lg font-extrabold text-[#13202C]">
                    تم إرسال طلب حجزك للدكتور بنجاح!
                  </h3>
                  <p className="text-xs text-slate-600">
                    رقم الحجز:{' '}
                    <strong className="font-mono-nums text-[#C86D24]">
                      {confirmedBooking.bookingNumber}
                    </strong>{' '}
                    · النوع:{' '}
                    <strong className="text-[#13202C]">
                      {CLINIC_VISIT_TYPE_LABELS[confirmedBooking.visitType].label}
                    </strong>
                  </p>
                </div>

                <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 text-xs text-sky-900 leading-relaxed">
                  <strong>تم إرسال تنبيه فوري للدكتور بطلب حجزك:</strong> فور قيام الدكتور بتأكيد
                  الحجز وتحديد <strong>ميعاد الزيارة ورقم الدور</strong> سيصلك تنبيه فوري على
                  التطبيق، مع تذكير تلقائي قبل الموعد.
                </div>

                <div className="text-right text-xs bg-[#F8F9FA] rounded-xl p-3.5 border border-slate-200 space-y-1">
                  <div>
                    <strong>الدكتور:</strong> {confirmedBooking.doctorName} (
                    {confirmedBooking.doctorSpecialty})
                  </div>
                  <div>
                    <strong>العنوان:</strong> {confirmedBooking.clinicAddress}
                  </div>
                  <div>
                    <strong>التاريخ المطلوب:</strong>{' '}
                    <span className="font-mono-nums">{confirmedBooking.preferredDate}</span>
                  </div>
                  {confirmedBooking.voiceNoteDataUrl && (
                    <div className="text-teal-800 font-bold">
                      ✓ تم إرفاق رسالتك الصوتية مع الحجز للدكتور
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      const targetDoc = bookingDoctor;
                      setBookingDoctor(null);
                      if (targetDoc) openLiveChatWithDoctor(targetDoc);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>دردشة حية مع العيادة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBookingDoctor(null);
                      setSubTab('my_bookings');
                    }}
                    className="px-4 py-2.5 rounded-xl bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-bold cursor-pointer"
                  >
                    عرض حجوزاتي
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitBooking} className="p-5 space-y-4">
                {/* Free Service & Transparent Fee Summary */}
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-[11px] text-emerald-900 space-y-1">
                  <div className="flex items-start gap-2">
                    <HeartHandshake className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <span>
                      الحجز عبر <strong>سند عيادة مجاني تماماً 100%</strong> بدون أي رسوم على
                      التطبيق.
                    </span>
                  </div>
                  {((bookingDoctor.checkupFeeEgp ?? 0) > 0 ||
                    (bookingDoctor.consultationFeeEgp ?? 0) > 0) && (
                    <div className="pr-6 text-emerald-950 font-bold">
                      {visitType === 'new_visit' && (bookingDoctor.checkupFeeEgp ?? 0) > 0 && (
                        <span>
                          سعر الكشف بالعيادة:{' '}
                          <span className="font-mono-nums">
                            {computeDiscountedPrice(
                              bookingDoctor.checkupFeeEgp ?? 0,
                              bookingDoctor.sanadDiscountPercent ?? 0
                            )}{' '}
                            ج.م
                          </span>
                          {(bookingDoctor.sanadDiscountPercent ?? 0) > 0 &&
                            ` (شامل خصم عملاء سند ${bookingDoctor.sanadDiscountPercent}%)`}
                        </span>
                      )}
                      {visitType === 'consultation' &&
                        (bookingDoctor.consultationFeeEgp ?? 0) > 0 && (
                          <span>
                            سعر الاستشارة بالعيادة:{' '}
                            <span className="font-mono-nums">
                              {computeDiscountedPrice(
                                bookingDoctor.consultationFeeEgp ?? 0,
                                bookingDoctor.sanadDiscountPercent ?? 0
                              )}{' '}
                              ج.م
                            </span>
                            {(bookingDoctor.sanadDiscountPercent ?? 0) > 0 &&
                              ` (شامل خصم عملاء سند ${bookingDoctor.sanadDiscountPercent}%)`}
                          </span>
                        )}
                    </div>
                  )}
                </div>

                {/* Visit Type Switch */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#13202C]">نوع الحجز</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['new_visit', 'consultation'] as ClinicVisitType[]).map((type) => {
                      const active = visitType === type;
                      return (
                        <button
                          key={type}
                          type="button"
                          onClick={() => setVisitType(type)}
                          className={`p-3 rounded-xl border text-right transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#13202C] text-white border-[#13202C] shadow-xs'
                              : 'bg-[#F8F9FA] text-[#13202C] border-slate-200 hover:border-emerald-400'
                          }`}
                        >
                          <div className="text-xs font-extrabold">
                            {CLINIC_VISIT_TYPE_LABELS[type].label}
                          </div>
                          <div
                            className={`text-[10px] mt-0.5 ${
                              active ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {CLINIC_VISIT_TYPE_LABELS[type].subtitle}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[#13202C]">
                      اسم المريض <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                      placeholder="الاسم الكامل للمريض"
                      className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 focus:bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[#13202C]">
                      رقم الهاتف للتواصل <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      dir="ltr"
                      value={patientPhone}
                      onChange={(e) => setPatientPhone(e.target.value)}
                      placeholder="010xxxxxxxx"
                      className="w-full px-3 py-2 text-sm text-right font-mono-nums bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 focus:bg-white"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#13202C]">
                    التاريخ المفضل للحجز <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    min={todayIso}
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-nums bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 focus:bg-white"
                  />
                  {selectedDateStatus.isClosed && (
                    <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-bold flex items-center gap-1.5">
                      <CalendarOff className="w-4 h-4 shrink-0" />
                      <span>
                        هذا اليوم مغلق من قِبل العيادة (إجازة أو اكتمال العدد) — يرجى اختيار تاريخ
                        آخر.
                      </span>
                    </div>
                  )}
                  {!selectedDateStatus.isClosed && selectedDateStatus.isOffDay && (
                    <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>
                        تنبيه: يوم {selectedDateStatus.offDayLabel} خارج أيام العمل المعتادة للعيادة،
                        وقد يقترح الدكتور موعداً بديلاً.
                      </span>
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#13202C]">
                    ملاحظات إضافية أو وقت مفضل (اختياري)
                  </label>
                  <textarea
                    rows={2}
                    value={patientNotes}
                    onChange={(e) => setPatientNotes(e.target.value)}
                    placeholder="مثال: يفضل الفترة المسائية بعد الساعة 6..."
                    className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 focus:bg-white resize-none"
                  />
                </div>

                {/* Optional In-App Voice Message to Doctor */}
                <ClinicVoiceRecorder
                  value={bookingVoiceDataUrl}
                  durationSec={bookingVoiceDurationSec}
                  onChange={(url, sec) => {
                    setBookingVoiceDataUrl(url);
                    setBookingVoiceDurationSec(sec);
                  }}
                  maxSeconds={30}
                  disabled={submittingBooking}
                  label="إرفاق رسالة صوتية للدكتور (اختياري)"
                />

                <ServicePaymentSelector
                  paymentMethod={bookingPaymentMethod}
                  onChangePaymentMethod={setBookingPaymentMethod}
                  transferState={bookingTransferDraft}
                  onChangeTransferState={setBookingTransferDraft}
                  amountEgp={(() => {
                    const raw =
                      visitType === 'consultation'
                        ? (bookingDoctor.consultationFeeEgp ?? 0)
                        : (bookingDoctor.checkupFeeEgp ?? 0);
                    return raw > 0
                      ? computeDiscountedPrice(raw, bookingDoctor.sanadDiscountPercent ?? 0)
                      : 0;
                  })()}
                  label="طريقة دفع الكشف"
                />

                {bookingError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                    {bookingError}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={submittingBooking || selectedDateStatus.isClosed}
                    className="flex-1 py-3 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-extrabold disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {submittingBooking
                      ? 'جاري تأكيد الحجز...'
                      : `تأكيد حجز (${CLINIC_VISIT_TYPE_LABELS[visitType].label}) مجاناً`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBookingDoctor(null)}
                    className="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* DOCTOR CONFIRMATION MODAL (VISIT TIME + QUEUE NUMBER)    */}
      {/* ======================================================== */}
      {confirmingBooking && (
        <div
          className="fixed inset-0 z-50 bg-[#13202C]/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          onClick={() => setConfirmingBooking(null)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-l from-[#13202C] to-emerald-800 text-white px-5 py-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] text-emerald-200 font-bold">
                  تأكيد حجز المريض وتحديد ميعاد الزيارة ورقم الدور
                </div>
                <h2 className="font-display text-base sm:text-lg font-extrabold truncate">
                  {confirmingBooking.patientName} (
                  {CLINIC_VISIT_TYPE_LABELS[confirmingBooking.visitType].label})
                </h2>
                <p className="text-xs text-emerald-100/90 font-mono-nums">
                  #{confirmingBooking.bookingNumber} · هاتف: {confirmingBooking.patientPhone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmingBooking(null)}
                aria-label="إغلاق نافذة التأكيد"
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {doctorConfirmedResult ? (
              <div className="p-6 space-y-4 text-center">
                <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-display text-lg font-extrabold text-[#13202C]">
                    تم تأكيد الحجز وإرسال التنبيه للمريض!
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    وصل الآن تنبيه فوري للمريض{' '}
                    <strong className="text-[#13202C]">{doctorConfirmedResult.patientName}</strong>{' '}
                    بتأكيد الحجز وميعاد الزيارة ورقم الدور المتسلسل.
                  </p>
                </div>

                <div className="text-right text-xs bg-emerald-50 rounded-xl p-3.5 border border-emerald-200 space-y-1 text-emerald-950">
                  <div>
                    <strong>رقم الحجز:</strong>{' '}
                    <span className="font-mono-nums">{doctorConfirmedResult.bookingNumber}</span>
                  </div>
                  <div>
                    <strong>تاريخ الزيارة المؤكد:</strong>{' '}
                    <span className="font-mono-nums font-bold">
                      {doctorConfirmedResult.confirmedVisitDate}
                    </span>
                  </div>
                  <div>
                    <strong>ميعاد / وقت الزيارة:</strong>{' '}
                    <strong>{doctorConfirmedResult.confirmedVisitTime}</strong>
                  </div>
                  {(doctorConfirmedResult.queueNumber ?? 0) > 0 && (
                    <div>
                      <strong>رقم الدور المتسلسل:</strong>{' '}
                      <strong className="font-mono-nums text-[#C86D24]">
                        #{doctorConfirmedResult.queueNumber}
                      </strong>
                    </div>
                  )}
                  {doctorConfirmedResult.statusNote && (
                    <div>
                      <strong>ملاحظة للمريض:</strong> {doctorConfirmedResult.statusNote}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <a
                    href={buildWhatsAppUrl(
                      doctorConfirmedResult.patientPhone,
                      `السلام عليكم ${doctorConfirmedResult.patientName}، تم تأكيد حجزك في عيادة ${doctorConfirmedResult.doctorName} عبر «سند عيادة» رقم ${doctorConfirmedResult.bookingNumber} (${CLINIC_VISIT_TYPE_LABELS[doctorConfirmedResult.visitType].label}). ميعاد الزيارة: يوم ${doctorConfirmedResult.confirmedVisitDate} الساعة ${doctorConfirmedResult.confirmedVisitTime}${(doctorConfirmedResult.queueNumber ?? 0) > 0 ? ` — رقم الدور #${doctorConfirmedResult.queueNumber}` : ''}. العنوان: ${doctorConfirmedResult.clinicAddress}.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>إرسال الميعاد واتساب للمريض أيضاً</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setConfirmingBooking(null)}
                    className="px-4 py-2.5 rounded-xl bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-bold cursor-pointer"
                  >
                    تم
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitDoctorConfirmation} className="p-5 space-y-4">
                <div className="rounded-xl bg-[#F8F9FA] border border-slate-200 p-3 text-xs text-slate-600 space-y-1">
                  <div>
                    <strong className="text-[#13202C]">التاريخ المطلوب من المريض:</strong>{' '}
                    <span className="font-mono-nums font-bold">
                      {confirmingBooking.preferredDate}
                    </span>
                  </div>
                  {confirmingBooking.patientNotes && (
                    <div>
                      <strong className="text-[#13202C]">ملاحظات المريض:</strong>{' '}
                      {confirmingBooking.patientNotes}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-[#13202C]">
                      تاريخ الزيارة المؤكد <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      min={todayIso}
                      value={confirmVisitDate}
                      onChange={(e) => {
                        const nextDate = e.target.value;
                        setConfirmVisitDate(nextDate);
                        setConfirmQueueNumber(
                          suggestNextQueueNumber(
                            confirmingBooking.doctorId,
                            nextDate,
                            confirmingBooking.id
                          )
                        );
                      }}
                      className="w-full px-3 py-2.5 text-sm font-mono-nums bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 focus:bg-white"
                    />
                  </div>

                  {/* Sequential Queue Number Input */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-[#13202C]">
                      رقم الدور المتسلسل في العيادة
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        max={500}
                        value={confirmQueueNumber}
                        onChange={(e) => setConfirmQueueNumber(Number(e.target.value) || 0)}
                        className="w-full px-3 py-2.5 text-sm font-mono-nums font-extrabold bg-amber-50/70 border border-amber-300 rounded-xl focus:outline-none focus:border-[#C86D24] focus:bg-white"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmQueueNumber(
                            suggestNextQueueNumber(
                              confirmingBooking.doctorId,
                              confirmVisitDate,
                              confirmingBooking.id
                            )
                          )
                        }
                        title="توليد رقم الدور التالي تلقائياً"
                        className="px-2.5 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-[#9A4E12] text-[11px] font-bold whitespace-nowrap cursor-pointer"
                      >
                        تلقائي
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-bold text-[#13202C]">
                    ميعاد / وقت الزيارة <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={confirmVisitTime}
                    onChange={(e) => setConfirmVisitTime(e.target.value)}
                    placeholder="مثال: الساعة 6:30 مساءً"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 focus:bg-white"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_VISIT_TIME_SLOTS.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setConfirmVisitTime(slot)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                          confirmVisitTime === slot
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                        }`}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#13202C]">
                    ملاحظة أو تعليمات للمريض (اختياري)
                  </label>
                  <textarea
                    rows={2}
                    value={confirmDoctorNote}
                    onChange={(e) => setConfirmDoctorNote(e.target.value)}
                    placeholder="مثال: يرجى الحضور قبل الموعد بـ 15 دقيقة وإحضار التحاليل السابقة..."
                    className="w-full px-3.5 py-2 text-sm bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 focus:bg-white resize-none"
                  />
                </div>

                {confirmFormError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                    {confirmFormError}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={updatingBookingId === confirmingBooking.id}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-3 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-extrabold disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>
                      {updatingBookingId === confirmingBooking.id
                        ? 'جاري التأكيد وإرسال التنبيه...'
                        : 'تأكيد الحجز ورقم الدور وإرسال التنبيه'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingBooking(null)}
                    className="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* DOCTOR POST-VISIT DIGITAL PRESCRIPTION & SUMMARY MODAL   */}
      {/* ======================================================== */}
      {prescriptionBooking && (
        <div
          className="fixed inset-0 z-50 bg-[#13202C]/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          onClick={() => setPrescriptionBooking(null)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-l from-[#13202C] to-sky-800 text-white px-5 py-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] text-sky-200 font-bold">
                  إتمام الكشف وحفظ الروشتة الرقمية للمريض
                </div>
                <h2 className="font-display text-base sm:text-lg font-extrabold truncate">
                  المريض: {prescriptionBooking.patientName}
                </h2>
                <p className="text-xs text-sky-100/90 font-mono-nums">
                  #{prescriptionBooking.bookingNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPrescriptionBooking(null)}
                aria-label="إغلاق نافذة الروشتة"
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitPrescription} className="p-5 space-y-4">
              <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 text-xs text-sky-900 leading-relaxed">
                سيظهر هذا الملخص والروشتة بشكل دائم في سجل <strong>«حجوزاتي الطبية»</strong> لدى
                المريض، مع زر مباشر لطلب الأدوية من <strong>صيدلية سند</strong>.
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#13202C]">
                  ملخص الكشف والتشخيص والتعليمات الطبية
                </label>
                <textarea
                  rows={3}
                  maxLength={800}
                  value={postVisitSummaryDraft}
                  onChange={(e) => setPostVisitSummaryDraft(e.target.value)}
                  placeholder="مثال: التهاب بسيط في الشعب الهوائية — يُنصح بالراحة وشرب السوائل الدافئة..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600 focus:bg-white resize-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#13202C]">
                  الروشتة الرقمية (الأدوية والجرعات)
                </label>
                <textarea
                  rows={4}
                  maxLength={1000}
                  value={prescriptionTextDraft}
                  onChange={(e) => setPrescriptionTextDraft(e.target.value)}
                  placeholder={'مثال:\n1- أوجمنتين 1 جم — قرص كل 12 ساعة لمدة 5 أيام\n2- بنادول إكسترا — عند اللزوم'}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600 focus:bg-white resize-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#13202C]">
                  موعد الاستشارة / المتابعة القادم (اختياري)
                </label>
                <input
                  type="date"
                  min={todayIso}
                  value={followUpDateDraft}
                  onChange={(e) => setFollowUpDateDraft(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-nums bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600 focus:bg-white"
                />
              </div>

              {prescriptionError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {prescriptionError}
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={updatingBookingId === prescriptionBooking.id}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-3 px-4 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs sm:text-sm font-extrabold disabled:opacity-50 cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  <span>
                    {updatingBookingId === prescriptionBooking.id
                      ? 'جاري الحفظ...'
                      : 'إتمام الكشف وحفظ الروشتة للمريض'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrescriptionBooking(null)}
                  className="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* PATIENT CANCELLATION MODAL (PENDING & CONFIRMED)         */}
      {/* ======================================================== */}
      {cancellingBooking && (
        <div
          className="fixed inset-0 z-50 bg-[#13202C]/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          onClick={() => setCancellingBooking(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-rose-700 text-white px-5 py-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] text-rose-100 font-bold">
                  إلغاء الحجز أو الاعتذار المبكر
                </div>
                <h2 className="font-display text-base font-extrabold">
                  {formatDoctorTitle(cancellingBooking.doctorName)} (#
                  {cancellingBooking.bookingNumber})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCancellingBooking(null)}
                aria-label="إغلاق"
                className="p-2 rounded-lg text-rose-100 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmPatientCancel} className="p-5 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                إلغاء الحجز أو الاعتذار المبكر يُبلغ العيادة فوراً ويتيح الدور لمريض آخر يحتاج للكشف.
              </p>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#13202C]">
                  سبب الإلغاء (اختياري)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PATIENT_CANCEL_REASONS.map((reason) => (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => setCancelReasonDraft(reason)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                        cancelReasonDraft === reason
                          ? 'bg-rose-700 text-white border-rose-700'
                          : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
                      }`}
                    >
                      {reason}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  maxLength={200}
                  value={cancelReasonDraft}
                  onChange={(e) => setCancelReasonDraft(e.target.value)}
                  placeholder="أو اكتب سبب الإلغاء هنا..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-rose-500 focus:bg-white"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={updatingBookingId === cancellingBooking.id}
                  className="flex-1 py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-extrabold disabled:opacity-50 cursor-pointer"
                >
                  {updatingBookingId === cancellingBooking.id
                    ? 'جاري الإلغاء...'
                    : 'تأكيد إلغاء الحجز وإبلاغ العيادة'}
                </button>
                <button
                  type="button"
                  onClick={() => setCancellingBooking(null)}
                  className="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  تراجع
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* PATIENT VOICE NOTE ATTACH MODAL (EXISTING BOOKINGS)      */}
      {/* ======================================================== */}
      {voiceAttachBooking && (
        <div
          className="fixed inset-0 z-50 bg-[#13202C]/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          onClick={() => setVoiceAttachBooking(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-teal-800 text-white px-5 py-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] text-teal-200 font-bold">
                  إرسال رسالة صوتية مباشرة للدكتور
                </div>
                <h2 className="font-display text-base font-extrabold">
                  {formatDoctorTitle(voiceAttachBooking.doctorName)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setVoiceAttachBooking(null)}
                aria-label="إغلاق"
                className="p-2 rounded-lg text-teal-100 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <ClinicVoiceRecorder
                value={attachVoiceDataUrl}
                durationSec={attachVoiceDurationSec}
                onChange={(url, sec) => {
                  setAttachVoiceDataUrl(url);
                  setAttachVoiceDurationSec(sec);
                }}
                maxSeconds={30}
                disabled={updatingBookingId === voiceAttachBooking.id}
                label="سجّل رسالتك الصوتية للدكتور"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!attachVoiceDataUrl || updatingBookingId === voiceAttachBooking.id}
                  onClick={() => void handleSaveAttachedVoiceNote()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {updatingBookingId === voiceAttachBooking.id
                      ? 'جاري الإرسال...'
                      : 'إرسال الرسالة الصوتية للدكتور'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setVoiceAttachBooking(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* REAL-TIME CLINIC LIVE CHAT MODAL (TEXT + VOICE)          */}
      {/* ======================================================== */}
      {activeChatTarget && userUid && (
        <ClinicLiveChatModal
          target={activeChatTarget}
          currentUserUid={userUid}
          currentUserName={userProfile?.fullName || 'مستخدم سند'}
          onClose={() => setActiveChatTarget(null)}
        />
      )}
    </div>
  );
}

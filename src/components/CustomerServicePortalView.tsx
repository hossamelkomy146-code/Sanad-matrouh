import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  Headphones,
  Loader2,
  MessageSquare,
  Package,
  Phone,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  type ApartmentBooking,
  type CarIntercityRequest,
  type CarRide,
  type CarSaleListing,
  type CleaningRequest,
  type ClinicBooking,
  type CraftsmanRequest,
  type EmployeeVerification,
  type ErrandDelivery,
  type GameyaSubscription,
  type HomeCareRequest,
  LAUNDRY_STATUS_META,
  type LaundryRequest,
  type MovingRequest,
  type OccasionRequest,
  type Order,
  type ReturnRequest,
  type RoadsideRequest,
  STAFF_SHIFT_LABELS,
  SUPERVISOR_SCOPES_META,
  type Supervisor,
  type SupervisorScope,
  type SupportMessage,
  type SupportThread,
  type UserProfile,
  type WaterTankerRequest,
  getSupervisorScopeLabel,
} from '../types';
import { StaffLeaveRequestModal } from './StaffLeaveRequestModal';
import { StaffOperationsHubPanel } from './StaffOperationsHubPanel';
import { StaffShiftStatusBar } from './StaffShiftStatusBar';

interface CustomerServicePortalViewProps {
  userUid: string;
  userEmail: string;
  userDisplayName: string;
  isSiteOwner: boolean;
  staffProfile: Supervisor | null;
  onBackToStore: () => void;
}

interface Customer360Data {
  profile: UserProfile | null;
  verification: EmployeeVerification | null;
  orders: Order[];
  returns: ReturnRequest[];
  gameyas: GameyaSubscription[];
  clinicBookings: ClinicBooking[];
  errands: ErrandDelivery[];
  carRides: CarRide[];
  carIntercity: CarIntercityRequest[];
  roadside: RoadsideRequest[];
  craftsman: CraftsmanRequest[];
  occasions: OccasionRequest[];
  moving: MovingRequest[];
  water: WaterTankerRequest[];
  carSales: CarSaleListing[];
  homeCare: HomeCareRequest[];
  cleaning: CleaningRequest[];
  laundry: LaundryRequest[];
  apartments: ApartmentBooking[];
}

const CS_CANNED_REPLIES: readonly { id: string; label: string; text: string }[] = [
  {
    id: 'welcome',
    label: 'ترحيب فوري',
    text: 'أهلاً بك في خدمة عملاء سند! يسعدني مساعدتك، جارٍ مراجعة تفاصيل طلبك والرد عليك فوراً.',
  },
  {
    id: 'installment',
    label: 'نظام التقسيط',
    text: 'تقسيط سند متاح للموظفين الموثّقين على 3 شهور بدون فوائد أو خصم دفعة واحدة من الراتب بعد توثيق بطاقة العمل داخل التطبيق.',
  },
  {
    id: 'return_policy',
    label: 'سياسة الاسترجاع',
    text: 'يمكنك تقديم طلب استرجاع أو استبدال من صفحة «طلباتي» خلال المدة المحددة بشرط سلامة العبوة، وسيتابع مشرف المتجر استلامه فوراً.',
  },
  {
    id: 'delivery_eta',
    label: 'متابعة التوصيل',
    text: 'تم التحقق من طلبك وهو قيد التجهيز والتوصيل حالياً، وسيتواصل معك المندوب هاتفياً فور الوصول لعنوانك في مطروح.',
  },
  {
    id: 'escalated',
    label: 'تم التصعيد للمشرف',
    text: 'نعتذر عن أي إزعاج؛ تم تصعيد طلبك بأولوية عاجلة للمشرف المختص وسيتواصل معك لحل المشكلة في أسرع وقت ممكن.',
  },
  {
    id: 'closing',
    label: 'إنهاء المحادثة',
    text: 'سعدنا جداً بخدمتك في سند! لو احتجت أي مساعدة أخرى في أي وقت، نحن متواجدون دائماً لخدمتك.',
  },
];

const ORDER_STATUS_AR: Record<string, string> = {
  pending: 'بانتظار التأكيد',
  confirmed: 'تم التأكيد',
  preparing: 'جاري التجهيز',
  out_for_delivery: 'خرج للتوصيل',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
};

const PAYMENT_LABEL_AR: Record<string, string> = {
  cod: 'الدفع عند الاستلام',
  instapay_wallet: 'إنستا باي / محفظة إلكترونية',
  visa: 'بطاقة بنكية (Paymob)',
  salary: 'خصم من الراتب (دفعة واحدة)',
  installment3: 'تقسيط 3 شهور بدون فوائد',
};

export function CustomerServicePortalView({
  userUid,
  userEmail,
  userDisplayName,
  isSiteOwner,
  staffProfile,
  onBackToStore,
}: CustomerServicePortalViewProps) {
  const [threads, setThreads] = useState<SupportThread[]>([]);
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [filterMode, setFilterMode] = useState<'all' | 'unread' | 'escalated' | 'closed'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  // Escalation to specialized service supervisor
  const [showEscalateBox, setShowEscalateBox] = useState(false);
  const [escalateScope, setEscalateScope] = useState<SupervisorScope>('store_ops');
  const [escalateNote, setEscalateNote] = useState('');
  const [escalating, setEscalating] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Customer 360 Activity & Installments Inspector
  const [inspectorCustomerId, setInspectorCustomerId] = useState<string | null>(null);
  const [inspectorLoading, setInspectorLoading] = useState(false);
  const [inspectorData, setInspectorData] = useState<Customer360Data | null>(null);
  const [inspectorTab, setInspectorTab] = useState<'installments' | 'orders' | 'services'>('installments');

  // Leave request modal & workspace mode
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [workspaceTab, setWorkspaceTab] = useState<'chats' | 'ops'>('chats');
  const [showCannedReplies, setShowCannedReplies] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'supportThreads'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<SupportThread, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setThreads(list);
        setLoadingThreads(false);
      },
      (err) => {
        setLoadingThreads(false);
        handleFirestoreError(err, OperationType.LIST, 'supportThreads');
      }
    );
    return () => unsub();
  }, []);

  const selectedThread = useMemo(
    () => threads.find((t) => t.id === selectedThreadId) ?? null,
    [threads, selectedThreadId]
  );

  useEffect(() => {
    if (!selectedThreadId) {
      setMessages([]);
      return;
    }
    const path = `supportThreads/${selectedThreadId}/messages`;
    const unsub = onSnapshot(
      collection(db, 'supportThreads', selectedThreadId, 'messages'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<SupportMessage, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return ta - tb;
          });
        setMessages(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path)
    );
    return () => unsub();
  }, [selectedThreadId]);

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return threads.filter((t) => {
      if (filterMode === 'unread' && !t.unreadBySupervisor) return false;
      if (filterMode === 'escalated' && t.escalationStatus !== 'escalated') return false;
      if (filterMode === 'closed' && t.status !== 'closed') return false;
      if (!q) return true;
      return (
        (t.customerName || '').toLowerCase().includes(q) ||
        (t.phone || '').toLowerCase().includes(q) ||
        (t.companyName || '').toLowerCase().includes(q) ||
        (t.lastMessage || '').toLowerCase().includes(q)
      );
    });
  }, [threads, filterMode, searchQuery]);

  const openCustomer360 = async (customerId: string) => {
    if (!customerId) return;
    setInspectorCustomerId(customerId);
    setInspectorLoading(true);
    setInspectorTab('installments');

    const safeGetDocs = async <T,>(
      colName: string,
      field: string
    ): Promise<T[]> => {
      try {
        const snap = await getDocs(query(collection(db, colName), where(field, '==', customerId)));
        return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) } as T));
      } catch {
        return [];
      }
    };

    try {
      const [
        userSnap,
        verSnap,
        orders,
        returns,
        gameyas,
        clinicBookings,
        errands,
        carRides,
        carIntercity,
        roadside,
        craftsman,
        occasions,
        moving,
        water,
        carSales,
        homeCare,
        cleaning,
        laundry,
        apartments,
      ] = await Promise.all([
        getDoc(doc(db, 'users', customerId)).catch(() => null),
        getDoc(doc(db, 'employeeVerifications', customerId)).catch(() => null),
        safeGetDocs<Order>('orders', 'customerId'),
        safeGetDocs<ReturnRequest>('returnRequests', 'customerId'),
        safeGetDocs<GameyaSubscription>('gameyaSubscriptions', 'userId'),
        safeGetDocs<ClinicBooking>('clinicBookings', 'patientId'),
        safeGetDocs<ErrandDelivery>('errandDeliveries', 'customerId'),
        safeGetDocs<CarRide>('carRides', 'passengerId'),
        safeGetDocs<CarIntercityRequest>('carIntercityRequests', 'customerId'),
        safeGetDocs<RoadsideRequest>('roadsideRequests', 'customerId'),
        safeGetDocs<CraftsmanRequest>('craftsmanRequests', 'customerId'),
        safeGetDocs<OccasionRequest>('occasionRequests', 'customerId'),
        safeGetDocs<MovingRequest>('movingRequests', 'customerId'),
        safeGetDocs<WaterTankerRequest>('waterTankerRequests', 'customerId'),
        safeGetDocs<CarSaleListing>('carSaleListings', 'sellerId'),
        safeGetDocs<HomeCareRequest>('homeCareRequests', 'customerId'),
        safeGetDocs<CleaningRequest>('cleaningRequests', 'customerId'),
        safeGetDocs<LaundryRequest>('laundryRequests', 'customerId'),
        safeGetDocs<ApartmentBooking>('apartmentBookings', 'renterId'),
      ]);

      orders.sort((a, b) => {
        const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        return tb - ta;
      });

      setInspectorData({
        profile: userSnap?.exists()
          ? ({ uid: userSnap.id, ...(userSnap.data() as Omit<UserProfile, 'uid'>) })
          : null,
        verification: verSnap?.exists()
          ? ({ id: verSnap.id, ...(verSnap.data() as Omit<EmployeeVerification, 'id'>) })
          : null,
        orders,
        returns,
        gameyas,
        clinicBookings,
        errands,
        carRides,
        carIntercity,
        roadside,
        craftsman,
        occasions,
        moving,
        water,
        carSales,
        homeCare,
        cleaning,
        laundry,
        apartments,
      });
    } finally {
      setInspectorLoading(false);
    }
  };

  const installmentSummary = useMemo(() => {
    if (!inspectorData) {
      return {
        totalCreditOrders: 0,
        totalCreditAmount: 0,
        totalPaidAmount: 0,
        totalRemainingAmount: 0,
        creditOrders: [] as Array<{
          order: Order;
          totalCount: number;
          paidCount: number;
          remainingCount: number;
          paidEgp: number;
          remainingEgp: number;
        }>,
      };
    }
    const creditOrders = inspectorData.orders
      .filter((o) => o.status !== 'cancelled' && (o.paymentMethod === 'salary' || o.paymentMethod === 'installment3'))
      .map((order) => {
        const totalCount = order.paymentMethod === 'installment3' ? 3 : 1;
        const paidCount = Math.min(totalCount, Math.max(0, order.paidInstallments?.length ?? 0));
        const remainingCount = Math.max(0, totalCount - paidCount);
        const unit = totalCount === 1 ? order.finalTotal : order.monthlyInstallment;
        const paidEgp = paidCount >= totalCount ? order.finalTotal : Math.min(order.finalTotal, paidCount * unit);
        const remainingEgp = Math.max(0, Math.round((order.finalTotal - paidEgp) * 100) / 100);
        return { order, totalCount, paidCount, remainingCount, paidEgp, remainingEgp };
      });

    return {
      totalCreditOrders: creditOrders.length,
      totalCreditAmount: creditOrders.reduce((s, r) => s + r.order.finalTotal, 0),
      totalPaidAmount: creditOrders.reduce((s, r) => s + r.paidEgp, 0),
      totalRemainingAmount: creditOrders.reduce((s, r) => s + r.remainingEgp, 0),
      creditOrders,
    };
  }, [inspectorData]);

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedThread) return;
    const text = replyText.trim();
    if (!text) return;

    setSendingReply(true);
    setFeedbackMsg(null);
    const senderRole: SupportMessage['senderRole'] = isSiteOwner
      ? 'owner'
      : staffProfile?.role === 'customer_service'
      ? 'customer_service'
      : 'supervisor';
    const senderName = (staffProfile?.name || userDisplayName || 'خدمة العملاء').slice(0, 100);

    try {
      await addDoc(collection(db, 'supportThreads', selectedThread.id, 'messages'), {
        senderId: userUid,
        senderName,
        senderRole,
        text: text.slice(0, 1500),
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'supportThreads', selectedThread.id), {
        status: 'replied',
        lastMessage: text.slice(0, 200),
        unreadBySupervisor: false,
        updatedAt: serverTimestamp(),
      });
      setReplyText('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `supportThreads/${selectedThread.id}`);
    } finally {
      setSendingReply(false);
    }
  };

  const handleEscalateThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedThread) return;
    const note = escalateNote.trim();
    if (note.length < 4) return;

    setEscalating(true);
    setFeedbackMsg(null);
    try {
      await updateDoc(doc(db, 'supportThreads', selectedThread.id), {
        escalatedToScope: escalateScope,
        escalationStatus: 'escalated',
        escalationNote: note.slice(0, 500),
        escalatedByUid: userUid,
        escalatedByName: (staffProfile?.name || userDisplayName || 'خدمة العملاء').slice(0, 120),
        escalatedAt: serverTimestamp(),
        unreadBySupervisor: false,
        updatedAt: serverTimestamp(),
      });
      setShowEscalateBox(false);
      setEscalateNote('');
      setFeedbackMsg(`تم تصعيد المشكلة بنجاح إلى مشرف خدمة (${getSupervisorScopeLabel(escalateScope)}).`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `supportThreads/${selectedThread.id}`);
    } finally {
      setEscalating(false);
    }
  };

  const handleToggleCloseThread = async () => {
    if (!selectedThread) return;
    const nextStatus = selectedThread.status === 'closed' ? 'replied' : 'closed';
    try {
      await updateDoc(doc(db, 'supportThreads', selectedThread.id), {
        status: nextStatus,
        unreadBySupervisor: false,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `supportThreads/${selectedThread.id}`);
    }
  };

  const unreadCount = threads.filter((t) => t.unreadBySupervisor).length;
  const escalatedCount = threads.filter((t) => t.escalationStatus === 'escalated').length;

  return (
    <div dir="rtl" className="max-w-[1400px] mx-auto px-4 py-6 space-y-5">
      {/* Top Workspace Header */}
      <div className="bg-white rounded-2xl border border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-teal-900 text-white flex items-center justify-center shrink-0">
            <Headphones className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">مركز خدمة العملاء والمتابعة الشاملة</h1>
            <div className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-2">
              <span>{staffProfile?.name || userDisplayName}</span>
              <span aria-hidden="true">·</span>
              <span>
                الشيفت:{' '}
                <strong className="text-slate-800">
                  {staffProfile?.shiftType ? STAFF_SHIFT_LABELS[staffProfile.shiftType] : 'غير محدد'}
                </strong>
                {staffProfile?.shiftHours ? ` (${staffProfile.shiftHours})` : ''}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">رسائل جديدة: {unreadCount}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">مُصعّدة للمشرفين: {escalatedCount}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {staffProfile && (
            <button
              type="button"
              onClick={() => setLeaveModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <CalendarDays className="w-4 h-4" />
              <span>طلب إجازة / شيفتي</span>
            </button>
          )}
          <button
            type="button"
            onClick={onBackToStore}
            className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap"
          >
            العودة للمتجر
          </button>
        </div>
      </div>

      {/* Live Shift Check-In & Handover Bar */}
      <StaffShiftStatusBar
        userUid={userUid}
        userEmail={userEmail}
        userDisplayName={userDisplayName}
        staffProfile={staffProfile}
        isSiteOwner={isSiteOwner}
      />

      {/* Workspace Tabs: Support Chats vs Internal Tasks & Announcements */}
      <div className="flex items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200">
        <button
          type="button"
          onClick={() => setWorkspaceTab('chats')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
            workspaceTab === 'chats' ? 'bg-teal-900 text-white' : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          محادثات العملاء والمتابعة ({threads.length})
        </button>
        <button
          type="button"
          onClick={() => setWorkspaceTab('ops')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
            workspaceTab === 'ops' ? 'bg-teal-900 text-white' : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          المهام الداخلية والتعميمات
        </button>
      </div>

      {workspaceTab === 'ops' ? (
        <StaffOperationsHubPanel
          userUid={userUid}
          userEmail={userEmail}
          userDisplayName={userDisplayName}
          staffProfile={staffProfile}
          isSiteOwner={isSiteOwner}
          canManage={isSiteOwner}
        />
      ) : (
      <>

      {feedbackMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{feedbackMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="text-emerald-700 hover:text-emerald-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Split Workspace: Threads List + Active Conversation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Threads Inbox */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[75vh]">
          <div className="p-4 border-b border-slate-200 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث باسم العميل أو الهاتف أو الشركة..."
                className="w-full pr-9 pl-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg text-[11px] font-semibold">
              {(
                [
                  ['all', `الكل (${threads.length})`],
                  ['unread', `جديد (${unreadCount})`],
                  ['escalated', `مُصعّد (${escalatedCount})`],
                  ['closed', 'مغلق'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilterMode(id)}
                  className={`py-1.5 px-1 rounded-md transition-colors truncate ${
                    filterMode === id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-y-auto divide-y divide-slate-100 flex-1">
            {loadingThreads ? (
              <div className="p-8 text-center text-slate-500 text-xs flex flex-col items-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-teal-700" />
                <span>جارٍ تحميل رسائل العملاء...</span>
              </div>
            ) : filteredThreads.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-xs">
                لا توجد محادثات مطابقة للتصفية الحالية.
              </div>
            ) : (
              filteredThreads.map((thread) => {
                const isSelected = thread.id === selectedThreadId;
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => {
                      setSelectedThreadId(thread.id);
                      setShowEscalateBox(false);
                    }}
                    className={`w-full text-right p-4 transition-colors block ${
                      isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 truncate">
                        {thread.customerName || 'عميل سند'}
                      </span>
                      <span className="text-[11px] font-semibold shrink-0 text-slate-500">
                        {thread.unreadBySupervisor
                          ? 'بانتظار الرد'
                          : thread.status === 'closed'
                          ? 'مغلق'
                          : 'تم الرد'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                      {thread.companyName || 'عميل أفراد'} · {thread.phone}
                    </div>
                    <p className="text-xs text-slate-700 mt-1.5 line-clamp-2">
                      {thread.lastMessage || 'محادثة دعم'}
                    </p>
                    {thread.escalationStatus === 'escalated' && thread.escalatedToScope && (
                      <div className="mt-1.5 text-[11px] font-semibold text-amber-800">
                        مُصعّدة إلى: {getSupervisorScopeLabel(thread.escalatedToScope)}
                      </div>
                    )}
                    {thread.escalationStatus === 'resolved' && (
                      <div className="mt-1.5 text-[11px] font-semibold text-emerald-700">
                        تم حل التصعيد بواسطة المشرف المختص
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Active Chat Pane */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col min-h-[65vh] max-h-[75vh]">
          {!selectedThread ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center text-slate-500">
              <MessageSquare className="w-10 h-10 text-slate-300 mb-3" />
              <p className="text-sm font-semibold text-slate-700">
                اختر محادثة من القائمة للرد على العميل
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-md">
                يمكنك الضغط على اسم أي عميل لعرض سجل حركاته الكامل، الأقساط المدفوعة والمتبقية، وجميع طلباته الجارية في كافة خدمات سند.
              </p>
            </div>
          ) : (
            <>
              {/* Conversation Header with Clickable Customer 360 Trigger & Escalation */}
              <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <button
                    type="button"
                    onClick={() => openCustomer360(selectedThread.customerId)}
                    className="inline-flex items-center gap-2 text-base font-bold text-teal-900 hover:text-teal-700 underline decoration-teal-400 underline-offset-4 transition-colors"
                    title="اضغط لعرض كافة حركات وأقساط وطلبات العميل"
                  >
                    <User className="w-4 h-4" />
                    <span>{selectedThread.customerName || 'عميل سند'}</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                  <div className="text-xs text-slate-600 mt-1 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Phone className="w-3.5 h-3.5" /> {selectedThread.phone}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedThread.companyName || 'عميل أفراد'}</span>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => openCustomer360(selectedThread.customerId)}
                      className="text-teal-800 font-semibold hover:underline"
                    >
                      عرض الملف الشامل والأقساط والحركات
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowEscalateBox((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>تصعيد للمشرف المختص</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleCloseThread}
                    className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 whitespace-nowrap"
                  >
                    {selectedThread.status === 'closed' ? 'إعادة فتح' : 'إغلاق المحادثة'}
                  </button>
                </div>
              </div>

              {/* Active Escalation Status Notice */}
              {selectedThread.escalationStatus === 'escalated' && selectedThread.escalatedToScope && (
                <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 text-xs text-amber-950">
                  <strong>تم التصعيد إلى مشرف ({getSupervisorScopeLabel(selectedThread.escalatedToScope)}):</strong>{' '}
                  {selectedThread.escalationNote}
                </div>
              )}
              {selectedThread.escalationStatus === 'resolved' && selectedThread.escalationResolutionNote && (
                <div className="px-4 py-2.5 bg-emerald-50 border-b border-emerald-200 text-xs text-emerald-950">
                  <strong>رد المشرف المختص ({selectedThread.escalationResolvedByName || 'المشرف'}):</strong>{' '}
                  {selectedThread.escalationResolutionNote}
                </div>
              )}

              {/* Inline Escalation Form */}
              {showEscalateBox && (
                <form
                  onSubmit={handleEscalateThread}
                  className="p-4 bg-amber-50/70 border-b border-amber-200 space-y-3"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="text-xs font-bold text-amber-950">
                      اختر الخدمة / المشرف المختص للتصعيد:
                    </label>
                    <select
                      value={escalateScope}
                      onChange={(e) => setEscalateScope(e.target.value as SupervisorScope)}
                      className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900"
                    >
                      {SUPERVISOR_SCOPES_META.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.labelAr}
                        </option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    required
                    maxLength={500}
                    value={escalateNote}
                    onChange={(e) => setEscalateNote(e.target.value)}
                    placeholder="اشرح تفاصيل المشكلة للمشرف المختص وما تم مراجعته مع العميل..."
                    className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs text-slate-900"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowEscalateBox(false)}
                      className="px-3 py-1.5 rounded-lg border border-amber-300 text-xs font-semibold text-amber-900"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      disabled={escalating || escalateNote.trim().length < 4}
                      className="px-4 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 disabled:opacity-50 text-white text-xs font-semibold"
                    >
                      {escalating ? 'جارٍ التصعيد...' : 'تأكيد التصعيد الآن'}
                    </button>
                  </div>
                </form>
              )}

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50">
                {messages.length === 0 ? (
                  <p className="text-center text-xs text-slate-400 py-6">لا توجد رسائل مسجلة في هذه المحادثة.</p>
                ) : (
                  messages.map((msg) => {
                    const isCustomer = msg.senderRole === 'customer';
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${isCustomer ? 'justify-start' : 'justify-end'}`}
                      >
                        <div
                          className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                            isCustomer
                              ? 'bg-white border border-slate-200 text-slate-900'
                              : 'bg-teal-900 text-white'
                          }`}
                        >
                          <div
                            className={`text-[11px] font-semibold mb-1 ${
                              isCustomer ? 'text-slate-500' : 'text-teal-200'
                            }`}
                          >
                            {msg.senderName}
                          </div>
                          <p className="whitespace-pre-wrap">{msg.text}</p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Quick Canned Replies Bar */}
              <div className="px-3.5 pt-2.5 pb-1.5 border-t border-slate-200 bg-slate-50/80 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCannedReplies((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-teal-900 hover:text-teal-700 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#C86D24]" />
                    <span>قوالب الردود السريعة ({CS_CANNED_REPLIES.length})</span>
                    <span className="text-slate-400 font-normal">
                      {showCannedReplies ? '— إخفاء' : '— اضغط لإدراج رد جاهز'}
                    </span>
                  </button>
                </div>
                {showCannedReplies && (
                  <div className="flex flex-wrap gap-1.5 pb-1">
                    {CS_CANNED_REPLIES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          setReplyText((prev) => (prev.trim() ? `${prev.trim()} ${tpl.text}` : tpl.text));
                          setShowCannedReplies(false);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-teal-600 hover:bg-teal-50 text-[11px] font-bold text-slate-800 transition-colors cursor-pointer"
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Reply Input */}
              <form
                onSubmit={handleSendReply}
                className="p-3.5 pt-2 bg-white flex items-center gap-2.5"
              >
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="اكتب رد خدمة العملاء للعميل هنا..."
                  maxLength={1500}
                  className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
                <button
                  type="submit"
                  disabled={sendingReply || !replyText.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-800 hover:bg-teal-900 disabled:opacity-50 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  {sendingReply ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  <span>إرسال</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
      </>
      )}

      {/* Customer 360 Activity & Installments Inspector Modal */}
      {inspectorCustomerId && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 backdrop-blur-xs"
          onClick={() => setInspectorCustomerId(null)}
        >
          <div
            className="w-full max-w-4xl max-h-[90vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold">
                  السجل الشامل لحركات وأقساط العميل:{' '}
                  {inspectorData?.profile?.fullName || selectedThread?.customerName || 'جاري التحميل...'}
                </h2>
                {inspectorData?.profile && (
                  <p className="text-xs text-slate-300 mt-0.5 flex flex-wrap items-center gap-2">
                    <span className="font-mono tabular-nums">{inspectorData.profile.phone}</span>
                    <span>·</span>
                    <span>{inspectorData.profile.companyName || 'عميل أفراد'}</span>
                    <span>·</span>
                    <span>{inspectorData.profile.detailedAddress || 'بدون عنوان'}</span>
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setInspectorCustomerId(null)}
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {inspectorLoading || !inspectorData ? (
              <div className="p-12 text-center text-slate-600 flex flex-col items-center gap-3">
                <Loader2 className="w-7 h-7 animate-spin text-teal-700" />
                <span className="text-sm font-medium">جارٍ جلب جميع طلبات وأقساط وخدمات العميل...</span>
              </div>
            ) : (
              <>
                {/* Top KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-50 border-b border-slate-200">
                  <div className="p-3 rounded-xl bg-white border border-slate-200">
                    <div className="text-[11px] text-slate-500">حالة توثيق الموظف</div>
                    <div className="text-sm font-bold text-slate-900 mt-1 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-700" />
                      <span>
                        {inspectorData.verification?.status === 'verified'
                          ? 'موثّق ومعتمد'
                          : inspectorData.verification?.status === 'pending'
                          ? 'طلب توثيق معلق'
                          : 'غير موثّق'}
                      </span>
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-slate-200">
                    <div className="text-[11px] text-slate-500">إجمالي الأقساط المدفوعة</div>
                    <div className="text-base font-bold text-emerald-700 mt-1 tabular-nums">
                      {installmentSummary.totalPaidAmount.toLocaleString('ar-EG')} ج.م
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-slate-200">
                    <div className="text-[11px] text-slate-500">الأقساط المتبقية عليه</div>
                    <div className="text-base font-bold text-rose-700 mt-1 tabular-nums">
                      {installmentSummary.totalRemainingAmount.toLocaleString('ar-EG')} ج.م
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-slate-200">
                    <div className="text-[11px] text-slate-500">إجمالي طلبات المتجر</div>
                    <div className="text-base font-bold text-slate-900 mt-1 tabular-nums">
                      {inspectorData.orders.length} طلب
                    </div>
                  </div>
                </div>

                {/* Inspector Tabs */}
                <div className="px-6 pt-3 pb-2 border-b border-slate-200 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setInspectorTab('installments')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                      inspectorTab === 'installments'
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    الأقساط والمدفوعات ({installmentSummary.totalCreditOrders})
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectorTab('orders')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                      inspectorTab === 'orders'
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    كل طلبات المتجر والمرتجعات ({inspectorData.orders.length + inspectorData.returns.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectorTab('services')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                      inspectorTab === 'services'
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    طلبات خدمات سند الأخرى (
                    {inspectorData.gameyas.length +
                      inspectorData.clinicBookings.length +
                      inspectorData.errands.length +
                      inspectorData.carRides.length +
                      inspectorData.carIntercity.length +
                      inspectorData.roadside.length +
                      inspectorData.craftsman.length +
                      inspectorData.occasions.length +
                      inspectorData.moving.length +
                      inspectorData.water.length +
                      inspectorData.carSales.length +
                      inspectorData.homeCare.length +
                      inspectorData.cleaning.length +
                      inspectorData.apartments.length}
                    )
                  </button>
                </div>

                <div className="p-6 overflow-y-auto flex-1 space-y-3">
                  {inspectorTab === 'installments' && (
                    <>
                      {installmentSummary.creditOrders.length === 0 ? (
                        <div className="text-center py-8 text-xs text-slate-500">
                          <CreditCard className="w-7 h-7 mx-auto mb-2 text-slate-300" />
                          لا توجد طلبات تقسيط أو خصم راتب مسجلة على هذا العميل.
                        </div>
                      ) : (
                        installmentSummary.creditOrders.map((row) => (
                          <div
                            key={row.order.id}
                            className="p-4 rounded-xl border border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3"
                          >
                            <div>
                              <div className="text-sm font-bold text-slate-900">
                                طلب #{row.order.id.slice(-6)} · {PAYMENT_LABEL_AR[row.order.paymentMethod]}
                              </div>
                              <div className="text-xs text-slate-600 mt-1">
                                الحالة: <strong>{ORDER_STATUS_AR[row.order.status] || row.order.status}</strong> ·
                                الإجمالي: <span className="font-mono tabular-nums">{row.order.finalTotal.toLocaleString('ar-EG')} ج.م</span>
                              </div>
                            </div>
                            <div className="text-left text-xs space-y-0.5 tabular-nums">
                              <div className="text-emerald-700 font-bold">
                                مدفوع: {row.paidCount} من {row.totalCount} قسط ({row.paidEgp.toLocaleString('ar-EG')} ج.م)
                              </div>
                              <div className={row.remainingEgp > 0 ? 'text-rose-700 font-bold' : 'text-slate-500'}>
                                المتبقي: {row.remainingCount} قسط ({row.remainingEgp.toLocaleString('ar-EG')} ج.م)
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </>
                  )}

                  {inspectorTab === 'orders' && (
                    <>
                      {inspectorData.orders.length === 0 ? (
                        <div className="text-center py-8 text-xs text-slate-500">
                          <Package className="w-7 h-7 mx-auto mb-2 text-slate-300" />
                          لا توجد طلبات متجر لهذا العميل.
                        </div>
                      ) : (
                        inspectorData.orders.map((o) => (
                          <div
                            key={o.id}
                            className="p-4 rounded-xl border border-slate-200 bg-white space-y-1.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-sm font-bold text-slate-900">
                                طلب #{o.id.slice(-6)} · {ORDER_STATUS_AR[o.status] || o.status}
                              </span>
                              <span className="text-sm font-bold text-emerald-800 tabular-nums">
                                {o.finalTotal.toLocaleString('ar-EG')} ج.م
                              </span>
                            </div>
                            <div className="text-xs text-slate-600">
                              {PAYMENT_LABEL_AR[o.paymentMethod]} · {o.items.length} منتج ·{' '}
                              {o.assignedCourierName ? `المندوب: ${o.assignedCourierName}` : 'لم يُسند لمندوب بعد'}
                            </div>
                          </div>
                        ))
                      )}
                      {inspectorData.returns.length > 0 && (
                        <div className="pt-3 border-t border-slate-200 space-y-2">
                          <h3 className="text-xs font-bold text-slate-800">طلبات المرتجعات والاستبدال</h3>
                          {inspectorData.returns.map((r) => (
                            <div key={r.id} className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs">
                              <strong>طلب #{r.orderId.slice(-6)}</strong> · الحالة: {r.status} · السبب: {r.reason}
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}

                  {inspectorTab === 'services' && (
                    <div className="space-y-2.5 text-xs">
                      {inspectorData.gameyas.map((g) => (
                        <div key={g.id} className="p-3.5 rounded-xl border border-slate-200 flex justify-between">
                          <span><strong>سند جمعية:</strong> حصة {g.shareAmount.toLocaleString('ar-EG')} ج.م ({g.durationMonths} شهر)</span>
                          <span className="font-bold text-slate-800">{g.status}</span>
                        </div>
                      ))}
                      {inspectorData.clinicBookings.map((c) => (
                        <div key={c.id} className="p-3.5 rounded-xl border border-slate-200 flex justify-between">
                          <span><strong>سند عيادة:</strong> د. {c.doctorName} · {c.confirmedVisitDate || c.preferredDate}</span>
                          <span className="font-bold text-slate-800">{c.status}</span>
                        </div>
                      ))}
                      {inspectorData.errands.map((er) => (
                        <div key={er.id} className="p-3.5 rounded-xl border border-slate-200 flex justify-between">
                          <span><strong>سند وصّلي طلب:</strong> {er.itemNotes}</span>
                          <span className="font-bold text-slate-800">{er.status}</span>
                        </div>
                      ))}
                      {inspectorData.carRides.map((r) => (
                        <div key={r.id} className="p-3.5 rounded-xl border border-slate-200 flex justify-between">
                          <span><strong>سند كار (مشوار):</strong> {r.pickupLabel} → {r.dropoffLabel}</span>
                          <span className="font-bold text-slate-800">{r.status}</span>
                        </div>
                      ))}
                      {inspectorData.carIntercity.map((r) => (
                        <div key={r.id} className="p-3.5 rounded-xl border border-slate-200 flex justify-between">
                          <span><strong>سند كار (سفر محافظات):</strong> {r.destinationGovernorate}</span>
                          <span className="font-bold text-slate-800">{r.status}</span>
                        </div>
                      ))}
                      {inspectorData.roadside.map((r) => (
                        <div key={r.id} className="p-3.5 rounded-xl border border-slate-200 flex justify-between">
                          <span><strong>سند إنقاذ طريق:</strong> {r.serviceType} · {r.locationLabel}</span>
                          <span className="font-bold text-slate-800">{r.status}</span>
                        </div>
                      ))}
                      {inspectorData.craftsman.map((r) => (
                        <div key={r.id} className="p-3.5 rounded-xl border border-slate-200 flex justify-between">
                          <span><strong>سند صنايعي:</strong> {r.trade} · {r.problemDescription}</span>
                          <span className="font-bold text-slate-800">{r.status}</span>
                        </div>
                      ))}
                      {inspectorData.occasions.map((r) => (
                        <div key={r.id} className="p-3.5 rounded-xl border border-slate-200 flex justify-between">
                          <span><strong>سند مناسبات:</strong> {r.packageTitle}</span>
                          <span className="font-bold text-slate-800">{r.status}</span>
                        </div>
                      ))}
                      {inspectorData.moving.map((r) => (
                        <div key={r.id} className="p-3.5 rounded-xl border border-slate-200 flex justify-between">
                          <span><strong>سند نقل عفش:</strong> {r.fromAddress} → {r.toAddress}</span>
                          <span className="font-bold text-slate-800">{r.status}</span>
                        </div>
                      ))}
                      {inspectorData.water.map((r) => (
                        <div key={r.id} className="p-3.5 rounded-xl border border-slate-200 flex justify-between">
                          <span><strong>سند عربيات مياه:</strong> {r.capacityTons} طن · {r.address}</span>
                          <span className="font-bold text-slate-800">{r.status}</span>
                        </div>
                      ))}
                      {inspectorData.carSales.map((r) => (
                        <div key={r.id} className="p-3.5 rounded-xl border border-slate-200 flex justify-between">
                          <span><strong>سند بيع عربيتك:</strong> {r.brand} {r.model} ({r.year}) · {r.priceEgp.toLocaleString('ar-EG')} ج.م</span>
                          <span className="font-bold text-slate-800">{r.status}</span>
                        </div>
                      ))}
                      {inspectorData.homeCare.map((r) => (
                        <div key={r.id} className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/40 flex justify-between gap-2">
                          <span>
                            <strong>سند العلاج المنزلي ({r.requestNumber}):</strong> المريض {r.patientName} · {r.scheduledDate} · {r.customerTotalEgp.toLocaleString('ar-EG')} ج.م
                          </span>
                          <span className="font-bold text-emerald-900 shrink-0">{r.status}</span>
                        </div>
                      ))}
                      {inspectorData.cleaning.map((r) => (
                        <div key={r.id} className="p-3.5 rounded-xl border border-sky-200 bg-sky-50/40 flex justify-between gap-2">
                          <span>
                            <strong>سند تنظيف منازل ({r.requestNumber}):</strong> {r.cityArea} · {r.scheduledDate} · {r.customerTotalEgp.toLocaleString('ar-EG')} ج.م
                          </span>
                          <span className="font-bold text-sky-900 shrink-0">{r.status}</span>
                        </div>
                      ))}
                      {inspectorData.laundry.map((r) => (
                        <div key={r.id} className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/40 flex justify-between gap-2">
                          <span>
                            <strong>سند دراي كلين وسجاد (#{r.requestNumber}):</strong> {r.cityArea} · {r.pickupDate} · {r.customerTotalEgp.toLocaleString('ar-EG')} ج.م
                            {r.assignedProviderName ? ` · مغسلة: ${r.assignedProviderName}` : ''}
                          </span>
                          <span className="font-bold text-indigo-900 shrink-0">
                            {LAUNDRY_STATUS_META[r.status]?.labelAr || r.status}
                          </span>
                        </div>
                      ))}
                      {inspectorData.apartments.map((r) => (
                        <div key={r.id} className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/40 flex justify-between gap-2">
                          <span>
                            <strong>سند شقق مصيفية ({r.bookingNumber}):</strong> {r.apartmentTitle} ({r.checkInDate}{r.checkOutDate ? ` → ${r.checkOutDate}` : ''}) · {r.estimatedTotalEgp.toLocaleString('ar-EG')} ج.م
                          </span>
                          <span className="font-bold text-amber-900 shrink-0">{r.status}</span>
                        </div>
                      ))}
                      {inspectorData.gameyas.length +
                        inspectorData.clinicBookings.length +
                        inspectorData.errands.length +
                        inspectorData.carRides.length +
                        inspectorData.carIntercity.length +
                        inspectorData.roadside.length +
                        inspectorData.craftsman.length +
                        inspectorData.occasions.length +
                        inspectorData.moving.length +
                        inspectorData.water.length +
                        inspectorData.carSales.length +
                        inspectorData.homeCare.length +
                        inspectorData.cleaning.length +
                        inspectorData.laundry.length +
                        inspectorData.apartments.length === 0 && (
                        <div className="text-center py-8 text-slate-500">
                          <Clock className="w-7 h-7 mx-auto mb-2 text-slate-300" />
                          لا توجد طلبات مسجلة في خدمات سند الأخرى لهذا العميل.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {staffProfile && (
        <StaffLeaveRequestModal
          userUid={userUid}
          userEmail={userEmail}
          userDisplayName={userDisplayName}
          staffProfile={staffProfile}
          open={leaveModalOpen}
          onClose={() => setLeaveModalOpen(false)}
        />
      )}
    </div>
  );
}

import React, { useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ArrowRight,
  Check,
  Copy,
  Lock,
  MessageCircle,
  Minus,
  Plus,
  Search,
  Share2,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
  Unlock,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  GROUP_ORDER_STATUS_META,
  GroupOrder,
  GroupOrderItem,
  Product,
  RestaurantProfile,
  UserProfile,
} from '../types';
import { formatEGP } from '../utils/pricing';
import { triggerHaptic } from '../utils/appExperience';

interface GroupOrderViewProps {
  userUid: string | null;
  userDisplayName: string | null;
  userProfile: UserProfile | null;
  products: Product[];
  restaurants: RestaurantProfile[];
  initialGroupCode?: string | null;
  onGoToAuth: () => void;
  onGoToStore: () => void;
  onTransferToCart: (
    group: GroupOrder,
    items: GroupOrderItem[],
    matchedProductsMap: Map<string, Product>
  ) => void;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 5; i += 1) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `S${suffix}`;
}

export function GroupOrderView({
  userUid,
  userDisplayName,
  userProfile,
  products,
  restaurants,
  initialGroupCode = null,
  onGoToAuth,
  onGoToStore,
  onTransferToCart,
}: GroupOrderViewProps) {
  const [activeCode, setActiveCode] = useState<string>(
    initialGroupCode ? initialGroupCode.toUpperCase().replace(/[^A-Z0-9]/g, '') : ''
  );
  const [joinInput, setJoinInput] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  // Create form state
  const [createTitle, setCreateTitle] = useState('طلب غداء القسم اليوم');
  const [departmentName, setDepartmentName] = useState('');
  const [selectedMerchantId, setSelectedMerchantId] = useState<string>('');
  const [deliveryFeeEstimate, setDeliveryFeeEstimate] = useState<string>('25');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Active room live state
  const [groupOrder, setGroupOrder] = useState<GroupOrder | null>(null);
  const [groupItems, setGroupItems] = useState<GroupOrderItem[]>([]);
  const [roomLoading, setRoomLoading] = useState(false);
  const [myHostedGroups, setMyHostedGroups] = useState<GroupOrder[]>([]);

  // In-room item picker state
  const [menuSearch, setMenuSearch] = useState('');
  const [menuFilterFoodOnly, setMenuFilterFoodOnly] = useState(true);
  const [itemNoteByProduct, setItemNoteByProduct] = useState<Record<string, string>>({});
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);

  useEffect(() => {
    if (initialGroupCode) {
      const cleaned = initialGroupCode.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (cleaned.length >= 6) {
        setActiveCode(cleaned);
      }
    }
  }, [initialGroupCode]);

  // Listen to user's own hosted group sessions
  useEffect(() => {
    if (!userUid) {
      setMyHostedGroups([]);
      return;
    }
    const q = query(collection(db, 'groupOrders'), where('hostUid', '==', userUid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<GroupOrder, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setMyHostedGroups(list.slice(0, 8));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'groupOrders');
      }
    );
    return () => unsub();
  }, [userUid]);

  // Real-time listener for the active group room + its items subcollection
  useEffect(() => {
    if (!userUid || !activeCode) {
      setGroupOrder(null);
      setGroupItems([]);
      setRoomLoading(false);
      return;
    }

    setRoomLoading(true);
    const roomRef = doc(db, 'groupOrders', activeCode);
    const unsubRoom = onSnapshot(
      roomRef,
      (snap) => {
        if (snap.exists()) {
          setGroupOrder({ id: snap.id, ...(snap.data() as Omit<GroupOrder, 'id'>) });
          setJoinError(null);
        } else {
          setGroupOrder(null);
          setJoinError('لم يتم العثور على غرفة بهذا الكود — تأكد من الكود أو أنشئ غرفة جديدة.');
        }
        setRoomLoading(false);
      },
      (err) => {
        setRoomLoading(false);
        handleFirestoreError(err, OperationType.GET, `groupOrders/${activeCode}`);
      }
    );

    const itemsRef = collection(db, 'groupOrders', activeCode, 'items');
    const unsubItems = onSnapshot(
      itemsRef,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<GroupOrderItem, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return ta - tb;
          });
        setGroupItems(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `groupOrders/${activeCode}/items`);
      }
    );

    return () => {
      unsubRoom();
      unsubItems();
    };
  }, [userUid, activeCode]);

  const productsById = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) {
      map.set(p.id, p);
    }
    return map;
  }, [products]);

  const memberName = (
    userProfile?.fullName?.trim() ||
    userDisplayName?.trim() ||
    'زميل في القسم'
  ).slice(0, 120);

  const memberBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { memberUid: string; memberName: string; items: GroupOrderItem[]; subtotal: number }
    >();
    for (const item of groupItems) {
      const existing = map.get(item.memberUid) || {
        memberUid: item.memberUid,
        memberName: item.memberName,
        items: [],
        subtotal: 0,
      };
      existing.items.push(item);
      existing.subtotal += item.unitPrice * item.quantity;
      map.set(item.memberUid, existing);
    }
    const members = Array.from(map.values());
    const participantCount = members.length;
    const deliveryTotal = groupOrder?.deliveryFeeEstimate ?? 0;
    const deliveryPerMember =
      participantCount > 0 ? Math.round((deliveryTotal / participantCount) * 100) / 100 : 0;
    const grandItemsTotal = members.reduce((acc, m) => acc + m.subtotal, 0);
    return {
      members,
      participantCount,
      deliveryTotal,
      deliveryPerMember,
      grandItemsTotal,
      grandTotalWithDelivery: grandItemsTotal + (participantCount > 0 ? deliveryTotal : 0),
    };
  }, [groupItems, groupOrder?.deliveryFeeEstimate]);

  const filteredMenuProducts = useMemo(() => {
    const active = products.filter((p) => p.active && p.stock > 0);
    const scoped = groupOrder?.merchantId
      ? active.filter((p) => p.merchantId === groupOrder.merchantId)
      : menuFilterFoodOnly
        ? active.filter((p) => p.category === 'restaurants_cafes')
        : active;
    const q = menuSearch.trim().toLowerCase();
    if (!q) return scoped.slice(0, 24);
    return scoped
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          (p.merchantShopName || '').toLowerCase().includes(q)
      )
      .slice(0, 24);
  }, [products, groupOrder?.merchantId, menuFilterFoodOnly, menuSearch]);

  async function handleCreateGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!userUid) {
      onGoToAuth();
      return;
    }
    const cleanTitle = createTitle.trim().slice(0, 120);
    if (cleanTitle.length < 2) {
      setCreateError('يرجى كتابة عنوان واضح للطلب الجماعي (حرفان على الأقل).');
      return;
    }

    setCreating(true);
    setCreateError(null);
    try {
      const code = generateRoomCode();
      const matchedRestaurant = restaurants.find((r) => r.merchantId === selectedMerchantId);
      const parsedFee = Math.max(0, Math.min(500, Number(deliveryFeeEstimate) || 0));
      const cleanCompany = (userProfile?.companyName?.trim() || 'شركة متعاقدة مع سند').slice(0, 140);

      await setDoc(doc(db, 'groupOrders', code), {
        code,
        title: cleanTitle,
        companyName: cleanCompany.length >= 2 ? cleanCompany : 'شركة سند',
        departmentName: departmentName.trim().slice(0, 100),
        hostUid: userUid,
        hostName: memberName.length >= 2 ? memberName : 'منسق الطلب',
        merchantId: matchedRestaurant ? matchedRestaurant.merchantId : '',
        merchantName: matchedRestaurant ? matchedRestaurant.name.slice(0, 140) : '',
        deliveryFeeEstimate: parsedFee,
        status: 'open',
        linkedOrderNumber: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      triggerHaptic('success');
      setActiveCode(code);
      if (typeof window !== 'undefined') {
        window.location.hash = `#/group/${code}`;
      }
    } catch (err) {
      setCreateError('تعذر إنشاء غرفة الطلب الجماعي الآن. يرجى المحاولة مرة أخرى.');
      handleFirestoreError(err, OperationType.CREATE, 'groupOrders');
    } finally {
      setCreating(false);
    }
  }

  async function handleJoinByCode(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = joinInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleaned.length < 6) {
      setJoinError('يرجى إدخال كود الغرفة الصحيح (6 أحرف وأرقام).');
      return;
    }
    setJoining(true);
    setJoinError(null);
    try {
      const snap = await getDoc(doc(db, 'groupOrders', cleaned));
      if (!snap.exists()) {
        setJoinError('لا توجد غرفة طلب جماعي بهذا الكود — تأكد من الكود من زميلك.');
      } else {
        setActiveCode(cleaned);
        if (typeof window !== 'undefined') {
          window.location.hash = `#/group/${cleaned}`;
        }
      }
    } catch (err) {
      setJoinError('تعذر الانضمام للغرفة الآن.');
      handleFirestoreError(err, OperationType.GET, `groupOrders/${cleaned}`);
    } finally {
      setJoining(false);
    }
  }

  async function handleAddItemToGroup(product: Product) {
    if (!userUid || !groupOrder || groupOrder.status !== 'open') return;
    setBusyItemId(product.id);
    try {
      const note = (itemNoteByProduct[product.id] || '').trim().slice(0, 200);
      await addDoc(collection(db, 'groupOrders', groupOrder.code, 'items'), {
        groupId: groupOrder.code,
        memberUid: userUid,
        memberName: memberName.length >= 2 ? memberName : 'زميل',
        productId: product.id,
        productName: product.name.trim().slice(0, 160),
        unitPrice: Math.max(0, Number(product.basePrice) || 0),
        quantity: 1,
        unitLabel: (product.unitLabel || '').trim().slice(0, 40),
        imageUrl: (product.imageUrl || '').slice(0, 100000),
        merchantId: (product.merchantId || '').slice(0, 128),
        merchantName: (product.merchantShopName || '').trim().slice(0, 140),
        note,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setItemNoteByProduct((prev) => ({ ...prev, [product.id]: '' }));
      triggerHaptic('light');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `groupOrders/${groupOrder.code}/items`);
    } finally {
      setBusyItemId(null);
    }
  }

  async function handleUpdateItemQty(item: GroupOrderItem, delta: number) {
    if (!groupOrder || groupOrder.status !== 'open') return;
    const nextQty = item.quantity + delta;
    setBusyItemId(item.id);
    try {
      const ref = doc(db, 'groupOrders', groupOrder.code, 'items', item.id);
      if (nextQty <= 0) {
        await deleteDoc(ref);
      } else {
        await updateDoc(ref, {
          quantity: Math.min(50, nextQty),
          updatedAt: serverTimestamp(),
        });
      }
      triggerHaptic('light');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `groupOrders/${groupOrder.code}/items/${item.id}`);
    } finally {
      setBusyItemId(null);
    }
  }

  async function handleRemoveItem(item: GroupOrderItem) {
    if (!groupOrder) return;
    setBusyItemId(item.id);
    try {
      await deleteDoc(doc(db, 'groupOrders', groupOrder.code, 'items', item.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `groupOrders/${groupOrder.code}/items/${item.id}`);
    } finally {
      setBusyItemId(null);
    }
  }

  async function handleToggleLock() {
    if (!groupOrder || !userUid || groupOrder.hostUid !== userUid) return;
    setStatusBusy(true);
    try {
      const nextStatus = groupOrder.status === 'open' ? 'locked' : 'open';
      await updateDoc(doc(db, 'groupOrders', groupOrder.code), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `groupOrders/${groupOrder.code}`);
    } finally {
      setStatusBusy(false);
    }
  }

  async function handleCheckoutGroup() {
    if (!groupOrder || groupItems.length === 0) return;
    setStatusBusy(true);
    try {
      if (userUid && groupOrder.hostUid === userUid && groupOrder.status !== 'checked_out') {
        await updateDoc(doc(db, 'groupOrders', groupOrder.code), {
          status: 'checked_out',
          updatedAt: serverTimestamp(),
        });
      }
      onTransferToCart(groupOrder, groupItems, productsById);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `groupOrders/${groupOrder.code}`);
    } finally {
      setStatusBusy(false);
    }
  }

  const shareUrl =
    typeof window !== 'undefined' && groupOrder
      ? `${window.location.origin}/#/group/${groupOrder.code}`
      : '';

  const handleCopyInvite = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  const whatsappShareUrl = groupOrder
    ? `https://wa.me/?text=${encodeURIComponent(
        `🍽️ انضم للطلب الجماعي على متجر سند!\n` +
          `العنوان: ${groupOrder.title}\n` +
          `${groupOrder.merchantName ? `المطعم / المتجر: ${groupOrder.merchantName}\n` : ''}` +
          `كود الغرفة: ${groupOrder.code}\n` +
          `أضف وجبتك أو طلبك مباشرة من هنا:\n${shareUrl}`
      )}`
    : '';

  if (!userUid) {
    return (
      <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center mx-auto">
          <Users className="w-7 h-7" />
        </div>
        <h1 className="font-display text-xl font-extrabold text-[#13202C]">
          الطلب الجماعي لموظفي القسم
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          سجّل دخولك لإنشاء سلة جماعية مع زملائك في القسم وتوفير مصاريف التوصيل مع حساب نصيب كل موظف
          تلقائياً.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onGoToAuth}
            className="px-6 py-2.5 bg-[#13202C] hover:bg-[#C86D24] text-white text-sm font-bold rounded-xl transition-colors cursor-pointer"
          >
            تسجيل الدخول للمتابعة
          </button>
          <button
            type="button"
            onClick={onGoToStore}
            className="px-5 py-2.5 bg-white border border-slate-200 text-slate-700 text-sm font-semibold rounded-xl hover:border-[#C86D24] transition-colors cursor-pointer"
          >
            العودة للمتجر
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="bg-gradient-to-l from-[#13202C] via-[#1B2D3E] to-[#13202C] text-white rounded-2xl p-5 sm:p-7 border border-slate-800 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
              <Users className="w-4 h-4" />
              <span>ميزة حصرية لفرق العمل والأقسام في الشركات</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
              الطلب الجماعي لموظفي القسم
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              أنشئ سلة جماعية لوجبة الغداء أو طلبات المكتب وشارك الكود مع زملائك ليضيف كلٌ منهم طلبه
              باسمه — ثم تُجمع كلها في طلب واحد بتوصيل واحد موفّر مع تفصيل نصيب كل موظف تلقائياً.
            </p>
          </div>
          {activeCode && (
            <button
              type="button"
              onClick={() => {
                setActiveCode('');
                setGroupOrder(null);
                if (typeof window !== 'undefined') {
                  window.location.hash = '#/group';
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/15 transition-colors cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة لقائمة الغرف</span>
            </button>
          )}
        </div>
      </div>

      {/* LOBBY VIEW: Create or Join a Group Order */}
      {!activeCode && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Create New Group Order Card */}
          <form
            onSubmit={handleCreateGroup}
            className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-extrabold text-[#13202C]">
                  إنشاء غرفة طلب جماعي جديدة
                </h2>
                <p className="text-xs text-slate-500">
                  ابدأ السلة الجماعية واحصل على رابط وكود فوري لمشاركته مع الزملاء
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#13202C] mb-1">
                  اسم الطلب الجماعي *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={createTitle}
                  onChange={(e) => setCreateTitle(e.target.value)}
                  placeholder="مثال: غداء قسم الحسابات"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#13202C] mb-1">
                  اسم القسم / الدور (اختياري)
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={departmentName}
                  onChange={(e) => setDepartmentName(e.target.value)}
                  placeholder="مثال: إدارة المبيعات — الدور الثالث"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#13202C] mb-1">
                  تخصيص مطعم / كافيه (اختياري)
                </label>
                <select
                  value={selectedMerchantId}
                  onChange={(e) => setSelectedMerchantId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                >
                  <option value="">متاح من جميع المطاعم وأقسام المتجر</option>
                  {restaurants.map((r) => (
                    <option key={r.merchantId} value={r.merchantId}>
                      {r.name} ({r.businessType === 'cafe' ? 'كافيه' : 'مطعم'})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#13202C] mb-1">
                  تقدير مصاريف التوصيل للتقسيم (ج.م)
                </label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={deliveryFeeEstimate}
                  onChange={(e) => setDeliveryFeeEstimate(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono-nums bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                />
              </div>
            </div>

            {createError && (
              <div className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2">
                {createError}
              </div>
            )}

            <button
              type="submit"
              disabled={creating}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-sm font-extrabold rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{creating ? 'جاري إنشاء الغرفة...' : 'إنشاء غرفة الطلب الجماعي'}</span>
            </button>
          </form>

          {/* Join Existing Group Order + My Hosted Rooms */}
          <div className="lg:col-span-5 space-y-5">
            <form
              onSubmit={handleJoinByCode}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-xs"
            >
              <h2 className="font-display text-base font-extrabold text-[#13202C]">
                الانضمام لغرفة زميلك بالكود
              </h2>
              <p className="text-xs text-slate-500">
                أدخل كود الغرفة الذي أرسله لك زميلك لإضافة وجبتك أو طلبك مباشرة
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={12}
                  value={joinInput}
                  onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                  placeholder="مثال: S4K8P2"
                  dir="ltr"
                  className="flex-1 px-3.5 py-2.5 text-sm font-mono-nums font-bold uppercase tracking-widest bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                />
                <button
                  type="submit"
                  disabled={joining}
                  className="px-5 py-2.5 bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold rounded-xl transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {joining ? 'جاري الدخول...' : 'انضمام الآن'}
                </button>
              </div>
              {joinError && (
                <div className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                  {joinError}
                </div>
              )}
            </form>

            {myHostedGroups.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-xs">
                <h3 className="font-display text-sm font-extrabold text-[#13202C]">
                  غرف الطلب الجماعي التي أنشأتها
                </h3>
                <div className="space-y-2">
                  {myHostedGroups.map((g) => {
                    const st = GROUP_ORDER_STATUS_META[g.status];
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => {
                          setActiveCode(g.code);
                          if (typeof window !== 'undefined') {
                            window.location.hash = `#/group/${g.code}`;
                          }
                        }}
                        className="w-full flex items-center justify-between gap-2 p-3 rounded-xl bg-[#F8F9FA] hover:bg-amber-50/70 border border-slate-200 hover:border-[#C86D24] text-right transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-[#13202C] truncate">
                            {g.title}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            كود:{' '}
                            <span className="font-mono-nums font-bold text-[#C86D24]">
                              {g.code}
                            </span>
                            {g.merchantName ? ` · ${g.merchantName}` : ''}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${st.bgClass} ${st.textClass}`}
                        >
                          {st.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ACTIVE ROOM VIEW */}
      {activeCode && (
        <div className="space-y-5">
          {roomLoading ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
              جاري تحميل غرفة الطلب الجماعي ({activeCode})...
            </div>
          ) : !groupOrder ? (
            <div className="bg-white border border-rose-200 rounded-2xl p-8 text-center space-y-3">
              <p className="text-sm font-bold text-rose-700">
                {joinError || 'الغرفة غير موجودة أو تم حذفها.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveCode('');
                  if (typeof window !== 'undefined') window.location.hash = '#/group';
                }}
                className="px-5 py-2 bg-[#13202C] text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                العودة لإنشاء غرفة جديدة
              </button>
            </div>
          ) : (
            <>
              {/* Room Info & Share Bar */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-extrabold text-[#13202C]">
                      {groupOrder.title}
                    </h2>
                    <span
                      className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${
                        GROUP_ORDER_STATUS_META[groupOrder.status].bgClass
                      } ${GROUP_ORDER_STATUS_META[groupOrder.status].textClass}`}
                    >
                      {GROUP_ORDER_STATUS_META[groupOrder.status].label}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span>
                      المنسق: <strong className="text-[#13202C]">{groupOrder.hostName}</strong>
                    </span>
                    <span>· {groupOrder.companyName}</span>
                    {groupOrder.departmentName && <span>· {groupOrder.departmentName}</span>}
                    {groupOrder.merchantName && (
                      <span className="inline-flex items-center gap-1 text-[#C86D24] font-bold">
                        <Store className="w-3.5 h-3.5" />
                        {groupOrder.merchantName}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-[#9A4E12]">
                    كود الغرفة:{' '}
                    <span className="font-mono-nums text-sm tracking-widest" dir="ltr">
                      {groupOrder.code}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F8F9FA] hover:bg-slate-100 border border-slate-200 text-xs font-bold text-[#13202C] cursor-pointer"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-700">تم نسخ الرابط</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#C86D24]" />
                        <span>نسخ رابط الدعوة</span>
                      </>
                    )}
                  </button>
                  <a
                    href={whatsappShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>مشاركة لزملاء القسم (واتساب)</span>
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Right Column (7 cols): Add My Items Catalog Picker */}
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-extrabold text-[#13202C] flex items-center gap-2">
                        <UtensilsCrossed className="w-4 h-4 text-[#C86D24]" />
                        <span>أضف وجبتك أو طلبك لحصتك</span>
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        أي صنف تضيفه سيظهر فوراً باسمك ({memberName}) في الطلب الجماعي
                      </p>
                    </div>
                    {!groupOrder.merchantId && (
                      <div className="inline-flex rounded-xl border border-slate-200 p-0.5 bg-[#F8F9FA] text-xs font-bold">
                        <button
                          type="button"
                          onClick={() => setMenuFilterFoodOnly(true)}
                          className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                            menuFilterFoodOnly
                              ? 'bg-[#13202C] text-white'
                              : 'text-slate-600 hover:text-[#13202C]'
                          }`}
                        >
                          المطاعم والكافيهات
                        </button>
                        <button
                          type="button"
                          onClick={() => setMenuFilterFoodOnly(false)}
                          className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                            !menuFilterFoodOnly
                              ? 'bg-[#13202C] text-white'
                              : 'text-slate-600 hover:text-[#13202C]'
                          }`}
                        >
                          كل المتجر
                        </button>
                      </div>
                    )}
                  </div>

                  {groupOrder.status !== 'open' ? (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900 font-semibold">
                      هذه الغرفة مغلقة حالياً أمام الإضافات الجديدة (الحالة:{' '}
                      {GROUP_ORDER_STATUS_META[groupOrder.status].label}).
                    </div>
                  ) : (
                    <>
                      <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={menuSearch}
                          onChange={(e) => setMenuSearch(e.target.value)}
                          placeholder="ابحث عن وجبة، مشروب، أو منتج لإضافته لحصتك..."
                          className="w-full pr-10 pl-3.5 py-2.5 text-xs sm:text-sm bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                        />
                      </div>

                      {filteredMenuProducts.length === 0 ? (
                        <div className="py-10 text-center text-xs text-slate-500">
                          لا توجد أصناف مطابقة لبحثك حالياً — جرب التبديل إلى «كل المتجر» أو تغيير كلمة
                          البحث.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[560px] overflow-y-auto pl-1">
                          {filteredMenuProducts.map((product) => (
                            <div
                              key={product.id}
                              className="p-3 rounded-xl border border-slate-200 bg-[#F8F9FA] flex flex-col justify-between gap-2.5"
                            >
                              <div className="flex items-start gap-2.5">
                                <img
                                  src={product.imageUrl}
                                  alt={product.name}
                                  referrerPolicy="no-referrer"
                                  className="w-14 h-14 rounded-lg object-cover bg-white border border-slate-200 shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs font-extrabold text-[#13202C] line-clamp-2">
                                    {product.name}
                                  </div>
                                  {product.merchantShopName && (
                                    <div className="text-[10px] text-slate-500 truncate mt-0.5">
                                      {product.merchantShopName}
                                    </div>
                                  )}
                                  <div className="font-mono-nums text-xs font-extrabold text-[#C86D24] mt-1">
                                    {formatEGP(product.basePrice)}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  maxLength={120}
                                  value={itemNoteByProduct[product.id] || ''}
                                  onChange={(e) =>
                                    setItemNoteByProduct((prev) => ({
                                      ...prev,
                                      [product.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="ملاحظة (اختياري: بدون بصل...)"
                                  className="flex-1 min-w-0 px-2.5 py-1.5 text-[11px] bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                                />
                                <button
                                  type="button"
                                  disabled={busyItemId === product.id}
                                  onClick={() => handleAddItemToGroup(product)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#13202C] hover:bg-[#C86D24] text-white text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>أضف</span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Left Column (5 cols): Live Per-Colleague Split & Checkout */}
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div>
                      <h3 className="font-display text-base font-extrabold text-[#13202C]">
                        تفصيل نصيب كل موظف (مباشر)
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        المشاركون الآن:{' '}
                        <strong className="font-mono-nums text-[#C86D24]">
                          {memberBreakdown.participantCount}
                        </strong>{' '}
                        · إجمالي الأصناف:{' '}
                        <strong className="font-mono-nums text-[#13202C]">
                          {groupItems.reduce((acc, i) => acc + i.quantity, 0)}
                        </strong>
                      </p>
                    </div>
                    <Share2 className="w-4 h-4 text-[#C86D24]" />
                  </div>

                  {memberBreakdown.members.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-500 space-y-2">
                      <p>لم يضف أحد طلباته بعد.</p>
                      <p>أضف وجبتك من القائمة أو شارك كود الغرفة مع زملائك في القسم!</p>
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-[420px] overflow-y-auto pl-1">
                      {memberBreakdown.members.map((member) => {
                        const memberTotalWithDelivery =
                          member.subtotal + memberBreakdown.deliveryPerMember;
                        return (
                          <div
                            key={member.memberUid}
                            className="rounded-xl border border-slate-200 bg-[#F8F9FA] p-3.5 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="font-display text-xs font-extrabold text-[#13202C]">
                                {member.memberName}
                                {member.memberUid === groupOrder.hostUid && (
                                  <span className="mr-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-[#9A4E12]">
                                    المنسق
                                  </span>
                                )}
                              </div>
                              <div className="text-left">
                                <div className="font-mono-nums text-xs font-extrabold text-[#C86D24]">
                                  المطلوب: {formatEGP(memberTotalWithDelivery)}
                                </div>
                                {memberBreakdown.deliveryPerMember > 0 && (
                                  <div className="text-[10px] text-slate-500 font-mono-nums">
                                    (الطلبات {formatEGP(member.subtotal)} + توصيل{' '}
                                    {formatEGP(memberBreakdown.deliveryPerMember)})
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="divide-y divide-slate-200/70">
                              {member.items.map((item) => {
                                const canEdit =
                                  groupOrder.status === 'open' &&
                                  (item.memberUid === userUid || groupOrder.hostUid === userUid);
                                return (
                                  <div
                                    key={item.id}
                                    className="py-2 flex items-center justify-between gap-2 text-xs"
                                  >
                                    <div className="min-w-0 flex-1">
                                      <div className="font-semibold text-[#13202C] truncate">
                                        {item.productName}
                                      </div>
                                      {item.note && (
                                        <div className="text-[10px] text-[#C86D24] mt-0.5">
                                          ملاحظة: {item.note}
                                        </div>
                                      )}
                                      <div className="text-[11px] font-mono-nums text-slate-500">
                                        {formatEGP(item.unitPrice)} × {item.quantity} ={' '}
                                        <strong className="text-[#13202C]">
                                          {formatEGP(item.unitPrice * item.quantity)}
                                        </strong>
                                      </div>
                                    </div>

                                    {canEdit && (
                                      <div className="flex items-center gap-1 shrink-0">
                                        <button
                                          type="button"
                                          disabled={busyItemId === item.id}
                                          onClick={() => handleUpdateItemQty(item, -1)}
                                          aria-label="تقليل الكمية"
                                          className="p-1 rounded-md bg-white border border-slate-200 hover:border-[#C86D24] cursor-pointer"
                                        >
                                          <Minus className="w-3 h-3" />
                                        </button>
                                        <span className="font-mono-nums text-xs font-bold w-5 text-center">
                                          {item.quantity}
                                        </span>
                                        <button
                                          type="button"
                                          disabled={busyItemId === item.id}
                                          onClick={() => handleUpdateItemQty(item, 1)}
                                          aria-label="زيادة الكمية"
                                          className="p-1 rounded-md bg-white border border-slate-200 hover:border-[#C86D24] cursor-pointer"
                                        >
                                          <Plus className="w-3 h-3" />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={busyItemId === item.id}
                                          onClick={() => handleRemoveItem(item)}
                                          aria-label="حذف الصنف"
                                          className="p-1 rounded-md text-rose-600 hover:bg-rose-50 cursor-pointer"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Grand Totals Summary */}
                  <div className="rounded-xl bg-[#13202C] text-white p-4 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-slate-300">
                      <span>إجمالي طلبات القسم</span>
                      <span className="font-mono-nums font-bold">
                        {formatEGP(memberBreakdown.grandItemsTotal)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-300">
                      <span>
                        تقدير التوصيل الموحّد (
                        {memberBreakdown.participantCount > 0
                          ? `${formatEGP(memberBreakdown.deliveryPerMember)} / فرد`
                          : 'مقسم بالتساوي'}
                        )
                      </span>
                      <span className="font-mono-nums font-bold">
                        {formatEGP(
                          memberBreakdown.participantCount > 0 ? memberBreakdown.deliveryTotal : 0
                        )}
                      </span>
                    </div>
                    <div className="pt-2 mt-1 border-t border-white/15 flex items-center justify-between text-sm font-extrabold">
                      <span>الإجمالي التقديري للطلب الجماعي</span>
                      <span className="font-mono-nums text-amber-300">
                        {formatEGP(memberBreakdown.grandTotalWithDelivery)}
                      </span>
                    </div>
                  </div>

                  {/* Host Controls */}
                  {groupOrder.hostUid === userUid && (
                    <div className="space-y-2 pt-1">
                      <button
                        type="button"
                        disabled={statusBusy || groupItems.length === 0}
                        onClick={handleCheckoutGroup}
                        className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs sm:text-sm font-extrabold transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        <ShoppingBag className="w-4 h-4" />
                        <span>نقل الطلب الجماعي لسلة الإتمام الآن</span>
                      </button>

                      {groupOrder.status !== 'checked_out' && (
                        <button
                          type="button"
                          disabled={statusBusy}
                          onClick={handleToggleLock}
                          className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#F8F9FA] hover:bg-slate-100 border border-slate-200 text-xs font-bold text-[#13202C] transition-colors cursor-pointer"
                        >
                          {groupOrder.status === 'open' ? (
                            <>
                              <Lock className="w-3.5 h-3.5 text-[#C86D24]" />
                              <span>قفل الإضافات للمراجعة</span>
                            </>
                          ) : (
                            <>
                              <Unlock className="w-3.5 h-3.5 text-emerald-600" />
                              <span>إعادة فتح الإضافات للزملاء</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

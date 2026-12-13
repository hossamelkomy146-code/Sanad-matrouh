import React, { useEffect, useMemo, useState } from 'react';
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  AlertCircle,
  BellRing,
  Check,
  CheckCircle2,
  Edit3,
  MessageCircle,
  Package,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Send,
  Smartphone,
  Trash2,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { invalidatePublicCache } from '../../utils/firestorePublicCache';
import { sendSanadNotification } from '../../utils/sanadNotifications';
import {
  Courier,
  ORDER_STATUS_META,
  Order,
  OrderStatus,
  PAYMENT_METHOD_LABELS,
  Product,
} from '../../types';
import { formatEGP } from '../../utils/pricing';
import {
  MOBILE_ACCESSORIES_SUBSECTIONS,
  MobileAccessoriesSubSection,
} from '../../data/mobileAccessoriesProducts';

interface MobileAccessoriesSupervisorPanelProps {
  userUid: string;
  userDisplayName: string;
  allProducts: Product[];
  syncedProductIds: Set<string>;
  hiddenMobileProductIds: Set<string>;
}

type PanelSubTab = 'orders' | 'catalog';

const STATUS_BADGE_STYLES: Record<OrderStatus, string> = {
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  confirmed: 'bg-sky-50 text-sky-800 border-sky-200',
  preparing: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  out_for_delivery: 'bg-orange-50 text-orange-800 border-orange-200',
  delivered: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  cancelled: 'bg-rose-50 text-rose-800 border-rose-200',
};

function toEgyptWhatsApp(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('20')) return digits;
  if (digits.startsWith('0')) return `2${digits}`;
  return `20${digits}`;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة الصورة'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ملف الصورة غير صالح'));
      img.onload = () => {
        const maxDim = 560;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('تعذر معالجة الصورة'));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/webp', 0.78);
        if (dataUrl.length > 92000) {
          resolve(canvas.toDataURL('image/jpeg', 0.65));
        } else {
          resolve(dataUrl);
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const MobileAccessoriesSupervisorPanel: React.FC<
  MobileAccessoriesSupervisorPanelProps
> = ({
  userUid,
  userDisplayName,
  allProducts,
  syncedProductIds,
  hiddenMobileProductIds,
}) => {
  const [subTab, setSubTab] = useState<PanelSubTab>('orders');

  // Orders & Couriers real-time feeds
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [couriers, setCouriers] = useState<Courier[]>([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [selectedCourierByOrder, setSelectedCourierByOrder] = useState<Record<string, string>>(
    {}
  );
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Catalog Management State
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogSubFilter, setCatalogSubFilter] = useState<'all' | MobileAccessoriesSubSection>(
    'all'
  );
  const [unpricedOnly, setUnpricedOnly] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState('');
  const [editComparePrice, setEditComparePrice] = useState('');
  const [editStock, setEditStock] = useState('50');
  const [editName, setEditName] = useState('');
  const [savingProductId, setSavingProductId] = useState<string | null>(null);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);

  // Add Product Form State
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSub, setNewSub] = useState<MobileAccessoriesSubSection>('شواحن حائط');
  const [newPrice, setNewPrice] = useState('');
  const [newComparePrice, setNewComparePrice] = useState('');
  const [newStock, setNewStock] = useState('50');
  const [newUnit, setNewUnit] = useState('1 قطعة');
  const [newDesc, setNewDesc] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [addingProduct, setAddingProduct] = useState(false);

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((curr) => (curr?.text === text ? null : curr));
    }, 4000);
  };

  // Real-time Orders Feed filtered to orders containing mobile_accessories items
  useEffect(() => {
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(150));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))
          .filter(
            (o) =>
              Array.isArray(o.items) &&
              o.items.some((item) => item.category === 'mobile_accessories')
          );
        setOrders(list);
        setLoadingOrders(false);
      },
      (err) => {
        setLoadingOrders(false);
        handleFirestoreError(err, OperationType.LIST, 'orders');
      }
    );
    return () => unsub();
  }, []);

  // Real-time Active Couriers Feed for Delivery Dispatch
  useEffect(() => {
    const q = query(collection(db, 'couriers'), limit(80));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Courier, 'id'>) }))
          .filter((c) => c.active !== false && c.status !== 'rejected');
        setCouriers(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'couriers');
      }
    );
    return () => unsub();
  }, []);

  const mobileProducts = useMemo(
    () => allProducts.filter((p) => p.category === 'mobile_accessories'),
    [allProducts]
  );

  const unpricedCount = useMemo(
    () => mobileProducts.filter((p) => !Number.isFinite(p.basePrice) || p.basePrice <= 0).length,
    [mobileProducts]
  );

  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'pending' || o.status === 'confirmed').length,
    [orders]
  );

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'all') return orders;
    return orders.filter((o) => o.status === orderStatusFilter);
  }, [orders, orderStatusFilter]);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return mobileProducts.filter((p) => {
      if (catalogSubFilter !== 'all' && p.menuCategory !== catalogSubFilter) return false;
      if (unpricedOnly && Number.isFinite(p.basePrice) && p.basePrice > 0) return false;
      if (q) {
        const matches =
          p.name.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          (p.menuCategory || '').toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [mobileProducts, catalogSubFilter, unpricedOnly, catalogSearch]);

  const handleUpdateOrderStatus = async (order: Order, nextStatus: OrderStatus) => {
    setBusyOrderId(order.id);
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: nextStatus,
        ...(nextStatus === 'delivered' ? { deliveredAt: serverTimestamp() } : {}),
        updatedAt: serverTimestamp(),
      });
      void sendSanadNotification({
        recipientUid: order.customerId,
        senderUid: userUid,
        category: 'mobile_accessories',
        title: `تحديث طلب إكسسوارات المحمول #${order.orderNumber}`,
        body: `أصبحت حالة طلبك الآن: ${ORDER_STATUS_META[nextStatus].label}`,
        targetPage: 'track',
        refId: order.id,
      });
      showToast('success', `تم تحديث حالة الطلب #${order.orderNumber} إلى "${ORDER_STATUS_META[nextStatus].label}"`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
      showToast('error', 'تعذر تحديث حالة الطلب — يرجى المحاولة مرة أخرى');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleAssignCourierAndDispatch = async (order: Order) => {
    const courierId = selectedCourierByOrder[order.id] || order.assignedCourierId || '';
    const courier = couriers.find((c) => c.id === courierId);
    if (!courier) {
      showToast('error', 'يرجى اختيار مندوب دليفري أولاً');
      return;
    }

    setBusyOrderId(order.id);
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        assignedCourierId: courier.id,
        assignedCourierName: courier.name,
        assignedCourierPhone: courier.phone,
        status: 'out_for_delivery',
        courierNotifiedAt: serverTimestamp(),
        courierSeen: false,
        updatedAt: serverTimestamp(),
      });
      void sendSanadNotification({
        recipientUid: order.customerId,
        senderUid: userUid,
        category: 'mobile_accessories',
        title: `طلبك #${order.orderNumber} في الطريق إليك`,
        body: `تم تسليم طلب إكسسوارات المحمول للمندوب ${courier.name} (${courier.phone}) وجاري التوصيل الآن.`,
        targetPage: 'track',
        refId: order.id,
      });
      showToast('success', `تم تعيين المندوب ${courier.name} وإرسال الطلب #${order.orderNumber} للتوصيل`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
      showToast('error', 'تعذر إسناد الطلب للمندوب — تأكد من الصلاحيات وحاول مجدداً');
    } finally {
      setBusyOrderId(null);
    }
  };

  const startEditProduct = (product: Product) => {
    setEditingId(product.id);
    setEditName(product.name);
    setEditPrice(product.basePrice > 0 ? String(product.basePrice) : '');
    setEditComparePrice(
      product.compareAtBasePrice && product.compareAtBasePrice > 0
        ? String(product.compareAtBasePrice)
        : ''
    );
    setEditStock(String(product.stock ?? 50));
  };

  const handleSaveProductEdit = async (product: Product) => {
    const cleanName = editName.trim();
    if (cleanName.length < 2) {
      showToast('error', 'يرجى إدخال اسم منتج صالح (حرفين على الأقل)');
      return;
    }
    const parsedPrice = editPrice.trim() === '' ? 0 : Number(editPrice);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 500000) {
      showToast('error', 'يرجى إدخال سعر صحيح (أو اتركه فارغاً بدون سعر)');
      return;
    }
    const parsedCompare = editComparePrice.trim() === '' ? 0 : Number(editComparePrice);
    if (!Number.isFinite(parsedCompare) || parsedCompare < 0 || parsedCompare > 500000) {
      showToast('error', 'السعر قبل الخصم غير صالح');
      return;
    }
    const parsedStock = Math.max(0, Math.min(100000, Math.round(Number(editStock) || 0)));
    const isOnOffer = parsedPrice > 0 && parsedCompare > parsedPrice;

    setSavingProductId(product.id);
    try {
      const ref = doc(db, 'products', product.id);
      if (syncedProductIds.has(product.id)) {
        await updateDoc(ref, {
          name: cleanName.slice(0, 140),
          basePrice: Math.round(parsedPrice * 100) / 100,
          compareAtBasePrice: isOnOffer ? Math.round(parsedCompare * 100) / 100 : 0,
          isOnOffer,
          stock: parsedStock,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          name: cleanName.slice(0, 140),
          description: (product.description || cleanName).slice(0, 600),
          category: 'mobile_accessories',
          menuCategory: product.menuCategory || 'إكسسوارات المحمول',
          basePrice: Math.round(parsedPrice * 100) / 100,
          compareAtBasePrice: isOnOffer ? Math.round(parsedCompare * 100) / 100 : 0,
          stock: parsedStock,
          unitLabel: product.unitLabel || '1 قطعة',
          imageUrl: product.imageUrl || '/assets/mobile_accessories/p_081.webp',
          isBestSeller: Boolean(product.isBestSeller),
          isOnOffer,
          active: true,
          soldCount: product.soldCount || 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      invalidatePublicCache(['products']);
      setEditingId(null);
      showToast(
        'success',
        parsedPrice > 0
          ? `تم تحديث سعر "${cleanName}" إلى ${formatEGP(parsedPrice)}`
          : `تم حفظ "${cleanName}" بدون سعر (بانتظار التسعير)`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `products/${product.id}`);
      showToast('error', 'تعذر حفظ تعديل المنتج — حاول مجدداً');
    } finally {
      setSavingProductId(null);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    setDeletingProductId(product.id);
    try {
      if (syncedProductIds.has(product.id)) {
        await deleteDoc(doc(db, 'products', product.id));
      }
      if (product.id.startsWith('sanad_mob_')) {
        await setDoc(
          doc(db, 'storeSettings', 'mobile_accessories_hidden'),
          {
            hiddenProductIds: arrayUnion(product.id),
            updatedBy: userDisplayName || 'مشرف إكسسوارات المحمول',
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
      invalidatePublicCache(['products']);
      showToast('success', `تم إزالة "${product.name}" من قسم إكسسوارات المحمول`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${product.id}`);
      showToast('error', 'تعذر إزالة المنتج — حاول مجدداً');
    } finally {
      setDeletingProductId(null);
    }
  };

  const handleRestoreHiddenSeed = async (productId: string) => {
    try {
      await setDoc(
        doc(db, 'storeSettings', 'mobile_accessories_hidden'),
        {
          hiddenProductIds: arrayRemove(productId),
          updatedBy: userDisplayName || 'مشرف إكسسوارات المحمول',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      invalidatePublicCache(['products']);
      showToast('success', 'تم استعادة المنتج للقسم بنجاح');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'storeSettings/mobile_accessories_hidden');
      showToast('error', 'تعذر استعادة المنتج');
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newName.trim();
    if (cleanName.length < 2) {
      showToast('error', 'يرجى إدخال اسم المنتج');
      return;
    }
    const parsedPrice = newPrice.trim() === '' ? 0 : Number(newPrice);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 500000) {
      showToast('error', 'يرجى إدخال سعر صحيح أو تركه فارغاً');
      return;
    }
    const parsedCompare = newComparePrice.trim() === '' ? 0 : Number(newComparePrice);
    const parsedStock = Math.max(0, Math.min(100000, Math.round(Number(newStock) || 50)));
    const isOnOffer = parsedPrice > 0 && parsedCompare > parsedPrice;
    const finalImage = newImageUrl.trim() || '/assets/mobile_accessories/p_081.webp';

    const newId = `mob_custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setAddingProduct(true);
    try {
      await setDoc(doc(db, 'products', newId), {
        name: cleanName.slice(0, 140),
        description: (
          newDesc.trim() || `${cleanName} — متوفر ضمن قسم إكسسوارات المحمول في متجر سند.`
        ).slice(0, 600),
        category: 'mobile_accessories',
        menuCategory: newSub,
        basePrice: Math.round(parsedPrice * 100) / 100,
        compareAtBasePrice: isOnOffer ? Math.round(parsedCompare * 100) / 100 : 0,
        stock: parsedStock,
        unitLabel: (newUnit.trim() || '1 قطعة').slice(0, 40),
        imageUrl: finalImage.slice(0, 98000),
        isBestSeller: false,
        isOnOffer,
        active: true,
        soldCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      invalidatePublicCache(['products']);
      setNewName('');
      setNewPrice('');
      setNewComparePrice('');
      setNewDesc('');
      setNewImageUrl('');
      setShowAddForm(false);
      showToast('success', `تم إضافة "${cleanName}" إلى قسم إكسسوارات المحمول بنجاح`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `products/${newId}`);
      showToast('error', 'تعذر إضافة المنتج — يرجى التحقق من البيانات وحجم الصورة');
    } finally {
      setAddingProduct(false);
    }
  };

  return (
    <div dir="rtl" className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-l from-[#13202C] via-[#1B2D3E] to-[#23394D] text-white p-5 border border-slate-700 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-[#F5B076]">
            <Smartphone className="w-4 h-4" />
            <span>إشراف قسم إكسسوارات المحمول</span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold">
            إدارة الطلبات والدليفري والأسعار والمنتجات
          </h2>
          <p className="text-xs text-slate-300">
            تصلك التنبيهات لحظياً عند كل طلب جديد للتنسيق المباشر مع مناديب التوصيل، مع صلاحية كاملة لتعديل الأسعار وإضافة وإزالة منتجات القسم.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5 shrink-0">
          <div className="bg-white/10 rounded-xl px-3.5 py-2.5 text-center border border-white/10">
            <div className="font-mono-nums text-lg font-extrabold text-amber-300">
              {pendingOrdersCount}
            </div>
            <div className="text-[10.5px] text-slate-200">طلبات جديدة</div>
          </div>
          <div className="bg-white/10 rounded-xl px-3.5 py-2.5 text-center border border-white/10">
            <div className="font-mono-nums text-lg font-extrabold text-white">
              {mobileProducts.length}
            </div>
            <div className="text-[10.5px] text-slate-200">إجمالي المنتجات</div>
          </div>
          <div className="bg-white/10 rounded-xl px-3.5 py-2.5 text-center border border-white/10">
            <div className="font-mono-nums text-lg font-extrabold text-rose-300">
              {unpricedCount}
            </div>
            <div className="text-[10.5px] text-slate-200">بانتظار التسعير</div>
          </div>
        </div>
      </div>

      {/* Live Toast Feedback */}
      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs sm:text-sm font-bold ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setSubTab('orders')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            subTab === 'orders'
              ? 'bg-[#13202C] text-white shadow-sm'
              : 'bg-white text-slate-700 border border-slate-200 hover:border-[#C86D24]/50'
          }`}
        >
          <BellRing className="w-4 h-4" />
          <span>طلبات القسم والتنسيق مع الدليفري</span>
          {pendingOrdersCount > 0 && (
            <span className="px-2 py-0.5 text-[11px] font-mono-nums font-extrabold bg-[#C86D24] text-white rounded-full">
              {pendingOrdersCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSubTab('catalog')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            subTab === 'catalog'
              ? 'bg-[#13202C] text-white shadow-sm'
              : 'bg-white text-slate-700 border border-slate-200 hover:border-[#C86D24]/50'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>المنتجات والأسعار ({mobileProducts.length})</span>
          {unpricedCount > 0 && (
            <span className="px-2 py-0.5 text-[11px] font-mono-nums font-extrabold bg-rose-600 text-white rounded-full">
              {unpricedCount} بدون سعر
            </span>
          )}
        </button>
      </div>

      {/* ================= TAB 1: ORDERS & DELIVERY DISPATCH ================= */}
      {subTab === 'orders' && (
        <div className="space-y-4">
          {/* Active Couriers Strip */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#C86D24]" />
                <h3 className="font-display text-sm font-extrabold text-[#13202C]">
                  مناديب التوصيل المتاحون ({couriers.length})
                </h3>
              </div>
              <span className="text-[11px] text-slate-500">
                تواصل سريع بالاتصال أو واتساب لتنسيق الاستلام والتوصيل
              </span>
            </div>

            {couriers.length === 0 ? (
              <p className="text-xs text-slate-500">
                لا يوجد مناديب مفعّلون حالياً — يمكن إضافتهم من قسم المناديب والدليفري.
              </p>
            ) : (
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {couriers.map((c) => {
                  const wa = toEgyptWhatsApp(c.phone);
                  return (
                    <div
                      key={c.id}
                      className="shrink-0 w-60 bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#13202C] truncate">{c.name}</span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            c.isOnline
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {c.isOnline ? 'متصل الآن' : 'غير متصل'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {c.zone || 'مرسى مطروح'} · {c.phone}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <a
                          href={`tel:${c.phone}`}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 text-[11px] font-bold bg-[#13202C] text-white rounded-lg hover:bg-[#1E3245]"
                        >
                          <Phone className="w-3 h-3" />
                          <span>اتصال</span>
                        </a>
                        {wa && (
                          <a
                            href={`https://wa.me/${wa}`}
                            target="_blank"
                            rel="noreferrer"
                            className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 text-[11px] font-bold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700"
                          >
                            <MessageCircle className="w-3 h-3" />
                            <span>واتساب</span>
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Order Status Filters */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['all', 'الكل'],
                ['pending', 'جديد / بانتظار التأكيد'],
                ['confirmed', 'مؤكد'],
                ['preparing', 'جاري التجهيز'],
                ['out_for_delivery', 'مع المندوب'],
                ['delivered', 'تم التسليم'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setOrderStatusFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                  orderStatusFilter === key
                    ? 'bg-[#C86D24] text-white border-[#C86D24]'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-[#C86D24]/50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Orders List */}
          {loadingOrders ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
              جاري تحميل طلبات قسم إكسسوارات المحمول...
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
              <BellRing className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-[#13202C]">
                لا توجد طلبات في هذا التصنيف حالياً
              </p>
              <p className="text-xs text-slate-500">
                فور قيام أي عميل بطلب منتج من قسم إكسسوارات المحمول سيظهر هنا فوراً مع إشعار مباشر.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((order) => {
                const mobItems = order.items.filter((i) => i.category === 'mobile_accessories');
                const chosenCourierId =
                  selectedCourierByOrder[order.id] ?? order.assignedCourierId ?? '';
                const chosenCourier = couriers.find((c) => c.id === chosenCourierId);
                const custWa = toEgyptWhatsApp(order.phone);
                const courierWa = chosenCourier ? toEgyptWhatsApp(chosenCourier.phone) : '';
                const whatsappCourierMsg = encodeURIComponent(
                  `طلب إكسسوارات محمول #${order.orderNumber}\nالعميل: ${order.customerName}\nالهاتف: ${order.phone}\nالعنوان: ${order.detailedAddress}\nالمنتجات:\n${mobItems
                    .map((i) => `- ${i.name} × ${i.quantity}`)
                    .join('\n')}\nالإجمالي: ${formatEGP(order.finalTotal)}`
                );

                return (
                  <div
                    key={order.id}
                    className={`bg-white rounded-2xl border p-4 space-y-3.5 ${
                      order.status === 'pending'
                        ? 'border-amber-300 shadow-sm'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono-nums text-sm font-extrabold text-[#13202C]">
                          #{order.orderNumber}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full border ${
                            STATUS_BADGE_STYLES[order.status]
                          }`}
                        >
                          {ORDER_STATUS_META[order.status].label}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500">
                          {PAYMENT_METHOD_LABELS[order.paymentMethod]?.label || order.paymentMethod}
                        </span>
                      </div>
                      <span className="font-mono-nums text-sm font-extrabold text-[#C86D24]">
                        {formatEGP(order.finalTotal)}
                      </span>
                    </div>

                    {/* Customer Contact & Address */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="bg-slate-50 rounded-xl p-3 space-y-1.5 border border-slate-100">
                        <div className="font-bold text-[#13202C]">{order.customerName}</div>
                        <div className="text-slate-600">{order.detailedAddress}</div>
                        <div className="flex items-center gap-2 pt-1">
                          <a
                            href={`tel:${order.phone}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#13202C] text-white font-bold"
                          >
                            <Phone className="w-3 h-3" />
                            <span>{order.phone}</span>
                          </a>
                          {custWa && (
                            <a
                              href={`https://wa.me/${custWa}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold"
                            >
                              <MessageCircle className="w-3 h-3" />
                              <span>واتساب العميل</span>
                            </a>
                          )}
                        </div>
                      </div>

                      {/* Ordered Mobile Accessories Items */}
                      <div className="bg-slate-50 rounded-xl p-3 space-y-1.5 border border-slate-100">
                        <div className="font-bold text-[#13202C]">
                          منتجات إكسسوارات المحمول ({mobItems.length}):
                        </div>
                        <ul className="space-y-1">
                          {mobItems.map((it, idx) => (
                            <li
                              key={`${it.productId}_${idx}`}
                              className="flex items-center justify-between gap-2 text-slate-700"
                            >
                              <span className="truncate">
                                • {it.name} <strong className="text-[#C86D24]">× {it.quantity}</strong>
                              </span>
                              <span className="font-mono-nums font-bold shrink-0">
                                {formatEGP(it.lineFinalTotal)}
                              </span>
                            </li>
                          ))}
                        </ul>
                        {order.notes && (
                          <p className="text-[11px] text-amber-800 bg-amber-50 rounded-lg px-2 py-1 mt-1">
                            ملاحظة العميل: {order.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Delivery Dispatch & Status Controls */}
                    {order.status !== 'cancelled' && (
                      <div className="pt-2 border-t border-slate-100 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2 flex-1">
                          <select
                            value={chosenCourierId}
                            onChange={(e) =>
                              setSelectedCourierByOrder((prev) => ({
                                ...prev,
                                [order.id]: e.target.value,
                              }))
                            }
                            className="px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl text-[#13202C] min-w-[200px]"
                          >
                            <option value="">— اختر مندوب الدليفري —</option>
                            {couriers.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} ({c.phone}) {c.isOnline ? '🟢' : ''}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            disabled={busyOrderId === order.id || !chosenCourierId}
                            onClick={() => handleAssignCourierAndDispatch(order)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-[#C86D24] hover:bg-[#AE5D1D] text-white rounded-xl disabled:opacity-50 cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>إسناد للمندوب وإرسال للعميل</span>
                          </button>

                          {courierWa && (
                            <a
                              href={`https://wa.me/${courierWa}?text=${whatsappCourierMsg}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>إرسال التفاصيل للمندوب واتساب</span>
                            </a>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          {order.status === 'pending' && (
                            <button
                              type="button"
                              disabled={busyOrderId === order.id}
                              onClick={() => handleUpdateOrderStatus(order, 'confirmed')}
                              className="px-3 py-1.5 text-xs font-bold bg-sky-600 text-white rounded-lg hover:bg-sky-700 cursor-pointer"
                            >
                              تأكيد الطلب
                            </button>
                          )}
                          {(order.status === 'pending' || order.status === 'confirmed') && (
                            <button
                              type="button"
                              disabled={busyOrderId === order.id}
                              onClick={() => handleUpdateOrderStatus(order, 'preparing')}
                              className="px-3 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 cursor-pointer"
                            >
                              جاري التجهيز
                            </button>
                          )}
                          {order.status !== 'delivered' && (
                            <button
                              type="button"
                              disabled={busyOrderId === order.id}
                              onClick={() => handleUpdateOrderStatus(order, 'delivered')}
                              className="px-3 py-1.5 text-xs font-bold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 cursor-pointer"
                            >
                              تم التسليم
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 2: CATALOG, PRICING, ADD & DELETE ================= */}
      {subTab === 'catalog' && (
        <div className="space-y-4">
          {/* Toolbar + Add New Product Button */}
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="ابحث بالاسم أو الموديل..."
                className="w-full pr-9 pl-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
              />
            </div>

            <select
              value={catalogSubFilter}
              onChange={(e) =>
                setCatalogSubFilter(e.target.value as 'all' | MobileAccessoriesSubSection)
              }
              className="px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl text-[#13202C]"
            >
              <option value="all">كل الفئات ({mobileProducts.length})</option>
              {MOBILE_ACCESSORIES_SUBSECTIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setUnpricedOnly((v) => !v)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                unpricedOnly
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
              }`}
            >
              بدون سعر فقط ({unpricedCount})
            </button>

            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#13202C] hover:bg-[#1E3245] text-white cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{showAddForm ? 'إغلاق النموذج' : 'إضافة منتج جديد'}</span>
            </button>
          </div>

          {/* Add New Product Form */}
          {showAddForm && (
            <form
              onSubmit={handleCreateProduct}
              className="bg-white rounded-2xl border-2 border-[#C86D24]/30 p-5 space-y-4"
            >
              <h3 className="font-display text-base font-extrabold text-[#13202C]">
                إضافة منتج جديد لقسم إكسسوارات المحمول
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">اسم المنتج *</label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="مثال: شاحن سريع Anker 30W"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">الفئة الفرعية *</label>
                  <select
                    value={newSub}
                    onChange={(e) => setNewSub(e.target.value as MobileAccessoriesSubSection)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    {MOBILE_ACCESSORIES_SUBSECTIONS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">
                    سعر البيع (ج.م) — اتركه فارغاً لو بدون سعر
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder="مثال: 250 أو اتركه فارغاً"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">
                    السعر قبل الخصم (اختياري)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={newComparePrice}
                    onChange={(e) => setNewComparePrice(e.target.value)}
                    placeholder="اختياري للعروض"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">الكمية بالمخزون</label>
                  <input
                    type="number"
                    min="0"
                    value={newStock}
                    onChange={(e) => setNewStock(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">الوحدة</label>
                  <input
                    type="text"
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    placeholder="1 قطعة"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">وصف مختصر</label>
                  <input
                    type="text"
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    placeholder="المواصفات الأساسية للمنتج..."
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">
                    صورة المنتج (رابط أو رفع من الجهاز)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newImageUrl.startsWith('data:') ? 'تم رفع صورة من الجهاز' : newImageUrl}
                      onChange={(e) => setNewImageUrl(e.target.value)}
                      placeholder="https://... أو ارفع صورة"
                      className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                    />
                    <label className="inline-flex items-center gap-1 px-3 py-2 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-[#13202C] rounded-xl cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>رفع</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (ev) => {
                          const file = ev.target.files?.[0];
                          if (!file) return;
                          try {
                            const compressed = await compressImageToDataUrl(file);
                            setNewImageUrl(compressed);
                          } catch {
                            showToast('error', 'تعذر قراءة الصورة المختارة');
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={addingProduct}
                  className="px-5 py-2 text-xs font-bold text-white bg-[#C86D24] hover:bg-[#AE5D1D] rounded-xl disabled:opacity-50 cursor-pointer"
                >
                  {addingProduct ? 'جاري الإضافة...' : 'حفظ وإضافة المنتج'}
                </button>
              </div>
            </form>
          )}

          {/* Product Rows for Fast Price Update / Deletion */}
          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
            {filteredCatalog.slice(0, 120).map((product) => {
              const isEditing = editingId === product.id;
              const isUnpriced = !Number.isFinite(product.basePrice) || product.basePrice <= 0;

              return (
                <div
                  key={product.id}
                  className={`p-3.5 flex flex-col md:flex-row md:items-center gap-3 ${
                    isUnpriced ? 'bg-rose-50/40' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-14 h-14 rounded-xl bg-white border border-slate-200 p-1 shrink-0 flex items-center justify-center">
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        loading="lazy"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                          {product.menuCategory || 'إكسسوارات'}
                        </span>
                        {isUnpriced && (
                          <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-rose-100 text-rose-700">
                            بدون سعر
                          </span>
                        )}
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-[#13202C] truncate mt-1">
                        {product.name}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        السعر الحالي:{' '}
                        <strong className="text-[#C86D24] font-mono-nums">
                          {isUnpriced ? 'غير محدد (فارغ)' : formatEGP(product.basePrice)}
                        </strong>{' '}
                        · المخزون: <strong className="font-mono-nums">{product.stock}</strong>
                      </div>
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="flex flex-wrap items-center gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="اسم المنتج"
                        className="w-44 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                      />
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={editPrice}
                        onChange={(e) => setEditPrice(e.target.value)}
                        placeholder="السعر (ج.م)"
                        className="w-24 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-mono-nums"
                      />
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={editComparePrice}
                        onChange={(e) => setEditComparePrice(e.target.value)}
                        placeholder="قبل الخصم"
                        className="w-24 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-mono-nums"
                      />
                      <input
                        type="number"
                        min="0"
                        value={editStock}
                        onChange={(e) => setEditStock(e.target.value)}
                        placeholder="المخزون"
                        className="w-20 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-mono-nums"
                      />
                      <button
                        type="button"
                        disabled={savingProductId === product.id}
                        onClick={() => handleSaveProductEdit(product)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>حفظ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="p-1.5 text-slate-500 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditProduct(product)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-[#13202C] hover:bg-[#1E3245] text-white rounded-lg cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{isUnpriced ? 'تحديد السعر' : 'تعديل السعر'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={deletingProductId === product.id}
                        onClick={() => handleDeleteProduct(product)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>إزالة</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            {filteredCatalog.length > 120 && (
              <div className="p-3 text-center text-xs text-slate-500 bg-slate-50">
                يتم عرض أول 120 منتج — استخدم البحث أو فلتر الفئة الفرعية للوصول السريع لباقي المنتجات ({filteredCatalog.length} منتج).
              </div>
            )}
          </div>

          {/* Restore Deleted Seed Products */}
          {hiddenMobileProductIds.size > 0 && (
            <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <RotateCcw className="w-3.5 h-3.5 text-[#C86D24]" />
                <span>المنتجات المُزالة من القسم ({hiddenMobileProductIds.size})</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {Array.from(hiddenMobileProductIds).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleRestoreHiddenSeed(id)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold bg-white border border-slate-200 hover:border-[#C86D24] rounded-lg text-slate-700 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3 text-[#C86D24]" />
                    <span>استعادة {id}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

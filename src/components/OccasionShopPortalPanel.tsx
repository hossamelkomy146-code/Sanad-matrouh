import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  ImagePlus,
  MapPin,
  Package,
  Phone,
  Plus,
  ShieldCheck,
  Store,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  OCCASION_SHOP_SPECIALTY_LABELS,
  OCCASION_TYPE_LABELS,
  OccasionProduct,
  OccasionShop,
  OccasionShopSpecialty,
  OccasionShopStatus,
  OccasionType,
  UserProfile,
} from '../types';
import { compressImageFileToDataUrl } from '../utils/imageUpload';
import { formatEGP } from '../utils/pricing';
import { triggerHaptic } from '../utils/appExperience';
import { useLanguage } from '../i18n/LanguageContext';

interface OccasionShopPortalPanelProps {
  mode: 'partner' | 'supervisor';
  userUid: string | null;
  isVerifiedUser: boolean;
  isSupervisor: boolean;
  userDisplayName: string | null;
  userProfile: UserProfile | null;
  shops: OccasionShop[];
  products: OccasionProduct[];
  onRequestAuth: () => void;
}

const SPECIALTIES: OccasionShopSpecialty[] = [
  'sebou',
  'gifts',
  'flowers',
  'cakes',
  'all_occasions',
];

const OCCASION_TYPES: OccasionType[] = [
  'sebou',
  'gifts',
  'flowers',
  'cakes',
  'celebration',
];

const SHOP_STATUS_LABELS: Record<
  OccasionShopStatus,
  { ar: string; en: string; className: string }
> = {
  pending: {
    ar: 'قيد مراجعة الإشراف',
    en: 'Pending Review',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  approved: {
    ar: 'معتمد ومفعّل',
    en: 'Approved',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  rejected: {
    ar: 'مرفوض',
    en: 'Rejected',
    className: 'bg-rose-50 text-rose-800 border-rose-200',
  },
};

export function OccasionShopPortalPanel({
  mode,
  userUid,
  isVerifiedUser,
  isSupervisor,
  userDisplayName,
  userProfile,
  shops,
  products,
  onRequestAuth,
}: OccasionShopPortalPanelProps) {
  const { isEn } = useLanguage();
  const logoInputRef = useRef<HTMLInputElement>(null);
  const prodImgInputRef = useRef<HTMLInputElement>(null);

  // Shop Create / Edit State
  const [showShopForm, setShowShopForm] = useState<boolean>(() => mode === 'partner' && shops.length === 0);
  const [editingShopId, setEditingShopId] = useState<string | null>(null);
  const [shopName, setShopName] = useState('');
  const [specialty, setSpecialty] = useState<OccasionShopSpecialty>('sebou');
  const [shopPhone, setShopPhone] = useState(userProfile?.phone || '');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [savingShop, setSavingShop] = useState(false);
  const [shopFeedback, setShopFeedback] = useState<{ type: 'error' | 'success'; msg: string } | null>(null);

  // Supervisor shop filter & rejection drafts
  const [shopStatusFilter, setShopStatusFilter] = useState<OccasionShopStatus | 'all'>('all');
  const [rejectDrafts, setRejectDrafts] = useState<Record<string, string>>({});
  const [confirmDeleteShopId, setConfirmDeleteShopId] = useState<string | null>(null);
  const [busyShopId, setBusyShopId] = useState<string | null>(null);

  // Product Studio State
  const manageableShops = useMemo(() => {
    if (mode === 'supervisor' && isSupervisor) {
      return shops.filter((s) => s.status === 'approved');
    }
    return shops.filter(
      (s) => s.ownerUid === userUid && s.status === 'approved' && s.active
    );
  }, [mode, isSupervisor, shops, userUid]);

  const [selectedStudioShopId, setSelectedStudioShopId] = useState<string>('');
  const activeStudioShop = useMemo(() => {
    if (manageableShops.length === 0) return null;
    return manageableShops.find((s) => s.id === selectedStudioShopId) ?? manageableShops[0];
  }, [manageableShops, selectedStudioShopId]);

  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prodTitle, setProdTitle] = useState('');
  const [prodOccasionType, setProdOccasionType] = useState<OccasionType>('sebou');
  const [prodPrice, setProdPrice] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodHighlightsText, setProdHighlightsText] = useState('');
  const [prodImageUrl, setProdImageUrl] = useState('');
  const [prodActive, setProdActive] = useState(true);
  const [uploadingProdImg, setUploadingProdImg] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [prodFeedback, setProdFeedback] = useState<{ type: 'error' | 'success'; msg: string } | null>(null);
  const [confirmDeleteProdId, setConfirmDeleteProdId] = useState<string | null>(null);
  const [busyProdId, setBusyProdId] = useState<string | null>(null);

  const visibleShops = useMemo(() => {
    if (mode === 'partner') {
      return shops.filter((s) => s.ownerUid === userUid);
    }
    if (shopStatusFilter === 'all') return shops;
    return shops.filter((s) => s.status === shopStatusFilter);
  }, [mode, shops, userUid, shopStatusFilter]);

  const activeShopProducts = useMemo(() => {
    if (!activeStudioShop) return [];
    return products.filter((p) => p.shopId === activeStudioShop.id);
  }, [products, activeStudioShop]);

  function resetShopForm() {
    setEditingShopId(null);
    setShopName('');
    setSpecialty('sebou');
    setShopPhone(userProfile?.phone || '');
    setAddress('');
    setDescription('');
    setLogoUrl('');
    setShopFeedback(null);
  }

  function startEditShop(shop: OccasionShop) {
    setEditingShopId(shop.id);
    setShopName(shop.shopName);
    setSpecialty(shop.specialty);
    setShopPhone(shop.shopPhone);
    setAddress(shop.address);
    setDescription(shop.description);
    setLogoUrl(shop.logoUrl);
    setShopFeedback(null);
    setShowShopForm(true);
  }

  function resetProductForm() {
    setEditingProductId(null);
    setProdTitle('');
    setProdOccasionType(
      activeStudioShop?.specialty === 'all_occasions'
        ? 'gifts'
        : (activeStudioShop?.specialty as OccasionType) || 'sebou'
    );
    setProdPrice('');
    setProdDesc('');
    setProdHighlightsText('');
    setProdImageUrl('');
    setProdActive(true);
    setProdFeedback(null);
  }

  function startEditProduct(prod: OccasionProduct) {
    setSelectedStudioShopId(prod.shopId);
    setEditingProductId(prod.id);
    setProdTitle(prod.title);
    setProdOccasionType(prod.occasionType);
    setProdPrice(String(prod.priceEgp));
    setProdDesc(prod.description);
    setProdHighlightsText((prod.highlights || []).join('\n'));
    setProdImageUrl(prod.imageUrl);
    setProdActive(prod.active);
    setProdFeedback(null);
  }

  async function handleLogoFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingLogo(true);
    setShopFeedback(null);
    try {
      const { dataUrl } = await compressImageFileToDataUrl(file, 88000);
      setLogoUrl(dataUrl);
    } catch (err) {
      setShopFeedback({
        type: 'error',
        msg: err instanceof Error ? err.message : 'تعذر معالجة صورة الشعار.',
      });
    } finally {
      setUploadingLogo(false);
    }
  }

  async function handleProductImgFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingProdImg(true);
    setProdFeedback(null);
    try {
      const { dataUrl } = await compressImageFileToDataUrl(file, 88000);
      setProdImageUrl(dataUrl);
    } catch (err) {
      setProdFeedback({
        type: 'error',
        msg: err instanceof Error ? err.message : 'تعذر معالجة صورة المنتج.',
      });
    } finally {
      setUploadingProdImg(false);
    }
  }

  async function handleSaveShop(e: React.FormEvent) {
    e.preventDefault();
    setShopFeedback(null);

    if (!userUid || !isVerifiedUser) {
      onRequestAuth();
      return;
    }

    const cleanName = shopName.trim().slice(0, 120);
    const cleanPhone = shopPhone.trim().slice(0, 25);
    const cleanAddr = address.trim().slice(0, 250);
    const cleanDesc = description.trim().slice(0, 400);
    const cleanOwnerName = (userProfile?.fullName?.trim() || userDisplayName?.trim() || 'صاحب محل').slice(
      0,
      120
    );

    if (cleanName.length < 2) {
      setShopFeedback({
        type: 'error',
        msg: isEn ? 'Shop name must be at least 2 characters.' : 'يرجى إدخال اسم المحل (حرفان على الأقل).',
      });
      return;
    }
    if (cleanPhone.length < 8) {
      setShopFeedback({
        type: 'error',
        msg: isEn ? 'Please enter a valid shop phone number.' : 'يرجى إدخال رقم تليفون صحيح للمحل (8 أرقام على الأقل).',
      });
      return;
    }
    if (cleanAddr.length < 4) {
      setShopFeedback({
        type: 'error',
        msg: isEn ? 'Please enter the shop address in Matrouh.' : 'يرجى إدخال عنوان المحل في مطروح (4 أحرف على الأقل).',
      });
      return;
    }

    setSavingShop(true);
    try {
      if (editingShopId) {
        await updateDoc(doc(db, 'occasionShops', editingShopId), {
          shopName: cleanName,
          specialty,
          shopPhone: cleanPhone,
          address: cleanAddr,
          description: cleanDesc,
          logoUrl: logoUrl.slice(0, 100000),
          updatedAt: serverTimestamp(),
        });
        triggerHaptic('success');
        setShopFeedback({
          type: 'success',
          msg: isEn ? 'Shop details updated.' : 'تم تحديث بيانات المحل بنجاح.',
        });
        setEditingShopId(null);
        setShowShopForm(false);
      } else {
        const shopId = `osh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const directApprove = isSupervisor;
        await setDoc(doc(db, 'occasionShops', shopId), {
          shopName: cleanName,
          specialty,
          ownerUid: userUid,
          ownerName: cleanOwnerName.length >= 2 ? cleanOwnerName : 'صاحب محل',
          shopPhone: cleanPhone,
          address: cleanAddr,
          description: cleanDesc,
          logoUrl: logoUrl.slice(0, 100000),
          status: directApprove ? 'approved' : 'pending',
          active: directApprove,
          rejectionReason: '',
          approvedByName: directApprove ? cleanOwnerName : '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        triggerHaptic('success');
        setShopFeedback({
          type: 'success',
          msg: directApprove
            ? isEn
              ? 'Shop added & approved immediately. You can now publish its products below!'
              : 'تمت إضافة واعتماد المحل فوراً! يمكنك الآن إضافة منتجاته في الاستوديو بالأسفل.'
            : isEn
              ? 'Your shop application has been submitted! Once approved by Sanad supervision, you can publish your products here.'
              : 'تم إرسال طلب تسجيل محلك بنجاح! فور اعتماده من إشراف سند ستتمكن من إضافة منتجات الهدايا والسبوع وعرضها للعملاء.',
        });
        if (directApprove) {
          setSelectedStudioShopId(shopId);
        }
        resetShopForm();
        setShowShopForm(false);
      }
    } catch (err) {
      handleFirestoreError(err, editingShopId ? OperationType.UPDATE : OperationType.CREATE, 'occasionShops');
      setShopFeedback({
        type: 'error',
        msg: isEn
          ? 'Could not save shop details. Make sure your account is verified.'
          : 'تعذر حفظ بيانات المحل — تأكد من توثيق حسابك وحاول مرة أخرى.',
      });
    } finally {
      setSavingShop(false);
    }
  }

  async function handleSupervisorShopAction(
    shop: OccasionShop,
    updates: Partial<Pick<OccasionShop, 'status' | 'active' | 'rejectionReason'>>
  ) {
    if (!isSupervisor) return;
    setBusyShopId(shop.id);
    try {
      const approverName = (userProfile?.fullName || userDisplayName || 'إشراف سند').slice(0, 120);
      await updateDoc(doc(db, 'occasionShops', shop.id), {
        ...updates,
        ...(updates.status === 'approved' ? { approvedByName: approverName, rejectionReason: '' } : {}),
        updatedAt: serverTimestamp(),
      });
      triggerHaptic('success');
      if (updates.status === 'approved') {
        setSelectedStudioShopId(shop.id);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `occasionShops/${shop.id}`);
    } finally {
      setBusyShopId(null);
    }
  }

  async function handleDeleteShop(shopId: string) {
    if (!isSupervisor) return;
    setBusyShopId(shopId);
    try {
      await deleteDoc(doc(db, 'occasionShops', shopId));
      triggerHaptic('success');
      setConfirmDeleteShopId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `occasionShops/${shopId}`);
    } finally {
      setBusyShopId(null);
    }
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    setProdFeedback(null);

    if (!userUid || !isVerifiedUser || !activeStudioShop) {
      onRequestAuth();
      return;
    }

    const cleanTitle = prodTitle.trim().slice(0, 140);
    const cleanDesc = prodDesc.trim().slice(0, 500);
    const numericPrice = Math.round(Number(prodPrice) || 0);
    const cleanHighlights = prodHighlightsText
      .split(/\n|،|,/)
      .map((s) => s.trim().slice(0, 120))
      .filter((s) => s.length >= 2)
      .slice(0, 6);

    if (cleanTitle.length < 2) {
      setProdFeedback({
        type: 'error',
        msg: isEn ? 'Please enter the product title.' : 'يرجى إدخال اسم المنتج أو الباقة (حرفان على الأقل).',
      });
      return;
    }
    if (numericPrice < 1 || numericPrice > 200000) {
      setProdFeedback({
        type: 'error',
        msg: isEn ? 'Enter a valid price between 1 and 200,000 EGP.' : 'يرجى إدخال سعر صحيح بين 1 و 200,000 ج.م.',
      });
      return;
    }

    setSavingProduct(true);
    try {
      if (editingProductId) {
        await updateDoc(doc(db, 'occasionProducts', editingProductId), {
          shopName: activeStudioShop.shopName.slice(0, 120),
          occasionType: prodOccasionType,
          title: cleanTitle,
          description: cleanDesc,
          priceEgp: numericPrice,
          imageUrl: prodImageUrl.slice(0, 100000),
          highlights: cleanHighlights,
          active: prodActive,
          updatedAt: serverTimestamp(),
        });
        triggerHaptic('success');
        setProdFeedback({
          type: 'success',
          msg: isEn ? 'Product updated successfully.' : 'تم تحديث المنتج بنجاح.',
        });
        resetProductForm();
      } else {
        const productId = `oprod_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        await setDoc(doc(db, 'occasionProducts', productId), {
          shopId: activeStudioShop.id,
          shopName: activeStudioShop.shopName.slice(0, 120),
          ownerUid: activeStudioShop.ownerUid,
          occasionType: prodOccasionType,
          title: cleanTitle,
          description: cleanDesc,
          priceEgp: numericPrice,
          imageUrl: prodImageUrl.slice(0, 100000),
          highlights: cleanHighlights,
          active: prodActive,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        triggerHaptic('success');
        setProdFeedback({
          type: 'success',
          msg: isEn
            ? 'Product published! Customers can now see and order it in Sanad Occasions.'
            : 'تم نشر المنتج بنجاح! أصبح ظاهراً الآن للعملاء داخل خدمة سند مناسبات والسبوع.',
        });
        resetProductForm();
      }
    } catch (err) {
      handleFirestoreError(err, editingProductId ? OperationType.UPDATE : OperationType.CREATE, 'occasionProducts');
      setProdFeedback({
        type: 'error',
        msg: isEn
          ? 'Could not publish product. Ensure the shop is approved and active.'
          : 'تعذر حفظ المنتج — تأكد أن المحل معتمد ومفعّل وحاول مرة أخرى.',
      });
    } finally {
      setSavingProduct(false);
    }
  }

  async function handleToggleProductActive(prod: OccasionProduct) {
    setBusyProdId(prod.id);
    try {
      await updateDoc(doc(db, 'occasionProducts', prod.id), {
        active: !prod.active,
        updatedAt: serverTimestamp(),
      });
      triggerHaptic('light');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `occasionProducts/${prod.id}`);
    } finally {
      setBusyProdId(null);
    }
  }

  async function handleDeleteProduct(prodId: string) {
    setBusyProdId(prodId);
    try {
      await deleteDoc(doc(db, 'occasionProducts', prodId));
      triggerHaptic('success');
      setConfirmDeleteProdId(null);
      if (editingProductId === prodId) resetProductForm();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `occasionProducts/${prodId}`);
    } finally {
      setBusyProdId(null);
    }
  }

  // Unauthenticated gate in Partner mode
  if (mode === 'partner' && (!userUid || !isVerifiedUser)) {
    return (
      <section className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#13202C] text-[#F59E0B] mx-auto flex items-center justify-center">
          <Store className="w-6 h-6" />
        </div>
        <div className="space-y-2 max-w-lg mx-auto">
          <h2 className="font-display text-xl font-extrabold text-[#13202C]">
            {isEn
              ? "Partner Gift & Sebou' Shops Portal"
              : 'بوابة محلات الهدايا ومحلات السبوع في مطروح'}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            {isEn
              ? "Own a gift shop, Sebou' boutique, florist, or cake studio in Matrouh? Sign in to register your shop and publish your products directly inside Sanad Occasions."
              : 'هل تمتلك محل هدايا، محل مستلزمات سبوع، محل ورد، أو تورت مناسبات في مطروح؟ سجّل دخولك الآن لإضافة محلك وعرض منتجاتك بأسعارها وصورها مباشرة داخل خدمة سند مناسبات.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onRequestAuth}
          className="px-6 py-3 rounded-xl bg-[#13202C] hover:bg-[#C86D24] text-white text-sm font-bold transition-colors cursor-pointer"
        >
          {isEn ? 'Sign In to Register Your Shop' : 'تسجيل الدخول لإضافة محلك ومنتجاتك'}
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* HEADER BAR */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#9F1239]">
            <Store className="w-4 h-4" />
            <span>
              {mode === 'supervisor'
                ? isEn
                  ? 'Supervisor Shop Management'
                  : 'إدارة محلات الهدايا والسبوع الشريكة'
                : isEn
                  ? "Partner Gift & Sebou' Shops Portal"
                  : 'بوابة محلات الهدايا ومحلات السبوع'}
            </span>
          </div>
          <h2 className="font-display text-xl font-extrabold text-[#13202C]">
            {mode === 'supervisor'
              ? isEn
                ? "Approve Partner Shops & Publish Catalog Products"
                : 'اعتماد محلات الهدايا والسبوع وإضافة منتجاتها'
              : isEn
                ? "Register Your Shop & Publish Products to Sanad Occasions"
                : 'أضف محل الهدايا أو السبوع واعرض منتجاتك للعملاء'}
          </h2>
          <p className="text-xs text-slate-600">
            {mode === 'supervisor'
              ? isEn
                ? 'Review shop applications, onboard new local Gift & Sebou shops immediately, and manage their listed items.'
                : 'راجع طلبات انضمام محلات الهدايا والسبوع، أو أضف محلاً معتمداً مباشرة وانشر منتجاته داخل خدمة سند مناسبات.'
              : isEn
                ? 'Add your shop details once; after supervision approval, publish unlimited bouquets, Sebou boxes, gifts, and cakes.'
                : 'سجّل بيانات محلك مرة واحدة، وفور اعتماد الإشراف يمكنك نشر وتحديث منتجات السبوع والهدايا والورد والتورت بالصور والأسعار.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (showShopForm && !editingShopId) {
              setShowShopForm(false);
            } else {
              resetShopForm();
              setShowShopForm(true);
            }
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>
            {mode === 'supervisor'
              ? isEn
                ? 'Add Approved Shop Directly'
                : 'إضافة محل معتمد فوراً'
              : isEn
                ? 'Register New Shop'
                : 'تسجيل محل هدايا أو سبوع'}
          </span>
        </button>
      </section>

      {shopFeedback && (
        <div
          className={`p-4 rounded-xl border text-xs font-semibold flex items-start gap-2 ${
            shopFeedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {shopFeedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
          ) : (
            <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
          )}
          <span>{shopFeedback.msg}</span>
        </div>
      )}

      {/* SHOP REGISTRATION / EDIT FORM */}
      {showShopForm && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <h3 className="font-display text-base font-extrabold text-[#13202C]">
              {editingShopId
                ? isEn
                  ? 'Edit Shop Profile'
                  : 'تعديل بيانات المحل'
                : mode === 'supervisor'
                  ? isEn
                    ? 'Add Partner Gift / Sebou Shop (Instant Approval)'
                    : 'إضافة محل هدايا أو سبوع جديد (اعتماد فوري)'
                  : isEn
                    ? 'New Partner Shop Application'
                    : 'بيانات محل الهدايا أو السبوع'}
            </h3>
            <button
              type="button"
              onClick={() => {
                resetShopForm();
                setShowShopForm(false);
              }}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSaveShop} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {isEn ? 'Shop Name' : 'اسم المحل'}
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder={isEn ? "e.g. Al-Farah Sebou' & Gifts" : 'مثال: دار الفرح لمستلزمات السبوع والهدايا'}
                  className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {isEn ? 'Shop Specialty' : 'تخصص المحل'}
                </label>
                <select
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value as OccasionShopSpecialty)}
                  className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] focus:bg-white"
                >
                  {SPECIALTIES.map((sp) => (
                    <option key={sp} value={sp}>
                      {isEn
                        ? OCCASION_SHOP_SPECIALTY_LABELS[sp].en
                        : OCCASION_SHOP_SPECIALTY_LABELS[sp].ar}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {isEn ? 'Shop Phone / WhatsApp' : 'رقم هاتف / واتساب المحل'}
                </label>
                <input
                  type="tel"
                  required
                  minLength={8}
                  maxLength={25}
                  dir="ltr"
                  value={shopPhone}
                  onChange={(e) => setShopPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full font-mono-nums text-sm text-right px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {isEn ? 'Address in Matrouh' : 'عنوان المحل في مطروح'}
                </label>
                <input
                  type="text"
                  required
                  minLength={4}
                  maxLength={250}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={isEn ? 'Street, area, landmark' : 'مثال: شارع الإسكندرية، بجوار ...'}
                  className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] focus:bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
              <div className="md:col-span-2 space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {isEn ? 'About the Shop (Optional)' : 'نبذة عن المحل وما يقدمه (اختياري)'}
                </label>
                <textarea
                  rows={3}
                  maxLength={400}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Sebou boxes, decorated ghorbal, gift wrapping, fresh roses...'
                      : 'مثال: متخصصون في توزيعات السبوع بالاسم، الغربال المزخرف، بوكسات الهدايا وتغليف المناسبات...'
                  }
                  className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] focus:bg-white resize-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {isEn ? 'Shop Logo / Cover (Optional)' : 'شعار أو صورة المحل (اختياري)'}
                </label>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLogoFileChange}
                  className="hidden"
                />
                {logoUrl ? (
                  <div className="relative rounded-xl border border-slate-200 overflow-hidden h-24 bg-slate-50">
                    <img
                      src={logoUrl}
                      alt={shopName || 'شعار المحل'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setLogoUrl('')}
                      className="absolute top-1.5 end-1.5 p-1 rounded-lg bg-[#13202C]/80 text-white hover:bg-rose-600 cursor-pointer"
                      aria-label="إزالة الصورة"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={uploadingLogo}
                    onClick={() => logoInputRef.current?.click()}
                    className="w-full h-24 rounded-xl border border-dashed border-slate-300 bg-[#F8F9FA] hover:border-[#C86D24] flex flex-col items-center justify-center gap-1.5 text-xs text-slate-600 transition-colors cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-slate-400" />
                    <span>{uploadingLogo ? 'جاري ضغط الصورة...' : 'رفع شعار المحل'}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  resetShopForm();
                  setShowShopForm(false);
                }}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                {isEn ? 'Cancel' : 'إلغاء'}
              </button>
              <button
                type="submit"
                disabled={savingShop || uploadingLogo}
                className="px-6 py-2.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
              >
                {savingShop
                  ? isEn
                    ? 'Saving...'
                    : 'جاري الحفظ...'
                  : editingShopId
                    ? isEn
                      ? 'Save Changes'
                      : 'حفظ التعديلات'
                    : mode === 'supervisor'
                      ? isEn
                        ? 'Add & Approve Shop'
                        : 'إضافة واعتماد المحل'
                      : isEn
                        ? 'Submit Shop Application'
                        : 'إرسال طلب تسجيل المحل'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* SHOPS LIST (Partner's own shops OR Supervisor's all shops with approval actions) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-base font-extrabold text-[#13202C]">
            {mode === 'supervisor'
              ? isEn
                ? `Registered Shops (${shops.length})`
                : `محلات الهدايا والسبوع المسجّلة (${shops.length})`
              : isEn
                ? `My Registered Shops (${visibleShops.length})`
                : `محلاتي المسجّلة (${visibleShops.length})`}
          </h3>

          {mode === 'supervisor' && (
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setShopStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    shopStatusFilter === st
                      ? 'bg-[#13202C] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st === 'all'
                    ? isEn
                      ? `All (${shops.length})`
                      : `الكل (${shops.length})`
                    : isEn
                      ? SHOP_STATUS_LABELS[st].en
                      : SHOP_STATUS_LABELS[st].ar}
                </button>
              ))}
            </div>
          )}
        </div>

        {visibleShops.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
            {mode === 'supervisor'
              ? isEn
                ? 'No partner gift or Sebou shops in this category yet. Click "Add Approved Shop Directly" above to onboard one.'
                : 'لا توجد محلات هدايا أو سبوع في هذه الحالة بعد — يمكنك إضافة محل معتمد فوراً من الزر بالأعلى.'
              : isEn
                ? 'You have not registered a shop yet. Click "Register New Shop" above to start.'
                : 'لم تقم بتسجيل محل هدايا أو سبوع بعد — اضغط على «تسجيل محل هدايا أو سبوع» بالأعلى للبدء.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleShops.map((shop) => {
              const statusMeta = SHOP_STATUS_LABELS[shop.status];
              const shopProdCount = products.filter((p) => p.shopId === shop.id).length;
              const isBusy = busyShopId === shop.id;
              const isSelectedStudio = activeStudioShop?.id === shop.id;

              return (
                <div
                  key={shop.id}
                  className={`bg-white border rounded-2xl p-4 sm:p-5 space-y-3.5 transition-colors ${
                    isSelectedStudio ? 'border-[#C86D24]' : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                      {shop.logoUrl ? (
                        <img
                          src={shop.logoUrl}
                          alt={shop.shopName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Store className="w-5 h-5 text-[#9F1239]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-display text-sm font-extrabold text-[#13202C] truncate">
                          {shop.shopName}
                        </h4>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-lg border ${statusMeta.className}`}
                        >
                          {shop.status === 'approved' && !shop.active
                            ? isEn
                              ? 'Paused'
                              : 'موقوف مؤقتاً'
                            : isEn
                              ? statusMeta.en
                              : statusMeta.ar}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                        <span>
                          {isEn
                            ? OCCASION_SHOP_SPECIALTY_LABELS[shop.specialty].en
                            : OCCASION_SHOP_SPECIALTY_LABELS[shop.specialty].ar}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-nums font-semibold text-[#13202C]">
                          {shopProdCount} {isEn ? 'products' : 'منتج'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1 text-xs text-slate-600 bg-[#F8F9FA] rounded-xl p-3">
                    <div className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-mono-nums" dir="ltr">
                        {shop.shopPhone}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{shop.ownerName}</span>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span>{shop.address}</span>
                    </div>
                    {shop.description && <p className="text-slate-500 pt-1">{shop.description}</p>}
                    {shop.status === 'rejected' && shop.rejectionReason && (
                      <p className="text-rose-700 font-semibold pt-1">
                        سبب الرفض: {shop.rejectionReason}
                      </p>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {(shop.ownerUid === userUid || isSupervisor) && (
                      <button
                        type="button"
                        onClick={() => startEditShop(shop)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#13202C] text-xs font-bold cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Edit' : 'تعديل'}</span>
                      </button>
                    )}

                    {shop.status === 'approved' && (shop.active || isSupervisor) && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedStudioShopId(shop.id);
                          document
                            .getElementById('occasion-product-studio')
                            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold cursor-pointer"
                      >
                        <Package className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Manage Products' : 'إدارة المنتجات'}</span>
                      </button>
                    )}

                    {mode === 'supervisor' && isSupervisor && (
                      <>
                        {shop.status !== 'approved' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleSupervisorShopAction(shop, {
                                status: 'approved',
                                active: true,
                                rejectionReason: '',
                              })
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{isEn ? 'Approve & Activate' : 'اعتماد وتفعيل'}</span>
                          </button>
                        )}

                        {shop.status === 'approved' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleSupervisorShopAction(shop, { active: !shop.active })
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold disabled:opacity-50 cursor-pointer"
                          >
                            {shop.active ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                <span>{isEn ? 'Pause' : 'إيقاف مؤقت'}</span>
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                <span>{isEn ? 'Resume' : 'إعادة تفعيل'}</span>
                              </>
                            )}
                          </button>
                        )}

                        {confirmDeleteShopId === shop.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteShop(shop.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
                            >
                              {isEn ? 'Confirm Delete' : 'تأكيد الحذف'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteShopId(null)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                            >
                              {isEn ? 'Cancel' : 'تراجع'}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteShopId(shop.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{isEn ? 'Delete' : 'حذف'}</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>

                  {/* Supervisor rejection reason bar for pending shops */}
                  {mode === 'supervisor' && isSupervisor && shop.status === 'pending' && (
                    <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                      <input
                        type="text"
                        maxLength={300}
                        value={rejectDrafts[shop.id] || ''}
                        onChange={(e) =>
                          setRejectDrafts((prev) => ({ ...prev, [shop.id]: e.target.value }))
                        }
                        placeholder={isEn ? 'Optional rejection reason...' : 'سبب الرفض (اختياري)...'}
                        className="flex-1 text-xs px-3 py-1.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-rose-400"
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          handleSupervisorShopAction(shop, {
                            status: 'rejected',
                            active: false,
                            rejectionReason: (rejectDrafts[shop.id] || 'لم يتم استيفاء بيانات المحل').slice(
                              0,
                              300
                            ),
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold whitespace-nowrap cursor-pointer"
                      >
                        {isEn ? 'Reject' : 'رفض الطلب'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* PRODUCT PUBLISHING STUDIO */}
      {activeStudioShop && (
        <section
          id="occasion-product-studio"
          className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#C86D24]">
                <ShieldCheck className="w-4 h-4" />
                <span>{isEn ? 'Live Product Studio' : 'استوديو منتجات الهدايا والسبوع'}</span>
              </div>
              <h3 className="font-display text-lg font-extrabold text-[#13202C] mt-0.5">
                {isEn
                  ? `Products for ${activeStudioShop.shopName}`
                  : `إضافة وإدارة منتجات: ${activeStudioShop.shopName}`}
              </h3>
            </div>

            {manageableShops.length > 1 && (
              <select
                value={activeStudioShop.id}
                onChange={(e) => {
                  setSelectedStudioShopId(e.target.value);
                  setEditingProductId(null);
                }}
                className="text-xs font-bold px-3.5 py-2 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
              >
                {manageableShops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.shopName}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Add / Edit Product Form */}
          <form onSubmit={handleSaveProduct} className="space-y-4 bg-[#F8F9FA] rounded-2xl p-4 sm:p-5 border border-slate-200">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#13202C]">
                {editingProductId
                  ? isEn
                    ? 'Edit Product'
                    : 'تعديل بيانات المنتج'
                  : isEn
                    ? 'Publish New Product to Sanad Occasions'
                    : 'إضافة منتج جديد (هدية، توزيعات سبوع، بوكيه، تورتة)'}
              </span>
              {editingProductId && (
                <button
                  type="button"
                  onClick={resetProductForm}
                  className="text-xs font-bold text-slate-500 hover:text-[#13202C] cursor-pointer"
                >
                  {isEn ? 'Cancel Edit' : 'إلغاء التعديل'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">
                  {isEn ? 'Product Title' : 'اسم المنتج أو الباقة'}
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={140}
                  value={prodTitle}
                  onChange={(e) => setProdTitle(e.target.value)}
                  placeholder={isEn ? 'e.g. Royal 50-Box Sebou Set' : 'مثال: بوكس هدية فاخر أو طقم سبوع 50 علبة'}
                  className="w-full text-sm px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">
                  {isEn ? 'Occasion Category' : 'تصنيف المناسبة'}
                </label>
                <select
                  value={prodOccasionType}
                  onChange={(e) => setProdOccasionType(e.target.value as OccasionType)}
                  className="w-full text-sm px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                >
                  {OCCASION_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {isEn ? OCCASION_TYPE_LABELS[t].en : OCCASION_TYPE_LABELS[t].ar}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">
                  {isEn ? 'Price (EGP)' : 'السعر (ج.م)'}
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={200000}
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                  placeholder="450"
                  className="w-full font-mono-nums text-sm px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">
                  {isEn ? 'Description' : 'وصف المنتج ومكوناته'}
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={prodDesc}
                  onChange={(e) => setProdDesc(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Details, box count, colors, wrapping...'
                      : 'اكتب تفاصيل المنتج، عدد القطع، ألوان التغليف أو إمكانية كتابة الاسم...'
                  }
                  className="w-full text-xs px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] resize-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">
                  {isEn ? 'Key Highlights (one per line, max 6)' : 'أبرز المميزات (سطر لكل ميزة — حتى 6)'}
                </label>
                <textarea
                  rows={3}
                  value={prodHighlightsText}
                  onChange={(e) => setProdHighlightsText(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Custom baby name printing\nRibbon gift box\nSame-day Matrouh delivery'
                      : 'طباعة اسم المولود مجاناً\nتغليف فاخر بشريط ستان\nجاهز للتسليم في نفس اليوم'
                  }
                  className="w-full text-xs px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] resize-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">
                  {isEn ? 'Product Photo' : 'صورة المنتج'}
                </label>
                <input
                  ref={prodImgInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleProductImgFileChange}
                  className="hidden"
                />
                {prodImageUrl ? (
                  <div className="relative rounded-xl border border-slate-200 overflow-hidden h-[84px] bg-white">
                    <img
                      src={prodImageUrl}
                      alt={prodTitle || 'صورة المنتج'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setProdImageUrl('')}
                      className="absolute top-1.5 end-1.5 p-1 rounded-lg bg-[#13202C]/80 text-white hover:bg-rose-600 cursor-pointer"
                      aria-label="إزالة الصورة"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={uploadingProdImg}
                    onClick={() => prodImgInputRef.current?.click()}
                    className="w-full h-[84px] rounded-xl border border-dashed border-slate-300 bg-white hover:border-[#C86D24] flex flex-col items-center justify-center gap-1 text-xs text-slate-600 transition-colors cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4 text-slate-400" />
                    <span>{uploadingProdImg ? 'جاري ضغط الصورة...' : 'رفع صورة من جهازك'}</span>
                  </button>
                )}
              </div>
            </div>

            {prodFeedback && (
              <div
                className={`p-3 rounded-xl border text-xs font-semibold ${
                  prodFeedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                {prodFeedback.msg}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prodActive}
                  onChange={(e) => setProdActive(e.target.checked)}
                  className="rounded border-slate-300 accent-[#C86D24]"
                />
                <span>{isEn ? 'Visible to customers immediately' : 'متاح وظاهر للعملاء فور النشر'}</span>
              </label>

              <button
                type="submit"
                disabled={savingProduct || uploadingProdImg}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {savingProduct
                    ? isEn
                      ? 'Saving...'
                      : 'جاري الحفظ...'
                    : editingProductId
                      ? isEn
                        ? 'Update Product'
                        : 'حفظ تعديلات المنتج'
                      : isEn
                        ? 'Publish Product'
                        : 'نشر المنتج في سند مناسبات'}
                </span>
              </button>
            </div>
          </form>

          {/* Listed Products Grid */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-extrabold text-[#13202C]">
                {isEn ? 'Published Products' : 'المنتجات المنشورة لهذا المحل'}
              </h4>
              <span className="font-mono-nums text-xs text-slate-500">
                {activeShopProducts.length} {isEn ? 'items' : 'منتج'}
              </span>
            </div>

            {activeShopProducts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                {isEn
                  ? 'No products published for this shop yet. Add your first gift or Sebou item above!'
                  : 'لم تتم إضافة منتجات لهذا المحل بعد — استخدم النموذج بالأعلى لنشر أول منتج هدايا أو سبوع.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {activeShopProducts.map((prod) => {
                  const isBusy = busyProdId === prod.id;
                  return (
                    <article
                      key={prod.id}
                      className={`rounded-2xl border overflow-hidden flex flex-col ${
                        prod.active
                          ? 'bg-white border-slate-200'
                          : 'bg-slate-50 border-slate-200 opacity-80'
                      }`}
                    >
                      <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                        {prod.imageUrl ? (
                          <img
                            src={prod.imageUrl}
                            alt={prod.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-400">
                            <Package className="w-8 h-8" />
                          </div>
                        )}
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                            <span>
                              {isEn
                                ? OCCASION_TYPE_LABELS[prod.occasionType].en
                                : OCCASION_TYPE_LABELS[prod.occasionType].shortAr}
                            </span>
                            <span
                              className={`font-bold ${
                                prod.active ? 'text-emerald-700' : 'text-slate-500'
                              }`}
                            >
                              {prod.active
                                ? isEn
                                  ? 'Active'
                                  : 'ظاهر للعملاء'
                                : isEn
                                  ? 'Hidden'
                                  : 'مخفي مؤقتاً'}
                            </span>
                          </div>
                          <h5 className="font-display text-sm font-bold text-[#13202C] leading-snug">
                            {prod.title}
                          </h5>
                          {prod.description && (
                            <p className="text-xs text-slate-600 line-clamp-2">{prod.description}</p>
                          )}
                        </div>

                        <div className="pt-2 border-t border-slate-100 space-y-2.5">
                          <div className="font-mono-nums text-sm font-extrabold text-[#13202C]">
                            {formatEGP(prod.priceEgp)}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEditProduct(prod)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#13202C] text-[11px] font-bold cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>{isEn ? 'Edit' : 'تعديل'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleProductActive(prod)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-[11px] font-bold cursor-pointer"
                            >
                              {prod.active ? (
                                <>
                                  <EyeOff className="w-3 h-3" />
                                  <span>{isEn ? 'Hide' : 'إخفاء'}</span>
                                </>
                              ) : (
                                <>
                                  <Eye className="w-3 h-3" />
                                  <span>{isEn ? 'Show' : 'إظهار'}</span>
                                </>
                              )}
                            </button>
                            {confirmDeleteProdId === prod.id ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDeleteProduct(prod.id)}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                              >
                                {isEn ? 'Confirm' : 'تأكيد الحذف'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProdId(prod.id)}
                                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

import React, { useMemo, useRef, useState } from 'react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Link2,
  Plus,
  RotateCcw,
  Store,
  Trash2,
  Upload,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { DEFAULT_RESTAURANT_PROMO_SLIDES } from '../data/catalogData';
import {
  RESTAURANT_PROMO_ACTION_META,
  RestaurantProfile,
  RestaurantPromoSlide,
  RestaurantPromoSlideAction,
} from '../types';
import { compressBannerImageToDataUrl } from '../utils/imageUpload';

interface SupervisorRestaurantSlidesManagerProps {
  operatorUid: string;
  operatorName: string;
  firestoreSlides: RestaurantPromoSlide[];
  slidesLoaded: boolean;
  restaurants: RestaurantProfile[];
}

const ACCENT_SWATCHES: Array<{ hex: string; label: string }> = [
  { hex: '#C86D24', label: 'نحاسي سند' },
  { hex: '#B45309', label: 'برونزي دافئ' },
  { hex: '#13202C', label: 'كحلي سند' },
  { hex: '#BE123C', label: 'قرمزي للعروض' },
  { hex: '#0F766E', label: 'أخضر زمردي' },
  { hex: '#7C2D12', label: 'بني كافيه' },
];

const ACTION_OPTIONS: RestaurantPromoSlideAction[] = [
  'offers',
  'restaurant',
  'group_order',
  'join_restaurant',
  'none',
];

function generateRestaurantSlideDocId(): string {
  const randomPart = Math.random().toString(36).slice(2, 8);
  return `rslide_${Date.now()}_${randomPart}`;
}

export function SupervisorRestaurantSlidesManager({
  operatorUid,
  operatorName,
  firestoreSlides,
  slidesLoaded,
  restaurants,
}: SupervisorRestaurantSlidesManagerProps) {
  const safeOperatorName = useMemo(() => {
    const trimmed = operatorName.trim();
    return trimmed.length >= 2 ? trimmed.slice(0, 120) : 'مشرف سند';
  }, [operatorName]);

  const isCloudSynced = firestoreSlides.length > 0;

  const displayedSlides = useMemo<RestaurantPromoSlide[]>(() => {
    const source = isCloudSynced ? firestoreSlides : DEFAULT_RESTAURANT_PROMO_SLIDES;
    return [...source].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  }, [firestoreSlides, isCloudSynced]);

  const activeRestaurants = useMemo(
    () => restaurants.filter((r) => r.active),
    [restaurants]
  );

  // Add / Edit form state
  const [showForm, setShowForm] = useState(false);
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [badgeLabel, setBadgeLabel] = useState('');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [actionType, setActionType] = useState<RestaurantPromoSlideAction>('offers');
  const [targetRestaurantId, setTargetRestaurantId] = useState('');
  const [ctaLabel, setCtaLabel] = useState(RESTAURANT_PROMO_ACTION_META.offers.defaultCta);
  const [accentHex, setAccentHex] = useState(RESTAURANT_PROMO_ACTION_META.offers.defaultAccent);
  const [imageUrl, setImageUrl] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [active, setActive] = useState(true);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageSizeKb, setImageSizeKb] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [busySlideId, setBusySlideId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [restoringDefaults, setRestoringDefaults] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function resetForm() {
    setEditingSlideId(null);
    setBadgeLabel('');
    setTitle('');
    setSubtitle('');
    setActionType('offers');
    setTargetRestaurantId('');
    setCtaLabel(RESTAURANT_PROMO_ACTION_META.offers.defaultCta);
    setAccentHex(RESTAURANT_PROMO_ACTION_META.offers.defaultAccent);
    setImageUrl('');
    setUrlInput('');
    setActive(true);
    setImageSizeKb(null);
    setErrorMsg(null);
  }

  function openAddForm() {
    resetForm();
    setSuccessMsg(null);
    setShowForm(true);
  }

  function openEditForm(slide: RestaurantPromoSlide) {
    setEditingSlideId(slide.id);
    setBadgeLabel(slide.badgeLabel);
    setTitle(slide.title);
    setSubtitle(slide.subtitle);
    setActionType(slide.actionType);
    setTargetRestaurantId(slide.targetRestaurantId || '');
    setCtaLabel(slide.ctaLabel);
    setAccentHex(/^#[0-9a-fA-F]{6}$/.test(slide.accentHex) ? slide.accentHex : '#C86D24');
    setImageUrl(slide.imageUrl);
    setUrlInput(slide.imageUrl.startsWith('data:image/') ? '' : slide.imageUrl);
    setActive(slide.active);
    setImageSizeKb(null);
    setErrorMsg(null);
    setSuccessMsg(null);
    setShowForm(true);
  }

  function handleActionChange(nextAction: RestaurantPromoSlideAction) {
    const prevMeta = RESTAURANT_PROMO_ACTION_META[actionType];
    const nextMeta = RESTAURANT_PROMO_ACTION_META[nextAction];
    setActionType(nextAction);
    if (nextAction !== 'restaurant') {
      setTargetRestaurantId('');
    }
    if (!ctaLabel.trim() || ctaLabel === prevMeta.defaultCta) {
      setCtaLabel(nextMeta.defaultCta);
    }
    if (accentHex.toLowerCase() === prevMeta.defaultAccent.toLowerCase()) {
      setAccentHex(nextMeta.defaultAccent);
    }
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setUploadingImage(true);
    try {
      const { dataUrl, sizeKb } = await compressBannerImageToDataUrl(file);
      setImageUrl(dataUrl);
      setUrlInput('');
      setImageSizeKb(sizeKb);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر معالجة صورة السلايد.');
    } finally {
      setUploadingImage(false);
    }
  }

  function handleApplyUrl() {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (
      !trimmed.startsWith('https://') &&
      !trimmed.startsWith('http://') &&
      !trimmed.startsWith('/')
    ) {
      setErrorMsg('يرجى إدخال رابط صورة يبدأ بـ https:// أو مسار محلي يبدأ بـ /');
      return;
    }
    setErrorMsg(null);
    setImageUrl(trimmed);
    setImageSizeKb(null);
  }

  async function ensureDefaultsSeeded(skipId?: string): Promise<void> {
    if (isCloudSynced) return;
    const defaults = DEFAULT_RESTAURANT_PROMO_SLIDES.filter((s) => s.id !== skipId);
    if (defaults.length === 0) return;

    const batch = writeBatch(db);
    for (const slide of defaults) {
      batch.set(doc(db, 'restaurantPromoSlides', slide.id), {
        badgeLabel: slide.badgeLabel.slice(0, 60),
        title: slide.title.slice(0, 140),
        subtitle: slide.subtitle.slice(0, 220),
        ctaLabel: slide.ctaLabel.slice(0, 60),
        imageUrl: slide.imageUrl.slice(0, 450000),
        actionType: slide.actionType,
        targetRestaurantId: (slide.targetRestaurantId || '').slice(0, 128),
        accentHex: slide.accentHex,
        sortOrder: slide.sortOrder,
        active: slide.active,
        createdByUid: operatorUid,
        createdByName: safeOperatorName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  }

  async function handleSaveSlide(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanBadge = badgeLabel.trim().slice(0, 60);
    const cleanTitle = title.trim().slice(0, 140);
    const cleanSubtitle = subtitle.trim().slice(0, 220);
    const cleanCta = (ctaLabel.trim() || RESTAURANT_PROMO_ACTION_META[actionType].defaultCta).slice(
      0,
      60
    );
    const cleanImage = imageUrl.trim();
    const cleanAccent = /^#[0-9a-fA-F]{6}$/.test(accentHex) ? accentHex : '#C86D24';
    const cleanTargetRestaurant =
      actionType === 'restaurant' ? targetRestaurantId.trim().slice(0, 128) : '';

    if (cleanBadge.length < 2) {
      setErrorMsg('يرجى إدخال وسم مختصر للسلايد (مثل: عرض اليوم أو خصم 20%).');
      return;
    }
    if (cleanTitle.length < 2) {
      setErrorMsg('يرجى إدخال عنوان واضح للسلايد الدعائي.');
      return;
    }
    if (cleanImage.length < 5) {
      setErrorMsg('يرجى رفع صورة دعائية أو لصق رابط صورة أولاً.');
      return;
    }
    if (cleanImage.length > 450000) {
      setErrorMsg('حجم الصورة كبير جداً. يرجى اختيار صورة أصغر.');
      return;
    }
    if (actionType === 'restaurant' && !cleanTargetRestaurant) {
      setErrorMsg('يرجى اختيار المطعم المرتبط بهذا السلايد.');
      return;
    }

    setSaving(true);
    try {
      if (!isCloudSynced) {
        await ensureDefaultsSeeded(editingSlideId ?? undefined);
      }

      if (editingSlideId) {
        const existingInCloud = firestoreSlides.some((s) => s.id === editingSlideId);
        const existingSlide = displayedSlides.find((s) => s.id === editingSlideId);
        const sortOrder = existingSlide?.sortOrder ?? 10;

        if (existingInCloud) {
          await updateDoc(doc(db, 'restaurantPromoSlides', editingSlideId), {
            badgeLabel: cleanBadge,
            title: cleanTitle,
            subtitle: cleanSubtitle,
            ctaLabel: cleanCta,
            imageUrl: cleanImage,
            actionType,
            targetRestaurantId: cleanTargetRestaurant,
            accentHex: cleanAccent,
            sortOrder,
            active,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'restaurantPromoSlides', editingSlideId), {
            badgeLabel: cleanBadge,
            title: cleanTitle,
            subtitle: cleanSubtitle,
            ctaLabel: cleanCta,
            imageUrl: cleanImage,
            actionType,
            targetRestaurantId: cleanTargetRestaurant,
            accentHex: cleanAccent,
            sortOrder,
            active,
            createdByUid: operatorUid,
            createdByName: safeOperatorName,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        setSuccessMsg('تم حفظ تعديلات سلايد المطاعم بنجاح.');
      } else {
        const maxSort = displayedSlides.reduce((acc, s) => Math.max(acc, s.sortOrder ?? 0), 0);
        const newId = generateRestaurantSlideDocId();
        await setDoc(doc(db, 'restaurantPromoSlides', newId), {
          badgeLabel: cleanBadge,
          title: cleanTitle,
          subtitle: cleanSubtitle,
          ctaLabel: cleanCta,
          imageUrl: cleanImage,
          actionType,
          targetRestaurantId: cleanTargetRestaurant,
          accentHex: cleanAccent,
          sortOrder: Math.min(9990, maxSort + 10),
          active,
          createdByUid: operatorUid,
          createdByName: safeOperatorName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setSuccessMsg('تم إضافة السلايد الدعائي الجديد لقسم المطاعم بنجاح.');
      }

      resetForm();
      setShowForm(false);
    } catch (err) {
      handleFirestoreError(
        err,
        editingSlideId ? OperationType.UPDATE : OperationType.CREATE,
        editingSlideId ? `restaurantPromoSlides/${editingSlideId}` : 'restaurantPromoSlides'
      );
      setErrorMsg('تعذر حفظ السلايد حالياً. تأكد من صلاحية المشرف وحاول مرة أخرى.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSlide(slide: RestaurantPromoSlide) {
    setBusySlideId(slide.id);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      if (!isCloudSynced) {
        await ensureDefaultsSeeded(slide.id);
      } else {
        await deleteDoc(doc(db, 'restaurantPromoSlides', slide.id));
      }
      setConfirmDeleteId(null);
      setSuccessMsg(`تم حذف سلايد «${slide.badgeLabel}» بنجاح.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `restaurantPromoSlides/${slide.id}`);
      setErrorMsg('تعذر حذف السلايد حالياً.');
    } finally {
      setBusySlideId(null);
    }
  }

  async function handleToggleActive(slide: RestaurantPromoSlide) {
    setBusySlideId(slide.id);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      if (!isCloudSynced) {
        await ensureDefaultsSeeded(slide.id);
        await setDoc(doc(db, 'restaurantPromoSlides', slide.id), {
          badgeLabel: slide.badgeLabel.slice(0, 60),
          title: slide.title.slice(0, 140),
          subtitle: slide.subtitle.slice(0, 220),
          ctaLabel: slide.ctaLabel.slice(0, 60),
          imageUrl: slide.imageUrl.slice(0, 450000),
          actionType: slide.actionType,
          targetRestaurantId: (slide.targetRestaurantId || '').slice(0, 128),
          accentHex: slide.accentHex,
          sortOrder: slide.sortOrder,
          active: !slide.active,
          createdByUid: operatorUid,
          createdByName: safeOperatorName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(db, 'restaurantPromoSlides', slide.id), {
          active: !slide.active,
          updatedAt: serverTimestamp(),
        });
      }
      setSuccessMsg(
        !slide.active
          ? `تم إظهار سلايد «${slide.badgeLabel}» في قسم المطاعم.`
          : `تم إخفاء سلايد «${slide.badgeLabel}» مؤقتاً دون حذفه.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `restaurantPromoSlides/${slide.id}`);
      setErrorMsg('تعذر تحديث حالة السلايد.');
    } finally {
      setBusySlideId(null);
    }
  }

  async function handleMoveSlide(index: number, direction: 'up' | 'down') {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= displayedSlides.length) return;

    const currentSlide = displayedSlides[index];
    const swapSlide = displayedSlides[targetIdx];
    setBusySlideId(currentSlide.id);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      if (!isCloudSynced) {
        await ensureDefaultsSeeded();
      }
      const orderA = currentSlide.sortOrder ?? (index + 1) * 10;
      const orderB = swapSlide.sortOrder ?? (targetIdx + 1) * 10;
      const nextOrderA = orderA === orderB ? (targetIdx + 1) * 10 : orderB;
      const nextOrderB = orderA === orderB ? (index + 1) * 10 : orderA;

      const batch = writeBatch(db);
      batch.update(doc(db, 'restaurantPromoSlides', currentSlide.id), {
        sortOrder: nextOrderA,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'restaurantPromoSlides', swapSlide.id), {
        sortOrder: nextOrderB,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setSuccessMsg('تم تحديث ترتيب سلايدات قسم المطاعم بنجاح.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'restaurantPromoSlides');
      setErrorMsg('تعذر تغيير ترتيب السلايدات حالياً.');
    } finally {
      setBusySlideId(null);
    }
  }

  async function handleRestoreDefaults() {
    setRestoringDefaults(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const defaultIds = new Set(DEFAULT_RESTAURANT_PROMO_SLIDES.map((s) => s.id));
      const batch = writeBatch(db);
      for (const existing of firestoreSlides) {
        if (!defaultIds.has(existing.id)) {
          batch.delete(doc(db, 'restaurantPromoSlides', existing.id));
        }
      }
      for (const slide of DEFAULT_RESTAURANT_PROMO_SLIDES) {
        batch.set(doc(db, 'restaurantPromoSlides', slide.id), {
          badgeLabel: slide.badgeLabel.slice(0, 60),
          title: slide.title.slice(0, 140),
          subtitle: slide.subtitle.slice(0, 220),
          ctaLabel: slide.ctaLabel.slice(0, 60),
          imageUrl: slide.imageUrl.slice(0, 450000),
          actionType: slide.actionType,
          targetRestaurantId: '',
          accentHex: slide.accentHex,
          sortOrder: slide.sortOrder,
          active: true,
          createdByUid: operatorUid,
          createdByName: safeOperatorName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      setSuccessMsg('تم استعادة السلايدات الدعائية الافتراضية لقسم المطاعم بنجاح.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'restaurantPromoSlides');
      setErrorMsg('تعذر استعادة السلايدات الافتراضية.');
    } finally {
      setRestoringDefaults(false);
    }
  }

  const activeCount = displayedSlides.filter((s) => s.active).length;

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#C86D24] text-white flex items-center justify-center shrink-0">
              <UtensilsCrossed className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#13202C]">
                إدارة السلايدات الدعائية لقسم المطاعم والكافيهات
              </h2>
              <p className="text-xs text-slate-500">
                أضف عروض المطاعم الدعائية، ارفع صوراً جذابة، اربط السلايد بمطعم محدد أو قائمة العروض، وتحكم في الترتيب والإظهار
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 pt-1">
            <span>
              الإجمالي:{' '}
              <strong className="text-[#13202C] font-mono-nums">{displayedSlides.length}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              ظاهر حالياً:{' '}
              <strong className="text-emerald-700 font-mono-nums">{activeCount}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>تظهر أعلى قسم المطاعم والكافيهات تلقائياً</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRestoreDefaults}
            disabled={restoringDefaults}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${restoringDefaults ? 'animate-spin' : ''}`} />
            <span>استعادة الافتراضي</span>
          </button>

          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة سلايد دعائي للمطاعم</span>
          </button>
        </div>
      </div>

      {/* Feedback */}
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800 flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-600 hover:text-rose-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Add / Edit Slide Form */}
      {showForm && (
        <form
          onSubmit={handleSaveSlide}
          className="bg-white border-2 border-[#C86D24]/40 rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm"
        >
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <h3 className="font-display text-base font-extrabold text-[#13202C]">
              {editingSlideId ? 'تعديل سلايد دعائي لقسم المطاعم' : 'إضافة سلايد دعائي جديد للمطاعم'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Image Picker & Preview */}
            <div className="space-y-3">
              <label className="block text-xs font-bold text-[#13202C]">
                صورة السلايد الدعائي (يُفضّل مقاس عريض 16:9)
              </label>

              <div className="relative aspect-[16/9] w-full rounded-xl border border-slate-200 bg-[#13202C] overflow-hidden flex items-center justify-center">
                {imageUrl ? (
                  <>
                    <img
                      src={imageUrl}
                      alt="معاينة السلايد"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-l from-[#0F1924]/85 via-[#0F1924]/45 to-transparent flex flex-col justify-end p-4 text-white">
                      <span
                        style={{ backgroundColor: accentHex }}
                        className="w-fit px-2 py-0.5 rounded text-[10px] font-bold mb-1"
                      >
                        {badgeLabel || 'عرض خاص'}
                      </span>
                      <div className="font-display text-sm font-extrabold line-clamp-1">
                        {title || 'عنوان العرض الدعائي'}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-center text-slate-300 space-y-1.5 p-4">
                    <UtensilsCrossed className="w-8 h-8 mx-auto text-slate-400" />
                    <p className="text-xs font-semibold">ارفع صورة وجبة أو إعلان مطعم</p>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingImage}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingImage ? 'جاري ضغط الصورة...' : 'رفع صورة من الجهاز'}</span>
                </button>
                {imageSizeKb !== null && (
                  <span className="text-[11px] font-semibold text-emerald-700 font-mono-nums">
                    تم الضغط ({imageSizeKb} KB)
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Link2 className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    dir="ltr"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="أو الصق رابط صورة https://..."
                    className="w-full text-xs pr-8 pl-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleApplyUrl}
                  className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#13202C] cursor-pointer whitespace-nowrap"
                >
                  تطبيق الرابط
                </button>
              </div>
            </div>

            {/* Text & Routing Controls */}
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#13202C] mb-1">
                    الوسم المختصر (يظهر في شريط التنقل) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={badgeLabel}
                    onChange={(e) => setBadgeLabel(e.target.value)}
                    placeholder="مثال: خصم 25% · وجبة العيلة"
                    className="w-full text-xs px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#13202C] mb-1">
                    إجراء عند الضغط على السلايد
                  </label>
                  <select
                    value={actionType}
                    onChange={(e) =>
                      handleActionChange(e.target.value as RestaurantPromoSlideAction)
                    }
                    className="w-full text-xs px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                  >
                    {ACTION_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {RESTAURANT_PROMO_ACTION_META[opt].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {actionType === 'restaurant' && (
                <div>
                  <label className="block text-xs font-bold text-[#13202C] mb-1">
                    اختر المطعم أو الكافيه المرتبط *
                  </label>
                  <select
                    value={targetRestaurantId}
                    onChange={(e) => setTargetRestaurantId(e.target.value)}
                    className="w-full text-xs px-3 py-2 bg-amber-50/50 border border-amber-300 rounded-lg focus:outline-none focus:border-[#C86D24]"
                  >
                    <option value="">-- اختر مطعماً من القائمة --</option>
                    {activeRestaurants.map((r) => (
                      <option key={r.id} value={r.merchantId}>
                        {r.name} ({r.businessType === 'cafe' ? 'كافيه' : 'مطعم'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#13202C] mb-1">
                  العنوان الرئيسي للدعاية *
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: عرض المشويات العائلي بخصم 20% طوال الأسبوع"
                  className="w-full text-xs px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#13202C] mb-1">
                  وصف تعريفي مختصر
                </label>
                <input
                  type="text"
                  maxLength={220}
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="تفاصيل العرض أو مدة التوصيل ومميزات المطعم..."
                  className="w-full text-xs px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#13202C] mb-1">نص الزر</label>
                  <input
                    type="text"
                    maxLength={60}
                    value={ctaLabel}
                    onChange={(e) => setCtaLabel(e.target.value)}
                    placeholder="استعرض العرض الآن"
                    className="w-full text-xs px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#13202C] mb-1">لون التمييز</label>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {ACCENT_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        title={sw.label}
                        onClick={() => setAccentHex(sw.hex)}
                        style={{ backgroundColor: sw.hex }}
                        className={`w-7 h-7 rounded-lg cursor-pointer transition-transform ${
                          accentHex.toLowerCase() === sw.hex.toLowerCase()
                            ? 'ring-2 ring-offset-2 ring-[#13202C] scale-105'
                            : 'opacity-80 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#13202C] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="w-4 h-4 accent-[#C86D24] rounded"
                />
                <span>إظهار هذا السلايد فوراً في قسم المطاعم</span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60"
            >
              {saving ? 'جاري الحفظ...' : editingSlideId ? 'حفظ التعديلات' : 'نشر السلايد الآن'}
            </button>
          </div>
        </form>
      )}

      {/* Existing Slides Grid */}
      {!slidesLoaded ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
          جاري تحميل سلايدات قسم المطاعم...
        </div>
      ) : displayedSlides.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center space-y-3">
          <p className="text-sm font-bold text-[#13202C]">لا توجد سلايدات دعائية لقسم المطاعم حالياً</p>
          <button
            type="button"
            onClick={handleRestoreDefaults}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#13202C] text-white text-xs font-bold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>استعادة السلايدات الافتراضية</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {displayedSlides.map((slide, idx) => {
            const isBusy = busySlideId === slide.id;
            const linkedRest =
              slide.actionType === 'restaurant' && slide.targetRestaurantId
                ? restaurants.find(
                    (r) =>
                      r.merchantId === slide.targetRestaurantId || r.id === slide.targetRestaurantId
                  )
                : undefined;

            return (
              <div
                key={slide.id}
                className={`bg-white border rounded-2xl overflow-hidden shadow-2xs flex flex-col ${
                  slide.active ? 'border-slate-200' : 'border-dashed border-slate-300 opacity-75'
                }`}
              >
                <div className="relative aspect-[16/9] bg-[#13202C] overflow-hidden">
                  <img
                    src={slide.imageUrl}
                    alt={slide.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                    <span
                      style={{ backgroundColor: slide.accentHex || '#C86D24' }}
                      className="px-2 py-0.5 rounded-md text-white text-[10px] font-extrabold shadow-xs"
                    >
                      {slide.badgeLabel}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        slide.active
                          ? 'bg-emerald-600/90 text-white'
                          : 'bg-slate-800/90 text-slate-200'
                      }`}
                    >
                      {slide.active ? 'ظاهر' : 'مخفي'}
                    </span>
                  </div>
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-[#13202C]/85 text-white font-mono-nums text-[10px] font-bold">
                    #{idx + 1}
                  </span>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <h3 className="font-display text-sm font-extrabold text-[#13202C] line-clamp-2">
                      {slide.title}
                    </h3>
                    {slide.subtitle && (
                      <p className="text-[11px] text-slate-500 line-clamp-2">{slide.subtitle}</p>
                    )}
                    <div className="pt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                      <span className="px-2 py-0.5 rounded bg-slate-100">
                        {RESTAURANT_PROMO_ACTION_META[slide.actionType]?.label || slide.actionType}
                      </span>
                      {linkedRest && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-[#9A4E14] border border-amber-200">
                          <Store className="w-3 h-3" />
                          <span>{linkedRest.name}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={isBusy || idx === 0}
                        onClick={() => handleMoveSlide(idx, 'up')}
                        title="تقديم للأعلى"
                        className="p-1.5 rounded-lg border border-slate-200 bg-[#F8F9FA] hover:bg-slate-100 text-slate-700 disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isBusy || idx === displayedSlides.length - 1}
                        onClick={() => handleMoveSlide(idx, 'down')}
                        title="تأخير للأسفل"
                        className="p-1.5 rounded-lg border border-slate-200 bg-[#F8F9FA] hover:bg-slate-100 text-slate-700 disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleActive(slide)}
                        title={slide.active ? 'إخفاء مؤقتاً' : 'إظهار'}
                        className="p-1.5 rounded-lg border border-slate-200 bg-[#F8F9FA] hover:bg-slate-100 text-slate-700 cursor-pointer"
                      >
                        {slide.active ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5 text-emerald-700" />
                        )}
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openEditForm(slide)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#13202C] text-[11px] font-bold cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>تعديل</span>
                      </button>

                      {confirmDeleteId === slide.id ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDeleteSlide(slide)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                        >
                          <span>تأكيد الحذف</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(slide.id)}
                          title="حذف السلايد"
                          className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

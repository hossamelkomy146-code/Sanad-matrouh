import React, { useMemo, useRef, useState } from 'react';
import {
  collection,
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
  Image as ImageIcon,
  Layers,
  Link2,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { HERO_BANNERS, isLegacyDefaultOnlySlides } from '../data/catalogData';
import { HERO_SLIDE_ACTION_META, HeroSlide, HeroSlideAction } from '../types';
import { compressBannerImageToDataUrl } from '../utils/imageUpload';
import { FEATURE_FLAGS } from '../utils/featureFlags';

interface SupervisorHeroSlidesManagerProps {
  operatorUid: string;
  operatorName: string;
  firestoreSlides: HeroSlide[];
  slidesLoaded: boolean;
}

const ACCENT_SWATCHES: Array<{ hex: string; label: string }> = [
  { hex: '#0F766E', label: 'أخضر طبي' },
  { hex: '#13202C', label: 'كحلي سند' },
  { hex: '#C86D24', label: 'نحاسي سند' },
  { hex: '#047857', label: 'زمردي' },
  { hex: '#B45309', label: 'برونزي' },
  { hex: '#BE123C', label: 'قرمزي للعروض' },
];

const ACTION_OPTIONS: HeroSlideAction[] = [
  'matrouh_virginia',
  'matrouh_nasr',
  'halawany_sweets',
  'store',
  'sanad_home_care',
  'sanad_cleaning',
  'sanad_laundry',
  'sanad_apartments',
  'sanad_lost_found',
  'sanad_water',
  'sanad_car_sales',
  'sanad_moving',
  'sanad_occasions',
  'sanad_car',
  'sanad_beaches',
  'sanad_roadside',
  'sanad_craftsman',
  'sanad_delivery',
  'sanad_clinic',
  'salary_installment',
  ...(FEATURE_FLAGS.sanadCash ? (['sanad_cash'] as HeroSlideAction[]) : []),
  ...(FEATURE_FLAGS.sanadGameya ? (['gameya'] as HeroSlideAction[]) : []),
  'none',
];

function buildDefaultHeroSlides(): HeroSlide[] {
  return HERO_BANNERS.map((banner, idx) => ({
    id: banner.id,
    shortLabel: banner.shortLabel,
    title: banner.title,
    kicker: banner.kicker,
    ctaLabel: banner.ctaLabel,
    imageUrl: banner.imageUrl,
    serviceAction: banner.serviceAction,
    accentHex: banner.accentHex,
    sortOrder: (idx + 1) * 10,
    active: true,
  }));
}

function generateSlideDocId(): string {
  const randomPart = Math.random().toString(36).slice(2, 8);
  return `slide_${Date.now()}_${randomPart}`;
}

export function SupervisorHeroSlidesManager({
  operatorUid,
  operatorName,
  firestoreSlides,
  slidesLoaded,
}: SupervisorHeroSlidesManagerProps) {
  const safeOperatorName = useMemo(() => {
    const trimmed = operatorName.trim();
    return trimmed.length >= 2 ? trimmed.slice(0, 120) : 'مشرف سند';
  }, [operatorName]);

  const hasOnlyLegacyDefaults = useMemo(
    () => isLegacyDefaultOnlySlides(firestoreSlides),
    [firestoreSlides]
  );
  const isCloudSynced = firestoreSlides.length > 0 && !hasOnlyLegacyDefaults;

  const displayedSlides = useMemo<HeroSlide[]>(() => {
    const source = isCloudSynced ? firestoreSlides : buildDefaultHeroSlides();
    return [...source].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  }, [firestoreSlides, isCloudSynced]);

  // Add / Edit form state
  const [showForm, setShowForm] = useState(false);
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [shortLabel, setShortLabel] = useState('');
  const [title, setTitle] = useState('');
  const [kicker, setKicker] = useState('');
  const [serviceAction, setServiceAction] = useState<HeroSlideAction>('store');
  const [ctaLabel, setCtaLabel] = useState(HERO_SLIDE_ACTION_META.store.defaultCta);
  const [accentHex, setAccentHex] = useState(HERO_SLIDE_ACTION_META.store.defaultAccent);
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
    setShortLabel('');
    setTitle('');
    setKicker('');
    setServiceAction('store');
    setCtaLabel(HERO_SLIDE_ACTION_META.store.defaultCta);
    setAccentHex(HERO_SLIDE_ACTION_META.store.defaultAccent);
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

  function openEditForm(slide: HeroSlide) {
    setEditingSlideId(slide.id);
    setShortLabel(slide.shortLabel);
    setTitle(slide.title);
    setKicker(slide.kicker);
    setServiceAction(slide.serviceAction);
    setCtaLabel(slide.ctaLabel);
    setAccentHex(/^#[0-9a-fA-F]{6}$/.test(slide.accentHex) ? slide.accentHex : '#13202C');
    setImageUrl(slide.imageUrl);
    setUrlInput(slide.imageUrl.startsWith('data:image/') ? '' : slide.imageUrl);
    setActive(slide.active);
    setImageSizeKb(null);
    setErrorMsg(null);
    setSuccessMsg(null);
    setShowForm(true);
  }

  function handleActionChange(nextAction: HeroSlideAction) {
    const prevMeta = HERO_SLIDE_ACTION_META[serviceAction];
    const nextMeta = HERO_SLIDE_ACTION_META[nextAction];
    setServiceAction(nextAction);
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

  /**
   * Ensures default slides are persisted in Firestore before the very first mutation
   * (excluding any `skipId` being deleted or overridden) so the operator never loses
   * the existing branded slides on their first edit/add/delete action.
   */
  async function ensureDefaultsSeeded(skipId?: string): Promise<void> {
    if (isCloudSynced) return;
    const defaults = buildDefaultHeroSlides().filter((s) => s.id !== skipId);
    const defaultIds = new Set(defaults.map((s) => s.id));

    const batch = writeBatch(db);
    if (hasOnlyLegacyDefaults) {
      for (const oldSlide of firestoreSlides) {
        if (!defaultIds.has(oldSlide.id)) {
          batch.delete(doc(db, 'heroSlides', oldSlide.id));
        }
      }
    }
    for (const slide of defaults) {
      const ref = doc(db, 'heroSlides', slide.id);
      batch.set(ref, {
        shortLabel: slide.shortLabel.slice(0, 80),
        title: slide.title.slice(0, 140),
        kicker: slide.kicker.slice(0, 180),
        ctaLabel: slide.ctaLabel.slice(0, 60),
        imageUrl: slide.imageUrl.slice(0, 450000),
        serviceAction: slide.serviceAction,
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

    const cleanShortLabel = shortLabel.trim().slice(0, 80);
    const cleanTitle = title.trim().slice(0, 140);
    const cleanKicker = kicker.trim().slice(0, 180);
    const cleanCta = ctaLabel.trim().slice(0, 60);
    const cleanImage = imageUrl.trim();
    const cleanAccent = /^#[0-9a-fA-F]{6}$/.test(accentHex) ? accentHex : '#13202C';

    if (cleanShortLabel.length < 2) {
      setErrorMsg('يرجى إدخال اسم مختصر للسلايد (حرفين على الأقل).');
      return;
    }
    if (cleanTitle.length < 2) {
      setErrorMsg('يرجى إدخال عنوان واضح للسلايد (حرفين على الأقل).');
      return;
    }
    if (cleanCta.length < 2) {
      setErrorMsg('يرجى إدخال نص الزر (حرفين على الأقل).');
      return;
    }
    if (cleanImage.length < 5 || cleanImage.length > 450000) {
      setErrorMsg('يرجى رفع صورة السلايد أو إدخال رابط صورة صالح.');
      return;
    }

    setSaving(true);
    try {
      if (editingSlideId) {
        if (!isCloudSynced) {
          await ensureDefaultsSeeded(editingSlideId);
          const existingDefault = buildDefaultHeroSlides().find((s) => s.id === editingSlideId);
          const ref = doc(db, 'heroSlides', editingSlideId);
          await setDoc(ref, {
            shortLabel: cleanShortLabel,
            title: cleanTitle,
            kicker: cleanKicker,
            ctaLabel: cleanCta,
            imageUrl: cleanImage,
            serviceAction,
            accentHex: cleanAccent,
            sortOrder: existingDefault?.sortOrder ?? 10,
            active,
            createdByUid: operatorUid,
            createdByName: safeOperatorName,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const ref = doc(db, 'heroSlides', editingSlideId);
          await updateDoc(ref, {
            shortLabel: cleanShortLabel,
            title: cleanTitle,
            kicker: cleanKicker,
            ctaLabel: cleanCta,
            imageUrl: cleanImage,
            serviceAction,
            accentHex: cleanAccent,
            active,
            updatedAt: serverTimestamp(),
          });
        }
        setSuccessMsg('تم حفظ تعديلات السلايد وتحديثه مباشرة على الواجهة الخارجية.');
      } else {
        await ensureDefaultsSeeded();
        const maxOrder = displayedSlides.reduce((acc, s) => Math.max(acc, s.sortOrder ?? 0), 0);
        const newId = generateSlideDocId();
        const ref = doc(db, 'heroSlides', newId);
        await setDoc(ref, {
          shortLabel: cleanShortLabel,
          title: cleanTitle,
          kicker: cleanKicker,
          ctaLabel: cleanCta,
          imageUrl: cleanImage,
          serviceAction,
          accentHex: cleanAccent,
          sortOrder: Math.min(9990, maxOrder + 10),
          active,
          createdByUid: operatorUid,
          createdByName: safeOperatorName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setSuccessMsg('تم إضافة السلايد الجديد بنجاح وسيظهر فوراً للمستخدمين.');
      }

      setShowForm(false);
      resetForm();
    } catch (err) {
      handleFirestoreError(
        err,
        editingSlideId ? OperationType.UPDATE : OperationType.CREATE,
        editingSlideId ? `heroSlides/${editingSlideId}` : 'heroSlides'
      );
      setErrorMsg('تعذر حفظ السلايد حالياً. يرجى المحاولة مرة أخرى.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSlide(slide: HeroSlide) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusySlideId(slide.id);
    try {
      if (!isCloudSynced) {
        // Seed all OTHER default slides so this one is removed from live view
        await ensureDefaultsSeeded(slide.id);
      } else {
        await deleteDoc(doc(db, 'heroSlides', slide.id));
      }
      setConfirmDeleteId(null);
      setSuccessMsg(`تم إزالة سلايد «${slide.shortLabel}» من الواجهة الخارجية.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `heroSlides/${slide.id}`);
      setErrorMsg('تعذر إزالة السلايد. يرجى المحاولة مرة أخرى.');
    } finally {
      setBusySlideId(null);
    }
  }

  async function handleToggleActive(slide: HeroSlide) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusySlideId(slide.id);
    try {
      if (!isCloudSynced) {
        await ensureDefaultsSeeded(slide.id);
        await setDoc(doc(db, 'heroSlides', slide.id), {
          shortLabel: slide.shortLabel.slice(0, 80),
          title: slide.title.slice(0, 140),
          kicker: slide.kicker.slice(0, 180),
          ctaLabel: slide.ctaLabel.slice(0, 60),
          imageUrl: slide.imageUrl.slice(0, 450000),
          serviceAction: slide.serviceAction,
          accentHex: slide.accentHex,
          sortOrder: slide.sortOrder,
          active: !slide.active,
          createdByUid: operatorUid,
          createdByName: safeOperatorName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(db, 'heroSlides', slide.id), {
          active: !slide.active,
          updatedAt: serverTimestamp(),
        });
      }
      setSuccessMsg(
        !slide.active
          ? `تم إظهار سلايد «${slide.shortLabel}» على الصفحة الرئيسية.`
          : `تم إخفاء سلايد «${slide.shortLabel}» مؤقتاً دون حذفه.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `heroSlides/${slide.id}`);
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
      batch.update(doc(db, 'heroSlides', currentSlide.id), {
        sortOrder: nextOrderA,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'heroSlides', swapSlide.id), {
        sortOrder: nextOrderB,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setSuccessMsg('تم تحديث ترتيب عرض السلايدات بنجاح.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'heroSlides');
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
      const defaults = buildDefaultHeroSlides();
      const defaultIds = new Set(defaults.map((s) => s.id));
      const batch = writeBatch(db);
      for (const existing of firestoreSlides) {
        if (!defaultIds.has(existing.id)) {
          batch.delete(doc(db, 'heroSlides', existing.id));
        }
      }
      for (const slide of defaults) {
        batch.set(doc(db, 'heroSlides', slide.id), {
          shortLabel: slide.shortLabel.slice(0, 80),
          title: slide.title.slice(0, 140),
          kicker: slide.kicker.slice(0, 180),
          ctaLabel: slide.ctaLabel.slice(0, 60),
          imageUrl: slide.imageUrl.slice(0, 450000),
          serviceAction: slide.serviceAction,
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
      setSuccessMsg('تم استعادة السلايدات الافتراضية الجديدة لخدمات سند بنجاح.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'heroSlides');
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
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-[#13202C] text-white flex items-center justify-center shrink-0">
              <ImageIcon className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#13202C]">
                إدارة السلايدات الخارجية (الصفحة الرئيسية)
              </h2>
              <p className="text-xs text-slate-500">
                إضافة سلايد جديد، رفع صورة إعلانية، تعديل الترتيب، أو إزالة أي سلايد مباشرة للزوار والعملاء
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 pt-1">
            <span>
              الإجمالي: <strong className="text-[#13202C] font-mono-nums">{displayedSlides.length}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              ظاهر حالياً: <strong className="text-emerald-700 font-mono-nums">{activeCount}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>صلاحية المشرفين والمالك</span>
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
            <span>استعادة السلايدات الافتراضية</span>
          </button>

          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة سلايد جديد</span>
          </button>
        </div>
      </div>

      {/* Feedback Messages */}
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
            className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Add / Edit Slide Form */}
      {showForm && (
        <form
          onSubmit={handleSaveSlide}
          className="bg-white border border-amber-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <h3 className="font-display text-base font-extrabold text-[#13202C]">
              {editingSlideId ? 'تعديل السلايد الخارجي' : 'إضافة سلايد خارجي جديد'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Image Upload + Preview Column */}
            <div className="lg:col-span-5 space-y-3">
              <label className="block text-xs font-bold text-[#13202C]">
                صورة السلايد (يُفضّل مقاس عريض 16:9) *
              </label>

              <div className="relative aspect-[16/9] w-full rounded-xl border border-dashed border-slate-300 bg-[#F7F4EE] overflow-hidden flex items-center justify-center">
                {imageUrl ? (
                  <>
                    <img
                      src={imageUrl}
                      alt="معاينة السلايد"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setImageUrl('');
                        setUrlInput('');
                        setImageSizeKb(null);
                      }}
                      title="إزالة الصورة"
                      className="absolute top-2 left-2 w-8 h-8 rounded-lg bg-slate-900/80 hover:bg-slate-900 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <div className="text-center p-4 space-y-2">
                    <ImageIcon className="w-8 h-8 text-slate-400 mx-auto" />
                    <p className="text-xs text-slate-500">
                      ارفع صورة البوستر من جهازك أو الصق رابط الصورة بالأسفل
                    </p>
                  </div>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
              />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingImage}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#13202C] hover:bg-[#1D3244] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingImage ? 'جاري تجهيز الصورة...' : 'رفع صورة من الجهاز'}</span>
                </button>
                {imageSizeKb !== null && (
                  <span className="text-[11px] font-mono-nums text-emerald-700 font-semibold">
                    تم الضغط ({imageSizeKb} KB)
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Link2 className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="أو الصق رابط صورة مباشر (https://...)"
                    className="w-full pr-9 pl-3 py-2 text-xs rounded-xl border border-slate-200 focus:border-[#C86D24] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleApplyUrl}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-[#13202C] cursor-pointer whitespace-nowrap"
                >
                  تطبيق الرابط
                </button>
              </div>
            </div>

            {/* Slide Details Form Column */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-[#13202C] mb-1">
                  الاسم المختصر للسلايد *
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={shortLabel}
                  onChange={(e) => setShortLabel(e.target.value)}
                  placeholder="مثال: عروض الشهر / سند عيادة"
                  className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 focus:border-[#C86D24] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#13202C] mb-1">
                  وجهة الضغط على السلايد
                </label>
                <select
                  value={serviceAction}
                  onChange={(e) => handleActionChange(e.target.value as HeroSlideAction)}
                  className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:border-[#C86D24] focus:outline-none"
                >
                  {ACTION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {HERO_SLIDE_ACTION_META[opt].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#13202C] mb-1">
                  العنوان الرئيسي أسفل السلايد *
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: خصم خاص لموظفي الشركات على جميع الطلبات"
                  className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 focus:border-[#C86D24] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#13202C] mb-1">
                  السطر التعريفي المختصر (اختياري)
                </label>
                <input
                  type="text"
                  maxLength={180}
                  value={kicker}
                  onChange={(e) => setKicker(e.target.value)}
                  placeholder="مثال: توصيل سريع لباب البيت · سداد مرن طبقاً للشريعة"
                  className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 focus:border-[#C86D24] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#13202C] mb-1">
                  نص زر الإجراء *
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={ctaLabel}
                  onChange={(e) => setCtaLabel(e.target.value)}
                  placeholder="مثال: تصفّح العرض الآن"
                  className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 focus:border-[#C86D24] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#13202C] mb-1.5">
                  لون الزر المميز
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {ACCENT_SWATCHES.map((swatch) => {
                    const selected = accentHex.toLowerCase() === swatch.hex.toLowerCase();
                    return (
                      <button
                        key={swatch.hex}
                        type="button"
                        title={swatch.label}
                        onClick={() => setAccentHex(swatch.hex)}
                        style={{ backgroundColor: swatch.hex }}
                        className={`w-7 h-7 rounded-lg transition-transform cursor-pointer ${
                          selected ? 'ring-2 ring-offset-2 ring-[#13202C] scale-105' : 'opacity-80 hover:opacity-100'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="sm:col-span-2 flex items-center justify-between pt-2 border-t border-slate-100">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#13202C] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                    className="w-4 h-4 accent-[#C86D24] rounded cursor-pointer"
                  />
                  <span>إظهار السلايد مباشرة للعملاء والزوار</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowForm(false);
                      resetForm();
                    }}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={saving || uploadingImage}
                    className="px-5 py-2 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {saving
                      ? 'جاري الحفظ...'
                      : editingSlideId
                        ? 'حفظ التعديلات'
                        : 'نشر السلايد الآن'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Slides List */}
      {!slidesLoaded ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
          جاري تحميل السلايدات الخارجية...
        </div>
      ) : displayedSlides.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <Layers className="w-8 h-8 text-slate-300 mx-auto" />
          <div className="text-sm font-bold text-[#13202C]">لا توجد سلايدات خارجية حالياً</div>
          <p className="text-xs text-slate-500">
            يمكنك إضافة سلايد جديد الآن أو استعادة السلايدات الافتراضية لخدمات سند.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {displayedSlides.map((slide, idx) => {
            const isBusy = busySlideId === slide.id;
            const isConfirmingDelete = confirmDeleteId === slide.id;
            const actionMeta =
              HERO_SLIDE_ACTION_META[slide.serviceAction] ?? HERO_SLIDE_ACTION_META.store;

            return (
              <div
                key={slide.id}
                className={`bg-white border rounded-2xl overflow-hidden transition-opacity ${
                  slide.active ? 'border-slate-200' : 'border-slate-200 opacity-70'
                }`}
              >
                {/* 16:9 Preview */}
                <div className="relative aspect-[16/9] w-full bg-[#F7F4EE] border-b border-slate-100 overflow-hidden">
                  <img
                    src={slide.imageUrl}
                    alt={slide.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                  <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-white/95 border border-slate-200 text-[11px] font-mono-nums font-extrabold text-[#13202C] shadow-2xs">
                    #{String(idx + 1).padStart(2, '0')}
                  </div>
                  {!slide.active && (
                    <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-slate-900/85 text-white text-[11px] font-bold">
                      مخفي عن الزوار
                    </div>
                  )}
                </div>

                {/* Metadata & Actions */}
                <div className="p-4 space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-xs font-extrabold truncate"
                        style={{ color: slide.accentHex }}
                      >
                        {slide.shortLabel}
                      </span>
                      <span className="text-[11px] text-slate-500 truncate">
                        {actionMeta.label}
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-extrabold text-[#13202C] line-clamp-1">
                      {slide.title}
                    </h3>
                    {slide.kicker && (
                      <p className="text-xs text-slate-500 line-clamp-1">{slide.kicker}</p>
                    )}
                  </div>

                  {/* Action Controls */}
                  <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0 || isBusy}
                        onClick={() => handleMoveSlide(idx, 'up')}
                        title="تحريك للأمام"
                        aria-label="تحريك السلايد للأمام"
                        className="w-8 h-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center justify-center cursor-pointer disabled:opacity-40"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === displayedSlides.length - 1 || isBusy}
                        onClick={() => handleMoveSlide(idx, 'down')}
                        title="تحريك للخلف"
                        aria-label="تحريك السلايد للخلف"
                        className="w-8 h-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center justify-center cursor-pointer disabled:opacity-40"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleActive(slide)}
                        className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-50"
                      >
                        {slide.active ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>إخفاء</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5 text-emerald-700" />
                            <span>إظهار</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openEditForm(slide)}
                        className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#13202C] cursor-pointer disabled:opacity-50"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>تعديل</span>
                      </button>
                    </div>

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDeleteSlide(slide)}
                          className="px-3 h-8 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                        >
                          {isBusy ? 'جاري الحذف...' : 'تأكيد الإزالة'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 h-8 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                        >
                          تراجع
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(slide.id)}
                        className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>إزالة</span>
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
  );
}

import React, { useMemo, useState } from 'react';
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
  Check,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  Scale,
  Trash2,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  DEFAULT_CATEGORY_IDS,
  getCategoryName,
  Product,
  STORE_CATEGORIES,
  StoreCategory,
  WEIGHT_BASED_CATEGORIES,
} from '../../types';
import { ProductImagePicker } from '../ProductImagePicker';

export interface SupervisorCategoriesTabProps {
  categories: StoreCategory[];
  syncedCategoryIds: Set<string>;
  products: Product[];
}

export function SupervisorCategoriesTab({
  categories,
  syncedCategoryIds,
  products,
}: SupervisorCategoriesTabProps) {
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [catNameAr, setCatNameAr] = useState('');
  const [catShortDesc, setCatShortDesc] = useState('');
  const [catImageUrl, setCatImageUrl] = useState('');
  const [catSortOrder, setCatSortOrder] = useState('');
  const [catIsWeightBased, setCatIsWeightBased] = useState(false);
  const [catActive, setCatActive] = useState(true);
  const [savingCategory, setSavingCategory] = useState(false);
  const [catFeedback, setCatFeedback] = useState<string | null>(null);
  const [catError, setCatError] = useState<string | null>(null);
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null);
  const [reorderingCatId, setReorderingCatId] = useState<string | null>(null);

  const categoryProductCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of products) {
      counts[p.category] = (counts[p.category] || 0) + 1;
    }
    return counts;
  }, [products]);

  async function seedMissingDefaultCategories(excludeId?: string) {
    const missing = STORE_CATEGORIES.map((cat, idx) => ({ cat, idx })).filter(
      ({ cat }) => !syncedCategoryIds.has(cat.id) && cat.id !== excludeId
    );
    if (missing.length === 0) return;

    const batch = writeBatch(db);
    for (const { cat, idx } of missing) {
      batch.set(doc(db, 'categories', cat.id), {
        nameAr: cat.nameAr,
        shortDesc: cat.shortDesc,
        imageUrl: cat.imageUrl,
        sortOrder: idx + 1,
        isWeightBased: WEIGHT_BASED_CATEGORIES.includes(cat.id),
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  }

  function resetCategoryForm() {
    setEditingCategoryId(null);
    setCatNameAr('');
    setCatShortDesc('');
    setCatImageUrl('');
    setCatSortOrder('');
    setCatIsWeightBased(false);
    setCatActive(true);
    setCatError(null);
  }

  function startEditCategory(cat: StoreCategory, index: number) {
    setEditingCategoryId(cat.id);
    setCatNameAr(cat.nameAr);
    setCatShortDesc(cat.shortDesc);
    setCatImageUrl(cat.imageUrl);
    setCatSortOrder(String(cat.sortOrder ?? index + 1));
    setCatIsWeightBased(
      typeof cat.isWeightBased === 'boolean'
        ? cat.isWeightBased
        : WEIGHT_BASED_CATEGORIES.includes(cat.id)
    );
    setCatActive(cat.active !== false);
    setCatError(null);
    setCatFeedback(null);
    setConfirmDeleteCatId(null);
  }

  async function handleSaveCategory(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = catNameAr.trim();
    const cleanDesc = catShortDesc.trim();
    const cleanImg = (
      catImageUrl.trim().length >= 5
        ? catImageUrl.trim()
        : '/src/assets/images/banner_groceries_1795051454377.jpg'
    ).slice(0, 100000);

    if (cleanName.length < 2 || cleanName.length > 80) {
      setCatError('يرجى إدخال اسم القسم باللغة العربية (من حرفين إلى 80 حرفاً).');
      return;
    }
    if (cleanDesc.length < 2 || cleanDesc.length > 200) {
      setCatError('يرجى إدخال وصف مختصر للقسم (من حرفين إلى 200 حرف).');
      return;
    }

    const parsedOrder = catSortOrder.trim()
      ? Math.max(0, Math.min(10000, Math.floor(Number(catSortOrder))))
      : categories.length + 1;
    const resolvedOrder = Number.isFinite(parsedOrder) ? parsedOrder : categories.length + 1;

    setSavingCategory(true);
    setCatError(null);
    setCatFeedback(null);

    const targetId = editingCategoryId || `cat_${Date.now()}`;
    const path = `categories/${targetId}`;

    try {
      await seedMissingDefaultCategories(targetId);

      if (editingCategoryId && syncedCategoryIds.has(editingCategoryId)) {
        await updateDoc(doc(db, 'categories', editingCategoryId), {
          nameAr: cleanName,
          shortDesc: cleanDesc,
          imageUrl: cleanImg,
          sortOrder: resolvedOrder,
          isWeightBased: catIsWeightBased,
          active: catActive,
          updatedAt: serverTimestamp(),
        });
        setCatFeedback(`تم حفظ تعديلات قسم «${cleanName}» وتحديثه مباشرة في المتجر.`);
      } else {
        await setDoc(doc(db, 'categories', targetId), {
          nameAr: cleanName,
          shortDesc: cleanDesc,
          imageUrl: cleanImg,
          sortOrder: resolvedOrder,
          isWeightBased: catIsWeightBased,
          active: catActive,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setCatFeedback(
          editingCategoryId
            ? `تم تحديث وحفظ قسم «${cleanName}» بنجاح في قاعدة البيانات.`
            : `تمت إضافة قسم «${cleanName}» الجديد بنجاح ويظهر الآن فوراً في المتجر!`
        );
      }
      resetCategoryForm();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
      setCatError('تعذر حفظ القسم، يرجى المحاولة مرة أخرى.');
    } finally {
      setSavingCategory(false);
    }
  }

  async function handleToggleCategoryActive(cat: StoreCategory, index: number) {
    const nextActive = cat.active === false;
    setCatError(null);
    setCatFeedback(null);
    try {
      await seedMissingDefaultCategories(cat.id);
      if (syncedCategoryIds.has(cat.id)) {
        await updateDoc(doc(db, 'categories', cat.id), {
          active: nextActive,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'categories', cat.id), {
          nameAr: cat.nameAr,
          shortDesc: cat.shortDesc,
          imageUrl: cat.imageUrl,
          sortOrder: cat.sortOrder ?? index + 1,
          isWeightBased:
            typeof cat.isWeightBased === 'boolean'
              ? cat.isWeightBased
              : WEIGHT_BASED_CATEGORIES.includes(cat.id),
          active: nextActive,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setCatFeedback(
        nextActive
          ? `تم إظهار قسم «${cat.nameAr}» للعملاء في المتجر.`
          : `تم إخفاء قسم «${cat.nameAr}» مؤقتاً من واجهة العملاء.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `categories/${cat.id}`);
    }
  }

  async function handleMoveCategory(index: number, direction: -1 | 1) {
    const swapIdx = index + direction;
    if (swapIdx < 0 || swapIdx >= categories.length) return;

    const currentCat = categories[index];
    setReorderingCatId(currentCat.id);
    setCatError(null);
    setCatFeedback(null);

    try {
      const reordered = [...categories];
      const [moved] = reordered.splice(index, 1);
      reordered.splice(swapIdx, 0, moved);

      const batch = writeBatch(db);
      reordered.forEach((cat, idx) => {
        const nextOrder = idx + 1;
        const ref = doc(db, 'categories', cat.id);
        if (syncedCategoryIds.has(cat.id)) {
          batch.update(ref, {
            sortOrder: nextOrder,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(ref, {
            nameAr: cat.nameAr,
            shortDesc: cat.shortDesc,
            imageUrl: cat.imageUrl,
            sortOrder: nextOrder,
            isWeightBased:
              typeof cat.isWeightBased === 'boolean'
                ? cat.isWeightBased
                : WEIGHT_BASED_CATEGORIES.includes(cat.id),
            active: cat.active !== false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      });
      await batch.commit();
      setCatFeedback(`تم تحديث ترتيب قسم «${currentCat.nameAr}» في المتجر.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'categories');
    } finally {
      setReorderingCatId(null);
    }
  }

  async function handleDeleteCustomCategory(cat: StoreCategory) {
    if (DEFAULT_CATEGORY_IDS.has(cat.id)) return;
    setCatError(null);
    setCatFeedback(null);
    try {
      await deleteDoc(doc(db, 'categories', cat.id));
      if (editingCategoryId === cat.id) {
        resetCategoryForm();
      }
      setConfirmDeleteCatId(null);
      setCatFeedback(`تم حذف القسم المخصص «${cat.nameAr}» بنجاح.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `categories/${cat.id}`);
    }
  }

  return (
    <div className="space-y-6">
      {/* Add / Edit Category Form */}
      <form
        onSubmit={handleSaveCategory}
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#13202C]">
              {editingCategoryId
                ? `تعديل القسم: ${catNameAr || getCategoryName(editingCategoryId)}`
                : 'إضافة قسم أو فئة منتجات جديدة'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              تظهر التعديلات والأقسام الجديدة فوراً في القائمة العلوية وشريط الأقسام السريع ولوحات التجار والعروض
            </p>
          </div>
          {editingCategoryId && (
            <button
              type="button"
              onClick={resetCategoryForm}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>إلغاء التعديل</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              اسم القسم / الفئة *
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={catNameAr}
              onChange={(e) => setCatNameAr(e.target.value)}
              placeholder="مثال: الأجهزة المنزلية أو الحلويات والمخبوزات"
              className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              وصف مختصر للقسم *
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={200}
              value={catShortDesc}
              onChange={(e) => setCatShortDesc(e.target.value)}
              placeholder="مثال: خلاطات، غلايات، وأجهزة مطبخ مضمونة"
              className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              ترتيب الظهور في المتجر
            </label>
            <input
              type="number"
              min={0}
              max={10000}
              value={catSortOrder}
              onChange={(e) => setCatSortOrder(e.target.value)}
              placeholder={String(categories.length + 1)}
              className="w-full font-mono-nums text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <ProductImagePicker
              value={catImageUrl}
              onChange={setCatImageUrl}
              label="صورة غلاف القسم (رفع من الجهاز أو رابط صورة)"
              defaultAiStudio={false}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700">
              <input
                type="checkbox"
                checked={catIsWeightBased}
                onChange={(e) => setCatIsWeightBased(e.target.checked)}
                className="accent-[#C86D24] w-4 h-4"
              />
              <span className="inline-flex items-center gap-1 font-medium">
                <Scale className="w-3.5 h-3.5 text-[#C86D24]" />
                قسم يُباع بالوزن (ربع كيلو / نصف كيلو / كيلو)
              </span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700">
              <input
                type="checkbox"
                checked={catActive}
                onChange={(e) => setCatActive(e.target.checked)}
                className="accent-[#C86D24] w-4 h-4"
              />
              <span className="font-medium">ظاهر للعملاء في المتجر</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={savingCategory}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#C86D24] text-white text-xs font-bold rounded-lg hover:bg-[#AE5D1D] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {editingCategoryId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>
              {savingCategory
                ? 'جاري الحفظ...'
                : editingCategoryId
                  ? 'حفظ تعديلات القسم'
                  : 'إضافة القسم للمتجر'}
            </span>
          </button>
        </div>

        {catError && (
          <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">
            {catError}
          </div>
        )}

        {catFeedback && (
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{catFeedback}</span>
          </div>
        )}
      </form>

      {/* Existing Categories List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-[#13202C]">
              أقسام وفئات المتجر الحالية ({categories.length})
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              يمكنك تعديل اسم أو صورة أي قسم، تغيير ترتيب ظهوره، إخفاؤه مؤقتاً، أو حذف الأقسام المضافة حديثاً
            </p>
          </div>
          <div className="text-xs text-slate-600">
            النشط حالياً:{' '}
            <strong className="font-mono-nums text-[#C86D24]">
              {categories.filter((c) => c.active !== false).length}
            </strong>{' '}
            / <span className="font-mono-nums">{categories.length}</span>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {categories.map((cat, idx) => {
            const isBuiltIn = DEFAULT_CATEGORY_IDS.has(cat.id);
            const isActive = cat.active !== false;
            const isWeight =
              typeof cat.isWeightBased === 'boolean'
                ? cat.isWeightBased
                : WEIGHT_BASED_CATEGORIES.includes(cat.id);
            const prodCount = categoryProductCounts[cat.id] || 0;
            const isConfirmingDelete = confirmDeleteCatId === cat.id;

            return (
              <div
                key={cat.id}
                className={`p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
                  isActive ? 'bg-white' : 'bg-slate-50/90 opacity-80'
                }`}
              >
                <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                  <div className="w-14 h-14 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                    <img
                      src={cat.imageUrl}
                      alt={cat.nameAr}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-nums text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                        #{cat.sortOrder ?? idx + 1}
                      </span>
                      <h4 className="font-display text-sm font-bold text-[#13202C] leading-snug break-words">
                        {cat.nameAr}
                      </h4>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                          isActive
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {isActive ? 'ظاهر للعملاء' : 'مخفي'}
                      </span>
                      {isWeight && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                          <Scale className="w-3 h-3" />
                          بالوزن
                        </span>
                      )}
                      <span className="text-[11px] text-slate-500">
                        {isBuiltIn ? 'قسم أساسي' : 'قسم مخصص'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">{cat.shortDesc}</p>
                    <div className="text-[11px] text-slate-500 font-mono-nums">
                      عدد المنتجات المرتبطة: <strong className="text-[#13202C]">{prodCount}</strong>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {/* Reorder Up / Down */}
                  <button
                    type="button"
                    disabled={idx === 0 || reorderingCatId !== null}
                    onClick={() => handleMoveCategory(idx, -1)}
                    title="تحريك لأعلى"
                    aria-label={`تحريك قسم ${cat.nameAr} لأعلى`}
                    className="p-2 text-slate-600 hover:text-[#13202C] bg-[#F8F9FA] border border-slate-200 rounded-lg disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === categories.length - 1 || reorderingCatId !== null}
                    onClick={() => handleMoveCategory(idx, 1)}
                    title="تحريك لأسفل"
                    aria-label={`تحريك قسم ${cat.nameAr} لأسفل`}
                    className="p-2 text-slate-600 hover:text-[#13202C] bg-[#F8F9FA] border border-slate-200 rounded-lg disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>

                  {/* Edit */}
                  <button
                    type="button"
                    onClick={() => {
                      startEditCategory(cat, idx);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#13202C] bg-[#F8F9FA] border border-slate-200 hover:border-[#C86D24] hover:text-[#C86D24] rounded-lg transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>تعديل</span>
                  </button>

                  {/* Show / Hide */}
                  <button
                    type="button"
                    onClick={() => handleToggleCategoryActive(cat, idx)}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        : 'bg-[#13202C] text-white border-[#13202C]'
                    }`}
                  >
                    {isActive ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>إخفاء</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>إظهار</span>
                      </>
                    )}
                  </button>

                  {/* Delete (Custom Categories Only, with Inline Confirmation) */}
                  {!isBuiltIn &&
                    (isConfirmingDelete ? (
                      <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1">
                        <span className="text-[11px] font-semibold text-rose-800">
                          {prodCount > 0
                            ? `يوجد ${prodCount} منتج بهذا القسم — تأكيد الحذف؟`
                            : 'تأكيد الحذف؟'}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomCategory(cat)}
                          className="px-2 py-1 text-[11px] font-bold bg-rose-600 text-white rounded hover:bg-rose-700 cursor-pointer"
                        >
                          حذف
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCatId(null)}
                          className="px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-[#13202C] cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCatId(cat.id)}
                        title="حذف القسم المخصص"
                        aria-label={`حذف قسم ${cat.nameAr}`}
                        className="p-2 text-rose-600 hover:bg-rose-50 bg-[#F8F9FA] border border-slate-200 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

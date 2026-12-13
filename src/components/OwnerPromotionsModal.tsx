import React, { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  CheckCircle2,
  Edit3,
  Megaphone,
  PauseCircle,
  PlayCircle,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { DEFAULT_PROMOTIONS } from '../data/catalogData';
import {
  CategoryId,
  getCategoryName,
  Product,
  PromotionNotification,
  StoreCategory,
} from '../types';

interface OwnerPromotionsModalProps {
  open: boolean;
  onClose: () => void;
  ownerUid: string;
  products: Product[];
  categories: StoreCategory[];
}

export function OwnerPromotionsModal({
  open,
  onClose,
  ownerUid,
  products,
  categories,
}: OwnerPromotionsModalProps) {
  const [promotions, setPromotions] = useState<PromotionNotification[]>([]);
  const [loading, setLoading] = useState(true);

  // Composer / Editor Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [discountLabel, setDiscountLabel] = useState('خصم خاص');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState<CategoryId | 'all'>('all');
  const [productId, setProductId] = useState('');
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    setLoading(true);
    const unsub = onSnapshot(
      collection(db, 'promotions'),
      (snap) => {
        const list: PromotionNotification[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<PromotionNotification, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setPromotions(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'promotions');
      }
    );

    return () => {
      document.body.style.overflow = prevOverflow;
      unsub();
    };
  }, [open]);

  if (!open) return null;

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setDiscountLabel('خصم خاص');
    setMessage('');
    setCategory('all');
    setProductId('');
    setErrorMsg(null);
  }

  function startEditing(promo: PromotionNotification) {
    setEditingId(promo.id);
    setTitle(promo.title);
    setDiscountLabel(promo.discountLabel);
    setMessage(promo.message);
    setCategory(promo.category);
    setProductId(promo.productId || '');
    setErrorMsg(null);
    setFeedback(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanMessage = message.trim();
    const cleanLabel = discountLabel.trim() || 'عرض خاص';

    if (cleanTitle.length < 3 || cleanTitle.length > 120) {
      setErrorMsg('يرجى كتابة عنوان للتنبيه أو العرض (من 3 إلى 120 حرفاً).');
      return;
    }
    if (cleanMessage.length < 5 || cleanMessage.length > 300) {
      setErrorMsg('يرجى كتابة تفاصيل العرض أو التنبيه (من 5 إلى 300 حرف).');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    setFeedback(null);

    try {
      if (editingId) {
        const path = `promotions/${editingId}`;
        try {
          await updateDoc(doc(db, 'promotions', editingId), {
            title: cleanTitle.slice(0, 120),
            message: cleanMessage.slice(0, 300),
            discountLabel: cleanLabel.slice(0, 40),
            category,
            productId,
            updatedAt: serverTimestamp(),
          });
          setFeedback('تم تحديث التنبيه/العرض بنجاح ويظهر الآن بالبيانات المحدّثة لدى المستخدمين.');
          resetForm();
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      } else {
        const promoId = `promo_${Date.now()}`;
        const path = `promotions/${promoId}`;
        try {
          await setDoc(doc(db, 'promotions', promoId), {
            title: cleanTitle.slice(0, 120),
            message: cleanMessage.slice(0, 300),
            discountLabel: cleanLabel.slice(0, 40),
            category,
            productId,
            active: true,
            createdBy: ownerUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setFeedback(
            'تم نشر التنبيه وإرساله فوراً لجميع المستخدمين وعلى الموبايل لمحمّلي تطبيق سند.'
          );
          resetForm();
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(promo: PromotionNotification) {
    const path = `promotions/${promo.id}`;
    try {
      await updateDoc(doc(db, 'promotions', promo.id), {
        active: !promo.active,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  async function handleDelete(promoId: string) {
    const path = `promotions/${promoId}`;
    try {
      await deleteDoc(doc(db, 'promotions', promoId));
      if (editingId === promoId) {
        resetForm();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  async function handleSeedDefaults() {
    setSeeding(true);
    try {
      for (const item of DEFAULT_PROMOTIONS) {
        await setDoc(doc(db, 'promotions', item.id), {
          title: item.title,
          message: item.message,
          discountLabel: item.discountLabel,
          category: item.category,
          productId: item.productId,
          active: true,
          createdBy: ownerUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setFeedback('تم تفعيل باقة العروض الافتراضية بنجاح.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'promotions');
    } finally {
      setSeeding(false);
    }
  }

  const activeCount = promotions.filter((p) => p.active).length;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="إدارة وإرسال التنبيهات والعروض للمالك"
    >
      <div
        className="fixed inset-0 bg-[#13202C]/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-2xl max-h-[90dvh] bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 bg-[#13202C] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#C86D24] text-white flex items-center justify-center shrink-0">
              <Megaphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold truncate">
                مركز تنبيهات وعروض المالك
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                تحكم حصري لصاحب الموقع — كتابة ونشر التنبيهات والعروض والخصومات للمستخدمين والموبايل
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة التنبيهات"
            className="p-2 text-slate-300 hover:text-white rounded-lg cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* Compose / Edit Alert Form */}
          <form
            onSubmit={handleSubmit}
            className="bg-[#F8F9FA] border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[#13202C]">
                {editingId ? 'تعديل التنبيه / العرض الحالي' : 'كتابة تنبيه أو عرض جديد للمستخدمين'}
              </h3>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-semibold text-slate-500 hover:text-[#13202C] cursor-pointer"
                >
                  إلغاء التعديل
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  عنوان التنبيه أو العرض
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: خصم 20% على جميع منتجات السوبر ماركت اليوم فقط"
                  className="w-full text-sm px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  شارة الخصم / التنبيه
                </label>
                <input
                  type="text"
                  required
                  minLength={1}
                  maxLength={40}
                  value={discountLabel}
                  onChange={(e) => setDiscountLabel(e.target.value)}
                  placeholder="خصم 20% أو تنبيه هام"
                  className="w-full text-sm px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                نص التنبيه والخصم الذي يظهر للمستخدمين وعلى الموبايل
              </label>
              <textarea
                rows={3}
                required
                minLength={5}
                maxLength={300}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="اكتب تفاصيل العرض أو الخصم أو الرسالة التنبيهية التي تريد وصولها فوراً لعملاء سند..."
                className="w-full text-sm px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  القسم المرتبط بالعرض
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CategoryId | 'all')}
                  className="w-full text-sm px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                >
                  <option value="all">جميع أقسام المتجر</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameAr}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ربط بمنتج معين (اختياري)
                </label>
                <select
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  className="w-full text-sm px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                >
                  <option value="">بدون منتج محدد</option>
                  {products.slice(0, 120).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {errorMsg && (
              <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">
                {errorMsg}
              </p>
            )}

            {feedback && (
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>{feedback}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 bg-[#C86D24] text-white text-sm font-bold rounded-xl hover:bg-[#AE5D1D] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>
                {saving
                  ? 'جاري النشر...'
                  : editingId
                  ? 'حفظ تعديلات التنبيه'
                  : 'نشر وإرسال التنبيه والعرض للمستخدمين فوراً'}
              </span>
            </button>
          </form>

          {/* Existing Published Alerts & Offers Management */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-[#13202C]">
                  التنبيهات والعروض المنشورة ({promotions.length})
                </h3>
                <p className="text-[11px] text-slate-500">
                  النشط حالياً لدى المستخدمين: <strong className="text-[#C86D24]">{activeCount}</strong>
                </p>
              </div>

              {promotions.length === 0 && !loading && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={handleSeedDefaults}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#13202C] text-white text-xs font-semibold rounded-lg hover:bg-[#1E3142] disabled:opacity-50 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" />
                  <span>{seeding ? 'جاري التفعيل...' : 'إضافة عروض جاهزة سريعة'}</span>
                </button>
              )}
            </div>

            {loading ? (
              <div className="space-y-2.5">
                {[1, 2].map((n) => (
                  <div
                    key={n}
                    className="h-20 rounded-xl bg-slate-100 animate-pulse"
                  />
                ))}
              </div>
            ) : promotions.length === 0 ? (
              <div className="bg-[#F8F9FA] border border-slate-200 rounded-xl p-6 text-center text-xs text-slate-500">
                لا توجد تنبيهات أو عروض منشورة في قاعدة البيانات بعد. اكتب أول تنبيه من النموذج أعلاه
                ليظهر فوراً لجميع المستخدمين.
              </div>
            ) : (
              <div className="space-y-2.5">
                {promotions.map((promo) => (
                  <div
                    key={promo.id}
                    className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                      promo.active
                        ? 'bg-white border-slate-200'
                        : 'bg-slate-50 border-slate-200/70 opacity-75'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="font-bold text-[#C86D24] bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                          {promo.discountLabel}
                        </span>
                        <span className="text-slate-500">
                          {promo.category === 'all' ? 'جميع الأقسام' : getCategoryName(promo.category)}
                        </span>
                        <span
                          className={`font-semibold px-2 py-0.5 rounded ${
                            promo.active
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {promo.active ? 'ظاهر للمستخدمين' : 'متوقف مؤقتاً'}
                        </span>
                      </div>

                      <div className="font-display text-sm font-bold text-[#13202C]">
                        {promo.title}
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{promo.message}</p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditing(promo)}
                        title="تعديل"
                        className="p-2 text-slate-600 hover:text-[#C86D24] bg-[#F8F9FA] border border-slate-200 rounded-lg cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(promo)}
                        title={promo.active ? 'إيقاف مؤقت' : 'تفعيل وإظهار'}
                        className="p-2 text-slate-600 hover:text-[#13202C] bg-[#F8F9FA] border border-slate-200 rounded-lg cursor-pointer"
                      >
                        {promo.active ? (
                          <PauseCircle className="w-4 h-4 text-amber-600" />
                        ) : (
                          <PlayCircle className="w-4 h-4 text-emerald-600" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(promo.id)}
                        title="حذف نهائي"
                        className="p-2 text-rose-600 hover:bg-rose-50 bg-[#F8F9FA] border border-slate-200 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

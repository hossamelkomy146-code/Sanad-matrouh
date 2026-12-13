import React, { useState } from 'react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { Megaphone, Trash2 } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { DEFAULT_PROMOTIONS } from '../../data/brandingData';
import {
  CategoryId,
  getCategoryName,
  Product,
  PromotionNotification,
  StoreCategory,
} from '../../types';

export interface SupervisorPromotionsTabProps {
  promotions: PromotionNotification[];
  categories: StoreCategory[];
  products: Product[];
  userUid: string;
}

export function SupervisorPromotionsTab({
  promotions,
  categories,
  products,
  userUid,
}: SupervisorPromotionsTabProps) {
  const [promoTitle, setPromoTitle] = useState('');
  const [promoMessage, setPromoMessage] = useState('');
  const [promoDiscountLabel, setPromoDiscountLabel] = useState('خصم خاص');
  const [promoCategory, setPromoCategory] = useState<CategoryId | 'all'>('all');
  const [promoProductId, setPromoProductId] = useState('');
  const [savingPromo, setSavingPromo] = useState(false);
  const [seedingPromos, setSeedingPromos] = useState(false);

  async function handleAddPromotion(e: React.FormEvent) {
    e.preventDefault();
    const title = promoTitle.trim();
    const message = promoMessage.trim();
    const discountLabel = promoDiscountLabel.trim() || 'عرض خاص';
    if (title.length < 3 || message.length < 5) return;

    setSavingPromo(true);
    const promoId = `promo_${Date.now()}`;
    try {
      await setDoc(doc(db, 'promotions', promoId), {
        title: title.slice(0, 120),
        message: message.slice(0, 300),
        discountLabel: discountLabel.slice(0, 40),
        category: promoCategory,
        productId: promoProductId,
        active: true,
        createdBy: userUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setPromoTitle('');
      setPromoMessage('');
      setPromoDiscountLabel('خصم خاص');
      setPromoCategory('all');
      setPromoProductId('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `promotions/${promoId}`);
    } finally {
      setSavingPromo(false);
    }
  }

  async function handleSeedDefaultPromotions() {
    setSeedingPromos(true);
    try {
      for (const item of DEFAULT_PROMOTIONS) {
        await setDoc(doc(db, 'promotions', item.id), {
          title: item.title,
          message: item.message,
          discountLabel: item.discountLabel,
          category: item.category,
          productId: item.productId,
          active: true,
          createdBy: userUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'promotions');
    } finally {
      setSeedingPromos(false);
    }
  }

  async function handleTogglePromoActive(promo: PromotionNotification) {
    try {
      await updateDoc(doc(db, 'promotions', promo.id), {
        active: !promo.active,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `promotions/${promo.id}`);
    }
  }

  async function handleDeletePromotion(promoId: string) {
    try {
      await deleteDoc(doc(db, 'promotions', promoId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `promotions/${promoId}`);
    }
  }

  return (
    <div className="space-y-5">
      {promotions.length === 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-amber-950 leading-relaxed">
            <strong>لم يتم نشر إشعارات مخصصة بعد:</strong> يمكنك نشر إشعار عرض جديد فوراً أو
            تفعيل باقة الإشعارات التجارية الافتراضية ليراها جميع العملاء.
          </div>
          <button
            type="button"
            disabled={seedingPromos}
            onClick={handleSeedDefaultPromotions}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#13202C] text-white text-xs font-semibold rounded-lg hover:bg-[#1E3142] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>{seedingPromos ? 'جاري التفعيل...' : 'تفعيل الإشعارات الافتراضية'}</span>
          </button>
        </div>
      )}

      {/* Publish New Commercial Offer Notification Form */}
      <form
        onSubmit={handleAddPromotion}
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div>
          <h2 className="font-display text-base font-bold text-[#13202C]">
            إرسال إشعار تجاري جديد للعروض والخصومات
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            سيظهر الإشعار فوراً كتنبيه على الموبايل لمستخدمي التطبيق المثبّت، وكذلك في الشريط
            العلوي ومركز الإشعارات لدى جميع العملاء.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              عنوان الإشعار التجاري
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={120}
              value={promoTitle}
              onChange={(e) => setPromoTitle(e.target.value)}
              placeholder="مثال: عرض خاص على كرتونة تموين الشهر"
              className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              وسم الخصم / العرض
            </label>
            <input
              type="text"
              required
              minLength={1}
              maxLength={40}
              value={promoDiscountLabel}
              onChange={(e) => setPromoDiscountLabel(e.target.value)}
              placeholder="خصم 15% / توفير فوري"
              className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              القسم المستهدف
            </label>
            <select
              value={promoCategory}
              onChange={(e) => setPromoCategory(e.target.value as CategoryId | 'all')}
              className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
            >
              <option value="all">جميع الأقسام والعروض</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameAr}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              تفاصيل العرض والخصم
            </label>
            <input
              type="text"
              required
              minLength={5}
              maxLength={300}
              value={promoMessage}
              onChange={(e) => setPromoMessage(e.target.value)}
              placeholder="اكتب تفاصيل العرض ومدته وخيارات السداد المتاحة..."
              className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              ربط بمنتج محدد (اختياري)
            </label>
            <select
              value={promoProductId}
              onChange={(e) => setPromoProductId(e.target.value)}
              className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
            >
              <option value="">بدون منتج محدد (الانتقال للقسم)</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100">
          <button
            type="submit"
            disabled={savingPromo}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#C86D24] text-white text-xs font-semibold rounded-lg hover:bg-[#AE5D1D] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Megaphone className="w-4 h-4" />
            <span>{savingPromo ? 'جاري النشر...' : 'نشر الإشعار التجاري للعملاء'}</span>
          </button>
        </div>
      </form>

      {/* Published Promotions List */}
      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {promotions.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            لا توجد إشعارات تجارية منشورة في قاعدة البيانات حالياً.
          </div>
        ) : (
          promotions.map((promo) => (
            <div
              key={promo.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="font-bold text-[#C86D24]">{promo.discountLabel}</span>
                  <span className="text-slate-300">·</span>
                  <span className="text-slate-500">
                    {promo.category === 'all' ? 'جميع الأقسام' : getCategoryName(promo.category)}
                  </span>
                  <span className="text-slate-300">·</span>
                  <span
                    className={`font-semibold ${
                      promo.active ? 'text-emerald-700' : 'text-slate-400'
                    }`}
                  >
                    {promo.active ? 'نشط ويظهر للعملاء' : 'متوقف مؤقتاً'}
                  </span>
                </div>
                <div className="font-display text-sm font-bold text-[#13202C]">{promo.title}</div>
                <p className="text-xs text-slate-600">{promo.message}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleTogglePromoActive(promo)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                    promo.active
                      ? 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      : 'bg-[#13202C] text-white border-[#13202C]'
                  }`}
                >
                  {promo.active ? 'إيقاف مؤقت' : 'تفعيل العرض'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeletePromotion(promo.id)}
                  aria-label="حذف الإشعار"
                  className="p-2 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

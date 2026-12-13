import { useEffect, useState } from 'react';
import { Check, Minus, Plus, ShoppingBag, Sparkles, UtensilsCrossed, X } from 'lucide-react';
import {
  MealAddonOption,
  MealSizeOption,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  Product,
} from '../types';
import {
  calculateFinalUnitPrice,
  calculateMonthlyAmount,
  formatEGP,
} from '../utils/pricing';
import { computeMealExtrasBasePrice } from '../utils/restaurantHelpers';

interface MealCustomizeModalProps {
  product: Product | null;
  paymentMethod: PaymentMethod;
  onClose: () => void;
  onConfirmAdd: (
    product: Product,
    quantity: number,
    selectedSize?: MealSizeOption,
    selectedAddons?: MealAddonOption[]
  ) => void;
}

export function MealCustomizeModal({
  product,
  paymentMethod,
  onClose,
  onConfirmAdd,
}: MealCustomizeModalProps) {
  const [selectedSizeIdx, setSelectedSizeIdx] = useState<number>(0);
  const [selectedAddonLabels, setSelectedAddonLabels] = useState<string[]>([]);
  const [qty, setQty] = useState<number>(1);

  useEffect(() => {
    if (!product) return;
    setSelectedSizeIdx(0);
    setSelectedAddonLabels([]);
    setQty(1);
  }, [product?.id]);

  if (!product) return null;

  const sizes = Array.isArray(product.mealSizes) ? product.mealSizes : [];
  const addons = Array.isArray(product.mealAddons) ? product.mealAddons : [];
  const chosenSize: MealSizeOption | undefined =
    sizes.length > 0 ? sizes[Math.min(selectedSizeIdx, sizes.length - 1)] : undefined;
  const chosenAddons: MealAddonOption[] = addons.filter((a) =>
    selectedAddonLabels.includes(a.label)
  );

  const extrasBase = computeMealExtrasBasePrice(chosenSize, chosenAddons);
  const unitFinalPrice = calculateFinalUnitPrice(product.basePrice + extrasBase, paymentMethod);
  const totalFinalPrice = unitFinalPrice * qty;
  const monthlyPrice =
    paymentMethod === 'installment3' ? calculateMonthlyAmount(totalFinalPrice, paymentMethod) : null;

  function toggleAddon(label: string) {
    setSelectedAddonLabels((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  }

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`تخصيص ${product.name}`}
    >
      <div
        className="fixed inset-0 bg-[#13202C]/60 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-lg max-h-[90dvh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Header with Meal Preview */}
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-gradient-to-l from-amber-50/80 via-white to-orange-50/40 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <img
              src={product.imageUrl}
              alt={product.name}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-xl object-cover border border-amber-200 bg-slate-100 shrink-0"
            />
            <div className="min-w-0 space-y-1">
              <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[#C86D24]">
                <UtensilsCrossed className="w-3.5 h-3.5" />
                <span>تخصيص الوجبة والخيارات</span>
              </div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[#13202C] leading-snug">
                {product.name}
              </h2>
              {product.merchantShopName && (
                <p className="text-[11px] text-slate-500 font-semibold">
                  {product.merchantShopName}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#13202C] hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body: Sizes & Add-ons */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {sizes.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-[#13202C]">اختر الحجم / الوزن *</h3>
                <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                  اختيار إلزامي (1)
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {sizes.map((size, idx) => {
                  const active = idx === selectedSizeIdx;
                  return (
                    <button
                      key={size.label}
                      type="button"
                      onClick={() => setSelectedSizeIdx(idx)}
                      className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                        active
                          ? 'bg-[#13202C] text-white border-[#13202C] shadow-xs'
                          : 'bg-[#F8F9FA] text-[#13202C] border-slate-200 hover:border-[#C86D24]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                            active
                              ? 'border-[#F59E0B] bg-[#C86D24] text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {active && <Check className="w-2.5 h-2.5" />}
                        </span>
                        <span>{size.label}</span>
                      </span>
                      <span
                        className={`font-mono-nums text-[11px] ${
                          active ? 'text-amber-300' : 'text-[#C86D24]'
                        }`}
                      >
                        {formatEGP(
                          calculateFinalUnitPrice(product.basePrice + size.extraPrice, paymentMethod)
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {addons.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-[#13202C] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#C86D24]" />
                  <span>إضافات اختيارية</span>
                </h3>
                <span className="text-[11px] text-slate-500">يمكنك اختيار أكثر من إضافة</span>
              </div>
              <div className="space-y-1.5">
                {addons.map((addon) => {
                  const checked = selectedAddonLabels.includes(addon.label);
                  return (
                    <button
                      key={addon.label}
                      type="button"
                      onClick={() => toggleAddon(addon.label)}
                      className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-xs transition-colors cursor-pointer ${
                        checked
                          ? 'bg-amber-50/90 border-[#C86D24] text-[#13202C]'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-amber-300'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 font-semibold">
                        <span
                          className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                            checked
                              ? 'bg-[#C86D24] border-[#C86D24] text-white'
                              : 'bg-white border-slate-300'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" />}
                        </span>
                        <span>{addon.label}</span>
                      </span>
                      <span className="font-mono-nums font-bold text-[#C86D24] whitespace-nowrap">
                        {addon.price > 0 ? `+${formatEGP(addon.price)}` : 'مجاناً'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity Picker */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <span className="text-xs font-bold text-[#13202C]">الكمية المطلوبة</span>
            <div className="inline-flex items-center gap-2 bg-[#F8F9FA] border border-slate-200 rounded-lg p-1">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="تقليل الكمية"
                className="w-7 h-7 rounded-md bg-white border border-slate-200 flex items-center justify-center text-slate-700 hover:border-[#C86D24] cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-8 text-center font-mono-nums text-sm font-extrabold text-[#13202C]">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(product.stock || 50, q + 1))}
                aria-label="زيادة الكمية"
                className="w-7 h-7 rounded-md bg-white border border-slate-200 flex items-center justify-center text-slate-700 hover:border-[#C86D24] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Footer CTA with Live Total */}
        <div className="p-4 sm:p-5 border-t border-slate-200 bg-[#F8F9FA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] text-slate-500">
              الإجمالي ({PAYMENT_METHOD_LABELS[paymentMethod].label})
            </div>
            <div className="font-mono-nums text-lg font-extrabold text-[#13202C] tabular-nums">
              {formatEGP(totalFinalPrice)}
            </div>
            {monthlyPrice && (
              <div className="text-[11px] font-semibold text-[#C86D24] font-mono-nums">
                {formatEGP(monthlyPrice)} / شهرياً × 3
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={product.stock <= 0}
            onClick={() => {
              onConfirmAdd(product, qty, chosenSize, chosenAddons);
              onClose();
            }}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs sm:text-sm font-bold shadow-xs disabled:opacity-40 transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>إضافة إلى السلة · {formatEGP(totalFinalPrice)}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

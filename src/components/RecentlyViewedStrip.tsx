import { memo } from 'react';
import { History, Plus, Trash2 } from 'lucide-react';
import { PaymentMethod, Product } from '../types';
import { triggerHaptic } from '../utils/appExperience';
import { calculateFinalUnitPrice, formatEGP } from '../utils/pricing';

interface RecentlyViewedStripProps {
  products: Product[];
  paymentMethod: PaymentMethod;
  onViewProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onClearHistory: () => void;
}

export const RecentlyViewedStrip = memo(function RecentlyViewedStrip({
  products,
  paymentMethod,
  onViewProduct,
  onQuickAdd,
  onClearHistory,
}: RecentlyViewedStripProps) {
  if (products.length === 0) return null;

  return (
    <section
      aria-label="المنتجات التي شاهدتها مؤخراً"
      className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3.5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center shrink-0">
            <History className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display text-sm sm:text-base font-bold text-[#13202C]">
              شاهدتها مؤخراً
            </h2>
            <p className="text-[11px] text-slate-500">
              عودة سريعة لآخر المنتجات التي تصفحتها
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            onClearHistory();
          }}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-rose-600 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>مسح السجل</span>
        </button>
      </div>

      <div className="flex items-stretch gap-3 overflow-x-auto pb-1 snap-x">
        {products.map((product) => {
          const finalPrice = calculateFinalUnitPrice(product.basePrice, paymentMethod);
          const outOfStock = product.stock <= 0;
          return (
            <div
              key={product.id}
              className="w-36 sm:w-44 shrink-0 snap-start rounded-xl border border-slate-200/90 bg-[#F8F9FA] hover:border-[#C86D24] transition-colors overflow-hidden flex flex-col"
            >
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onViewProduct(product);
                }}
                className="text-right flex-1 flex flex-col cursor-pointer"
              >
                <div className="aspect-[4/3] w-full bg-white overflow-hidden">
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-2.5 flex-1 flex flex-col justify-between gap-1.5">
                  <div className="text-xs font-bold text-[#13202C] line-clamp-2 leading-snug">
                    {product.name}
                  </div>
                  <div className="font-mono-nums text-xs font-extrabold text-[#C86D24]">
                    {formatEGP(finalPrice)}
                  </div>
                </div>
              </button>

              <div className="px-2.5 pb-2.5">
                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={() => {
                    triggerHaptic('medium');
                    onQuickAdd(product);
                  }}
                  className="w-full inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-[#13202C] hover:bg-[#C86D24] text-white text-[11px] font-bold transition-colors disabled:bg-slate-300 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>{outOfStock ? 'نفد المخزون' : 'إضافة للسلة'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
});

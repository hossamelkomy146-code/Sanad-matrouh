import { useState } from 'react';
import { ArrowRight, Heart, ShoppingBag, Trash2, UserCheck } from 'lucide-react';
import { PAYMENT_METHOD_LABELS, PaymentMethod, Product, ProductRatingSummary } from '../types';
import { ProductCard } from './ProductCard';

interface WishlistViewProps {
  items: Product[];
  paymentMethod: PaymentMethod;
  allowDeferredPayment?: boolean;
  onChangePaymentMethod: (method: PaymentMethod) => void;
  onViewDetails: (product: Product, selectedWeightKg?: number) => void;
  onQuickAdd: (product: Product, selectedWeightKg?: number) => void;
  onAddAllToCart: (products: Product[]) => void;
  onToggleWishlist: (product: Product) => void;
  onClearWishlist: () => Promise<void> | void;
  userSignedIn: boolean;
  onGoToAuth: () => void;
  onGoToStore: () => void;
  ratingsMap?: Record<string, ProductRatingSummary>;
}

const PAYMENT_OPTIONS: PaymentMethod[] = [
  'cod',
  'instapay_wallet',
  'visa',
  'salary',
  'installment3',
];

export function WishlistView({
  items,
  paymentMethod,
  allowDeferredPayment = false,
  onChangePaymentMethod,
  onViewDetails,
  onQuickAdd,
  onAddAllToCart,
  onToggleWishlist,
  onClearWishlist,
  userSignedIn,
  onGoToAuth,
  onGoToStore,
  ratingsMap,
}: WishlistViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  const availableItems = items.filter((p) => p.stock > 0);

  async function handleConfirmClear() {
    setClearing(true);
    try {
      await onClearWishlist();
    } finally {
      setClearing(false);
      setConfirmClear(false);
    }
  }

  return (
    <section aria-labelledby="heading-wishlist" className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1
            id="heading-wishlist"
            className="font-display text-2xl font-bold text-[#13202C]"
          >
            قائمة الرغبات
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            المنتجات المفضلة التي قمت بحفظها للرجوع إليها وإضافتها للسلة في أي وقت
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {items.length > 0 && (
            <>
              <button
                type="button"
                disabled={availableItems.length === 0}
                onClick={() => onAddAllToCart(availableItems)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C86D24] rounded-lg hover:bg-[#AE5D1D] disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span className="tabular-nums">
                  إضافة الكل للسلة ({availableItems.length})
                </span>
              </button>

              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:border-rose-300 hover:text-rose-700 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>مسح القائمة</span>
                </button>
              ) : (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 border border-rose-200 rounded-lg">
                  <span className="text-xs font-semibold text-rose-800 whitespace-nowrap">
                    تأكيد المسح؟
                  </span>
                  <button
                    type="button"
                    disabled={clearing}
                    onClick={handleConfirmClear}
                    className="px-2.5 py-1 text-xs font-semibold text-white bg-rose-600 rounded hover:bg-rose-700 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {clearing ? 'جاري...' : 'نعم'}
                  </button>
                  <button
                    type="button"
                    disabled={clearing}
                    onClick={() => setConfirmClear(false)}
                    className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-[#13202C] cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>
              )}
            </>
          )}

          <button
            type="button"
            onClick={onGoToStore}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#13202C] bg-white border border-slate-200 rounded-lg hover:border-[#C86D24] transition-colors whitespace-nowrap cursor-pointer"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة للمتجر</span>
          </button>
        </div>
      </div>

      {/* Guest Sync Notice */}
      {!userSignedIn && items.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#F8F9FA] border border-slate-200 text-[#C86D24] flex items-center justify-center shrink-0">
              <UserCheck className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#13202C]">
                احفظ قائمة رغباتك على جميع أجهزتك
              </div>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                منتجاتك المفضلة محفوظة حالياً على هذا المتصفح. سجّل دخولك لمزامنتها تلقائياً مع حسابك في سند.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToAuth}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#13202C] rounded-lg hover:bg-[#1E3142] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            تسجيل الدخول للمزامنة
          </button>
        </div>
      )}

      {/* Payment Method Bar (so saved items show exact final prices directly) */}
      {items.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs font-semibold text-slate-600">
            عرض السعر النهائي وفق طريقة السداد:
          </div>
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(allowDeferredPayment
              ? PAYMENT_OPTIONS
              : (['cod', 'instapay_wallet', 'visa'] as PaymentMethod[])
            ).map((method) => {
              const active = paymentMethod === method;
              return (
                <button
                  key={method}
                  type="button"
                  onClick={() => onChangePaymentMethod(method)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#13202C] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#13202C]'
                  }`}
                >
                  {PAYMENT_METHOD_LABELS[method].label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Empty State or Product Grid */}
      {items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 sm:p-14 text-center max-w-xl mx-auto space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full bg-rose-50 border border-rose-100 text-rose-500 flex items-center justify-center">
            <Heart className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-bold text-[#13202C]">
              قائمة الرغبات فارغة حالياً
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed max-w-md mx-auto">
              اضغط على أيقونة القلب الموجودة في بطاقة أي منتج لحفظه هنا والرجوع إليه بسهولة وقتما تشاء.
            </p>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={onGoToStore}
              className="px-6 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#13202C] rounded-xl hover:bg-[#C86D24] transition-colors cursor-pointer"
            >
              تصفح منتجات المتجر
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="tabular-nums">
              إجمالي المنتجات المحفوظة: <strong className="text-[#13202C]">{items.length}</strong>
            </span>
            <span>اضغط على أيقونة القلب لإزالة أي منتج من المفضلة</span>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-4 lg:gap-6">
            {items.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                paymentMethod={paymentMethod}
                onViewDetails={onViewDetails}
                onQuickAdd={onQuickAdd}
                isWishlisted={true}
                onToggleWishlist={onToggleWishlist}
                ratingSummary={ratingsMap?.[product.id]}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

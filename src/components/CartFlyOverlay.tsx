import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, ShoppingBag, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

export interface FlyingCartItem {
  id: number;
  imageUrl: string;
  productName: string;
  qty: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

export interface AddedCartToastInfo {
  id: number;
  productName: string;
  imageUrl: string;
  qty: number;
  unitLabel?: string;
}

interface CartFlyOverlayProps {
  flyingItems: FlyingCartItem[];
  toast: AddedCartToastInfo | null;
  cartCount: number;
  onDismissToast: () => void;
  onOpenCart: () => void;
}

export function CartFlyOverlay({
  flyingItems,
  toast,
  cartCount,
  onDismissToast,
  onOpenCart,
}: CartFlyOverlayProps) {
  const { dir, isEn } = useLanguage();

  return (
    <>
      {/* Flying Product Thumbnail Arc Animation */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[85] overflow-hidden"
      >
        <AnimatePresence>
          {flyingItems.map((item) => {
            const midX = (item.startX + item.endX) / 2;
            const midY = Math.min(item.startY, item.endY) - 70;
            return (
              <motion.div
                key={item.id}
                initial={{
                  x: item.startX - 22,
                  y: item.startY - 22,
                  scale: 1,
                  opacity: 1,
                  rotate: 0,
                }}
                animate={{
                  x: [item.startX - 22, midX - 22, item.endX - 22],
                  y: [item.startY - 22, midY - 22, item.endY - 22],
                  scale: [1, 1.18, 0.35],
                  opacity: [1, 1, 0.2],
                  rotate: [0, -10, 14],
                }}
                exit={{ opacity: 0, scale: 0.2 }}
                transition={{
                  duration: 0.52,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="fixed top-0 left-0 w-11 h-11 rounded-full bg-white border-2 border-[#C86D24] shadow-lg overflow-hidden flex items-center justify-center"
              >
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ShoppingBag className="w-5 h-5 text-[#C86D24]" />
                )}
                <span className="absolute -bottom-0.5 -right-0.5 px-1 py-0.2 rounded-full bg-[#C86D24] text-white font-mono-nums text-[9px] font-extrabold leading-tight shadow-xs">
                  +{item.qty}
                </span>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Sleek Non-Blocking Confirmation Toast with 1-Click Open Cart */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            dir={dir}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className="fixed bottom-20 md:bottom-6 inset-x-3 sm:inset-x-auto sm:left-6 z-[75] sm:w-[360px] pointer-events-auto"
          >
            <div className="bg-[#13202C] text-white border border-amber-400/35 rounded-2xl shadow-2xl p-3 flex items-center gap-3">
              <div className="relative w-11 h-11 rounded-xl overflow-hidden bg-white/10 border border-white/15 shrink-0 flex items-center justify-center">
                {toast.imageUrl ? (
                  <img
                    src={toast.imageUrl}
                    alt={toast.productName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ShoppingBag className="w-5 h-5 text-[#F59E0B]" />
                )}
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-xs">
                  <CheckCircle2 className="w-3 h-3" />
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-400">
                  <span>{isEn ? 'Added to Cart' : 'تمت الإضافة للسلة بنجاح'}</span>
                  <span className="font-mono-nums text-amber-300">(+{toast.qty})</span>
                </div>
                <div className="text-xs font-extrabold text-white truncate mt-0.5">
                  {toast.productName}
                </div>
                {toast.unitLabel && (
                  <div className="text-[10px] text-slate-300 truncate">{toast.unitLabel}</div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  onDismissToast();
                  onOpenCart();
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>
                  {isEn ? `Cart (${cartCount})` : `السلة (${cartCount})`}
                </span>
              </button>

              <button
                type="button"
                onClick={onDismissToast}
                aria-label={isEn ? 'Close' : 'إغلاق'}
                className="p-1 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

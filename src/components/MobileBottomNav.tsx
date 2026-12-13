import { memo, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Home, LayoutGrid, ShoppingBag, Sparkles, User, UtensilsCrossed } from 'lucide-react';
import { CategoryId } from '../types';
import { triggerHaptic } from '../utils/appExperience';
import { ActivePage } from './StoreHeader';
import { useLanguage } from '../i18n/LanguageContext';

const SANAD_SERVICE_PAGES: ReadonlySet<ActivePage> = new Set([
  'services_hub',
  'sanad_clinic',
  'sanad_delivery',
  'sanad_car',
  'sanad_roadside',
  'sanad_craftsman',
  'sanad_occasions',
  'sanad_moving',
  'sanad_water',
  'sanad_car_sales',
  'sanad_lost_found',
  'sanad_apartments',
  'sanad_home_care',
  'sanad_cleaning',
  'sanad_laundry',
  'gameya',
  'sanad_cash',
]);

interface MobileBottomNavProps {
  activePage: ActivePage;
  selectedCategory: CategoryId | 'all';
  categoriesOpen: boolean;
  servicesHubOpen?: boolean;
  cartCount: number;
  cartPulseTick?: number;
  lastAddedQty?: number;
  userSignedIn: boolean;
  onGoHome: () => void;
  onToggleCategories: () => void;
  onOpenServicesHub: () => void;
  onGoRestaurants: () => void;
  onOpenCart: () => void;
  onGoAccount: () => void;
}

export const MobileBottomNav = memo(function MobileBottomNav({
  activePage,
  selectedCategory,
  categoriesOpen,
  servicesHubOpen = false,
  cartCount,
  cartPulseTick = 0,
  lastAddedQty = 1,
  userSignedIn,
  onGoHome,
  onToggleCategories,
  onOpenServicesHub,
  onGoRestaurants,
  onOpenCart,
  onGoAccount,
}: MobileBottomNavProps) {
  const { isEn, dir } = useLanguage();
  const [cartHighlighting, setCartHighlighting] = useState(false);
  const [servicesTapTick, setServicesTapTick] = useState(0);

  useEffect(() => {
    if (cartPulseTick <= 0) return;
    setCartHighlighting(true);
    const timer = window.setTimeout(() => setCartHighlighting(false), 900);
    return () => window.clearTimeout(timer);
  }, [cartPulseTick]);

  const isHomeActive =
    activePage === 'store' &&
    selectedCategory !== 'restaurants_cafes' &&
    !categoriesOpen &&
    !servicesHubOpen;
  const isCategoriesActive = categoriesOpen && !servicesHubOpen;
  const isServicesActive = servicesHubOpen || SANAD_SERVICE_PAGES.has(activePage);
  const isRestaurantsActive =
    activePage === 'store' &&
    selectedCategory === 'restaurants_cafes' &&
    !categoriesOpen &&
    !servicesHubOpen;
  const isAccountActive =
    !servicesHubOpen &&
    (activePage === 'auth' || activePage === 'orders' || activePage === 'track');

  return (
    <nav
      dir={dir}
      aria-label={isEn ? 'Mobile Quick Navigation' : 'التنقل السفلي السريع للموبايل'}
      className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-4px_18px_rgba(19,32,44,0.08)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-6 h-16 max-w-lg mx-auto px-0.5">
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            onGoHome();
          }}
          aria-current={isHomeActive ? 'page' : undefined}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
            isHomeActive ? 'text-[#C86D24]' : 'text-slate-500 hover:text-[#13202C]'
          }`}
        >
          <span
            className={`p-1 rounded-lg transition-colors ${
              isHomeActive ? 'bg-amber-50' : ''
            }`}
          >
            <Home className="w-[19px] h-[19px]" />
          </span>
          <span className="whitespace-nowrap">{isEn ? 'Home' : 'الرئيسية'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            onToggleCategories();
          }}
          aria-expanded={categoriesOpen}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
            isCategoriesActive ? 'text-[#C86D24]' : 'text-slate-500 hover:text-[#13202C]'
          }`}
        >
          <span
            className={`p-1 rounded-lg transition-colors ${
              isCategoriesActive ? 'bg-amber-50' : ''
            }`}
          >
            <LayoutGrid className="w-[19px] h-[19px]" />
          </span>
          <span className="whitespace-nowrap">{isEn ? 'Shop' : 'تسوق'}</span>
        </button>

        {/* Prominent Animated All-Services Button next to Home & Shop */}
        <button
          type="button"
          onClick={() => {
            triggerHaptic('medium');
            setServicesTapTick((t) => t + 1);
            onOpenServicesHub();
          }}
          aria-current={isServicesActive ? 'page' : undefined}
          className="relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-extrabold transition-colors cursor-pointer"
        >
          <motion.span
            key={`srv-btn-${servicesTapTick}`}
            initial={servicesTapTick > 0 ? { scale: 0.82, rotate: -18 } : false}
            animate={
              isServicesActive
                ? { scale: 1.08, y: -3, rotate: 0 }
                : { scale: 1, y: -2, rotate: 0 }
            }
            whileTap={{ scale: 0.86, rotate: 14 }}
            transition={{ type: 'spring', stiffness: 460, damping: 20 }}
            className={`relative p-1.5 rounded-xl shadow-md border transition-colors ${
              isServicesActive
                ? 'bg-gradient-to-tr from-[#C86D24] to-[#E68A35] text-white border-amber-300 ring-2 ring-amber-400/55'
                : 'bg-gradient-to-tr from-[#C86D24] to-[#E68A35] text-white border-amber-300/80'
            }`}
          >
            <Sparkles className="w-[19px] h-[19px]" />
          </motion.span>
          <span className="whitespace-nowrap leading-none text-[#C86D24]">
            {isEn ? 'Services' : 'الخدمات'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            onGoRestaurants();
          }}
          aria-current={isRestaurantsActive ? 'page' : undefined}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
            isRestaurantsActive ? 'text-[#C86D24]' : 'text-slate-500 hover:text-[#13202C]'
          }`}
        >
          <span
            className={`p-1 rounded-lg transition-colors ${
              isRestaurantsActive ? 'bg-amber-50' : ''
            }`}
          >
            <UtensilsCrossed className="w-[19px] h-[19px]" />
          </span>
          <span className="whitespace-nowrap">{isEn ? 'Dining' : 'المطاعم'}</span>
        </button>

        <button
          type="button"
          data-cart-target="mobile"
          onClick={() => {
            triggerHaptic('medium');
            onOpenCart();
          }}
          aria-label={cartCount > 0 ? `سلة المشتريات (${cartCount} منتج)` : 'سلة المشتريات'}
          className="relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold text-slate-600 hover:text-[#C86D24] transition-colors cursor-pointer"
        >
          <motion.span
            animate={
              cartHighlighting
                ? { scale: [1, 1.24, 0.92, 1.08, 1], rotate: [0, -14, 12, -5, 0] }
                : { scale: 1, rotate: 0 }
            }
            transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
            className={`relative p-1 rounded-lg text-white shadow-xs transition-colors ${
              cartHighlighting
                ? 'bg-[#C86D24] ring-4 ring-amber-400/50'
                : 'bg-[#13202C]'
            }`}
          >
            <ShoppingBag className={`w-[19px] h-[19px] ${cartHighlighting ? 'text-white' : 'text-[#F59E0B]'}`} />
            {cartCount > 0 && (
              <motion.span
                key={`mob-cnt-${cartCount}-${cartPulseTick}`}
                initial={cartPulseTick > 0 ? { scale: 1.45 } : false}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 450, damping: 20 }}
                className="absolute -top-1.5 -left-2 min-w-[17px] h-[17px] px-1 rounded-full bg-[#C86D24] text-white font-mono-nums text-[9px] font-extrabold flex items-center justify-center border border-white"
              >
                {cartCount > 99 ? '99+' : cartCount}
              </motion.span>
            )}
          </motion.span>
          <span className={`whitespace-nowrap ${cartHighlighting ? 'text-[#C86D24]' : 'text-[#13202C]'}`}>
            {isEn ? 'Cart' : 'السلة'}
          </span>

          <AnimatePresence>
            {cartHighlighting && cartPulseTick > 0 && (
              <motion.span
                key={`mob-pop-${cartPulseTick}`}
                initial={{ opacity: 0, y: 0, scale: 0.6 }}
                animate={{ opacity: [0, 1, 1, 0], y: [-6, -26, -34, -40], scale: [0.7, 1.15, 1, 0.9] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.85, ease: 'easeOut' }}
                className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-emerald-600 text-white font-mono-nums text-[10px] font-extrabold shadow-md whitespace-nowrap"
              >
                +{lastAddedQty}
              </motion.span>
            )}
          </AnimatePresence>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            onGoAccount();
          }}
          aria-current={isAccountActive ? 'page' : undefined}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
            isAccountActive ? 'text-[#C86D24]' : 'text-slate-500 hover:text-[#13202C]'
          }`}
        >
          <span
            className={`relative p-1 rounded-lg transition-colors ${
              isAccountActive ? 'bg-amber-50' : ''
            }`}
          >
            <User className="w-[19px] h-[19px]" />
            {userSignedIn && (
              <span
                aria-hidden="true"
                className="w-2 h-2 rounded-full bg-emerald-500 absolute top-1 left-1 ring-1 ring-white"
              />
            )}
          </span>
          <span className="whitespace-nowrap">
            {userSignedIn ? (isEn ? 'Account' : 'حسابي') : isEn ? 'Sign In' : 'دخول'}
          </span>
        </button>
      </div>
    </nav>
  );
});

import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, LayoutGrid, ShoppingBag } from 'lucide-react';
import { CategoryId, StoreCategory } from '../types';
import { useLanguage } from '../i18n/LanguageContext';
import { CATEGORY_EN_MAP } from '../i18n/arToEnDictionary';

interface TopShoppingCategoriesStripProps {
  categories: StoreCategory[];
  selectedCategory: CategoryId | 'all';
  onSelectCategory: (categoryId: CategoryId | 'all') => void;
}

export function TopShoppingCategoriesStrip({
  categories,
  selectedCategory,
  onSelectCategory,
}: TopShoppingCategoriesStripProps) {
  const { isEn } = useLanguage();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  if (!categories.length) return null;

  function scrollByOffset(direction: 'prev' | 'next') {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(240, Math.round(el.clientWidth * 0.65));
    const delta = isEn
      ? direction === 'next'
        ? step
        : -step
      : direction === 'next'
        ? -step
        : step;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  }

  return (
    <section
      aria-label={isEn ? 'Shopping Categories' : 'أقسام التسوق'}
      className="relative bg-white border border-slate-200/80 rounded-2xl px-2 sm:px-3 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
    >
      {/* Subtle Desktop Scroll Chevrons */}
      <button
        type="button"
        onClick={() => scrollByOffset('prev')}
        aria-label={isEn ? 'Scroll categories back' : 'الأقسام السابقة'}
        className="hidden md:flex items-center justify-center w-7 h-7 rounded-full bg-white/95 hover:bg-slate-50 border border-slate-200 text-[#13202C] shadow-xs absolute right-1.5 top-[38%] -translate-y-1/2 z-10 cursor-pointer"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => scrollByOffset('next')}
        aria-label={isEn ? 'Scroll categories forward' : 'الأقسام التالية'}
        className="hidden md:flex items-center justify-center w-7 h-7 rounded-full bg-white/95 hover:bg-slate-50 border border-slate-200 text-[#13202C] shadow-xs absolute left-1.5 top-[38%] -translate-y-1/2 z-10 cursor-pointer"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      <div
        ref={scrollRef}
        className="flex items-start gap-2.5 sm:gap-3.5 overflow-x-auto scroll-smooth snap-x px-0.5 md:px-7 pb-0.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {/* All Products quick reset tile when inside a category */}
        {selectedCategory !== 'all' && (
          <button
            type="button"
            onClick={() => onSelectCategory('all')}
            className="group flex flex-col items-center gap-1.5 w-[70px] sm:w-[80px] shrink-0 snap-start cursor-pointer focus-visible:outline-none"
          >
            <div className="w-15 h-15 sm:w-[68px] sm:h-[68px] rounded-2xl bg-[#13202C] text-white flex items-center justify-center shadow-xs transition-transform duration-200 group-hover:-translate-y-0.5">
              <LayoutGrid className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-bold text-[#13202C] text-center leading-tight line-clamp-2 w-full">
              {isEn ? 'All' : 'الكل'}
            </span>
          </button>
        )}

        {categories.map((cat) => {
          const isSelected = selectedCategory === cat.id;
          const label = isEn ? CATEGORY_EN_MAP[cat.id]?.name || cat.nameAr : cat.nameAr;
          const isBroken = Boolean(brokenImages[cat.id]);

          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              aria-pressed={isSelected}
              className="group flex flex-col items-center gap-1.5 w-[72px] sm:w-[82px] shrink-0 snap-start cursor-pointer focus-visible:outline-none"
            >
              <div
                className={`sanad-cat-icon-surface w-15 h-15 sm:w-[68px] sm:h-[68px] rounded-2xl border p-1.5 overflow-hidden flex items-center justify-center transition-all duration-200 group-hover:-translate-y-0.5 ${
                  isSelected
                    ? 'ring-2 ring-[#C86D24] ring-offset-1 shadow-xs'
                    : 'group-hover:border-[#C86D24]'
                }`}
              >
                {!isBroken && cat.imageUrl ? (
                  <img
                    src={cat.imageUrl}
                    alt={label}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setBrokenImages((prev) => ({ ...prev, [cat.id]: true }))
                    }
                    className="w-full h-full object-contain mix-blend-multiply transition-transform duration-200 group-hover:scale-110"
                  />
                ) : (
                  <ShoppingBag className="w-6 h-6 text-[#C86D24]" />
                )}
              </div>
              <span
                className={`text-[11px] sm:text-[11.5px] text-center leading-tight line-clamp-2 w-full transition-colors ${
                  isSelected
                    ? 'font-extrabold text-[#C86D24]'
                    : 'font-bold text-[#13202C] group-hover:text-[#C86D24]'
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

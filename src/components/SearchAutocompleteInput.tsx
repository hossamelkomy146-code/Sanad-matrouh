import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpLeft,
  Clock,
  FolderOpen,
  Mic,
  MicOff,
  Plus,
  ScanBarcode,
  Search,
  Sparkles,
  Tag,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  CategoryId,
  getCategoryName,
  isWeightBasedProduct,
  PaymentMethod,
  Product,
  StoreCategory,
} from '../types';
import { calculateFinalUnitPrice, formatEGP } from '../utils/pricing';
import { normalizeArabicText, scoreProductSearchMatch } from '../utils/arabicSearch';
import { triggerHaptic } from '../utils/appExperience';
import { useLanguage } from '../i18n/LanguageContext';

export type PriceBudgetFilter = 'all' | 'under_50' | 'under_100' | 'under_250' | 'over_250';

const RECENT_SEARCHES_KEY = 'sanad_recent_searches_v1';
const MAX_RECENT_SEARCHES = 5;
const MAX_PRODUCT_SUGGESTIONS = 7;

interface SearchAutocompleteInputProps {
  value: string;
  onChange: (value: string) => void;
  products: Product[];
  categories: StoreCategory[];
  paymentMethod: PaymentMethod;
  onSelectProduct: (product: Product) => void;
  onQuickAddProduct: (product: Product) => void;
  onSelectCategory: (categoryId: CategoryId) => void;
  onOpenBarcodeScanner?: () => void;
  onVoiceBudgetDetected?: (budget: PriceBudgetFilter) => void;
}

function parseSpokenBudgetCommand(rawSpoken: string): {
  query: string;
  budget: PriceBudgetFilter | null;
} {
  let text = rawSpoken.trim();
  // Normalize Arabic-Indic digits to Western digits for reliable parsing
  text = text.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

  let budget: PriceBudgetFilter | null = null;

  const overMatch = text.match(/(?:اكثر|أكثر|فوق|اعلى|أعلى|over|above)\s*(?:من\s*)?(250|٢٥٠)\s*(?:جنيه|ج\.?م|egp)?/i);
  const underMatch = text.match(/(?:اقل|أقل|تحت|بحد\s*اقصى|بحد\s*أقصى|under|below)\s*(?:من\s*)?(50|100|250|خمسين|مية|مائة|ميه)\s*(?:جنيه|ج\.?م|egp)?/i);

  if (overMatch) {
    budget = 'over_250';
    text = text.replace(overMatch[0], ' ');
  } else if (underMatch) {
    const val = underMatch[1].toLowerCase();
    if (val === '50' || val === 'خمسين') budget = 'under_50';
    else if (val === '100' || val === 'مية' || val === 'مائة' || val === 'ميه') budget = 'under_100';
    else if (val === '250') budget = 'under_250';
    text = text.replace(underMatch[0], ' ');
  }

  const cleanedQuery = text
    .replace(/^(?:عايز|عاوز|ابحث\s*عن|دور\s*على|هات|منتجات|اصناف|أصناف)\s+/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return { query: cleanedQuery, budget };
}

function loadRecentSearches(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

function saveRecentSearches(items: string[]): void {
  try {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(items.slice(0, MAX_RECENT_SEARCHES)));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Highlights matched portions inside a product name without breaking Arabic letter shaping.
 */
function HighlightedTitle({ text, query }: { text: string; query: string }) {
  const trimmed = query.trim();
  if (!trimmed) return <>{text}</>;

  // Direct substring match first for crisp Arabic highlight
  const lowerText = text.toLowerCase();
  const lowerQuery = trimmed.toLowerCase();
  const directIndex = lowerText.indexOf(lowerQuery);
  if (directIndex !== -1) {
    const before = text.slice(0, directIndex);
    const match = text.slice(directIndex, directIndex + trimmed.length);
    const after = text.slice(directIndex + trimmed.length);
    return (
      <>
        {before}
        <mark className="bg-amber-100 text-[#13202C] font-extrabold rounded px-0.5">{match}</mark>
        {after}
      </>
    );
  }

  // Fallback: highlight first normalized word match
  const normTokens = normalizeArabicText(trimmed)
    .split(' ')
    .filter((t) => t.length >= 2);
  if (normTokens.length === 0) return <>{text}</>;

  const words = text.split(/(\s+)/);
  return (
    <>
      {words.map((segment, idx) => {
        if (/^\s+$/.test(segment)) return <React.Fragment key={idx}>{segment}</React.Fragment>;
        const normWord = normalizeArabicText(segment);
        const isHit = normTokens.some((token) => normWord.includes(token));
        if (!isHit) return <React.Fragment key={idx}>{segment}</React.Fragment>;
        return (
          <mark
            key={idx}
            className="bg-amber-100 text-[#13202C] font-extrabold rounded px-0.5"
          >
            {segment}
          </mark>
        );
      })}
    </>
  );
}

export function SearchAutocompleteInput({
  value,
  onChange,
  products,
  categories,
  paymentMethod,
  onSelectProduct,
  onQuickAddProduct,
  onSelectCategory,
  onOpenBarcodeScanner,
  onVoiceBudgetDetected,
}: SearchAutocompleteInputProps) {
  const { isEn } = useLanguage();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => loadRecentSearches());
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);

  const trimmedQuery = value.trim();
  const normalizedQuery = normalizeArabicText(trimmedQuery);

  // Ranked product suggestions while typing
  const { productSuggestions, totalMatchedProducts } = useMemo(() => {
    if (!normalizedQuery) {
      return { productSuggestions: [] as Product[], totalMatchedProducts: 0 };
    }

    const scored: { product: Product; score: number }[] = [];
    for (const product of products) {
      const score = scoreProductSearchMatch(product, normalizedQuery);
      if (score > 0) {
        scored.push({ product, score });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    return {
      productSuggestions: scored.slice(0, MAX_PRODUCT_SUGGESTIONS).map((s) => s.product),
      totalMatchedProducts: scored.length,
    };
  }, [products, normalizedQuery]);

  // Matched store departments while typing
  const matchedCategories = useMemo(() => {
    if (!normalizedQuery) return [] as StoreCategory[];
    return categories
      .filter((cat) => {
        const normName = normalizeArabicText(cat.nameAr);
        const normDesc = normalizeArabicText(cat.shortDesc || '');
        return normName.includes(normalizedQuery) || normDesc.includes(normalizedQuery);
      })
      .slice(0, 3);
  }, [categories, normalizedQuery]);

  // Popular best-seller products shown when focused & empty
  const trendingProducts = useMemo(() => {
    return [...products]
      .filter((p) => p.stock > 0)
      .sort((a, b) => {
        const bestDiff = Number(b.isBestSeller) - Number(a.isBestSeller);
        if (bestDiff !== 0) return bestDiff;
        return (b.soldCount || 0) - (a.soldCount || 0);
      })
      .slice(0, 5);
  }, [products]);

  const activeProductsList = normalizedQuery ? productSuggestions : trendingProducts;

  // Reset active highlight when query or list changes
  useEffect(() => {
    setActiveIndex(-1);
  }, [normalizedQuery, open]);

  // Close dropdown on click outside
  useEffect(() => {
    if (!open) return;
    function handleOutsideClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [open]);

  // Cleanup active voice recognition on unmount
  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
    };
  }, []);

  function handleToggleVoiceSearch() {
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      setIsListening(false);
      return;
    }

    interface SpeechRecognitionResultLike {
      isFinal?: boolean;
      [index: number]: { transcript?: string };
    }
    interface SpeechRecognitionEventLike {
      results?: ArrayLike<SpeechRecognitionResultLike>;
    }
    interface SpeechRecognitionLike {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onstart: (() => void) | null;
      onresult: ((event: SpeechRecognitionEventLike) => void) | null;
      onerror: ((event?: { error?: string }) => void) | null;
      onend: (() => void) | null;
      start: () => void;
      stop: () => void;
    }
    type SpeechRecognitionCtor = new () => SpeechRecognitionLike;
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!Recognition) {
      setVoiceFeedback(
        isEn
          ? 'Voice search is not supported in this browser (try Chrome or Safari).'
          : 'البحث الصوتي غير مدعوم في هذا المتصفح (متاح على Chrome وSafari).'
      );
      window.setTimeout(() => setVoiceFeedback(null), 3200);
      return;
    }

    try {
      const rec = new Recognition();
      rec.lang = isEn ? 'en-US' : 'ar-EG';
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.onstart = () => {
        triggerHaptic('light');
        setIsListening(true);
        setVoiceFeedback(
          isEn
            ? 'Listening... try "oil under 100" or "rice"'
            : 'تحدّث الآن... مثال: «زيت أقل من 100 جنيه» أو «أرز ومنظفات»'
        );
      };
      rec.onresult = (event) => {
        const results = event.results;
        if (!results || results.length === 0) return;
        let combined = '';
        let hasFinal = false;
        for (let i = 0; i < results.length; i++) {
          const item = results[i];
          const text = item?.[0]?.transcript || '';
          combined += text;
          if (item?.isFinal) hasFinal = true;
        }
        const spoken = combined.trim();
        if (!spoken) return;

        if (!hasFinal) {
          setVoiceFeedback(isEn ? `Hearing: "${spoken}"...` : `جاري السماع: «${spoken}»...`);
          return;
        }

        triggerHaptic('success');
        const parsed = parseSpokenBudgetCommand(spoken);
        if (parsed.budget && onVoiceBudgetDetected) {
          onVoiceBudgetDetected(parsed.budget);
        }
        onChange(parsed.query);
        if (parsed.query) {
          recordSearchTerm(parsed.query);
          setOpen(true);
        }
        inputRef.current?.focus();
        setVoiceFeedback(
          parsed.budget
            ? isEn
              ? `Applied voice search & budget filter: "${spoken}"`
              : `تم تطبيق البحث الصوتي وفلتر الميزانية: «${spoken}»`
            : isEn
              ? `Searched for: "${spoken}"`
              : `تم التقاط: «${spoken}»`
        );
        window.setTimeout(() => setVoiceFeedback(null), 2600);
      };
      rec.onerror = (evt) => {
        setIsListening(false);
        const denied = evt?.error === 'not-allowed' || evt?.error === 'service-not-allowed';
        setVoiceFeedback(
          denied
            ? isEn
              ? 'Microphone permission was denied. Please allow mic access in browser settings.'
              : 'تم رفض إذن الميكروفون. يرجى تفعيله من إعدادات المتصفح والمحاولة مجدداً.'
            : isEn
              ? 'Could not hear clearly. Please try again.'
              : 'تعذر التقاط الصوت بوضوح. حاول التحدث بالقرب من الميكروفون مجدداً.'
        );
        window.setTimeout(() => setVoiceFeedback(null), 3200);
      };
      rec.onend = () => {
        setIsListening(false);
      };
      recognitionRef.current = rec;
      rec.start();
    } catch {
      setIsListening(false);
      setVoiceFeedback(
        isEn ? 'Could not start microphone right now.' : 'تعذر تشغيل الميكروفون حالياً.'
      );
      window.setTimeout(() => setVoiceFeedback(null), 2800);
    }
  }

  function recordSearchTerm(term: string) {
    const clean = term.trim();
    if (clean.length < 2) return;
    setRecentSearches((prev) => {
      const deduped = [clean, ...prev.filter((item) => item !== clean)].slice(
        0,
        MAX_RECENT_SEARCHES
      );
      saveRecentSearches(deduped);
      return deduped;
    });
  }

  function handleClearRecent() {
    setRecentSearches([]);
    saveRecentSearches([]);
  }

  function handlePickProduct(product: Product) {
    recordSearchTerm(trimmedQuery || product.name);
    setOpen(false);
    onSelectProduct(product);
  }

  function handlePickCategory(cat: StoreCategory) {
    recordSearchTerm(cat.nameAr);
    onChange('');
    setOpen(false);
    onSelectCategory(cat.id);
  }

  function handlePickRecent(term: string) {
    onChange(term);
    setOpen(true);
    inputRef.current?.focus();
  }

  function handleQuickAdd(e: React.MouseEvent, product: Product) {
    e.stopPropagation();
    if (product.stock <= 0) return;
    recordSearchTerm(trimmedQuery || product.name);
    onQuickAddProduct(product);
    setJustAddedId(product.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 1200);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setOpen(true);
      return;
    }

    if (e.key === 'Escape') {
      setOpen(false);
      return;
    }

    if (e.key === 'ArrowDown') {
      if (activeProductsList.length === 0) return;
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % activeProductsList.length);
      return;
    }

    if (e.key === 'ArrowUp') {
      if (activeProductsList.length === 0) return;
      e.preventDefault();
      setActiveIndex((prev) =>
        prev <= 0 ? activeProductsList.length - 1 : prev - 1
      );
      return;
    }

    if (e.key === 'Enter') {
      if (open && activeIndex >= 0 && activeIndex < activeProductsList.length) {
        e.preventDefault();
        handlePickProduct(activeProductsList[activeIndex]);
      } else if (trimmedQuery) {
        recordSearchTerm(trimmedQuery);
        setOpen(false);
      }
    }
  }

  return (
    <div ref={containerRef} className="relative flex-1 min-w-0">
      <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 absolute right-2.5 sm:right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        aria-controls="sanad-search-autocomplete-listbox"
        aria-label="ابحث عن منتج مع اقتراحات تلقائية"
        value={value}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onKeyDown={handleKeyDown}
        placeholder={isListening ? 'جاري الاستماع لصوتك...' : 'ابحث عن منتج أو قسم...'}
        className={`w-full text-xs sm:text-sm pr-8 sm:pr-9 ${
          onOpenBarcodeScanner ? (value ? 'pl-20 sm:pl-22' : 'pl-14 sm:pl-16') : value ? 'pl-14' : 'pl-9'
        } py-2 bg-[#F8F9FA] border rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white focus:ring-2 focus:ring-amber-100 transition-all ${
          isListening ? 'border-rose-400 ring-2 ring-rose-100' : 'border-slate-200'
        }`}
      />
      <div className="absolute left-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
        {value && (
          <button
            type="button"
            onClick={() => {
              onChange('');
              inputRef.current?.focus();
              setOpen(true);
            }}
            aria-label="مسح البحث"
            className="p-1 text-slate-400 hover:text-[#13202C] rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={handleToggleVoiceSearch}
          aria-label={
            isListening
              ? isEn
                ? 'Stop voice search'
                : 'إيقاف البحث الصوتي'
              : isEn
                ? 'Voice search'
                : 'بحث بالصوت (عربي)'
          }
          title={
            isListening
              ? isEn
                ? 'Stop listening'
                : 'إيقاف الاستماع'
              : isEn
                ? 'Speak to search (e.g., oil under 100)'
                : 'ابحث بصوتك بالعربية (مثال: زيت أقل من 100 جنيه)'
          }
          className={`p-1 sm:p-1.5 rounded-md transition-colors cursor-pointer ${
            isListening
              ? 'bg-rose-600 text-white animate-pulse ring-2 ring-rose-300'
              : 'text-[#C86D24] bg-amber-50/80 hover:bg-[#C86D24] hover:text-white'
          }`}
        >
          {isListening ? <MicOff className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Mic className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
        </button>

        {onOpenBarcodeScanner && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setOpen(false);
              onOpenBarcodeScanner();
            }}
            aria-label="مسح باركود المنتج بالكاميرا"
            title="مسح باركود المنتج بالكاميرا"
            className="p-1 sm:p-1.5 text-slate-500 hover:text-[#C86D24] hover:bg-amber-50 rounded-md transition-colors cursor-pointer"
          >
            <ScanBarcode className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        )}
      </div>

      {voiceFeedback && (
        <div
          role="status"
          aria-live="polite"
          className="absolute right-0 left-0 top-[calc(100%+4px)] z-50 px-3 py-1.5 rounded-lg bg-[#13202C] text-white text-[11px] font-semibold shadow-md"
        >
          {voiceFeedback}
        </div>
      )}

      {/* Instant Autocomplete Popover */}
      {open && (
        <div
          id="sanad-search-autocomplete-listbox"
          role="listbox"
          aria-label="اقتراحات البحث التلقائية"
          className="absolute right-0 left-0 sm:left-auto sm:w-[400px] lg:w-[430px] top-[calc(100%+6px)] z-50 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden"
        >
          {/* MODE 1: Focused with Empty Query -> Recent Searches + Trending Products */}
          {!normalizedQuery ? (
            <div className="divide-y divide-slate-100 max-h-[70vh] overflow-y-auto">
              {recentSearches.length > 0 && (
                <div className="p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                      <Clock className="w-3.5 h-3.5 text-[#C86D24]" />
                      <span>عمليات البحث الأخيرة</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleClearRecent}
                      className="text-[11px] font-semibold text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                    >
                      مسح الكل
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {recentSearches.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => handlePickRecent(term)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#13202C] bg-slate-50 hover:bg-amber-50 hover:text-[#B45309] border border-slate-200 hover:border-amber-200 rounded-lg transition-colors cursor-pointer"
                      >
                        <ArrowUpLeft className="w-3 h-3 text-slate-400" />
                        <span>{term}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="p-2.5 space-y-1">
                <div className="px-2 py-1 inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                  <TrendingUp className="w-3.5 h-3.5 text-[#C86D24]" />
                  <span>منتجات شائعة ومقترحة لك</span>
                </div>
                {trendingProducts.map((product, idx) => {
                  const unitPrice = calculateFinalUnitPrice(product.basePrice, paymentMethod);
                  const isHighlighted = idx === activeIndex;
                  const isAdded = justAddedId === product.id;
                  return (
                    <div
                      key={product.id}
                      role="option"
                      aria-selected={isHighlighted}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handlePickProduct(product)}
                      className={`flex items-center gap-3 p-2 rounded-xl transition-colors cursor-pointer ${
                        isHighlighted ? 'bg-amber-50/90' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-100 border border-slate-200/70 shrink-0">
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-[#13202C] truncate">
                          {product.name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          {getCategoryName(product.category)}
                          {isWeightBasedProduct(product) ? ' · بالكيلو' : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono-nums text-xs font-extrabold text-[#13202C]">
                          {formatEGP(unitPrice)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => handleQuickAdd(e, product)}
                          aria-label={`إضافة ${product.name} للسلة`}
                          title="إضافة سريعة للسلة"
                          className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                            isAdded
                              ? 'bg-emerald-600 text-white'
                              : 'bg-amber-50 text-[#C86D24] border border-amber-200 hover:bg-[#C86D24] hover:text-white'
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* MODE 2: Live Autocomplete Results while Typing */
            <div className="divide-y divide-slate-100 max-h-[72vh] overflow-y-auto">
              {/* Matched Departments */}
              {matchedCategories.length > 0 && (
                <div className="p-3 bg-slate-50/70 space-y-2">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                    <FolderOpen className="w-3.5 h-3.5 text-[#C86D24]" />
                    <span>أقسام مطابقة</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {matchedCategories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handlePickCategory(cat)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-[#C86D24] hover:bg-amber-50/60 text-xs font-semibold text-[#13202C] transition-colors cursor-pointer"
                      >
                        <img
                          src={cat.imageUrl}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-4 h-4 rounded object-cover"
                        />
                        <span>{cat.nameAr}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Matched Products List */}
              {productSuggestions.length === 0 ? (
                <div className="p-6 text-center space-y-1.5">
                  <div className="text-sm font-bold text-[#13202C]">
                    لا توجد منتجات مطابقة لـ «{trimmedQuery}»
                  </div>
                  <p className="text-xs text-slate-500">
                    جرّب كلمة أقصر أو ابحث باسم القسم مثل: سكر، زيت، لحوم، أرز، منظفات
                  </p>
                </div>
              ) : (
                <div className="p-2 space-y-1">
                  <div className="px-2 py-1 flex items-center justify-between text-[11px] font-bold text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#C86D24]" />
                      <span>اقتراحات المنتجات</span>
                    </span>
                    <span className="font-mono-nums text-[#C86D24]">
                      {totalMatchedProducts} نتيجة
                    </span>
                  </div>

                  {productSuggestions.map((product, idx) => {
                    const unitPrice = calculateFinalUnitPrice(product.basePrice, paymentMethod);
                    const isHighlighted = idx === activeIndex;
                    const outOfStock = product.stock <= 0;
                    const isAdded = justAddedId === product.id;

                    return (
                      <div
                        key={product.id}
                        role="option"
                        aria-selected={isHighlighted}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => handlePickProduct(product)}
                        className={`flex items-center gap-3 p-2 rounded-xl transition-colors cursor-pointer ${
                          isHighlighted
                            ? 'bg-amber-50/90 ring-1 ring-amber-200'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="w-11 h-11 rounded-lg overflow-hidden bg-slate-100 border border-slate-200/70 shrink-0">
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="text-xs sm:text-[13px] font-semibold text-[#13202C] truncate">
                            <HighlightedTitle text={product.name} query={trimmedQuery} />
                          </div>
                          <div className="flex items-center flex-wrap gap-1.5 mt-0.5 text-[11px] text-slate-500">
                            <span className="truncate">{getCategoryName(product.category)}</span>
                            {product.unitLabel && (
                              <>
                                <span className="text-slate-300">·</span>
                                <span className="truncate">{product.unitLabel}</span>
                              </>
                            )}
                            {product.isOnOffer && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-50 text-[#B45309] border border-amber-200 text-[10px] font-bold">
                                <Tag className="w-2.5 h-2.5" />
                                <span>عرض</span>
                              </span>
                            )}
                            {outOfStock && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 text-[10px] font-bold">
                                نفد المخزون
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-left">
                            <div className="font-mono-nums text-xs font-extrabold text-[#13202C]">
                              {formatEGP(unitPrice)}
                            </div>
                          </div>
                          {!outOfStock && (
                            <button
                              type="button"
                              onClick={(e) => handleQuickAdd(e, product)}
                              aria-label={`إضافة ${product.name} للسلة`}
                              title="إضافة سريعة للسلة"
                              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                                isAdded
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-amber-50 text-[#C86D24] border border-amber-200 hover:bg-[#C86D24] hover:text-white'
                              }`}
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Footer: View all matched products in main grid */}
              {totalMatchedProducts > 0 && (
                <div className="p-2.5 bg-slate-50/80">
                  <button
                    type="button"
                    onClick={() => {
                      recordSearchTerm(trimmedQuery);
                      setOpen(false);
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-white hover:bg-amber-50 text-xs font-bold text-[#C86D24] border border-amber-200 transition-colors cursor-pointer"
                  >
                    عرض جميع نتائج البحث ({totalMatchedProducts} منتج)
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

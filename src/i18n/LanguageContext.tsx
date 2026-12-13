import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { translateArabicToEnglish } from './arToEnDictionary';

export type AppLanguage = 'ar' | 'en';

const LANG_STORAGE_KEY = 'sanad_lang_v1';

declare global {
  interface Window {
    __sanadLang?: AppLanguage;
  }
}

export function getStoredLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'ar';
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en') return 'en';
  } catch {
    // Ignore storage errors
  }
  return 'ar';
}

export function getCurrentLanguage(): AppLanguage {
  if (typeof window !== 'undefined' && (window.__sanadLang === 'ar' || window.__sanadLang === 'en')) {
    return window.__sanadLang;
  }
  return getStoredLanguage();
}

export function applyLanguageToDocument(lang: AppLanguage): void {
  if (typeof window !== 'undefined') {
    window.__sanadLang = lang;
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage errors
    }
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.classList.toggle('lang-en', lang === 'en');
  }
}

interface LanguageContextValue {
  lang: AppLanguage;
  isEn: boolean;
  isAr: boolean;
  dir: 'rtl' | 'ltr';
  setLang: (next: AppLanguage) => void;
  toggleLang: () => void;
  t: (arText: string, enText?: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'ar',
  isEn: false,
  isAr: true,
  dir: 'rtl',
  setLang: () => {},
  toggleLang: () => {},
  t: (arText) => arText,
});

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'TEXTAREA']);
const TRANSLATABLE_ATTRS = ['placeholder', 'title', 'aria-label'] as const;

interface SavedTextRecord {
  original: string;
  translated: string;
}

const trackedTextNodes = new Set<Text>();
const textOriginals = new WeakMap<Text, SavedTextRecord>();
const trackedAttrElements = new Set<Element>();
const attrOriginals = new WeakMap<Element, Record<string, SavedTextRecord>>();

function shouldSkipElement(el: Element | null): boolean {
  if (!el) return true;
  if (SKIP_TAGS.has(el.tagName)) return true;
  if (el.closest('[data-no-translate="true"]')) return true;
  return false;
}

function translateTextNodeInPlace(node: Text): void {
  const parent = node.parentElement;
  if (shouldSkipElement(parent)) return;
  const current = node.nodeValue;
  if (!current || !/[\u0600-\u06FF]/.test(current)) return;

  const translated = translateArabicToEnglish(current);
  if (translated !== current) {
    textOriginals.set(node, { original: current, translated });
    trackedTextNodes.add(node);
    node.nodeValue = translated;
  }
}

function translateElementAttrsInPlace(el: Element): void {
  if (shouldSkipElement(el)) return;
  for (const attr of TRANSLATABLE_ATTRS) {
    const val = el.getAttribute(attr);
    if (!val || !/[\u0600-\u06FF]/.test(val)) continue;
    const translated = translateArabicToEnglish(val);
    if (translated !== val) {
      const existing = attrOriginals.get(el) || {};
      existing[attr] = { original: val, translated };
      attrOriginals.set(el, existing);
      trackedAttrElements.add(el);
      el.setAttribute(attr, translated);
    }
  }
}

function translateSubtreeToEnglish(root: Node): void {
  if (root.nodeType === Node.TEXT_NODE) {
    translateTextNodeInPlace(root as Text);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE) return;

  const rootEl = root as Element;
  if (shouldSkipElement(rootEl)) return;
  translateElementAttrsInPlace(rootEl);

  const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let current: Node | null = walker.nextNode();
  while (current) {
    if (current.nodeType === Node.TEXT_NODE) {
      translateTextNodeInPlace(current as Text);
    } else if (current.nodeType === Node.ELEMENT_NODE) {
      translateElementAttrsInPlace(current as Element);
    }
    current = walker.nextNode();
  }
}

function restoreTrackedNodesToArabic(): void {
  for (const node of trackedTextNodes) {
    if (!node.isConnected) continue;
    const rec = textOriginals.get(node);
    if (rec && node.nodeValue === rec.translated) {
      node.nodeValue = rec.original;
    }
  }
  trackedTextNodes.clear();

  for (const el of trackedAttrElements) {
    if (!el.isConnected) continue;
    const map = attrOriginals.get(el);
    if (!map) continue;
    for (const [attr, rec] of Object.entries(map)) {
      if (el.getAttribute(attr) === rec.translated) {
        el.setAttribute(attr, rec.original);
      }
    }
  }
  trackedAttrElements.clear();
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(() => {
    const initial = getStoredLanguage();
    applyLanguageToDocument(initial);
    return initial;
  });

  const setLang = useCallback((next: AppLanguage) => {
    applyLanguageToDocument(next);
    setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next: AppLanguage = prev === 'ar' ? 'en' : 'ar';
      applyLanguageToDocument(next);
      return next;
    });
  }, []);

  // Run automatic React-safe DOM translation layer when English is active,
  // and cleanly restore original Arabic nodes when switched back to Arabic.
  useEffect(() => {
    applyLanguageToDocument(lang);
    const rootEl = document.getElementById('root');
    if (!rootEl) return;

    if (lang === 'ar') {
      restoreTrackedNodesToArabic();
      return;
    }

    let isTranslating = false;
    const runPass = (nodes: Node[]) => {
      if (isTranslating) return;
      isTranslating = true;
      try {
        for (const n of nodes) {
          translateSubtreeToEnglish(n);
        }
      } finally {
        isTranslating = false;
      }
    };

    // Initial full pass on next animation frame after React renders
    const rafId = window.requestAnimationFrame(() => {
      runPass([rootEl]);
    });

    const observer = new MutationObserver((mutations) => {
      if (isTranslating) return;
      const targets: Node[] = [];
      for (const m of mutations) {
        if (m.type === 'characterData' && m.target) {
          targets.push(m.target);
        } else if (m.type === 'childList') {
          m.addedNodes.forEach((n) => targets.push(n));
        } else if (m.type === 'attributes' && m.target) {
          targets.push(m.target);
        }
      }
      if (targets.length > 0) {
        runPass(targets);
      }
    });

    observer.observe(rootEl, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['placeholder', 'title', 'aria-label'],
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [lang]);

  const t = useCallback(
    (arText: string, enText?: string) => {
      if (lang === 'ar') return arText;
      if (enText !== undefined) return enText;
      return translateArabicToEnglish(arText);
    },
    [lang]
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      isEn: lang === 'en',
      isAr: lang === 'ar',
      dir: lang === 'ar' ? 'rtl' : 'ltr',
      setLang,
      toggleLang,
      t,
    }),
    [lang, setLang, toggleLang, t]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

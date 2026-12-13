import { useCallback, useEffect, useState } from 'react';
import {
  applySiteTheme,
  getStoredSiteTheme,
  SITE_THEME_EVENT,
  SiteThemeColor,
} from '../utils/appExperience';

/**
 * Manages persisted dominant site theme color (default: orange) and keeps
 * all picker instances synchronized across header and sidebar.
 */
export function useSiteTheme(): {
  siteTheme: SiteThemeColor;
  setSiteTheme: (theme: SiteThemeColor) => void;
} {
  const [siteTheme, setSiteThemeState] = useState<SiteThemeColor>(() => getStoredSiteTheme());

  useEffect(() => {
    const handleExternalChange = (e: Event) => {
      const next = (e as CustomEvent<SiteThemeColor>).detail;
      if (next) {
        setSiteThemeState(next);
      }
    };
    window.addEventListener(SITE_THEME_EVENT, handleExternalChange);
    return () => window.removeEventListener(SITE_THEME_EVENT, handleExternalChange);
  }, []);

  const setSiteTheme = useCallback((next: SiteThemeColor) => {
    setSiteThemeState(next);
    applySiteTheme(next);
  }, []);

  return { siteTheme, setSiteTheme };
}

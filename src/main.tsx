import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {
  applyDarkMode,
  applySiteTheme,
  getStoredDarkMode,
  getStoredSiteTheme,
} from './utils/appExperience';
import { applyLanguageToDocument, getStoredLanguage, LanguageProvider } from './i18n/LanguageContext';
import { initNativeAndroidBridge, isNativePlatform } from './utils/nativeAndroid';

// Apply saved site theme color, dark mode & language preferences before first paint
applySiteTheme(getStoredSiteTheme());
applyDarkMode(getStoredDarkMode());
applyLanguageToDocument(getStoredLanguage());
initNativeAndroidBridge();

// Google Maps Platform Tier 1 quota & auth failure detection (Case A Demo Key defense)
(window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};
const __origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  __origConsoleError.apply(console, args);
  const msg = args.map((a) => String(a)).join(' ');
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
};

declare global {
  interface Window {
    __sanadApplySwUpdate?: () => Promise<void>;
    __sanadSwUpdateReady?: boolean;
  }
}

// Register Service Worker on web/PWA only (native Android uses Capacitor bundled assets)
if (!isNativePlatform() && 'serviceWorker' in navigator) {
  let activeRegistration: ServiceWorkerRegistration | null = null;

  const notifyUpdateReady = () => {
    window.__sanadSwUpdateReady = true;
    window.dispatchEvent(new CustomEvent('sanad-sw-update-available'));
  };

  navigator.serviceWorker
    .register('/sw.js', { scope: '/' })
    .then((registration) => {
      activeRegistration = registration;
      if (registration.waiting) {
        notifyUpdateReady();
      }
      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            notifyUpdateReady();
          }
        });
      });
      // Periodically check for app updates every 30 minutes while open
      window.setInterval(() => {
        registration.update().catch(() => {});
      }, 30 * 60 * 1000);
    })
    .catch(() => {});

  window.__sanadApplySwUpdate = async () => {
    if (activeRegistration?.waiting) {
      activeRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
    }
    window.location.reload();
  };
}

createRoot(document.getElementById('root')!).render(
  <LanguageProvider>
    <App />
  </LanguageProvider>
);

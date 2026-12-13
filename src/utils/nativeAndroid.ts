import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';

export const isNativePlatform = (): boolean => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

export const initNativeAndroidBridge = (): void => {
  if (!isNativePlatform()) return;

  StatusBar.setBackgroundColor({ color: '#13202C' }).catch(() => {});
  StatusBar.setStyle({ style: Style.Dark }).catch(() => {});

  window.setTimeout(() => {
    SplashScreen.hide().catch(() => {});
  }, 300);

  CapApp.addListener('backButton', ({ canGoBack }) => {
    const backEvent = new CustomEvent('sanad:hardware-back', { cancelable: true });
    window.dispatchEvent(backEvent);
    if (backEvent.defaultPrevented) {
      return;
    }
    const hash = window.location.hash || '';
    const isHomeHash = hash === '' || hash === '#' || hash === '#/';
    if (canGoBack) {
      window.history.back();
      return;
    }
    if (!isHomeHash) {
      window.location.hash = '#/';
      return;
    }
    CapApp.exitApp().catch(() => {});
  }).catch(() => {});
};

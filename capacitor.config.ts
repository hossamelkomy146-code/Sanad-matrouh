/**
 * Capacitor configuration for packaging Sanad (سند) into native
 * Google Play (Android .apk / .aab) and Apple App Store (iOS .ipa) builds.
 *
 * Local Android build workflow:
 *   npm run android:sync
 *   npm run android:open   (or run Gradle assembleDebug / bundleRelease inside android/)
 */
const config = {
  appId: 'com.amwajmall.sanad',
  appName: 'سند',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    iosScheme: 'https',
    allowNavigation: [
      '*.firebaseapp.com',
      '*.googleapis.com',
      '*.gstatic.com',
      'accounts.google.com',
    ],
  },
  android: {
    backgroundColor: '#13202C',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  ios: {
    backgroundColor: '#13202C',
    contentInset: 'automatic',
    scrollEnabled: true,
    limitsNavigationsToAppBoundDomains: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1800,
      launchAutoHide: true,
      backgroundColor: '#F4F5F6',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#13202C',
    },
  },
};

export default config;

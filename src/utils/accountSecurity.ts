import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  PaymentMethod,
  SecurityEmailAlertStatus,
  UserActivityActionType,
  UserActivityCategory,
  UserActivityStatus,
  UserDeviceType,
  UserLinkedDevice,
  UserLoginMethod,
  UserProfile,
} from '../types';

const DEVICE_ID_STORAGE_KEY = 'sanad_linked_device_id_v1';
const LOGIN_AUDITED_SESSION_PREFIX = 'sanad_login_audited_session_v1_';
const SECURITY_ALERT_PREFS_PREFIX = 'sanad_security_alert_prefs_v1_';

export interface SecurityAlertPreferences {
  inAppEnabled: boolean;
  pushEnabled: boolean;
  emailEnabled: boolean;
  alertEmail: string;
}

const DEFAULT_SECURITY_ALERT_PREFS: SecurityAlertPreferences = {
  inAppEnabled: true,
  pushEnabled: true,
  emailEnabled: true,
  alertEmail: '',
};

export interface CurrentDeviceSnapshot {
  deviceId: string;
  deviceName: string;
  deviceType: UserDeviceType;
  osName: string;
  browserName: string;
  locationLabel: string;
  timezone: string;
}

export interface RegisterDeviceAuditResult {
  deviceId: string;
  deviceName: string;
  locationLabel: string;
  isNewDevice: boolean;
  isNewLocation: boolean;
  isUnrecognizedAlert: boolean;
  logId: string | null;
}

function generateSafeDeviceId(): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `dev_${hex}`;
}

export function getOrCreateCurrentDeviceId(): string {
  if (typeof window === 'undefined') return 'dev_server_000000';
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const created = generateSafeDeviceId();
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return generateSafeDeviceId();
  }
}

function detectDeviceDetails(): {
  deviceType: UserDeviceType;
  osName: string;
  browserName: string;
  deviceName: string;
} {
  if (typeof navigator === 'undefined') {
    return {
      deviceType: 'desktop',
      osName: 'Web',
      browserName: 'Browser',
      deviceName: 'متصفح ويب',
    };
  }

  const ua = navigator.userAgent || '';
  const isIPad =
    /iPad/i.test(ua) || (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);
  const isTablet = isIPad || (/Android/i.test(ua) && !/Mobile/i.test(ua)) || /Tablet/i.test(ua);
  const isMobile = !isTablet && /iPhone|iPod|Android.*Mobile|Windows Phone|Mobile/i.test(ua);

  const deviceType: UserDeviceType = isTablet ? 'tablet' : isMobile ? 'mobile' : 'desktop';

  let osName = 'نظام غير محدد';
  if (/iPhone|iPod/i.test(ua)) osName = 'iOS (iPhone)';
  else if (isIPad) osName = 'iPadOS';
  else if (/Android/i.test(ua)) osName = 'Android';
  else if (/Windows NT/i.test(ua)) osName = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) osName = 'macOS';
  else if (/Linux/i.test(ua)) osName = 'Linux';
  else if (/CrOS/i.test(ua)) osName = 'ChromeOS';

  let browserName = 'متصفح';
  if (/EdgA?|Edge/i.test(ua)) browserName = 'Microsoft Edge';
  else if (/OPR|Opera/i.test(ua)) browserName = 'Opera';
  else if (/SamsungBrowser/i.test(ua)) browserName = 'Samsung Internet';
  else if (/Firefox|FxiOS/i.test(ua)) browserName = 'Firefox';
  else if (/Chrome|CriOS/i.test(ua) && !/Edg/i.test(ua)) browserName = 'Google Chrome';
  else if (/Safari/i.test(ua) && !/Chrome|CriOS/i.test(ua)) browserName = 'Safari';

  const deviceName = `${browserName} على ${osName}`.slice(0, 120);
  return { deviceType, osName, browserName, deviceName };
}

const TIMEZONE_ARABIC_LABELS: Record<string, string> = {
  'Africa/Cairo': 'مصر — القاهرة / مطروح (Africa/Cairo)',
  'Asia/Riyadh': 'السعودية (Asia/Riyadh)',
  'Asia/Dubai': 'الإمارات (Asia/Dubai)',
  'Asia/Kuwait': 'الكويت (Asia/Kuwait)',
  'Asia/Qatar': 'قطر (Asia/Qatar)',
  'Asia/Amman': 'الأردن (Asia/Amman)',
  'Africa/Tripoli': 'ليبيا (Africa/Tripoli)',
  'Europe/London': 'المملكة المتحدة (Europe/London)',
  'Europe/Paris': 'فرنسا (Europe/Paris)',
  'Europe/Berlin': 'ألمانيا (Europe/Berlin)',
  'America/New_York': 'الولايات المتحدة (America/New_York)',
  'America/Los_Angeles': 'الولايات المتحدة (America/Los_Angeles)',
};

export function resolveCurrentLocationSignature(userProfile?: UserProfile | null): {
  timezone: string;
  locationLabel: string;
} {
  let timezone = 'Africa/Cairo';
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && tz.length >= 2 && tz.length <= 80) {
      timezone = tz;
    }
  } catch {
    // Fallback to Africa/Cairo
  }

  let locationLabel = TIMEZONE_ARABIC_LABELS[timezone] || `المنطقة الزمنية (${timezone})`;

  // If user is in Africa/Cairo and their profile address mentions Matrouh or another governorate, keep clean city context
  const addr = (userProfile?.detailedAddress || '').trim();
  if (timezone === 'Africa/Cairo' && addr.length >= 4) {
    if (/مطروح|مرسى مطروح|العلمين|الضبعة|سيوة|السلوم/i.test(addr)) {
      locationLabel = 'مرسى مطروح، مصر (Africa/Cairo)';
    } else if (/إسكندرية|الإسكندرية|اسكندرية/i.test(addr)) {
      locationLabel = 'الإسكندرية، مصر (Africa/Cairo)';
    } else if (/القاهرة|الجيزة|المعادي|مدينة نصر|أكتوبر/i.test(addr)) {
      locationLabel = 'القاهرة الكبرى، مصر (Africa/Cairo)';
    }
  }

  return {
    timezone: timezone.slice(0, 80),
    locationLabel: locationLabel.slice(0, 140),
  };
}

export function getCurrentDeviceSnapshot(userProfile?: UserProfile | null): CurrentDeviceSnapshot {
  const deviceId = getOrCreateCurrentDeviceId();
  const { deviceName, deviceType, osName, browserName } = detectDeviceDetails();
  const { timezone, locationLabel } = resolveCurrentLocationSignature(userProfile);
  return {
    deviceId,
    deviceName,
    deviceType,
    osName,
    browserName,
    locationLabel,
    timezone,
  };
}

export function resolveFirebaseLoginMethod(
  providerData?: Array<{ providerId?: string }> | null
): UserLoginMethod {
  if (!Array.isArray(providerData) || providerData.length === 0) return 'session';
  const ids = providerData.map((p) => p?.providerId || '');
  if (ids.includes('google.com')) return 'google';
  if (ids.includes('phone')) return 'phone';
  if (ids.includes('password')) return 'password';
  return 'session';
}

export function getSecurityAlertPreferences(
  uid: string | null,
  fallbackEmail?: string | null
): SecurityAlertPreferences {
  const base: SecurityAlertPreferences = {
    ...DEFAULT_SECURITY_ALERT_PREFS,
    alertEmail: (fallbackEmail || '').trim(),
  };
  if (!uid || typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(`${SECURITY_ALERT_PREFS_PREFIX}${uid}`);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<SecurityAlertPreferences>;
    return {
      inAppEnabled: typeof parsed.inAppEnabled === 'boolean' ? parsed.inAppEnabled : true,
      pushEnabled: typeof parsed.pushEnabled === 'boolean' ? parsed.pushEnabled : true,
      emailEnabled: typeof parsed.emailEnabled === 'boolean' ? parsed.emailEnabled : true,
      alertEmail:
        typeof parsed.alertEmail === 'string' && parsed.alertEmail.trim().length > 0
          ? parsed.alertEmail.trim()
          : base.alertEmail,
    };
  } catch {
    return base;
  }
}

export function saveSecurityAlertPreferences(
  uid: string | null,
  prefs: SecurityAlertPreferences
): void {
  if (!uid || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${SECURITY_ALERT_PREFS_PREFIX}${uid}`,
      JSON.stringify({
        inAppEnabled: Boolean(prefs.inAppEnabled),
        pushEnabled: Boolean(prefs.pushEnabled),
        emailEnabled: Boolean(prefs.emailEnabled),
        alertEmail: (prefs.alertEmail || '').trim().slice(0, 160),
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function buildSecurityAlertMailtoHref(params: {
  recipientEmail: string;
  deviceName: string;
  locationLabel: string;
  detectedAtLabel: string;
  isNewDevice: boolean;
  isNewLocation: boolean;
}): string {
  const email = params.recipientEmail.trim();
  const reason =
    params.isNewDevice && params.isNewLocation
      ? 'جهاز جديد وموقع جغرافي جديد'
      : params.isNewLocation
        ? 'موقع جغرافي جديد'
        : 'جهاز غير معروف مسبقاً';

  const subject = `تنبيه أمان من متجر سند — تسجيل دخول من ${reason}`;
  const body = [
    'مرحباً،',
    '',
    `تم رصد عملية تسجيل دخول إلى حسابك في منصة سند من ${reason}:`,
    `- الجهاز: ${params.deviceName}`,
    `- الموقع / المنطقة الزمنية: ${params.locationLabel}`,
    `- التوقيت: ${params.detectedAtLabel}`,
    '',
    'إذا كنت أنت من قمت بتسجيل الدخول يمكنك تجاهل هذا التنبيه.',
    'أما إذا لم تتعرف على هذا النشاط، نرجو فتح صفحة «سجل النشاط والأجهزة المرتبطة» في حسابك لتسجيل الخروج من الجهاز فوراً وتغيير كلمة المرور.',
    '',
    'فريق أمان منصة سند للتوريدات',
  ].join('\n');

  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/**
 * Writes an audit entry to `users/{uid}/activityLogs/{logId}` strictly conforming
 * to Firestore validation rules. Never throws to break user workflows.
 */
export async function logUserActivity(
  uid: string | null | undefined,
  params: {
    category: UserActivityCategory;
    actionType: UserActivityActionType;
    title: string;
    details?: string;
    status?: UserActivityStatus;
    amountEgp?: number;
    paymentMethod?: PaymentMethod | '';
    orderNumber?: string;
    isUnrecognizedAlert?: boolean;
    alertAcknowledged?: boolean;
    emailAlertStatus?: SecurityEmailAlertStatus;
    userProfile?: UserProfile | null;
  }
): Promise<string | null> {
  if (!uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) return null;

  const snap = getCurrentDeviceSnapshot(params.userProfile);
  const logId = `act_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const cleanTitle = params.title.trim().slice(0, 160);
  if (cleanTitle.length < 2) return null;

  const payload: Record<string, unknown> = {
    userId: uid,
    category: params.category,
    actionType: params.actionType,
    title: cleanTitle,
    details: (params.details || '').trim().slice(0, 500),
    status: params.status || 'success',
    deviceId: snap.deviceId.slice(0, 64),
    deviceName: snap.deviceName.slice(0, 120),
    locationLabel: snap.locationLabel.slice(0, 140),
    isUnrecognizedAlert: Boolean(params.isUnrecognizedAlert),
    alertAcknowledged: Boolean(params.alertAcknowledged),
    emailAlertStatus: params.emailAlertStatus || 'none',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (typeof params.amountEgp === 'number' && Number.isFinite(params.amountEgp)) {
    payload.amountEgp = Math.max(0, Math.min(1000000, Math.round(params.amountEgp * 100) / 100));
  }
  if (params.paymentMethod !== undefined) {
    payload.paymentMethod = params.paymentMethod;
  }
  if (params.orderNumber && params.orderNumber.trim().length > 0) {
    payload.orderNumber = params.orderNumber.trim().slice(0, 40);
  }

  try {
    await setDoc(doc(db, 'users', uid, 'activityLogs', logId), payload);
    return logId;
  } catch (err) {
    console.warn('Activity log write skipped:', err);
    return null;
  }
}

/**
 * Registers or refreshes the current device under `users/{uid}/devices/{deviceId}`,
 * compares it against previously linked devices & geographic timezones/locations,
 * and records a login activity entry (flagging unrecognized device/location alerts).
 */
export async function registerDeviceAndAuditLogin(params: {
  uid: string;
  loginMethod: UserLoginMethod;
  userProfile?: UserProfile | null;
  forceLog?: boolean;
}): Promise<RegisterDeviceAuditResult | null> {
  const { uid, loginMethod, userProfile, forceLog = false } = params;
  if (!uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) return null;

  const snap = getCurrentDeviceSnapshot(userProfile);
  const sessionKey = `${LOGIN_AUDITED_SESSION_PREFIX}${uid}_${snap.deviceId}`;

  try {
    const devicesCol = collection(db, 'users', uid, 'devices');
    const existingSnap = await getDocs(devicesCol);
    const existingDevices: UserLinkedDevice[] = existingSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<UserLinkedDevice, 'id'>),
    }));

    const existingCurrent = existingDevices.find((d) => d.deviceId === snap.deviceId);
    const otherKnownDevices = existingDevices.filter((d) => d.deviceId !== snap.deviceId);
    const knownTimezones = new Set(
      existingDevices.map((d) => (d.timezone || '').trim()).filter(Boolean)
    );
    const knownLocations = new Set(
      existingDevices.map((d) => (d.locationLabel || '').trim()).filter(Boolean)
    );

    const hasPreviousHistory = existingDevices.length > 0;
    const isNewDevice = hasPreviousHistory && !existingCurrent;
    const isNewLocation =
      hasPreviousHistory &&
      knownTimezones.size > 0 &&
      !knownTimezones.has(snap.timezone) &&
      !knownLocations.has(snap.locationLabel);
    const isUnrecognizedAlert = isNewDevice || isNewLocation;

    const deviceDocRef = doc(db, 'users', uid, 'devices', snap.deviceId);

    if (!existingCurrent) {
      await setDoc(deviceDocRef, {
        deviceId: snap.deviceId,
        userId: uid,
        deviceName: snap.deviceName,
        deviceType: snap.deviceType,
        osName: snap.osName,
        browserName: snap.browserName,
        locationLabel: snap.locationLabel,
        timezone: snap.timezone,
        loginMethod,
        trusted: !isNewDevice,
        revoked: false,
        lastActiveAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (existingCurrent.revoked) {
      // Fresh authenticated session re-authorizes this device cleanly
      await updateDoc(deviceDocRef, {
        deviceName: snap.deviceName,
        deviceType: snap.deviceType,
        osName: snap.osName,
        browserName: snap.browserName,
        locationLabel: snap.locationLabel,
        timezone: snap.timezone,
        loginMethod,
        trusted: false,
        revoked: false,
        revokedByDeviceId: '',
        lastActiveAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(deviceDocRef, {
        deviceName: snap.deviceName,
        deviceType: snap.deviceType,
        osName: snap.osName,
        browserName: snap.browserName,
        locationLabel: snap.locationLabel,
        timezone: snap.timezone,
        loginMethod,
        trusted: existingCurrent.trusted,
        lastActiveAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    let alreadyAuditedThisSession = false;
    try {
      alreadyAuditedThisSession =
        !forceLog && window.sessionStorage.getItem(sessionKey) === '1';
    } catch {
      alreadyAuditedThisSession = false;
    }

    let logId: string | null = null;
    if (!alreadyAuditedThisSession || isUnrecognizedAlert) {
      const actionType: UserActivityActionType = isNewLocation
        ? 'new_location_login'
        : isNewDevice
          ? 'new_device_login'
          : 'login_success';

      const title =
        isNewDevice && isNewLocation
          ? 'تنبيه أمان: تسجيل دخول من جهاز وموقع جغرافي جديد'
          : isNewLocation
            ? 'تنبيه أمان: تسجيل دخول من موقع جغرافي جديد'
            : isNewDevice
              ? 'تنبيه أمان: تسجيل دخول من جهاز جديد غير معروف'
              : 'تسجيل دخول ناجح إلى حسابك';

      const details = isUnrecognizedAlert
        ? `تم تسجيل الدخول عبر ${snap.deviceName} (${snap.locationLabel}) بينما توجد ${otherKnownDevices.length} أجهزة أخرى مرتبطة سابقاً بحسابك. راجع الأجهزة المرتبطة إذا لم تكن أنت.`
        : `تم تسجيل الدخول من جهازك «${snap.deviceName}» — الموقع التقريبي: ${snap.locationLabel}.`;

      const prefs = getSecurityAlertPreferences(uid, userProfile?.email);
      logId = await logUserActivity(uid, {
        category: 'login',
        actionType,
        title,
        details,
        status: isUnrecognizedAlert ? 'warning' : 'success',
        isUnrecognizedAlert,
        alertAcknowledged: !isUnrecognizedAlert,
        emailAlertStatus: isUnrecognizedAlert && prefs.emailEnabled ? 'prepared' : 'none',
        userProfile,
      });

      try {
        window.sessionStorage.setItem(sessionKey, '1');
      } catch {
        // Ignore sessionStorage errors
      }
    }

    return {
      deviceId: snap.deviceId,
      deviceName: snap.deviceName,
      locationLabel: snap.locationLabel,
      isNewDevice,
      isNewLocation,
      isUnrecognizedAlert,
      logId,
    };
  } catch (err) {
    console.warn('Device registration / login audit skipped:', err);
    return null;
  }
}

export async function revokeLinkedDevice(
  uid: string,
  targetDevice: Pick<UserLinkedDevice, 'deviceId' | 'deviceName' | 'locationLabel'>,
  currentDeviceId: string
): Promise<void> {
  const ref = doc(db, 'users', uid, 'devices', targetDevice.deviceId);
  await updateDoc(ref, {
    revoked: true,
    trusted: false,
    revokedAt: serverTimestamp(),
    revokedByDeviceId: currentDeviceId.slice(0, 64),
    updatedAt: serverTimestamp(),
  });

  await logUserActivity(uid, {
    category: 'security',
    actionType: 'device_revoked',
    title: `تسجيل الخروج عن بُعد من جهاز «${targetDevice.deviceName}»`,
    details: `تم إنهاء جلسة الجهاز (${targetDevice.locationLabel}) وإلغاء الثقة به من إعدادات الأمان.`,
    status: 'success',
  });
}

export async function revokeAllOtherLinkedDevices(
  uid: string,
  devices: UserLinkedDevice[],
  currentDeviceId: string
): Promise<number> {
  const targets = devices.filter((d) => d.deviceId !== currentDeviceId && !d.revoked);
  if (targets.length === 0) return 0;

  await Promise.all(
    targets.map((d) =>
      updateDoc(doc(db, 'users', uid, 'devices', d.deviceId), {
        revoked: true,
        trusted: false,
        revokedAt: serverTimestamp(),
        revokedByDeviceId: currentDeviceId.slice(0, 64),
        updatedAt: serverTimestamp(),
      })
    )
  );

  await logUserActivity(uid, {
    category: 'security',
    actionType: 'all_other_devices_revoked',
    title: `تسجيل الخروج من جميع الأجهزة الأخرى (${targets.length})`,
    details: `تم إنهاء جلسات ${targets.length} أجهزة أخرى مرتبطة بالحساب عن بُعد مع الإبقاء على جهازك الحالي فقط.`,
    status: 'success',
  });

  return targets.length;
}

export async function removeRevokedLinkedDevice(uid: string, deviceId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'devices', deviceId));
}

export async function acknowledgeSecurityAlertLog(
  uid: string,
  logId: string,
  emailAlertStatus?: SecurityEmailAlertStatus
): Promise<void> {
  const payload: Record<string, unknown> = {
    alertAcknowledged: true,
    updatedAt: serverTimestamp(),
  };
  if (emailAlertStatus) {
    payload.emailAlertStatus = emailAlertStatus;
  }
  await updateDoc(doc(db, 'users', uid, 'activityLogs', logId), payload);
}

export async function markSecurityAlertEmailStatus(
  uid: string,
  logId: string,
  emailAlertStatus: SecurityEmailAlertStatus
): Promise<void> {
  await updateDoc(doc(db, 'users', uid, 'activityLogs', logId), {
    emailAlertStatus,
    updatedAt: serverTimestamp(),
  });
}

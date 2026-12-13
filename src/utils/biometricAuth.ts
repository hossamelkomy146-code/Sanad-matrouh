export interface StoredBiometricCredential {
  credentialId: string;
  uid: string;
  email: string;
  displayName: string;
  provider: 'google' | 'password' | 'phone';
  enrolledAt: number;
}

export interface LastAuthHint {
  email?: string;
  phone?: string;
  displayName?: string;
  provider?: 'google' | 'password' | 'phone';
}

const AUTO_LOGIN_KEY = 'sanad_auto_login_v1';
const BIOMETRIC_CRED_KEY = 'sanad_biometric_cred_v1';
const BIOMETRIC_SESSION_UNLOCKED_KEY = 'sanad_biometric_unlocked_session_v1';
const LAST_AUTH_HINT_KEY = 'sanad_last_auth_hint_v1';

// --- Auto-Login Persistence Preference ---

export function getAutoLoginEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(AUTO_LOGIN_KEY);
    // Default to true so login is preserved automatically unless user opts out
    if (raw === null) return true;
    return raw === '1' || raw === 'true';
  } catch {
    return true;
  }
}

export function setAutoLoginEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(AUTO_LOGIN_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

// --- Last Known Email & Phone Hint (for Forgot Password Email / SMS Recovery) ---

export function getLastAuthHint(): LastAuthHint {
  try {
    const raw = window.localStorage.getItem(LAST_AUTH_HINT_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      return {
        email: typeof obj.email === 'string' ? obj.email : undefined,
        phone: typeof obj.phone === 'string' ? obj.phone : undefined,
        displayName: typeof obj.displayName === 'string' ? obj.displayName : undefined,
        provider:
          obj.provider === 'google' || obj.provider === 'password' || obj.provider === 'phone'
            ? obj.provider
            : undefined,
      };
    }
  } catch {
    // Ignore parse errors
  }
  return {};
}

export function saveLastAuthHint(patch: Partial<LastAuthHint>): void {
  try {
    const prev = getLastAuthHint();
    const next: LastAuthHint = {
      email: patch.email !== undefined ? patch.email.trim() : prev.email,
      phone: patch.phone !== undefined ? patch.phone.trim() : prev.phone,
      displayName: patch.displayName !== undefined ? patch.displayName.trim() : prev.displayName,
      provider: patch.provider !== undefined ? patch.provider : prev.provider,
    };
    window.localStorage.setItem(LAST_AUTH_HINT_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

// --- Phone Normalization (Egypt default +20, preserves international +...) ---

export function normalizePhoneToE164(raw: string): string {
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  if (hasPlus) return `+${digits}`;
  if (digits.startsWith('00')) return `+${digits.slice(2)}`;
  // Egyptian mobile numbers: 010/011/012/015 (11 digits) -> +201...
  if (digits.length === 11 && digits.startsWith('01')) {
    return `+20${digits.slice(1)}`;
  }
  // 201... (12 digits) -> +201...
  if (digits.length === 12 && digits.startsWith('201')) {
    return `+${digits}`;
  }
  // 10... (10 digits Egyptian without leading 0) -> +201...
  if (digits.length === 10 && digits.startsWith('1')) {
    return `+20${digits}`;
  }
  return `+${digits}`;
}

// --- WebAuthn Platform Biometric (Fingerprint / Face ID / Windows Hello) ---

function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUint8Array(base64Url: string): Uint8Array {
  const padded = base64Url
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(base64Url.length / 4) * 4, '=');
  const binary = window.atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function isBiometricSupported(): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    typeof navigator === 'undefined' ||
    !('credentials' in navigator) ||
    typeof window.PublicKeyCredential === 'undefined'
  ) {
    return false;
  }
  try {
    if (typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
    return false;
  } catch {
    return false;
  }
}

export function getStoredBiometricCredential(): StoredBiometricCredential | null {
  try {
    const raw = window.localStorage.getItem(BIOMETRIC_CRED_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    const obj = parsed as Record<string, unknown>;
    if (
      typeof obj.credentialId !== 'string' ||
      typeof obj.uid !== 'string' ||
      typeof obj.email !== 'string'
    ) {
      return null;
    }
    return {
      credentialId: obj.credentialId,
      uid: obj.uid,
      email: obj.email,
      displayName: typeof obj.displayName === 'string' ? obj.displayName : obj.email,
      provider:
        obj.provider === 'google' || obj.provider === 'password' || obj.provider === 'phone'
          ? obj.provider
          : 'google',
      enrolledAt: typeof obj.enrolledAt === 'number' ? obj.enrolledAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function clearBiometricCredential(): void {
  try {
    window.localStorage.removeItem(BIOMETRIC_CRED_KEY);
    window.sessionStorage.removeItem(BIOMETRIC_SESSION_UNLOCKED_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function isBiometricSessionUnlocked(): boolean {
  try {
    return window.sessionStorage.getItem(BIOMETRIC_SESSION_UNLOCKED_KEY) === '1';
  } catch {
    return false;
  }
}

export function setBiometricSessionUnlocked(unlocked: boolean): void {
  try {
    if (unlocked) {
      window.sessionStorage.setItem(BIOMETRIC_SESSION_UNLOCKED_KEY, '1');
    } else {
      window.sessionStorage.removeItem(BIOMETRIC_SESSION_UNLOCKED_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function mapWebAuthnError(err: unknown): string {
  const name = err instanceof Error ? err.name : '';
  if (name === 'NotAllowedError') {
    return 'تم إلغاء التحقق ببصمة الإصبع أو انتهت المهلة. يرجى المحاولة مرة أخرى.';
  }
  if (name === 'SecurityError') {
    return 'ميزة بصمة الإصبع تتطلب فتح الموقع مباشرة عبر رابط آمن (HTTPS) خارج النوافذ المضمنة.';
  }
  if (name === 'InvalidStateError') {
    return 'تم ربط بصمة هذا الجهاز مسبقاً بهذا الحساب.';
  }
  if (name === 'NotSupportedError') {
    return 'هذا المتصفح أو الجهاز لا يدعم التحقق ببصمة الإصبع حالياً.';
  }
  return 'تعذر التحقق ببصمة الإصبع على هذا الجهاز. يرجى استخدام طريقة الدخول المعتادة.';
}

export async function enrollFingerprintCredential(params: {
  uid: string;
  email: string;
  displayName: string;
  provider: 'google' | 'password' | 'phone';
}): Promise<{ ok: boolean; credential?: StoredBiometricCredential; error?: string }> {
  const supported = await isBiometricSupported();
  if (!supported) {
    return {
      ok: false,
      error:
        'جهازك أو المتصفح الحالي لا يدعم مستشعر بصمة الإصبع (أو يحتاج لفتح التطبيق مباشرة على الهاتف).',
    };
  }

  try {
    const challenge = new Uint8Array(32);
    window.crypto.getRandomValues(challenge);
    const userIdBytes = new TextEncoder().encode(params.uid);

    const created = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: {
          name: 'متجر سند — SANAD',
        },
        user: {
          id: userIdBytes,
          name: params.email || params.uid,
          displayName: params.displayName || params.email || 'عميل سند',
        },
        pubKeyCredParams: [
          { alg: -7, type: 'public-key' },
          { alg: -257, type: 'public-key' },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;

    if (!created || !created.rawId) {
      return {
        ok: false,
        error: 'لم يتم إنشاء مفتاح البصمة. يرجى المحاولة مرة أخرى.',
      };
    }

    const stored: StoredBiometricCredential = {
      credentialId: bufferToBase64Url(created.rawId),
      uid: params.uid,
      email: params.email,
      displayName: params.displayName || params.email || 'عميل سند',
      provider: params.provider,
      enrolledAt: Date.now(),
    };

    try {
      window.localStorage.setItem(BIOMETRIC_CRED_KEY, JSON.stringify(stored));
    } catch {
      // Ignore storage write errors
    }
    setBiometricSessionUnlocked(true);
    return { ok: true, credential: stored };
  } catch (err) {
    return { ok: false, error: mapWebAuthnError(err) };
  }
}

export async function verifyFingerprintCredential(): Promise<{
  ok: boolean;
  credential?: StoredBiometricCredential;
  error?: string;
}> {
  const stored = getStoredBiometricCredential();
  if (!stored) {
    return {
      ok: false,
      error: 'لم يتم تفعيل بصمة الإصبع على هذا الجهاز بعد. سجّل الدخول أولاً ثم فعّل البصمة من إعدادات حسابك.',
    };
  }

  const supported = await isBiometricSupported();
  if (!supported) {
    return {
      ok: false,
      error: 'هذا الجهاز أو المتصفح لا يدعم التحقق ببصمة الإصبع حالياً.',
    };
  }

  try {
    const challenge = new Uint8Array(32);
    window.crypto.getRandomValues(challenge);
    const credIdBytes = base64UrlToUint8Array(stored.credentialId);

    const assertion = (await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [
          {
            id: credIdBytes as BufferSource,
            type: 'public-key',
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!assertion) {
      return {
        ok: false,
        error: 'تعذر تأكيد البصمة. يرجى المحاولة مرة أخرى.',
      };
    }

    setBiometricSessionUnlocked(true);
    return { ok: true, credential: stored };
  } catch (err) {
    return { ok: false, error: mapWebAuthnError(err) };
  }
}

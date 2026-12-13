import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { EmployeeVerification } from '../types';

/**
 * Converts Arabic-Indic and Persian digits into standard ASCII digits.
 */
export function toEnglishDigits(value: string): string {
  return value
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/**
 * Normalizes a phone number into canonical digits so variations like
 * "+20 100-123-4567", "00201001234567", or "٠١٠٠١٢٣٤٥٦٧" map to the exact same key.
 */
export function normalizePhoneNumber(rawPhone: string): string {
  const digits = toEnglishDigits(rawPhone).replace(/\D/g, '');
  if (digits.startsWith('0020') && digits.length === 14) {
    return `0${digits.slice(4)}`;
  }
  if (digits.startsWith('20') && digits.length === 12 && digits[2] === '1') {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

export function isValidPhoneNumber(rawPhone: string): boolean {
  const normalized = normalizePhoneNumber(rawPhone);
  return normalized.length >= 10 && normalized.length <= 15;
}

export function normalizeNationalId(rawNationalId: string): string {
  return toEnglishDigits(rawNationalId).replace(/\D/g, '');
}

export function isValidEgyptianNationalId(rawNationalId: string): boolean {
  const normalized = normalizeNationalId(rawNationalId);
  return /^[23][0-9]{13}$/.test(normalized);
}

/**
 * Computes a deterministic 32-char lowercase SHA-256 hex digest using Web Crypto.
 */
async function sha256Hex32(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    const bytes = Array.from(new Uint8Array(digest));
    return bytes
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 32);
  }
  // Fallback deterministic 128-bit hex hash if subtle crypto is unavailable
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  let h3 = 0x85ebca6b;
  let h4 = 0xc2b2ae35;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193);
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b);
    h3 = Math.imul(h3 ^ (ch * 31), 0xc2b2ae35);
    h4 = Math.imul(h4 ^ (ch + 17), 0x27d4eb2f);
  }
  return [h1, h2, h3, h4]
    .map((n) => (n >>> 0).toString(16).padStart(8, '0'))
    .join('');
}

export async function computePhoneHash(rawPhone: string): Promise<string> {
  const normalized = normalizePhoneNumber(rawPhone);
  const digest = await sha256Hex32(`sanad_phone_v1:${normalized}`);
  return `ph_${digest}`;
}

export async function computeNationalIdHash(rawNationalId: string): Promise<string> {
  const normalized = normalizeNationalId(rawNationalId);
  const digest = await sha256Hex32(`sanad_nid_v1:${normalized}`);
  return `nid_${digest}`;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('تعذر قراءة صورة البطاقة للتحقق من بصمتها.'));
    img.src = src;
  });
}

/**
 * Computes a perceptual 64-bit difference hash (dHash) of the National ID card photo.
 * Unlike a raw file hash, dHash stays identical even if the same ID card photo is
 * resized, re-saved, or forwarded via WhatsApp/gallery recompression — preventing
 * reuse of the exact same National ID card photo across different accounts.
 */
export async function computeIdCardPerceptualHash(dataUrl: string): Promise<string> {
  const img = await loadImageElement(dataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = 9;
  canvas.height = 8;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('متصفحك لا يدعم فحص بصمة الصورة حالياً.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 9, 8);
  ctx.drawImage(img, 0, 0, 9, 8);
  const { data } = ctx.getImageData(0, 0, 9, 8);

  const luma: number[] = [];
  let minLuma = 255;
  let maxLuma = 0;

  for (let i = 0; i < data.length; i += 4) {
    const y = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    luma.push(y);
    if (y < minLuma) minLuma = y;
    if (y > maxLuma) maxLuma = y;
  }

  // Reject completely blank / flat single-color images
  if (maxLuma - minLuma < 10) {
    throw new Error('صورة البطاقة الشخصية غير واضحة أو فارغة. يرجى تصوير البطاقة بوضوح.');
  }

  let hex = '';
  for (let row = 0; row < 8; row++) {
    let byteVal = 0;
    for (let col = 0; col < 8; col++) {
      const left = luma[row * 9 + col];
      const right = luma[row * 9 + col + 1];
      byteVal = (byteVal << 1) | (left > right ? 1 : 0);
    }
    hex += byteVal.toString(16).padStart(2, '0');
  }

  return `idc_${hex}`;
}

export const DUPLICATE_PHONE_ERROR =
  'رقم التليفون هذا مسجل بالفعل على حساب آخر. لا يُسمح بتكرار رقم التليفون في أكثر من حساب.';
export const DUPLICATE_NATIONAL_ID_ERROR =
  'الرقم القومي هذا مسجل بالفعل على حساب موظف آخر. لا يُسمح بتكرار الرقم القومي.';
export const DUPLICATE_ID_CARD_PHOTO_ERROR =
  'صورة البطاقة الشخصية هذه مستخدمة بالفعل في حساب آخر. لا يُسمح بتكرار صورة البطاقة.';

/**
 * Verifies that the phone number is not already claimed by another user and
 * atomically claims `/uniquePhones/{phoneHash}` for `uid` (releasing the user's
 * previous phone lock if they changed their own phone number).
 */
export async function claimUniquePhoneForUser(
  uid: string,
  newPhone: string,
  previousPhone?: string | null
): Promise<string> {
  const newHash = await computePhoneHash(newPhone);
  const newRef = doc(db, 'uniquePhones', newHash);
  const existingNewSnap = await getDoc(newRef);

  if (existingNewSnap.exists()) {
    const ownerUid = existingNewSnap.data()?.userId;
    if (ownerUid && ownerUid !== uid) {
      throw new Error(DUPLICATE_PHONE_ERROR);
    }
  }

  const prevNormalized = previousPhone ? normalizePhoneNumber(previousPhone) : '';
  const newNormalized = normalizePhoneNumber(newPhone);
  const prevHash =
    prevNormalized && prevNormalized !== newNormalized
      ? await computePhoneHash(previousPhone as string)
      : null;

  let shouldDeletePrev = false;
  if (prevHash && prevHash !== newHash) {
    const prevSnap = await getDoc(doc(db, 'uniquePhones', prevHash));
    if (prevSnap.exists() && prevSnap.data()?.userId === uid) {
      shouldDeletePrev = true;
    }
  }

  if (!existingNewSnap.exists() || shouldDeletePrev) {
    const batch = writeBatch(db);
    if (!existingNewSnap.exists()) {
      batch.set(newRef, {
        userId: uid,
        createdAt: serverTimestamp(),
      });
    }
    if (shouldDeletePrev && prevHash) {
      batch.delete(doc(db, 'uniquePhones', prevHash));
    }
    try {
      await batch.commit();
    } catch {
      throw new Error(DUPLICATE_PHONE_ERROR);
    }
  }

  return newHash;
}

/**
 * Releases the phone uniqueness lock if it belongs to the deleting user.
 */
export async function releaseUniquePhoneIfOwned(
  uid: string,
  phone?: string | null
): Promise<void> {
  if (!phone) return;
  try {
    const hash = await computePhoneHash(phone);
    const ref = doc(db, 'uniquePhones', hash);
    const snap = await getDoc(ref);
    if (snap.exists() && snap.data()?.userId === uid) {
      await deleteDoc(ref);
    }
  } catch {
    // Best-effort cleanup during account deletion
  }
}

/**
 * Releases employee verification locks owned by `uid` (used during self-service account deletion).
 */
export async function releaseEmployeeVerificationLocksIfOwned(
  uid: string,
  verification: EmployeeVerification | null
): Promise<void> {
  if (!verification) return;
  const targets: Array<[string, string]> = [
    ['uniquePhones', verification.phoneHash],
    ['uniqueNationalIds', verification.nationalIdHash],
    ['uniqueIdCardHashes', verification.idCardImageHash],
  ];
  for (const [col, key] of targets) {
    if (!key) continue;
    try {
      const ref = doc(db, col, key);
      const snap = await getDoc(ref);
      if (snap.exists() && snap.data()?.userId === uid) {
        await deleteDoc(ref);
      }
    } catch {
      // Best-effort cleanup
    }
  }
}

/**
 * Atomically checks and locks unique phone, unique 14-digit National ID, and unique
 * perceptual National ID card photo hash, then submits (or resubmits after rejection)
 * `/employeeVerifications/{uid}` in a single Firestore WriteBatch.
 */
export async function submitEmployeeVerificationAtomic(params: {
  uid: string;
  fullName: string;
  companyName: string;
  employeeCode?: string;
  nationalId: string;
  phone: string;
  liveSelfieImageUrl: string;
  idCardImageUrl: string;
  idCardBackImageUrl: string;
  companyBadgeImageUrl?: string;
  employmentProofImageUrl?: string;
  existingVerification: EmployeeVerification | null;
}): Promise<void> {
  const {
    uid,
    fullName,
    companyName,
    employeeCode = '',
    nationalId,
    phone,
    liveSelfieImageUrl,
    idCardImageUrl,
    idCardBackImageUrl,
    companyBadgeImageUrl = '',
    employmentProofImageUrl = '',
    existingVerification,
  } = params;

  const normalizedNid = normalizeNationalId(nationalId);
  const normalizedPhone = normalizePhoneNumber(phone);

  if (!isValidEgyptianNationalId(normalizedNid)) {
    throw new Error('يرجى إدخال الرقم القومي الصحيح المكوّن من 14 رقماً كما هو بالبطاقة.');
  }
  if (!isValidPhoneNumber(normalizedPhone)) {
    throw new Error('يرجى إدخال رقم تليفون صحيح.');
  }
  if (!liveSelfieImageUrl || liveSelfieImageUrl.length < 30) {
    throw new Error('يرجى التقاط صورة حيّة للوجه بالكاميرا أولاً.');
  }
  if (!idCardImageUrl || idCardImageUrl.length < 30) {
    throw new Error('يرجى تصوير وجه البطاقة الشخصية.');
  }
  if (!idCardBackImageUrl || idCardBackImageUrl.length < 30) {
    throw new Error('يرجى تصوير ظهر البطاقة الشخصية.');
  }

  const [phoneHash, nationalIdHash, idCardImageHash] = await Promise.all([
    computePhoneHash(normalizedPhone),
    computeNationalIdHash(normalizedNid),
    computeIdCardPerceptualHash(idCardImageUrl),
  ]);

  const phoneRef = doc(db, 'uniquePhones', phoneHash);
  const nidRef = doc(db, 'uniqueNationalIds', nationalIdHash);
  const cardRef = doc(db, 'uniqueIdCardHashes', idCardImageHash);

  const [phoneSnap, nidSnap, cardSnap] = await Promise.all([
    getDoc(phoneRef),
    getDoc(nidRef),
    getDoc(cardRef),
  ]);

  if (phoneSnap.exists() && phoneSnap.data()?.userId !== uid) {
    throw new Error(DUPLICATE_PHONE_ERROR);
  }
  if (nidSnap.exists() && nidSnap.data()?.userId !== uid) {
    throw new Error(DUPLICATE_NATIONAL_ID_ERROR);
  }
  if (cardSnap.exists() && cardSnap.data()?.userId !== uid) {
    throw new Error(DUPLICATE_ID_CARD_PHOTO_ERROR);
  }

  const batch = writeBatch(db);

  if (!phoneSnap.exists()) {
    batch.set(phoneRef, { userId: uid, createdAt: serverTimestamp() });
  }
  if (!nidSnap.exists()) {
    batch.set(nidRef, { userId: uid, createdAt: serverTimestamp() });
  }
  if (!cardSnap.exists()) {
    batch.set(cardRef, { userId: uid, createdAt: serverTimestamp() });
  }

  // If resubmitting after rejection and any lock key changed, release old locks owned by this user
  if (existingVerification && existingVerification.status === 'rejected') {
    if (existingVerification.phoneHash && existingVerification.phoneHash !== phoneHash) {
      const oldSnap = await getDoc(doc(db, 'uniquePhones', existingVerification.phoneHash));
      if (oldSnap.exists() && oldSnap.data()?.userId === uid) {
        batch.delete(doc(db, 'uniquePhones', existingVerification.phoneHash));
      }
    }
    if (
      existingVerification.nationalIdHash &&
      existingVerification.nationalIdHash !== nationalIdHash
    ) {
      const oldSnap = await getDoc(
        doc(db, 'uniqueNationalIds', existingVerification.nationalIdHash)
      );
      if (oldSnap.exists() && oldSnap.data()?.userId === uid) {
        batch.delete(doc(db, 'uniqueNationalIds', existingVerification.nationalIdHash));
      }
    }
    if (
      existingVerification.idCardImageHash &&
      existingVerification.idCardImageHash !== idCardImageHash
    ) {
      const oldSnap = await getDoc(
        doc(db, 'uniqueIdCardHashes', existingVerification.idCardImageHash)
      );
      if (oldSnap.exists() && oldSnap.data()?.userId === uid) {
        batch.delete(doc(db, 'uniqueIdCardHashes', existingVerification.idCardImageHash));
      }
    }
  }

  const verificationRef = doc(db, 'employeeVerifications', uid);

  if (!existingVerification) {
    batch.set(verificationRef, {
      userId: uid,
      fullName: fullName.trim().slice(0, 120),
      companyName: companyName.trim().slice(0, 140),
      employeeCode: employeeCode.trim().slice(0, 40),
      nationalId: normalizedNid,
      nationalIdHash,
      phone: normalizedPhone,
      phoneHash,
      liveSelfieImageUrl,
      idCardImageUrl,
      idCardBackImageUrl,
      idCardImageHash,
      companyBadgeImageUrl: companyBadgeImageUrl || '',
      employmentProofImageUrl: employmentProofImageUrl || '',
      status: 'pending',
      rejectionReason: '',
      reviewedBy: '',
      escalatedToOwner: false,
      escalatedBy: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else if (existingVerification.status === 'rejected') {
    batch.update(verificationRef, {
      fullName: fullName.trim().slice(0, 120),
      companyName: companyName.trim().slice(0, 140),
      employeeCode: employeeCode.trim().slice(0, 40),
      nationalId: normalizedNid,
      nationalIdHash,
      phone: normalizedPhone,
      phoneHash,
      liveSelfieImageUrl,
      idCardImageUrl,
      idCardBackImageUrl,
      idCardImageHash,
      companyBadgeImageUrl: companyBadgeImageUrl || '',
      employmentProofImageUrl: employmentProofImageUrl || '',
      status: 'pending',
      rejectionReason: '',
      reviewedBy: '',
      escalatedToOwner: false,
      escalatedBy: '',
      updatedAt: serverTimestamp(),
    });
  } else {
    throw new Error('طلب التوثيق الخاص بك مسجل بالفعل ولا يمكن إعادة إرساله في هذه الحالة.');
  }

  try {
    await batch.commit();
  } catch (err) {
    const code = (err as { code?: string })?.code ?? '';
    if (code === 'permission-denied') {
      throw new Error(
        'تعذر إرسال طلب التوثيق: تأكد أن رقم التليفون والرقم القومي وصورة البطاقة غير مستخدمين في حساب آخر.'
      );
    }
    throw err;
  }
}

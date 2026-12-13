import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  SanadNotificationCategory,
  SanadNotificationScope,
  SanadNotificationTargetPage,
} from '../types';

export interface SendSanadNotificationInput {
  recipientUid?: string;
  recipientScope?: SanadNotificationScope;
  senderUid: string;
  category: SanadNotificationCategory;
  title: string;
  body: string;
  targetPage: SanadNotificationTargetPage;
  targetTab?: string;
  refId?: string;
}

/**
 * Sends a real-time notification document to `sanadNotifications`.
 * Strictly adheres to firestore.rules volumetric bounds and never throws
 * so primary user actions remain uninterrupted even on transient offline moments.
 */
export async function sendSanadNotification(
  input: SendSanadNotificationInput
): Promise<void> {
  const senderUid = (input.senderUid || '').trim();
  const recipientUid = (input.recipientUid || '').trim();
  const recipientScope: SanadNotificationScope = input.recipientScope || '';
  const title = (input.title || '').trim().slice(0, 140);
  const body = (input.body || '').trim().slice(0, 400);

  if (!senderUid || title.length < 2 || body.length < 2) return;
  if (!recipientUid && !recipientScope) return;
  // Don't self-notify on direct-recipient events unless it's a scope broadcast
  if (recipientUid && recipientUid === senderUid && !recipientScope) return;

  try {
    await addDoc(collection(db, 'sanadNotifications'), {
      recipientUid: recipientUid.slice(0, 128),
      recipientScope,
      senderUid: senderUid.slice(0, 128),
      category: input.category,
      title,
      body,
      targetPage: input.targetPage,
      targetTab: (input.targetTab || '').trim().slice(0, 40),
      refId: (input.refId || '').trim().slice(0, 80),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Non-blocking sanadNotification write skipped:', err);
  }
}

export function formatRelativeNotificationTime(val: unknown): string {
  let ms = 0;
  if (val && typeof val === 'object') {
    if ('toMillis' in val && typeof (val as { toMillis: unknown }).toMillis === 'function') {
      ms = (val as { toMillis: () => number }).toMillis();
    } else if ('seconds' in val && typeof (val as { seconds: unknown }).seconds === 'number') {
      ms = (val as { seconds: number }).seconds * 1000;
    }
  }
  if (!ms) return 'الآن';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'منذ لحظات';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `منذ ${diffMin} دقيقة`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `منذ ${diffHours} ساعة`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'أمس';
  if (diffDays < 7) return `منذ ${diffDays} أيام`;
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      month: 'short',
      day: 'numeric',
    }).format(new Date(ms));
  } catch {
    return 'الآن';
  }
}

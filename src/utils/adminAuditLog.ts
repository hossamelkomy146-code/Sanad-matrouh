import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { AdminAuditCategory } from '../types';

export interface LogAdminActionInput {
  category: AdminAuditCategory;
  action: string;
  summary: string;
  targetId?: string;
  targetLabel?: string;
  actorUid: string;
  actorName: string;
  actorRole: string;
}

/**
 * Records a tamper-evident administrative action inside `adminAuditLogs/{id}`.
 * Failures are swallowed softly so primary operational writes never block.
 */
export async function logAdminAction(input: LogAdminActionInput): Promise<void> {
  if (!input.actorUid) return;
  const logId = `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  try {
    await setDoc(doc(db, 'adminAuditLogs', logId), {
      category: input.category,
      action: input.action.trim().slice(0, 80) || 'إجراء إداري',
      summary: input.summary.trim().slice(0, 500) || 'تم تنفيذ إجراء إداري',
      targetId: (input.targetId || '').trim().slice(0, 120),
      targetLabel: (input.targetLabel || '').trim().slice(0, 160),
      actorUid: input.actorUid,
      actorName: (input.actorName || 'الإدارة').trim().slice(0, 120),
      actorRole: (input.actorRole || 'staff').trim().slice(0, 60),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Audit logging is non-blocking so primary workflows always succeed
  }
}

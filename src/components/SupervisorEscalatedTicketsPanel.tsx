import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Phone } from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  getSupervisorScopeLabel,
  type SupervisorScope,
  type SupportThread,
} from '../types';

interface SupervisorEscalatedTicketsPanelProps {
  assignedScopes: SupervisorScope[];
  isGeneral: boolean;
  supervisorName: string;
}

export function SupervisorEscalatedTicketsPanel({
  assignedScopes,
  isGeneral,
  supervisorName,
}: SupervisorEscalatedTicketsPanelProps) {
  const [tickets, setTickets] = useState<SupportThread[]>([]);
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  useEffect(() => {
    if (!isGeneral && assignedScopes.length === 0) {
      setTickets([]);
      return;
    }

    const q = isGeneral
      ? query(collection(db, 'supportThreads'), where('escalationStatus', '==', 'escalated'))
      : query(
          collection(db, 'supportThreads'),
          where('escalationStatus', '==', 'escalated'),
          where('escalatedToScope', 'in', assignedScopes.slice(0, 10))
        );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SupportThread, 'id'>),
        }));
        setTickets(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'supportThreads')
    );
    return () => unsub();
  }, [isGeneral, assignedScopes]);

  if (tickets.length === 0) return null;

  const handleResolve = async (ticket: SupportThread) => {
    const note = (resolutionNotes[ticket.id] ?? '').trim();
    if (note.length < 3) return;
    setResolvingId(ticket.id);
    const path = `supportThreads/${ticket.id}`;
    try {
      await updateDoc(doc(db, 'supportThreads', ticket.id), {
        escalationStatus: 'resolved',
        escalationResolutionNote: note.slice(0, 500),
        escalationResolvedByName: supervisorName.slice(0, 120),
        escalationResolvedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-3">
      <div className="flex items-center gap-2 text-amber-950 font-bold text-sm">
        <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0" />
        <span>شكاوى مُصعّدة من خدمة العملاء تتطلب تدخل المشرف المختص ({tickets.length})</span>
      </div>

      <div className="space-y-2.5">
        {tickets.map((t) => (
          <div
            key={t.id}
            className="p-3.5 rounded-xl bg-white border border-amber-200/80 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="font-bold text-slate-900">
                {t.customerName} ·{' '}
                <span className="font-mono tabular-nums text-slate-600 inline-flex items-center gap-1">
                  <Phone className="w-3 h-3" /> {t.phone}
                </span>
              </div>
              {t.escalatedToScope && (
                <span className="font-bold text-amber-800">
                  القسم المختص: {getSupervisorScopeLabel(t.escalatedToScope)}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-700">
              <strong>سبب التصعيد ({t.escalatedByName || 'خدمة العملاء'}):</strong>{' '}
              {t.escalationNote}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={resolutionNotes[t.id] ?? ''}
                onChange={(e) =>
                  setResolutionNotes((prev) => ({ ...prev, [t.id]: e.target.value }))
                }
                placeholder="اكتب الحل أو الإجراء المتخذ لإبلاغ خدمة العملاء والعميل..."
                className="flex-1 min-w-[220px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                disabled={resolvingId === t.id || (resolutionNotes[t.id] ?? '').trim().length < 3}
                onClick={() => handleResolve(t)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-semibold"
              >
                {resolvingId === t.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>تم الحل</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

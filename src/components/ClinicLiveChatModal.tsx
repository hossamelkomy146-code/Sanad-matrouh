import React, { useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  MessageSquare,
  Mic,
  Phone,
  Send,
  Stethoscope,
  Volume2,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { ClinicChat, ClinicChatMessage } from '../types';
import { triggerHaptic } from '../utils/appExperience';
import { ClinicVoiceRecorder } from './ClinicVoiceRecorder';

export interface ClinicChatTarget {
  doctorId: string;
  doctorName: string;
  doctorSpecialty: string;
  doctorOwnerUid: string;
  clinicPhone?: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  viewerRole: 'patient' | 'doctor';
}

interface ClinicLiveChatModalProps {
  target: ClinicChatTarget;
  currentUserUid: string;
  currentUserName: string;
  onClose: () => void;
}

const PATIENT_QUICK_INQUIRIES = [
  'السلام عليكم، هل يوجد مواعيد متاحة اليوم؟',
  'ما هي تكلفة الكشف والاستشارة؟',
  'هل يشترط الحضور صائماً أو إحضار تحاليل معينة؟',
  'أين يقع عنوان العيادة بالتحديد؟',
];

function formatMsgTime(ts: unknown): string {
  try {
    const d = (ts as { toDate?: () => Date })?.toDate?.();
    if (!d) return 'الآن';
    return d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ClinicLiveChatModal({
  target,
  currentUserUid,
  currentUserName,
  onClose,
}: ClinicLiveChatModalProps) {
  const chatId = `${target.doctorId}__${target.patientId}`;
  const [chatDoc, setChatDoc] = useState<ClinicChat | null>(null);
  const [chatExists, setChatExists] = useState(false);
  const [loadingChat, setLoadingChat] = useState(true);
  const [messages, setMessages] = useState<ClinicChatMessage[]>([]);

  const [textDraft, setTextDraft] = useState('');
  const [showVoicePanel, setShowVoicePanel] = useState(false);
  const [voiceDataUrl, setVoiceDataUrl] = useState('');
  const [voiceDurationSec, setVoiceDurationSec] = useState(0);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  // 1. Subscribe to parent clinicChats/{chatId} document first
  useEffect(() => {
    setLoadingChat(true);
    const ref = doc(db, 'clinicChats', chatId);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = { id: snap.id, ...(snap.data() as Omit<ClinicChat, 'id'>) };
          setChatDoc(data);
          setChatExists(true);
        } else {
          setChatDoc(null);
          setChatExists(false);
        }
        setLoadingChat(false);
      },
      (err) => {
        setLoadingChat(false);
        handleFirestoreError(err, OperationType.GET, `clinicChats/${chatId}`);
      }
    );
    return () => unsub();
  }, [chatId]);

  // 2. Subscribe to messages subcollection ONLY when parent chat document exists
  useEffect(() => {
    if (!chatExists) {
      setMessages([]);
      return;
    }
    const q = query(
      collection(db, 'clinicChats', chatId, 'messages'),
      orderBy('createdAt', 'asc')
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ClinicChatMessage[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ClinicChatMessage, 'id'>),
        }));
        setMessages(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `clinicChats/${chatId}/messages`)
    );
    return () => unsub();
  }, [chatId, chatExists]);

  // 3. Reset unread counter for current viewer when chat is open and unread > 0
  useEffect(() => {
    if (!chatDoc) return;
    if (target.viewerRole === 'patient' && chatDoc.unreadForPatient > 0) {
      void updateDoc(doc(db, 'clinicChats', chatId), {
        unreadForPatient: 0,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    } else if (target.viewerRole === 'doctor' && chatDoc.unreadForDoctor > 0) {
      void updateDoc(doc(db, 'clinicChats', chatId), {
        unreadForDoctor: 0,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  }, [chatDoc, chatId, target.viewerRole]);

  // Auto-scroll to latest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function sendPayload(
    messageType: 'text' | 'voice',
    text: string,
    audioDataUrl: string,
    audioDurationSec: number
  ) {
    if (sending) return;
    const cleanText = text.trim().slice(0, 800);
    if (messageType === 'text' && cleanText.length === 0) return;
    if (messageType === 'voice' && audioDataUrl.length < 20) return;

    setSending(true);
    setErrorMsg(null);

    const senderRole = target.viewerRole;
    const senderName = (
      currentUserName ||
      (senderRole === 'doctor' ? target.doctorName : target.patientName) ||
      'مستخدم سند'
    )
      .trim()
      .slice(0, 120);
    const previewText =
      messageType === 'voice'
        ? `🎙️ رسالة صوتية (${formatDuration(audioDurationSec)})`
        : cleanText.slice(0, 280);

    try {
      const chatRef = doc(db, 'clinicChats', chatId);
      if (!chatExists) {
        await setDoc(chatRef, {
          doctorId: target.doctorId,
          doctorName: target.doctorName.trim().slice(0, 120),
          doctorSpecialty: target.doctorSpecialty.trim().slice(0, 80),
          doctorOwnerUid: target.doctorOwnerUid,
          patientId: target.patientId,
          patientName: (target.patientName || 'مريض سند').trim().slice(0, 120),
          patientPhone: (target.patientPhone || '').trim().slice(0, 25),
          lastMessageText: previewText,
          lastMessageType: messageType,
          lastSenderRole: senderRole,
          unreadForDoctor: senderRole === 'patient' ? 1 : 0,
          unreadForPatient: senderRole === 'doctor' ? 1 : 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const messageId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await setDoc(doc(db, 'clinicChats', chatId, 'messages', messageId), {
        chatId,
        senderUid: currentUserUid,
        senderName: senderName.length >= 2 ? senderName : 'سند',
        senderRole,
        messageType,
        text: messageType === 'text' ? cleanText : '',
        audioDataUrl: messageType === 'voice' ? audioDataUrl : '',
        audioDurationSec: messageType === 'voice' ? Math.max(1, Math.min(60, Math.round(audioDurationSec))) : 0,
        createdAt: serverTimestamp(),
      });

      if (chatExists) {
        const nextUnreadDoctor =
          senderRole === 'patient' ? Math.min(999, (chatDoc?.unreadForDoctor ?? 0) + 1) : 0;
        const nextUnreadPatient =
          senderRole === 'doctor' ? Math.min(999, (chatDoc?.unreadForPatient ?? 0) + 1) : 0;

        await updateDoc(chatRef, {
          lastMessageText: previewText,
          lastMessageType: messageType,
          lastSenderRole: senderRole,
          unreadForDoctor: nextUnreadDoctor,
          unreadForPatient: nextUnreadPatient,
          updatedAt: serverTimestamp(),
        });
      }

      triggerHaptic('success');
      if (messageType === 'text') {
        setTextDraft('');
      } else {
        setVoiceDataUrl('');
        setVoiceDurationSec(0);
        setShowVoicePanel(false);
      }
    } catch (err) {
      setErrorMsg('تعذر إرسال الرسالة حالياً. يرجى المحاولة مرة أخرى.');
      handleFirestoreError(err, OperationType.WRITE, `clinicChats/${chatId}`);
    } finally {
      setSending(false);
    }
  }

  function handleSubmitText(e: React.FormEvent) {
    e.preventDefault();
    void sendPayload('text', textDraft, '', 0);
  }

  const displayDoctorTitle =
    target.doctorName.startsWith('د.') || target.doctorName.startsWith('د/')
      ? target.doctorName
      : `د. ${target.doctorName}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#13202C]/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl h-[86vh] max-h-[700px] bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-l from-[#13202C] to-[#0F4C5C] text-white px-4 py-3.5 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/25 border border-emerald-300/40 flex items-center justify-center shrink-0">
              <Stethoscope className="w-5 h-5 text-emerald-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-[10px] font-bold text-emerald-200">
                  دردشة حية مع العيادة · نص وصوت داخل سند
                </span>
              </div>
              <h2 className="font-display text-sm sm:text-base font-extrabold truncate">
                {target.viewerRole === 'patient'
                  ? displayDoctorTitle
                  : `المريض: ${target.patientName}`}
              </h2>
              <p className="text-[11px] text-teal-100/90 truncate">
                {target.viewerRole === 'patient'
                  ? `تخصص: ${target.doctorSpecialty}`
                  : `${displayDoctorTitle} · هاتف: ${target.patientPhone || 'غير مسجل'}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {(target.viewerRole === 'patient' ? target.clinicPhone : target.patientPhone) && (
              <a
                href={`tel:${target.viewerRole === 'patient' ? target.clinicPhone : target.patientPhone}`}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-emerald-200 transition-colors"
                title="اتصال هاتفي مباشر"
              >
                <Phone className="w-4 h-4" />
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق الدردشة"
              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F6F8F9]">
          {loadingChat ? (
            <div className="h-full flex flex-col items-center justify-center gap-2 text-slate-500 text-xs">
              <div className="w-7 h-7 rounded-full border-2 border-slate-200 border-t-emerald-600 animate-spin" />
              <span>جاري فتح الدردشة الحية...</span>
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-3 px-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
                <MessageSquare className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-sm">
                <h3 className="font-display text-sm font-extrabold text-[#13202C]">
                  {target.viewerRole === 'patient'
                    ? `ابدأ الاستفسار المباشر مع عيادة ${displayDoctorTitle}`
                    : `ابدأ المحادثة مع ${target.patientName}`}
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  يمكنك إرسال رسالة نصية أو تسجيل رسالة صوتية مباشرة داخل تطبيق سند للاستفسار عن
                  المواعيد أو التعليمات قبل الكشف.
                </p>
              </div>
              {target.viewerRole === 'patient' && (
                <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                  {PATIENT_QUICK_INQUIRIES.map((qText) => (
                    <button
                      key={qText}
                      type="button"
                      disabled={sending}
                      onClick={() => void sendPayload('text', qText, '', 0)}
                      className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-[11px] font-bold text-[#13202C] transition-colors cursor-pointer"
                    >
                      {qText}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            messages.map((msg) => {
              const isMine = msg.senderRole === target.viewerRole;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 shadow-2xs space-y-1.5 ${
                      isMine
                        ? 'bg-[#13202C] text-white rounded-tr-xs'
                        : 'bg-white text-[#13202C] border border-slate-200 rounded-tl-xs'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 text-[10px]">
                      <span
                        className={`font-extrabold ${
                          isMine ? 'text-amber-300' : 'text-emerald-700'
                        }`}
                      >
                        {msg.senderRole === 'doctor' ? 'العيادة / الطبيب' : msg.senderName}
                      </span>
                      <span className={isMine ? 'text-slate-300' : 'text-slate-400'}>
                        {formatMsgTime(msg.createdAt)}
                      </span>
                    </div>

                    {msg.messageType === 'voice' && msg.audioDataUrl ? (
                      <div className="space-y-1.5 min-w-[210px]">
                        <div
                          className={`flex items-center gap-1.5 text-[11px] font-bold ${
                            isMine ? 'text-emerald-300' : 'text-emerald-700'
                          }`}
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>رسالة صوتية ({formatDuration(msg.audioDurationSec)})</span>
                        </div>
                        <audio
                          controls
                          src={msg.audioDataUrl}
                          className="w-full h-9"
                          preload="metadata"
                        />
                      </div>
                    ) : (
                      <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words">
                        {msg.text}
                      </p>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Error strip */}
        {errorMsg && (
          <div className="px-4 py-2 bg-rose-50 border-t border-rose-200 text-rose-700 text-xs font-bold shrink-0">
            {errorMsg}
          </div>
        )}

        {/* Voice Note Composer Drawer */}
        {showVoicePanel && (
          <div className="px-4 py-3 bg-emerald-50/60 border-t border-emerald-200 space-y-2.5 shrink-0">
            <ClinicVoiceRecorder
              value={voiceDataUrl}
              durationSec={voiceDurationSec}
              onChange={(url, sec) => {
                setVoiceDataUrl(url);
                setVoiceDurationSec(sec);
              }}
              maxSeconds={30}
              compact
              disabled={sending}
              label="تسجيل رسالة صوتية للدردشة"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowVoicePanel(false);
                  setVoiceDataUrl('');
                  setVoiceDurationSec(0);
                }}
                className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 text-xs font-bold cursor-pointer"
              >
                إغلاق
              </button>
              <button
                type="button"
                disabled={sending || !voiceDataUrl}
                onClick={() => void sendPayload('voice', '', voiceDataUrl, voiceDurationSec)}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{sending ? 'جاري الإرسال...' : 'إرسال الرسالة الصوتية'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Text Composer */}
        <form
          onSubmit={handleSubmitText}
          className="p-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
        >
          <button
            type="button"
            onClick={() => setShowVoicePanel((prev) => !prev)}
            title="إرسال رسالة صوتية"
            className={`p-2.5 rounded-xl border transition-colors cursor-pointer shrink-0 ${
              showVoicePanel
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
            }`}
          >
            <Mic className="w-4 h-4" />
          </button>

          <input
            type="text"
            value={textDraft}
            onChange={(e) => setTextDraft(e.target.value)}
            maxLength={800}
            placeholder="اكتب استفسارك للعيادة هنا..."
            className="flex-1 px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 focus:bg-white"
          />

          <button
            type="submit"
            disabled={sending || textDraft.trim().length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#13202C] hover:bg-[#1E3142] text-white text-xs font-extrabold disabled:opacity-40 transition-colors cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">إرسال</span>
          </button>
        </form>
      </div>
    </div>
  );
}

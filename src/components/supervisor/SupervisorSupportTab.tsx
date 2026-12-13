import React, { useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Send } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { SupportMessage, SupportThread } from '../../types';

export interface SupervisorSupportTabProps {
  threads: SupportThread[];
  selectedThreadId: string | null;
  onSelectThread: (threadId: string) => void;
  activeThread: SupportThread | null;
  threadMessages: SupportMessage[];
  userUid: string;
  userDisplayName: string;
  isSiteOwner: boolean;
}

export function SupervisorSupportTab({
  threads,
  selectedThreadId,
  onSelectThread,
  activeThread,
  threadMessages,
  userUid,
  userDisplayName,
  isSiteOwner,
}: SupervisorSupportTabProps) {
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  async function handleSendSupervisorReply(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = replyText.trim();
    if (!trimmed || !selectedThreadId) return;

    setSendingReply(true);
    const messagesPath = `supportThreads/${selectedThreadId}/messages`;
    try {
      await addDoc(collection(db, messagesPath), {
        senderId: userUid,
        senderName: (userDisplayName || 'مشرف سند').slice(0, 120),
        senderRole: isSiteOwner ? 'owner' : 'supervisor',
        text: trimmed.slice(0, 1500),
        createdAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'supportThreads', selectedThreadId), {
        status: 'replied',
        lastMessage: trimmed.slice(0, 500),
        unreadBySupervisor: false,
        updatedAt: serverTimestamp(),
      });

      setReplyText('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, messagesPath);
    } finally {
      setSendingReply(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 bg-white border border-slate-200 rounded-xl overflow-hidden min-h-[480px]">
      {/* Threads List */}
      <div className="border-b lg:border-b-0 lg:border-l border-slate-200 divide-y divide-slate-100 overflow-y-auto max-h-[480px]">
        {threads.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            لا توجد محادثات أو رسائل من العملاء حالياً.
          </div>
        ) : (
          threads.map((t) => {
            const isSelected = t.id === selectedThreadId;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectThread(t.id)}
                className={`w-full p-4 text-right transition-colors cursor-pointer ${
                  isSelected ? 'bg-[#13202C] text-white' : 'hover:bg-slate-50 text-[#13202C]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold truncate">{t.customerName}</span>
                  {t.unreadBySupervisor && (
                    <span className="text-[11px] font-bold text-[#C86D24] shrink-0">جديد</span>
                  )}
                </div>
                <div
                  className={`text-[11px] truncate mt-0.5 ${
                    isSelected ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {t.companyName || t.email}
                </div>
                <div
                  className={`text-xs truncate mt-1.5 ${
                    isSelected ? 'text-slate-200' : 'text-slate-600'
                  }`}
                >
                  {t.lastMessage}
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Active Conversation */}
      <div className="lg:col-span-2 flex flex-col h-[480px]">
        {activeThread ? (
          <>
            <div className="px-5 py-3.5 border-b border-slate-200 bg-[#F8F9FA] flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-[#13202C]">{activeThread.customerName}</div>
                <div className="text-xs text-slate-500">
                  {activeThread.companyName} · {activeThread.phone || activeThread.email}
                </div>
              </div>
              <span className="text-xs font-semibold text-slate-600">
                {activeThread.channel === 'email' ? 'رسالة بريد إلكتروني' : 'دردشة سريعة'}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-white">
              {threadMessages.map((msg) => {
                const isStaff = msg.senderRole !== 'customer';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isStaff ? 'items-start' : 'items-end'}`}
                  >
                    <span className="text-[10px] text-slate-500 mb-0.5 px-1">
                      {msg.senderName}
                    </span>
                    <div
                      className={`max-w-[80%] px-3.5 py-2.5 rounded-xl text-xs leading-relaxed ${
                        isStaff
                          ? 'bg-[#13202C] text-white'
                          : 'bg-[#F8F9FA] text-[#13202C] border border-slate-200'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={handleSendSupervisorReply}
              className="p-3.5 border-t border-slate-200 bg-[#F8F9FA] flex items-center gap-2.5"
            >
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                maxLength={1500}
                placeholder="اكتب ردك على العميل هنا..."
                className="flex-1 text-xs px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
              />
              <button
                type="submit"
                disabled={sendingReply || !replyText.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#C86D24] text-white text-xs font-semibold rounded-lg hover:bg-[#AE5D1D] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>إرسال الرد</span>
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-xs text-slate-500">
            اختر محادثة من القائمة للرد على العميل
          </div>
        )}
      </div>
    </div>
  );
}

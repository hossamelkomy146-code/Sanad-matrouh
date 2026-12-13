import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Headphones,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Send,
} from 'lucide-react';
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { SupportMessage, UserProfile } from '../types';

interface ContactUsViewProps {
  userUid: string | null;
  userEmail: string | null;
  userDisplayName: string | null;
  userProfile: UserProfile | null;
  onRequestAuth: () => void;
  onBack: () => void;
}

export function ContactUsView({
  userUid,
  userEmail,
  userDisplayName,
  userProfile,
  onRequestAuth,
  onBack,
}: ContactUsViewProps) {
  const [contactTab, setContactTab] = useState<'chat' | 'email' | 'phone'>('chat');

  // Quick Chat state (real-time Firestore)
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [chatText, setChatText] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [chatFeedback, setChatFeedback] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Email Inquiry form state
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailSentMsg, setEmailSentMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!userUid) {
      setMessages([]);
      return;
    }

    const messagesPath = `supportThreads/${userUid}/messages`;
    const q = query(collection(db, messagesPath), orderBy('createdAt', 'asc'));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: SupportMessage[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SupportMessage, 'id'>),
        }));
        setMessages(list);
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, messagesPath);
        }
      }
    );

    return () => unsub();
  }, [userUid]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, contactTab]);

  async function handleSendQuickChat(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    if (!userUid) {
      onRequestAuth();
      return;
    }

    setSendingChat(true);
    setChatFeedback(null);
    const threadPath = `supportThreads/${userUid}`;
    const messagesPath = `supportThreads/${userUid}/messages`;

    try {
      const senderName = (userProfile?.fullName || userDisplayName || 'عميل سند').slice(0, 120);
      const threadRef = doc(db, 'supportThreads', userUid);

      if (messages.length === 0) {
        await setDoc(threadRef, {
          customerId: userUid,
          customerName: senderName,
          companyName: (userProfile?.companyName || 'غير محدد').slice(0, 140),
          email: (userProfile?.email || userEmail || '').slice(0, 160),
          phone: (userProfile?.phone || '').slice(0, 25),
          channel: 'chat',
          status: 'open',
          lastMessage: trimmed.slice(0, 500),
          unreadBySupervisor: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(
          threadRef,
          {
            status: 'open',
            lastMessage: trimmed.slice(0, 500),
            unreadBySupervisor: true,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }

      await addDoc(collection(db, messagesPath), {
        senderId: userUid,
        senderName,
        senderRole: 'customer',
        text: trimmed.slice(0, 1500),
        createdAt: serverTimestamp(),
      });

      setChatText('');
    } catch (err) {
      setChatFeedback('تعذر إرسال الرسالة حالياً. تأكد من تسجيل الدخول وحاول مرة أخرى.');
      handleFirestoreError(err, OperationType.WRITE, threadPath);
    } finally {
      setSendingChat(false);
    }
  }

  async function handleSendEmailInquiry(e: React.FormEvent) {
    e.preventDefault();
    const cleanSubject = emailSubject.trim();
    const cleanBody = emailBody.trim();
    if (!cleanSubject || !cleanBody) return;

    if (!userUid) {
      onRequestAuth();
      return;
    }

    setSendingEmail(true);
    setEmailSentMsg(null);
    const threadPath = `supportThreads/${userUid}`;
    const messagesPath = `supportThreads/${userUid}/messages`;

    try {
      const fullText = `[رسالة بريد إلكتروني] ${cleanSubject}: ${cleanBody}`.slice(0, 1500);
      const senderName = (userProfile?.fullName || userDisplayName || 'عميل سند').slice(0, 120);
      const threadRef = doc(db, 'supportThreads', userUid);

      if (messages.length === 0) {
        await setDoc(threadRef, {
          customerId: userUid,
          customerName: senderName,
          companyName: (userProfile?.companyName || 'غير محدد').slice(0, 140),
          email: (userProfile?.email || userEmail || '').slice(0, 160),
          phone: (userProfile?.phone || '').slice(0, 25),
          channel: 'email',
          status: 'open',
          lastMessage: fullText.slice(0, 500),
          unreadBySupervisor: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(
          threadRef,
          {
            status: 'open',
            lastMessage: fullText.slice(0, 500),
            unreadBySupervisor: true,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }

      await addDoc(collection(db, messagesPath), {
        senderId: userUid,
        senderName,
        senderRole: 'customer',
        text: fullText,
        createdAt: serverTimestamp(),
      });

      setEmailSubject('');
      setEmailBody('');
      setEmailSentMsg('تم إرسال رسالتك إلى فريق خدمة العملاء بنجاح وسيتم الرد عليك قريباً.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, threadPath);
    } finally {
      setSendingEmail(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto py-2 sm:py-4 space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-l from-[#13202C] to-[#1D3244] text-white rounded-2xl p-6 sm:p-8 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة للمتجر</span>
          </button>
          <span className="px-3 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-bold">
            رد مباشر من المشرفين
          </span>
        </div>

        <div className="flex items-center gap-4 pt-1">
          <div className="w-12 h-12 rounded-xl bg-[#C86D24] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Headphones className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold">
              تواصل معنا — خدمة عملاء سند
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              اختر وسيلة التواصل المناسبة وسيرد عليك أحد مشرفي خدمة العملاء فوراً
            </p>
          </div>
        </div>
      </div>

      {/* Contact Channels Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        {/* 3 Contact Channels Switcher */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setContactTab('chat')}
            className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 py-3 px-3 rounded-xl border text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              contactTab === 'chat'
                ? 'bg-[#13202C] text-white border-[#13202C] shadow-xs'
                : 'bg-[#F8F9FA] text-slate-700 border-slate-200 hover:bg-white hover:border-[#C86D24]/60'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span className="whitespace-nowrap">دردشة سريعة</span>
          </button>

          <button
            type="button"
            onClick={() => setContactTab('email')}
            className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 py-3 px-3 rounded-xl border text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              contactTab === 'email'
                ? 'bg-[#13202C] text-white border-[#13202C] shadow-xs'
                : 'bg-[#F8F9FA] text-slate-700 border-slate-200 hover:bg-white hover:border-[#C86D24]/60'
            }`}
          >
            <Mail className="w-4 h-4" />
            <span className="whitespace-nowrap">إرسال إيميل</span>
          </button>

          <button
            type="button"
            onClick={() => setContactTab('phone')}
            className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 py-3 px-3 rounded-xl border text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              contactTab === 'phone'
                ? 'bg-[#13202C] text-white border-[#13202C] shadow-xs'
                : 'bg-[#F8F9FA] text-slate-700 border-slate-200 hover:bg-white hover:border-[#C86D24]/60'
            }`}
          >
            <Phone className="w-4 h-4" />
            <span className="whitespace-nowrap">اتصال مباشر</span>
          </button>
        </div>

        {/* Channel 1: Quick Real-Time Chat */}
        {contactTab === 'chat' && (
          <div className="border border-slate-200 rounded-xl bg-[#F8F9FA] overflow-hidden flex flex-col">
            <div className="px-4 py-3 bg-white border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs sm:text-sm font-bold text-[#13202C]">
                محادثة خدمة العملاء
              </span>
              <span className="text-[11px] text-slate-500">رد مباشر من المشرفين</span>
            </div>

            {!userUid ? (
              <div className="p-6 sm:p-8 text-center space-y-3">
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-md mx-auto">
                  سجّل دخولك أولاً لبدء دردشة سريعة ومباشرة مع مشرفي سند وحفظ سجل رسائلك.
                </p>
                <button
                  type="button"
                  onClick={onRequestAuth}
                  className="px-6 py-2.5 bg-[#C86D24] text-white text-xs sm:text-sm font-bold rounded-xl hover:bg-[#AE5D1D] transition-colors cursor-pointer"
                >
                  تسجيل الدخول لبدء الدردشة
                </button>
              </div>
            ) : (
              <>
                <div className="h-80 overflow-y-auto p-4 space-y-3">
                  {messages.length === 0 ? (
                    <p className="text-xs sm:text-sm text-slate-500 text-center py-12 leading-relaxed">
                      مرحباً بك في سند. اكتب استفسارك هنا وسيتواصل معك أحد المشرفين فوراً.
                    </p>
                  ) : (
                    messages.map((msg) => {
                      const isCustomer = msg.senderRole === 'customer';
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isCustomer ? 'items-start' : 'items-end'}`}
                        >
                          <span className="text-[11px] text-slate-500 mb-1 px-1">
                            {isCustomer ? 'أنت' : `${msg.senderName} (خدمة العملاء)`}
                          </span>
                          <div
                            className={`max-w-[85%] px-3.5 py-2.5 rounded-xl text-xs sm:text-sm leading-relaxed ${
                              isCustomer
                                ? 'bg-[#13202C] text-white'
                                : 'bg-white text-[#13202C] border border-slate-200'
                            }`}
                          >
                            {msg.text}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={chatEndRef} />
                </div>

                {chatFeedback && (
                  <p className="px-4 pb-2 text-xs text-rose-700 font-semibold">{chatFeedback}</p>
                )}

                <form
                  onSubmit={handleSendQuickChat}
                  className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    maxLength={500}
                    placeholder="اكتب رسالتك هنا..."
                    className="flex-1 text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
                  />
                  <button
                    type="submit"
                    disabled={sendingChat || !chatText.trim()}
                    aria-label="إرسال"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#C86D24] text-white text-xs sm:text-sm font-bold rounded-xl hover:bg-[#AE5D1D] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
                  >
                    <Send className="w-4 h-4" />
                    <span className="hidden sm:inline">إرسال</span>
                  </button>
                </form>
              </>
            )}
          </div>
        )}

        {/* Channel 2: Email Inquiry Form */}
        {contactTab === 'email' && (
          <form onSubmit={handleSendEmailInquiry} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                عنوان الرسالة
              </label>
              <input
                type="text"
                required
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                maxLength={120}
                placeholder="استفسار حول طلب أو منتج"
                className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">نص الرسالة</label>
              <textarea
                rows={5}
                required
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                maxLength={1000}
                placeholder="اكتب تفاصيل رسالتك هنا..."
                className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-xl focus:outline-none focus:border-[#C86D24] resize-none"
              />
            </div>

            {emailSentMsg && (
              <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                {emailSentMsg}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <a
                href="mailto:support@sanad-store.com"
                className="text-xs font-semibold text-slate-500 hover:text-[#C86D24] transition-colors"
                dir="ltr"
              >
                support@sanad-store.com
              </a>
              <button
                type="submit"
                disabled={sendingEmail}
                className="inline-flex items-center gap-2 py-2.5 px-6 bg-[#13202C] text-white text-xs sm:text-sm font-bold rounded-xl hover:bg-[#C86D24] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Mail className="w-4 h-4" />
                <span>{sendingEmail ? 'جاري الإرسال...' : 'إرسال الرسالة للإيميل'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Channel 3: Direct Phone Hotline */}
        {contactTab === 'phone' && (
          <div className="space-y-4 border border-slate-200 rounded-xl p-5 sm:p-6 bg-[#F8F9FA]">
            <div className="text-xs font-bold text-slate-500">الخط الساخن وخدمة العملاء</div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1.5">
                <a
                  href="tel:+201000002022"
                  className="block font-mono-nums text-2xl font-extrabold text-[#13202C] hover:text-[#C86D24] transition-colors"
                  dir="ltr"
                >
                  +20 100 000 2022
                </a>
                <a
                  href="tel:19822"
                  className="inline-flex items-center gap-2 text-sm font-bold text-[#C86D24] hover:underline"
                >
                  <Phone className="w-4 h-4" />
                  <span>الخط المختصر: 19822</span>
                </a>
              </div>

              <a
                href="tel:+201000002022"
                className="inline-flex items-center gap-2 py-3 px-5 bg-[#C86D24] text-white text-xs sm:text-sm font-bold rounded-xl hover:bg-[#AE5D1D] transition-colors shadow-xs"
              >
                <Phone className="w-4 h-4" />
                <span>الاتصال بخدمة العملاء الآن</span>
              </a>
            </div>

            <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#C86D24] shrink-0" />
                <span>مواعيد العمل: يومياً من 9:00 صباحاً حتى 10:00 مساءً</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#C86D24] shrink-0" />
                <span>المقر الرئيسي: القاهرة — شركة سند للتوريدات</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

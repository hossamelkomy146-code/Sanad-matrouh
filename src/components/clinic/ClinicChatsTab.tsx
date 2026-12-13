import { MessageSquare, Mic, Stethoscope } from 'lucide-react';
import { ClinicChat } from '../../types';
import { formatDoctorTitle } from '../../utils/clinicHelpers';
import { ClinicChatTarget } from '../ClinicLiveChatModal';

export interface ClinicChatsTabProps {
  mergedChats: Array<{ chat: ClinicChat; viewerRole: 'patient' | 'doctor' }>;
  onSelectChat: (target: ClinicChatTarget) => void;
  onBrowseDoctors: () => void;
}

export function ClinicChatsTab({
  mergedChats,
  onSelectChat,
  onBrowseDoctors,
}: ClinicChatsTabProps) {
  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="space-y-0.5">
          <h2 className="font-display text-lg font-extrabold text-[#13202C] flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-teal-700" />
            <span>دردشات العيادة الحية ({mergedChats.length})</span>
          </h2>
          <p className="text-xs text-slate-500">
            تواصل مباشر بالرسائل النصية والصوتية مع العيادات والأطباء داخل التطبيق للاستفسار قبل أو
            بعد الحجز
          </p>
        </div>
        <button
          type="button"
          onClick={onBrowseDoctors}
          className="px-3.5 py-2 rounded-xl bg-[#13202C] text-white text-xs font-bold hover:bg-[#1E3142] cursor-pointer"
        >
          تصفح الأطباء لبدء دردشة
        </button>
      </div>

      {mergedChats.length === 0 ? (
        <div className="py-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center mx-auto">
            <MessageSquare className="w-6 h-6" />
          </div>
          <p className="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
            لا توجد محادثات مفتوحة حالياً. اضغط على زر «دردشة حية / رسالة صوتية» في بطاقة أي طبيب
            لبدء الاستفسار فوراً.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {mergedChats.map(({ chat, viewerRole }) => {
            const unreadCount =
              viewerRole === 'doctor' ? chat.unreadForDoctor : chat.unreadForPatient;
            return (
              <button
                key={chat.id}
                type="button"
                onClick={() =>
                  onSelectChat({
                    doctorId: chat.doctorId,
                    doctorName: chat.doctorName,
                    doctorSpecialty: chat.doctorSpecialty,
                    doctorOwnerUid: chat.doctorOwnerUid,
                    patientId: chat.patientId,
                    patientName: chat.patientName,
                    patientPhone: chat.patientPhone,
                    viewerRole,
                  })
                }
                className={`w-full text-right rounded-xl border p-4 transition-all cursor-pointer flex items-start justify-between gap-3 ${
                  unreadCount > 0
                    ? 'bg-teal-50/70 border-teal-400 shadow-xs'
                    : 'bg-[#F8F9FA] border-slate-200 hover:border-teal-400 hover:bg-white'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-teal-100 text-teal-800 flex items-center justify-center shrink-0">
                    {chat.lastMessageType === 'voice' ? (
                      <Mic className="w-5 h-5" />
                    ) : (
                      <Stethoscope className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-extrabold text-[#13202C] truncate">
                        {viewerRole === 'doctor'
                          ? `المريض: ${chat.patientName}`
                          : formatDoctorTitle(chat.doctorName)}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          viewerRole === 'doctor'
                            ? 'bg-emerald-100 text-emerald-900'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {viewerRole === 'doctor' ? 'وارد لعيادتي' : chat.doctorSpecialty}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-1">
                      {chat.lastMessageText || 'ابدأ المحادثة...'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1 shrink-0">
                  {unreadCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white font-mono-nums text-[11px] font-extrabold">
                      {unreadCount} جديد
                    </span>
                  )}
                  <span className="text-[11px] font-bold text-teal-700">فتح الدردشة ←</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

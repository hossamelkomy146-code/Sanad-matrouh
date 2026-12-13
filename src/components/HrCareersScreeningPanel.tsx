import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Phone,
  Search,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { collection, doc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  HR_SCREENING_RECOMMENDATION_META,
  JOB_APPLICATION_STATUS_META,
  type HrScreeningRecommendation,
  type JobApplication,
} from '../types';
import { logAdminAction } from '../utils/adminAuditLog';

interface HrCareersScreeningPanelProps {
  hrUid: string;
  hrName: string;
  hrRole: string;
}

export function HrCareersScreeningPanel({ hrUid, hrName, hrRole }: HrCareersScreeningPanelProps) {
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [trackFilter, setTrackFilter] = useState<'all' | 'administrative' | 'service_field'>('all');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'jobApplications'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<JobApplication, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setApplications(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'jobApplications');
      }
    );
    return () => unsub();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return applications.filter((app) => {
      if (trackFilter !== 'all' && app.track !== trackFilter) return false;
      if (!q) return true;
      return (
        app.fullName.toLowerCase().includes(q) ||
        app.roleLabel.toLowerCase().includes(q) ||
        app.phone.toLowerCase().includes(q) ||
        app.applicationNumber.toLowerCase().includes(q)
      );
    });
  }, [applications, trackFilter, search]);

  const handleSaveScreening = async (app: JobApplication, rec: HrScreeningRecommendation) => {
    setSavingId(app.id);
    const note = (noteDrafts[app.id] ?? app.hrScreeningNote ?? '').trim().slice(0, 500);
    try {
      await updateDoc(doc(db, 'jobApplications', app.id), {
        hrRecommendation: rec,
        hrScreeningNote: note,
        hrScreenedByName: (hrName || 'الموارد البشرية').slice(0, 120),
        updatedAt: serverTimestamp(),
      });
      void logAdminAction({
        category: 'careers',
        action: 'فرز أولي لطلب توظيف (HR)',
        summary: `سجّل ${hrName} توصية "${HR_SCREENING_RECOMMENDATION_META[rec].labelAr}" للمتقدم ${app.fullName} (${app.roleLabel})`,
        targetId: app.id,
        targetLabel: app.fullName,
        actorUid: hrUid,
        actorName: hrName,
        actorRole: hrRole,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `jobApplications/${app.id}`);
    } finally {
      setSavingId(null);
    }
  };

  const handleDownloadCv = (app: JobApplication) => {
    if (!app.cvDataUrl) return;
    const link = document.createElement('a');
    link.href = app.cvDataUrl;
    link.download = app.cvFileName || `${app.applicationNumber}-CV`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div dir="rtl" className="space-y-4">
      <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 text-xs text-amber-950 leading-relaxed">
        <strong>دور الموارد البشرية في الفرز الأولي:</strong> يمكنك مراجعة السير الذاتية والبيانات ورفع توصيتك وملاحظاتك على كل متقدم؛ لتظهر مباشرة أمام المالك عند اتخاذ قرار القبول النهائي والتعيين الفوري في الفريق.
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              ['all', 'الكل', UserCheck],
              ['administrative', 'الوظائف الإدارية', Briefcase],
              ['service_field', 'وظائف الخدمات', Wrench],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTrackFilter(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                trackFilter === id ? 'bg-[#13202C] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
        <div className="relative min-w-[200px] flex-1 sm:flex-initial">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بالاسم أو الوظيفة..."
            className="w-full pr-9 pl-3 py-1.5 rounded-xl border border-slate-300 text-xs"
          />
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 flex items-center justify-center gap-2 text-xs font-bold text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-[#C86D24]" />
          <span>جارٍ تحميل طلبات التوظيف...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-xs font-bold text-slate-500">
          لا توجد طلبات توظيف حالياً.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((app) => {
            const stMeta = JOB_APPLICATION_STATUS_META[app.status];
            const hrRecMeta =
              app.hrRecommendation && app.hrRecommendation in HR_SCREENING_RECOMMENDATION_META
                ? HR_SCREENING_RECOMMENDATION_META[app.hrRecommendation as HrScreeningRecommendation]
                : null;
            const noteVal = noteDrafts[app.id] ?? app.hrScreeningNote ?? '';

            return (
              <div key={app.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono-nums text-xs font-bold text-slate-500">{app.applicationNumber}</span>
                      <span className={`px-2 py-0.5 rounded-md border text-[11px] font-extrabold ${stMeta.bgClass} ${stMeta.textClass}`}>
                        قرار المالك: {stMeta.labelAr}
                      </span>
                      {hrRecMeta && (
                        <span className={`px-2 py-0.5 rounded-md border text-[11px] font-extrabold ${hrRecMeta.badgeClass}`}>
                          {hrRecMeta.labelAr}
                        </span>
                      )}
                    </div>
                    <h4 className="text-sm font-extrabold text-[#13202C]">{app.fullName}</h4>
                    <div className="text-xs text-slate-600 flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-[#C86D24]">{app.roleLabel}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 font-mono-nums">
                        <Phone className="w-3 h-3" />
                        {app.phone}
                      </span>
                      {app.address && <span>· {app.address}</span>}
                    </div>
                  </div>

                  {app.cvDataUrl && (
                    <button
                      type="button"
                      onClick={() => handleDownloadCv(app)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>السيرة الذاتية</span>
                    </button>
                  )}
                </div>

                {app.notes && (
                  <p className="text-xs text-slate-600 bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                    <FileText className="w-3.5 h-3.5 inline ml-1 text-slate-400" />
                    {app.notes}
                  </p>
                )}

                <div className="bg-[#FAF9F7] border border-slate-200 rounded-xl p-3 space-y-2">
                  <label className="block text-[11px] font-extrabold text-[#13202C]">
                    ملاحظة الفرز الأولي من الـ HR (تظهر للمالك):
                  </label>
                  <input
                    type="text"
                    maxLength={500}
                    value={noteVal}
                    onChange={(e) => setNoteDrafts((p) => ({ ...p, [app.id]: e.target.value }))}
                    placeholder="مثال: خبرة ممتازة في خدمة العملاء ومناسب للشيفت المسائي..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={savingId === app.id}
                      onClick={() => handleSaveScreening(app, 'recommended')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>ترشيح للمقابلة</span>
                    </button>
                    <button
                      type="button"
                      disabled={savingId === app.id}
                      onClick={() => handleSaveScreening(app, 'hold')}
                      className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                    >
                      قائمة انتظار
                    </button>
                    <button
                      type="button"
                      disabled={savingId === app.id}
                      onClick={() => handleSaveScreening(app, 'not_suitable')}
                      className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                    >
                      غير مناسب حالياً
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

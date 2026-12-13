import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Mic, Square, Trash2, Volume2 } from 'lucide-react';
import { triggerHaptic } from '../utils/appExperience';

interface ClinicVoiceRecorderProps {
  value: string;
  durationSec: number;
  onChange: (audioDataUrl: string, durationSec: number) => void;
  maxSeconds?: number;
  compact?: boolean;
  disabled?: boolean;
  label?: string;
}

const MAX_DATA_URL_CHARS = 310_000;

function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
      // continue
    }
  }
  return '';
}

function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ClinicVoiceRecorder({
  value,
  durationSec,
  onChange,
  maxSeconds = 30,
  compact = false,
  disabled = false,
  label,
}: ClinicVoiceRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);

  function cleanupStreamAndTimer() {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
  }

  useEffect(() => {
    return () => {
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // ignore
      }
      cleanupStreamAndTimer();
    };
  }, []);

  async function startRecording() {
    if (disabled || isRecording) return;
    setErrorMsg(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMsg('متصفحك الحالي لا يدعم تسجيل الرسائل الصوتية. يمكنك استخدام الرسائل النصية.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = pickSupportedAudioMime();
      const options: MediaRecorderOptions = { audioBitsPerSecond: 24000 };
      if (mimeType) options.mimeType = mimeType;

      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, options);
      } catch {
        recorder = new MediaRecorder(stream);
      }

      mediaRecorderRef.current = recorder;
      startedAtRef.current = Date.now();
      setElapsedSec(0);
      setIsRecording(true);
      triggerHaptic('light');

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const finalDuration = Math.max(
          1,
          Math.min(maxSeconds, Math.round((Date.now() - startedAtRef.current) / 1000))
        );
        const finalType = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalType });
        cleanupStreamAndTimer();
        setIsRecording(false);

        if (blob.size < 200) {
          setErrorMsg('التسجيل قصير جداً. يرجى الضغط للتسجيل والتحدث بوضوح.');
          return;
        }

        const reader = new FileReader();
        reader.onloadend = () => {
          const result = typeof reader.result === 'string' ? reader.result : '';
          if (!result.startsWith('data:audio/')) {
            setErrorMsg('تعذر تجهيز الملف الصوتي. يرجى المحاولة مرة أخرى.');
            return;
          }
          if (result.length > MAX_DATA_URL_CHARS) {
            setErrorMsg('مدة الرسالة الصوتية كبيرة نسبياً. يرجى تسجيل رسالة أقصر (حتى 25 ثانية).');
            return;
          }
          triggerHaptic('success');
          onChange(result, finalDuration);
        };
        reader.onerror = () => {
          setErrorMsg('تعذر قراءة التسجيل الصوتي. يرجى المحاولة مجدداً.');
        };
        reader.readAsDataURL(blob);
      };

      recorder.start(250);

      timerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - startedAtRef.current) / 1000);
        setElapsedSec(secs);
        if (secs >= maxSeconds) {
          stopRecording();
        }
      }, 250);
    } catch (err) {
      cleanupStreamAndTimer();
      setIsRecording(false);
      const errName = (err as { name?: string })?.name || '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setErrorMsg('لم يتم السماح بالوصول للميكروفون. يرجى السماح للمتصفح بتسجيل الصوت ثم المحاولة مجدداً.');
      } else if (errName === 'NotFoundError') {
        setErrorMsg('لم يتم العثور على ميكروفون متصل بهذا الجهاز.');
      } else {
        setErrorMsg('تعذر بدء التسجيل الصوتي. تأكد من صلاحية الميكروفون ثم أعد المحاولة.');
      }
    }
  }

  function stopRecording() {
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      } else {
        cleanupStreamAndTimer();
        setIsRecording(false);
      }
    } catch {
      cleanupStreamAndTimer();
      setIsRecording(false);
    }
  }

  function clearRecording() {
    setErrorMsg(null);
    setElapsedSec(0);
    onChange('', 0);
  }

  return (
    <div
      className={`rounded-xl border ${
        isRecording
          ? 'border-rose-300 bg-rose-50/70'
          : value
            ? 'border-emerald-200 bg-emerald-50/50'
            : 'border-slate-200 bg-[#F8F9FA]'
      } ${compact ? 'p-2.5' : 'p-3.5'} space-y-2`}
    >
      {label && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#13202C] flex items-center gap-1.5">
            <Volume2 className="w-3.5 h-3.5 text-emerald-700" />
            <span>{label}</span>
          </span>
          <span className="text-[10px] font-semibold text-slate-500">
            حتى {maxSeconds} ثانية
          </span>
        </div>
      )}

      {isRecording ? (
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-extrabold text-rose-700">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse" />
            <span>جاري التسجيل...</span>
            <span dir="ltr" className="font-mono-nums bg-white px-2 py-0.5 rounded-md border border-rose-200 text-rose-800">
              {formatDuration(elapsedSec)} / {formatDuration(maxSeconds)}
            </span>
          </div>
          <button
            type="button"
            onClick={stopRecording}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer transition-colors"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
            <span>إيقاف وحفظ</span>
          </button>
        </div>
      ) : value ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold text-emerald-800 flex items-center gap-1.5">
              <Mic className="w-3.5 h-3.5 text-emerald-700" />
              <span>رسالة صوتية جاهزة ({formatDuration(durationSec)})</span>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  clearRecording();
                  void startRecording();
                }}
                className="px-2.5 py-1 rounded-lg bg-white hover:bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold cursor-pointer disabled:opacity-50"
              >
                إعادة التسجيل
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={clearRecording}
                title="حذف الرسالة الصوتية"
                className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <audio controls src={value} className="w-full h-9" preload="metadata" />
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[11px] text-slate-600">
            اشرح الأعراض أو استفسارك بصوتك مباشرة للدكتور داخل التطبيق
          </span>
          <button
            type="button"
            disabled={disabled}
            onClick={() => void startRecording()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50 transition-colors"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>تسجيل رسالة صوتية</span>
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-start gap-1.5 text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
}

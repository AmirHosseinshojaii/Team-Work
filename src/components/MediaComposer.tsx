import { useEffect, useRef, useState, type ChangeEvent, type ClipboardEvent } from 'react';
import { Image as ImageIcon, Mic, Send, Square, Trash2 } from 'lucide-react';
import { LIMITS } from '../types';
import {
  blobToDataUrl,
  compressImageToDataUrl,
  formatDuration,
  pickAudioMimeType,
} from '../utils/media';
import type { MediaPostInput } from '../services/firestoreService';
import { AudioPlayer } from './AudioPlayer';

interface MediaComposerProps {
  onSend: (input: MediaPostInput) => Promise<void>;
  placeholder?: string;
  disabled?: boolean;
}

export function MediaComposer({
  onSend,
  placeholder = 'پیام متنی بنویسید، تصویر بچسبانید یا ویس ضبط کنید...',
  disabled = false,
}: MediaComposerProps) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  // Pending image state
  const [pendingImage, setPendingImage] = useState<{
    dataUrl: string;
    mimeType: string;
  } | null>(null);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [pendingVoice, setPendingVoice] = useState<{
    dataUrl: string;
    mimeType: string;
    durationSec: number;
  } | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const recordSecRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const cleanupRecording = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
  };

  useEffect(() => {
    return () => cleanupRecording();
  }, []);

  const startRecording = async () => {
    setError('');
    setPendingImage(null);
    setPendingVoice(null);

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('مرورگر شما از ضبط صدای مستقیم پشتیبانی نمی‌کند.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = pickAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 24000 })
        : new MediaRecorder(stream, { audioBitsPerSecond: 24000 });

      chunksRef.current = [];
      recordSecRef.current = 0;
      setRecordSec(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const recordedDuration = Math.max(1, recordSecRef.current);
        const actualMime = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: actualMime });
        cleanupRecording();
        setIsRecording(false);

        if (blob.size < 200) {
          setError('صدایی ضبط نشد. دوباره تلاش کنید.');
          return;
        }

        try {
          const dataUrl = await blobToDataUrl(blob);
          if (dataUrl.length > LIMITS.MEDIA_DATA_URL_MAX) {
            setError('حجم فایل صوتی بیش از حد مجاز است. ویس کوتاه‌تری ضبط کنید.');
            return;
          }
          setPendingVoice({
            dataUrl,
            mimeType: actualMime.split(';')[0] || 'audio/webm',
            durationSec: recordedDuration,
          });
        } catch (err) {
          setError(err instanceof Error ? err.message : 'خطا در آماده‌سازی ویس.');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);

      timerRef.current = window.setInterval(() => {
        recordSecRef.current += 1;
        setRecordSec(recordSecRef.current);
        if (recordSecRef.current >= LIMITS.MAX_VOICE_SECONDS) {
          recorder.stop();
        }
      }, 1000);
    } catch {
      cleanupRecording();
      setIsRecording(false);
      setError('دسترسی به میکروفون داده نشد. مجوز میکروفون مرورگر را بررسی کنید.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleImageFile = async (file: File) => {
    setError('');
    setPendingVoice(null);
    try {
      const compressed = await compressImageToDataUrl(file);
      setPendingImage({
        dataUrl: compressed.dataUrl,
        mimeType: compressed.mimeType,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در پردازش تصویر.');
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      await handleImageFile(file);
    }
  };

  const handlePaste = async (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          await handleImageFile(file);
          break;
        }
      }
    }
  };

  const handleSubmit = async () => {
    if (disabled || sending || isRecording) return;
    setError('');

    const trimmed = text.trim();
    if (!pendingImage && !pendingVoice && !trimmed) {
      return;
    }

    setSending(true);
    try {
      if (pendingVoice) {
        await onSend({
          kind: 'voice',
          text: trimmed,
          mediaDataUrl: pendingVoice.dataUrl,
          mediaMimeType: pendingVoice.mimeType,
          mediaDurationSec: pendingVoice.durationSec,
        });
        setPendingVoice(null);
      } else if (pendingImage) {
        await onSend({
          kind: 'image',
          text: trimmed,
          mediaDataUrl: pendingImage.dataUrl,
          mediaMimeType: pendingImage.mimeType,
          mediaDurationSec: 0,
        });
        setPendingImage(null);
      } else {
        await onSend({
          kind: 'text',
          text: trimmed,
          mediaDataUrl: '',
          mediaMimeType: '',
          mediaDurationSec: 0,
        });
      }
      setText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ارسال پیام ناموفق بود.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-2.5">
      {pendingImage && (
        <div className="relative inline-block border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800">
          <img
            src={pendingImage.dataUrl}
            alt="پیش‌نمایش تصویر آماده ارسال"
            referrerPolicy="no-referrer"
            className="max-h-40 w-auto object-contain"
          />
          <button
            type="button"
            onClick={() => setPendingImage(null)}
            aria-label="حذف تصویر"
            className="absolute top-1.5 left-1.5 w-7 h-7 rounded-md bg-slate-900/80 text-white flex items-center justify-center hover:bg-slate-900 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {pendingVoice && (
        <div className="flex items-center gap-2">
          <div className="flex-1">
            <AudioPlayer
              src={pendingVoice.dataUrl}
              durationSec={pendingVoice.durationSec}
            />
          </div>
          <button
            type="button"
            onClick={() => setPendingVoice(null)}
            aria-label="حذف ویس"
            className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )}

      {isRecording && (
        <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse" />
            <span className="text-xs font-medium text-red-700 dark:text-red-300">
              در حال ضبط ویس
            </span>
            <span className="text-xs font-mono-num text-red-700 dark:text-red-300">
              {formatDuration(recordSec)} / {formatDuration(LIMITS.MAX_VOICE_SECONDS)}
            </span>
          </div>
          <button
            type="button"
            onClick={stopRecording}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-medium cursor-pointer"
          >
            <Square className="w-3 h-3 fill-current" />
            <span>توقف ضبط</span>
          </button>
        </div>
      )}

      <div className="flex flex-col gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 focus-within:ring-2 focus-within:ring-indigo-500">
        <textarea
          rows={2}
          maxLength={LIMITS.MESSAGE_TEXT_MAX}
          disabled={disabled || sending}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={handlePaste}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSubmit();
            }
          }}
          placeholder={placeholder}
          className="w-full resize-none bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
        />

        <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={disabled || isRecording || sending}
              onClick={() => fileInputRef.current?.click()}
              title="افزودن تصویر"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ImageIcon className="w-4 h-4" />
              <span>تصویر</span>
            </button>

            <button
              type="button"
              disabled={disabled || sending || isRecording}
              onClick={startRecording}
              title="ضبط پیام صوتی"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Mic className="w-4 h-4" />
              <span>ویس</span>
            </button>
          </div>

          <button
            type="button"
            disabled={
              disabled ||
              sending ||
              isRecording ||
              (!text.trim() && !pendingImage && !pendingVoice)
            }
            onClick={handleSubmit}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{sending ? 'در حال ارسال...' : 'ارسال'}</span>
          </button>
        </div>
      </div>

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  );
}

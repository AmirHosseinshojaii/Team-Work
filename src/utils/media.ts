import type { Timestamp } from 'firebase/firestore';
import { LIMITS } from '../types';

export interface CompressedImageResult {
  dataUrl: string;
  mimeType: string;
  sizeBytes: number;
}

export async function compressImageToDataUrl(
  file: File
): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('لطفاً فقط فایل تصویری انتخاب کنید.');
  }

  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('خواندن تصویر ناموفق بود.'));
      el.src = imageUrl;
    });

    const maxDimensions = [1200, 960, 720];
    const qualities = [0.8, 0.65, 0.5];
    const mimeType = 'image/jpeg';

    for (const maxDim of maxDimensions) {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('مرورگر امکان پردازش تصویر را ندارد.');
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      for (const quality of qualities) {
        const dataUrl = canvas.toDataURL(mimeType, quality);
        if (dataUrl.length <= LIMITS.MEDIA_DATA_URL_MAX - 50000) {
          return {
            dataUrl,
            mimeType,
            sizeBytes: Math.round((dataUrl.length * 3) / 4),
          };
        }
      }
    }

    throw new Error('حجم تصویر پس از فشرده‌سازی همچنان زیاد است. تصویر کوچک‌تری انتخاب کنید.');
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('تبدیل فایل صوتی ناموفق بود.'));
      }
    };
    reader.onerror = () => reject(new Error('خطا در خواندن فایل صوتی.'));
    reader.readAsDataURL(blob);
  });
}

export function pickAudioMimeType(): string {
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const type of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return '';
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatTimestampFa(ts: Timestamp | null | undefined): string {
  if (!ts) return 'هم‌اکنون';
  try {
    const date = ts.toDate();
    const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
    if (diffSec < 45) return 'هم‌اکنون';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)} دقیقه پیش`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} ساعت پیش`;
    return new Intl.DateTimeFormat('fa-IR', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return 'هم‌اکنون';
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

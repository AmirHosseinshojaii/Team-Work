import { Download, X } from 'lucide-react';

interface ImageLightboxProps {
  src: string;
  caption?: string;
  onClose: () => void;
}

export function ImageLightbox({ src, caption, onClose }: ImageLightboxProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex flex-col items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl flex items-center justify-between gap-4 pb-3 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-sm text-slate-200 truncate">{caption || 'پیش‌نمایش تصویر'}</p>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={src}
            download={`team-image-${Date.now()}.jpg`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>دانلود</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        className="max-w-4xl max-h-[82vh] flex items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={src}
          alt={caption || 'تصویر اشتراک‌گذاشته‌شده'}
          referrerPolicy="no-referrer"
          className="max-w-full max-h-[80vh] rounded-lg object-contain border border-slate-800"
        />
      </div>
    </div>
  );
}

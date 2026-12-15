import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'full';
}

export function PWAInstallButton({ variant = 'compact' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const baseClass =
    variant === 'full'
      ? 'w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-indigo-200 dark:border-indigo-900 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs font-medium hover:bg-indigo-100/80 dark:hover:bg-indigo-950/70 transition-colors cursor-pointer whitespace-nowrap'
      : 'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0';

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={baseClass}>
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>نصب اپلیکیشن</span>
      </button>
    );
  }

  if (isIOS || isAndroid) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={baseClass}
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span>{isIOS ? 'نصب روی آیفون' : 'نصب روی اندروید'}</span>
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
            onClick={() => setShowGuide(false)}
          >
            <div
              className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {isIOS ? 'نصب برنامه روی آیفون و آیپد' : 'نصب برنامه روی گوشی اندروید'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="بستن"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {isIOS ? (
                <ol className="text-xs text-slate-600 dark:text-slate-300 space-y-2 list-decimal pr-4 leading-relaxed">
                  <li>لینک برنامه را در مرورگر Safari باز کنید.</li>
                  <li>دکمه Share (مربع با فلش بالا) را در نوار پایین بزنید.</li>
                  <li>گزینه Add to Home Screen را انتخاب و تایید کنید.</li>
                </ol>
              ) : (
                <ol className="text-xs text-slate-600 dark:text-slate-300 space-y-2 list-decimal pr-4 leading-relaxed">
                  <li>لینک اصلی برنامه را در مرورگر Chrome گوشی باز کنید.</li>
                  <li>روی منوی سه‌نقطه بالای مرورگر ضربه بزنید.</li>
                  <li>گزینه Install app یا Add to Home screen را بزنید تا اپ روی گوشی نصب شود.</li>
                </ol>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition-colors cursor-pointer"
              >
                متوجه شدم
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

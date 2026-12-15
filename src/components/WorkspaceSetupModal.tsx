import { useState, type FormEvent } from 'react';
import { KeyRound, Plus, Users, X } from 'lucide-react';
import { LIMITS } from '../types';

interface WorkspaceSetupModalProps {
  onCreateWorkspace: (name: string) => Promise<void>;
  onJoinWorkspace: (code: string) => Promise<void>;
  onClose?: () => void;
  canClose: boolean;
}

export function WorkspaceSetupModal({
  onCreateWorkspace,
  onJoinWorkspace,
  onClose,
  canClose,
}: WorkspaceSetupModalProps) {
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [teamName, setTeamName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'create') {
        await onCreateWorkspace(teamName);
      } else {
        await onJoinWorkspace(inviteCode);
      }
      if (onClose) onClose();
    } catch (err) {
      let msg = err instanceof Error ? err.message : 'عملیات ناموفق بود.';
      if (msg.includes('Missing or insufficient permissions')) {
        msg = 'امکان عضویت وجود ندارد (کد دعوت نادرست است یا ظرفیت ۴ نفر تکمیل شده است).';
      }
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                راه‌اندازی تیم ۴ نفره
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                یک تیم جدید بسازید یا با کد دعوت به هم‌تیمی‌ها بپیوندید
              </p>
            </div>
          </div>
          {canClose && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="بستن"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => {
              setMode('create');
              setError('');
            }}
            className={`py-2 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'create'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            ساخت تیم جدید
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('join');
              setError('');
            }}
            className={`py-2 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'join'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            عضویت با کد دعوت
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'create' ? (
            <div className="space-y-1.5">
              <label
                htmlFor="team-name-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                نام تیم یا پروژه
              </label>
              <input
                id="team-name-input"
                type="text"
                required
                maxLength={LIMITS.WORKSPACE_NAME_MAX}
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="مثلاً: تیم طراحی و محصول"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          ) : (
            <div className="space-y-1.5">
              <label
                htmlFor="invite-code-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                کد دعوت ۸ کاراکتری
              </label>
              <input
                id="invite-code-input"
                type="text"
                required
                maxLength={16}
                dir="ltr"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="A7K9M2P4"
                className="w-full px-3.5 py-2.5 text-sm font-mono-num tracking-widest text-center uppercase rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          )}

          {error && (
            <p className="text-xs text-red-600 dark:text-red-400 leading-relaxed">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer"
          >
            {mode === 'create' ? <Plus className="w-4 h-4" /> : <KeyRound className="w-4 h-4" />}
            <span>
              {submitting
                ? 'در حال ثبت...'
                : mode === 'create'
                ? 'ساخت فضای کاری تیم'
                : 'ورود به تیم'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}

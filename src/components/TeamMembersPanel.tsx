import { useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { Check, Copy, GitBranch, LogOut, Smartphone, Trash2, Users } from 'lucide-react';
import { LIMITS, type Workspace, type WorkspaceMember } from '../types';
import { removeWorkspaceMember, renameWorkspace } from '../services/firestoreService';
import { MemberAvatar } from './MemberAvatar';

interface TeamMembersPanelProps {
  workspace: Workspace;
  members: WorkspaceMember[];
  currentUser: User;
  onLeftWorkspace: () => void;
}

export function TeamMembersPanel({
  workspace,
  members,
  currentUser,
  onLeftWorkspace,
}: TeamMembersPanelProps) {
  const [copied, setCopied] = useState(false);
  const [nameInput, setNameInput] = useState(workspace.name);
  const [savingName, setSavingName] = useState(false);
  const [nameSaved, setNameSaved] = useState(false);

  const isOwner = workspace.ownerId === currentUser.uid;
  const slotsRemaining = Math.max(0, LIMITS.MAX_TEAM_MEMBERS - members.length);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(workspace.inviteCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleRename = async (e: FormEvent) => {
    e.preventDefault();
    if (!isOwner || !nameInput.trim()) return;
    setSavingName(true);
    try {
      await renameWorkspace(workspace.id, nameInput);
      setNameSaved(true);
      window.setTimeout(() => setNameSaved(false), 2000);
    } finally {
      setSavingName(false);
    }
  };

  const handleRemove = async (targetUid: string) => {
    const isSelf = targetUid === currentUser.uid;
    await removeWorkspaceMember(workspace.id, targetUid, isSelf);
    if (isSelf) {
      onLeftWorkspace();
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Team Members & Invite Code */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              اعضای تیم ({members.length} از {LIMITS.MAX_TEAM_MEMBERS} نفر)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {slotsRemaining > 0
                ? `${slotsRemaining} جای خالی برای دعوت هم‌تیمی‌های دیگر باقی مانده است.`
                : 'ظرفیت ۴ نفره این تیم تکمیل شده است.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="px-3.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num tracking-widest text-slate-900 dark:text-slate-100">
              {workspace.inviteCode}
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'کپی شد' : 'کپی کد دعوت'}</span>
            </button>
          </div>
        </div>

        {/* Rename form for owner */}
        {isOwner && (
          <form onSubmit={handleRename} className="flex flex-wrap items-end gap-3 pb-5 border-b border-slate-200 dark:border-slate-800">
            <div className="flex-1 min-w-[220px] space-y-1.5">
              <label
                htmlFor="ws-rename"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                نام فضای کاری
              </label>
              <input
                id="ws-rename"
                type="text"
                maxLength={LIMITS.WORKSPACE_NAME_MAX}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <button
              type="submit"
              disabled={savingName}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              {savingName ? 'در حال ذخیره...' : nameSaved ? 'ذخیره شد' : 'ذخیره نام تیم'}
            </button>
          </form>
        )}

        {/* Members list */}
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {members.map((member) => {
            const isSelf = member.uid === currentUser.uid;
            const canRemove =
              (isOwner && !isSelf) || (!isOwner && isSelf && member.role === 'member');
            return (
              <div
                key={member.uid}
                className="py-3.5 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <MemberAvatar
                    name={member.displayName}
                    photoURL={member.photoURL}
                    size="lg"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {member.displayName} {isSelf ? '(شما)' : ''}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {member.role === 'owner' ? 'مدیر فضای کاری' : 'عضو تیم'}
                    </p>
                  </div>
                </div>

                {canRemove && (
                  <button
                    type="button"
                    onClick={() => handleRemove(member.uid)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {isSelf ? (
                      <>
                        <LogOut className="w-3.5 h-3.5" />
                        <span>خروج از تیم</span>
                      </>
                    ) : (
                      <>
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف عضو</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            );
          })}

          {Array.from({ length: slotsRemaining }).map((_, idx) => (
            <div
              key={`empty-slot-${idx}`}
              className="py-3.5 flex items-center justify-between gap-4 opacity-60"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-400">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    جایگاه خالی هم‌تیمی
                  </p>
                  <p className="text-xs text-slate-400">
                    کد دعوت را برای عضو جدید ارسال کنید
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* GitHub Export & Deployment Guide */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center">
            <GitBranch className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              راهنمای انتشار پروژه در گیت‌هاب
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              دستورالعمل آماده برای آپلود کد منبع روی GitHub و اجرا در محیط‌های دیگر
            </p>
          </div>
        </div>

        <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2 leading-relaxed">
          <p>
            پروژه با ساختار استاندارد Vite + React + TypeScript + Firebase ساخته شده و فایل‌های
            <code className="mx-1 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono-num">README.md</code>
            و
            <code className="mx-1 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono-num">.gitignore</code>
            برای گیت‌هاب آماده هستند.
          </p>
          <pre
            dir="ltr"
            className="p-3.5 rounded-lg bg-slate-950 text-slate-100 font-mono-num text-xs overflow-x-auto leading-relaxed"
          >{`git init
git add .
git commit -m "feat: 4-person team task and media manager"
git branch -M main
git remote add origin https://github.com/<USERNAME>/<REPO>.git
git push -u origin main`}</pre>
          <p className="text-slate-500 dark:text-slate-400">
            نکته: فایل <code className="font-mono-num">firestore.rules</code> قوانین امنیتی دیتابیس و <code className="font-mono-num">firebase-blueprint.json</code> نقشه مدل داده‌ها را در مخزن گیت‌هاب نگهداری می‌کنند.
          </p>
        </div>
      </div>

      {/* Android Installable App & APK Guide */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <Smartphone className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              نصب روی گوشی اندروید (PWA و خروجی APK)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              برنامه به‌صورت پیش‌فرض به عنوان وب‌اپلیکیشن نصبی (PWA) آماده نصب در اندروید است
            </p>
          </div>
        </div>

        <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2.5 leading-relaxed">
          <p>
            <strong>۱. نصب فوری بدون فایل APK:</strong> لینک آنلاین برنامه (مثلاً روی Vercel) را با مرورگر Chrome گوشی باز کنید و دکمه <strong>«نصب اپلیکیشن»</strong> یا منوی سه‌نقطه Chrome ← <strong>Install app</strong> را بزنید تا آیکون برنامه روی صفحه گوشی نصب شود.
          </p>
          <p>
            <strong>۲. تبدیل اختیاری به فایل APK در سیستم خودتان:</strong> اگر خروجی فایل <code className="font-mono-num">.apk</code> می‌خواهید، پس از <code className="font-mono-num">npm run build</code> این دستورات را با Capacitor اجرا کنید:
          </p>
          <pre
            dir="ltr"
            className="p-3.5 rounded-lg bg-slate-950 text-slate-100 font-mono-num text-xs overflow-x-auto leading-relaxed"
          >{`npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init "HamrahTeam" "com.team.hamrahteam" --web-dir=dist
npx cap add android
npx cap sync
npx cap open android`}</pre>
        </div>
      </div>
    </div>
  );
}

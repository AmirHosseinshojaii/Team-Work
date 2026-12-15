import { useState, type FormEvent } from 'react';
import { Plus, X } from 'lucide-react';
import {
  LIMITS,
  PRIORITY_LABELS,
  STATUS_LABELS,
  type TaskPriority,
  type TaskStatus,
  type WorkspaceMember,
} from '../types';
import type { CreateTaskPayload } from '../services/firestoreService';

interface NewTaskModalProps {
  members: WorkspaceMember[];
  initialStatus?: TaskStatus;
  onCreate: (payload: CreateTaskPayload) => Promise<void>;
  onClose: () => void;
}

export function NewTaskModal({
  members,
  initialStatus = 'todo',
  onCreate,
  onClose,
}: NewTaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [status, setStatus] = useState<TaskStatus>(initialStatus);
  const [assigneeId, setAssigneeId] = useState(members[0]?.uid || '');
  const [dueDate, setDueDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('عنوان تسک الزامی است.');
      return;
    }

    const assignee = members.find((m) => m.uid === assigneeId);
    setSubmitting(true);
    try {
      await onCreate({
        title: trimmedTitle,
        description,
        priority,
        status,
        assigneeId: assignee?.uid || '',
        assigneeName: assignee?.displayName || '',
        dueDate,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ساخت تسک ناموفق بود.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            ایجاد تسک جدید
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="task-title"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              عنوان تسک
            </label>
            <input
              id="task-title"
              type="text"
              required
              maxLength={LIMITS.TASK_TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثلاً: طراحی صفحه پرداخت و ارسال اسکرین‌شات"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="task-desc"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              توضیحات (اختیاری)
            </label>
            <textarea
              id="task-desc"
              rows={3}
              maxLength={LIMITS.TASK_DESC_MAX}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="جزئیات کار را بنویسید؛ پس از ساخت می‌توانید ویس و تصویر هم اضافه کنید."
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="task-status"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                وضعیت
              </label>
              <select
                id="task-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="todo">{STATUS_LABELS.todo}</option>
                <option value="in_progress">{STATUS_LABELS.in_progress}</option>
                <option value="review">{STATUS_LABELS.review}</option>
                <option value="done">{STATUS_LABELS.done}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="task-priority"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                اولویت
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="low">{PRIORITY_LABELS.low}</option>
                <option value="medium">{PRIORITY_LABELS.medium}</option>
                <option value="high">{PRIORITY_LABELS.high}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="task-assignee"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                مسئول انجام
              </label>
              <select
                id="task-assignee"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">بدون مسئول مشخص</option>
                {members.map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.displayName}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="task-due"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                تاریخ سررسید (اختیاری)
              </label>
              <input
                id="task-due"
                type="date"
                dir="ltr"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2.5 text-sm font-mono-num rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{submitting ? 'در حال ثبت...' : 'ایجاد تسک'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

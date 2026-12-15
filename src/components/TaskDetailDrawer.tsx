import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { Check, Trash2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  LIMITS,
  PRIORITY_LABELS,
  STATUS_LABELS,
  type MediaKind,
  type SharedMessage,
  type TaskItem,
  type TaskPriority,
  type TaskStatus,
  type WorkspaceMember,
} from '../types';
import {
  deleteTask,
  deleteTaskMessage,
  postTaskMessage,
  updateTaskFields,
  type MediaPostInput,
} from '../services/firestoreService';
import { formatTimestampFa } from '../utils/media';
import { AudioPlayer } from './AudioPlayer';
import { MediaComposer } from './MediaComposer';
import { MemberAvatar } from './MemberAvatar';

interface TaskDetailDrawerProps {
  workspaceId: string;
  isWorkspaceOwner: boolean;
  currentUser: User;
  task: TaskItem;
  members: WorkspaceMember[];
  onClose: () => void;
  onPreviewImage: (src: string, caption?: string) => void;
}

export function TaskDetailDrawer({
  workspaceId,
  isWorkspaceOwner,
  currentUser,
  task,
  members,
  onClose,
  onPreviewImage,
}: TaskDetailDrawerProps) {
  const [messages, setMessages] = useState<SharedMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(true);
  const [filterKind, setFilterKind] = useState<'all' | MediaKind>('all');

  const [editTitle, setEditTitle] = useState(task.title);
  const [editDesc, setEditDesc] = useState(task.description);
  const [savingMeta, setSavingMeta] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const canEditDetails =
    isWorkspaceOwner ||
    (task.creatorId === currentUser.uid && task.status !== 'archived');
  const canChangeWorkflow =
    isWorkspaceOwner || task.status !== 'archived';
  const canDeleteTask =
    isWorkspaceOwner || task.creatorId === currentUser.uid;

  useEffect(() => {
    setEditTitle(task.title);
    setEditDesc(task.description);
  }, [task.id, task.title, task.description]);

  useEffect(() => {
    const path = `workspaces/${workspaceId}/tasks/${task.id}/messages`;
    const q = query(
      collection(db, 'workspaces', workspaceId, 'tasks', task.id, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(60)
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SharedMessage, 'id'>),
        }));
        setMessages(list);
        setLoadingMsgs(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsubscribe;
  }, [workspaceId, task.id]);

  const handleSaveTextDetails = async () => {
    if (!canEditDetails) return;
    if (
      editTitle.trim() === task.title &&
      editDesc.trim() === task.description
    ) {
      return;
    }
    setSavingMeta(true);
    try {
      await updateTaskFields(workspaceId, task.id, {
        title: editTitle,
        description: editDesc,
      });
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 1800);
    } finally {
      setSavingMeta(false);
    }
  };

  const handleStatusChange = async (newStatus: TaskStatus) => {
    await updateTaskFields(workspaceId, task.id, { status: newStatus });
  };

  const handlePriorityChange = async (newPriority: TaskPriority) => {
    await updateTaskFields(workspaceId, task.id, { priority: newPriority });
  };

  const handleAssigneeChange = async (uid: string) => {
    const member = members.find((m) => m.uid === uid);
    await updateTaskFields(workspaceId, task.id, {
      assigneeId: member?.uid || '',
      assigneeName: member?.displayName || '',
    });
  };

  const handleSendMessage = async (input: MediaPostInput) => {
    await postTaskMessage(workspaceId, task, currentUser, input);
  };

  const handleDeleteTask = async () => {
    await deleteTask(workspaceId, task.id);
    onClose();
  };

  const filteredMessages =
    filterKind === 'all'
      ? messages
      : messages.filter((m) => m.kind === filterKind);

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/45 backdrop-blur-xs" onClick={onClose}>
      <aside
        className="w-full max-w-2xl h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="min-w-0">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              ایجادشده توسط {task.creatorName} · {formatTimestampFa(task.createdAt)}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {canDeleteTask && (
              <button
                type="button"
                onClick={handleDeleteTask}
                title="حذف تسک"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>حذف تسک</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="بستن جزئیات تسک"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Task title & description */}
          <div className="space-y-3">
            {canEditDetails ? (
              <input
                type="text"
                maxLength={LIMITS.TASK_TITLE_MAX}
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                onBlur={handleSaveTextDetails}
                className="w-full text-lg font-semibold bg-transparent border border-transparent hover:border-slate-200 dark:hover:border-slate-800 focus:border-indigo-500 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-slate-100 focus:outline-none"
              />
            ) : (
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 px-1">
                {task.title}
              </h2>
            )}

            {canEditDetails ? (
              <div className="space-y-1.5">
                <textarea
                  rows={3}
                  maxLength={LIMITS.TASK_DESC_MAX}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  onBlur={handleSaveTextDetails}
                  placeholder="توضیحات تسک..."
                  className="w-full text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                {(savingMeta || savedNotice) && (
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <Check className="w-3 h-3" />
                    <span>{savingMeta ? 'در حال ذخیره...' : 'تغییرات ذخیره شد'}</span>
                  </p>
                )}
              </div>
            ) : (
              task.description && (
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap px-1">
                  {task.description}
                </p>
              )
            )}
          </div>

          {/* Task workflow selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pb-5 border-b border-slate-200 dark:border-slate-800">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                وضعیت
              </label>
              <select
                disabled={!canChangeWorkflow}
                value={task.status}
                onChange={(e) => handleStatusChange(e.target.value as TaskStatus)}
                className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-60"
              >
                <option value="todo">{STATUS_LABELS.todo}</option>
                <option value="in_progress">{STATUS_LABELS.in_progress}</option>
                <option value="review">{STATUS_LABELS.review}</option>
                <option value="done">{STATUS_LABELS.done}</option>
                {isWorkspaceOwner && (
                  <option value="archived">{STATUS_LABELS.archived}</option>
                )}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                اولویت
              </label>
              <select
                disabled={!canChangeWorkflow}
                value={task.priority}
                onChange={(e) => handlePriorityChange(e.target.value as TaskPriority)}
                className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-60"
              >
                <option value="low">{PRIORITY_LABELS.low}</option>
                <option value="medium">{PRIORITY_LABELS.medium}</option>
                <option value="high">{PRIORITY_LABELS.high}</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                مسئول انجام
              </label>
              <select
                disabled={!canChangeWorkflow}
                value={task.assigneeId}
                onChange={(e) => handleAssigneeChange(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-60"
              >
                <option value="">بدون مسئول</option>
                {members.map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.displayName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Media & discussion thread */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  محتوای اشتراک‌گذاری‌شده تسک
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-num mt-0.5">
                  {messages.length} پیام
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {(
                  [
                    ['all', 'همه'],
                    ['voice', 'ویس'],
                    ['image', 'تصویر'],
                    ['text', 'متن'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilterKind(key)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      filterKind === key
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {loadingMsgs ? (
              <div className="space-y-3">
                <div className="h-16 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
                <div className="h-16 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
              </div>
            ) : filteredMessages.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  هنوز ویس، تصویر یا پیامی در این تسک ثبت نشده است.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredMessages.map((msg) => {
                  const canDeleteMsg =
                    isWorkspaceOwner || msg.authorId === currentUser.uid;
                  return (
                    <div
                      key={msg.id}
                      className="py-3 border-b border-slate-100 dark:border-slate-800/80 last:border-b-0 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <MemberAvatar
                            name={msg.authorName}
                            photoURL={msg.authorPhoto}
                            size="sm"
                          />
                          <span className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                            {msg.authorName}
                          </span>
                          <span className="text-xs text-slate-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {formatTimestampFa(msg.createdAt)}
                          </span>
                        </div>
                        {canDeleteMsg && (
                          <button
                            type="button"
                            onClick={() =>
                              deleteTaskMessage(workspaceId, task.id, msg.id)
                            }
                            aria-label="حذف پیام"
                            className="p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {msg.kind === 'voice' && msg.mediaDataUrl && (
                        <AudioPlayer
                          src={msg.mediaDataUrl}
                          durationSec={msg.mediaDurationSec}
                        />
                      )}

                      {msg.kind === 'image' && msg.mediaDataUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewImage(msg.mediaDataUrl, msg.text || task.title)
                          }
                          className="block rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 hover:opacity-95 transition-opacity cursor-pointer"
                        >
                          <img
                            src={msg.mediaDataUrl}
                            alt={msg.text || 'تصویر تسک'}
                            referrerPolicy="no-referrer"
                            className="max-h-72 w-auto object-contain bg-slate-50 dark:bg-slate-950"
                          />
                        </button>
                      )}

                      {msg.text && (
                        <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                          {msg.text}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Sticky composer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/95 shrink-0">
          {task.status === 'archived' ? (
            <p className="text-xs text-center text-slate-500 dark:text-slate-400 py-2">
              این تسک بایگانی شده است و امکان ارسال پیام جدید ندارد.
            </p>
          ) : (
            <MediaComposer
              onSend={handleSendMessage}
              placeholder="متن بنویسید، ویس ضبط کنید یا اسکرین‌شات را اینجا Paste کنید..."
            />
          )}
        </div>
      </aside>
    </div>
  );
}

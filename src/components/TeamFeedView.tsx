import { useState } from 'react';
import type { User } from 'firebase/auth';
import { MessageSquare, Trash2 } from 'lucide-react';
import type { MediaKind, SharedMessage, TaskItem } from '../types';
import {
  deleteFeedMessage,
  postFeedMessage,
  type MediaPostInput,
} from '../services/firestoreService';
import { formatTimestampFa } from '../utils/media';
import { AudioPlayer } from './AudioPlayer';
import { MediaComposer } from './MediaComposer';
import { MemberAvatar } from './MemberAvatar';

interface TeamFeedViewProps {
  workspaceId: string;
  isWorkspaceOwner: boolean;
  currentUser: User;
  feedPosts: SharedMessage[];
  tasks: TaskItem[];
  onOpenTask: (taskId: string) => void;
  onPreviewImage: (src: string, caption?: string) => void;
}

export function TeamFeedView({
  workspaceId,
  isWorkspaceOwner,
  currentUser,
  feedPosts,
  tasks,
  onOpenTask,
  onPreviewImage,
}: TeamFeedViewProps) {
  const [filterKind, setFilterKind] = useState<'all' | MediaKind>('all');
  const [linkedTaskId, setLinkedTaskId] = useState('');

  const handleSend = async (input: MediaPostInput) => {
    const linked = tasks.find((t) => t.id === linkedTaskId);
    await postFeedMessage(workspaceId, currentUser, {
      ...input,
      taskId: linked?.id || '',
      taskTitle: linked?.title || '',
    });
    setLinkedTaskId('');
  };

  const visiblePosts =
    filterKind === 'all'
      ? feedPosts
      : feedPosts.filter((p) => p.kind === filterKind);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              جریان اشتراک‌گذاری تیم
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              ارسال سریع ویس، تصویر یا گزارش متنی برای هر ۴ عضو تیم
            </p>
          </div>

          <select
            value={linkedTaskId}
            onChange={(e) => setLinkedTaskId(e.target.value)}
            aria-label="اتصال به تسک"
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 max-w-xs"
          >
            <option value="">پیام عمومی تیم (بدون اتصال به تسک)</option>
            {tasks
              .filter((t) => t.status !== 'archived')
              .map((t) => (
                <option key={t.id} value={t.id}>
                  مرتبط با: {t.title}
                </option>
              ))}
          </select>
        </div>

        <MediaComposer
          onSend={handleSend}
          placeholder="ویس ضبط کنید، تصویر بفرستید یا گزارش کوتاه بنویسید..."
        />
      </div>

      <div className="flex items-center justify-between gap-4">
        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
          {visiblePosts.length} مورد نمایش داده می‌شود
        </span>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          {(
            [
              ['all', 'همه'],
              ['voice', 'فقط ویس'],
              ['image', 'فقط تصویر'],
              ['text', 'فقط متن'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilterKind(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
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

      {visiblePosts.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-2">
          <MessageSquare className="w-7 h-7 text-slate-400 mx-auto" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            هنوز محتوایی در جریان تیم ثبت نشده است
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            از کادر بالا اولین ویس، تصویر یا پیام تیم را ارسال کنید.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
          {visiblePosts.map((post) => {
            const canDelete =
              isWorkspaceOwner || post.authorId === currentUser.uid;
            return (
              <article key={post.id} className="p-5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MemberAvatar
                      name={post.authorName}
                      photoURL={post.authorPhoto}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {post.authorName}
                        </span>
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {formatTimestampFa(post.createdAt)}
                        </span>
                      </div>
                      {post.taskId && post.taskTitle && (
                        <button
                          type="button"
                          onClick={() => onOpenTask(post.taskId)}
                          className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline mt-0.5 truncate max-w-full cursor-pointer"
                        >
                          تسک: {post.taskTitle}
                        </button>
                      )}
                    </div>
                  </div>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => deleteFeedMessage(workspaceId, post.id)}
                      aria-label="حذف پست"
                      className="p-2 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {post.kind === 'voice' && post.mediaDataUrl && (
                  <AudioPlayer
                    src={post.mediaDataUrl}
                    durationSec={post.mediaDurationSec}
                  />
                )}

                {post.kind === 'image' && post.mediaDataUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      onPreviewImage(post.mediaDataUrl, post.text || post.taskTitle)
                    }
                    className="block rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 hover:opacity-95 transition-opacity cursor-pointer"
                  >
                    <img
                      src={post.mediaDataUrl}
                      alt={post.text || 'تصویر تیم'}
                      referrerPolicy="no-referrer"
                      className="max-h-80 w-auto object-contain bg-slate-50 dark:bg-slate-950"
                    />
                  </button>
                )}

                {post.text && (
                  <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                    {post.text}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

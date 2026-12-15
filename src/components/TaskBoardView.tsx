import { useState } from 'react';
import {
  Image as ImageIcon,
  LayoutGrid,
  List as ListIcon,
  MessageSquare,
  Mic,
  Plus,
  Search,
} from 'lucide-react';
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  type TaskItem,
  type TaskPriority,
  type TaskStatus,
  type WorkspaceMember,
} from '../types';
import { updateTaskFields } from '../services/firestoreService';
import { MemberAvatar } from './MemberAvatar';

interface TaskBoardViewProps {
  workspaceId: string;
  tasks: TaskItem[];
  members: WorkspaceMember[];
  loading: boolean;
  isWorkspaceOwner: boolean;
  onSelectTask: (task: TaskItem) => void;
  onNewTask: (status?: TaskStatus) => void;
}

const BOARD_COLUMNS: TaskStatus[] = ['todo', 'in_progress', 'review', 'done'];

function priorityTextColor(priority: TaskPriority): string {
  if (priority === 'high') return 'text-red-600 dark:text-red-400';
  if (priority === 'medium') return 'text-amber-600 dark:text-amber-400';
  return 'text-emerald-600 dark:text-emerald-400';
}

export function TaskBoardView({
  workspaceId,
  tasks,
  members,
  loading,
  isWorkspaceOwner,
  onSelectTask,
  onNewTask,
}: TaskBoardViewProps) {
  const [layoutMode, setLayoutMode] = useState<'board' | 'list'>('board');
  const [searchQuery, setSearchQuery] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TaskStatus | null>(null);

  const memberPhotoMap = new Map(members.map((m) => [m.uid, m.photoURL]));

  const filteredTasks = tasks.filter((t) => {
    if (t.status === 'archived') return false;
    if (assigneeFilter !== 'all' && t.assigneeId !== assigneeFilter) return false;
    if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hay = `${t.title} ${t.description} ${t.assigneeName}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handleDropOnColumn = async (targetStatus: TaskStatus) => {
    setDragOverCol(null);
    if (!draggedTaskId) return;
    const task = tasks.find((t) => t.id === draggedTaskId);
    setDraggedTaskId(null);
    if (!task || task.status === targetStatus) return;
    await updateTaskFields(workspaceId, task.id, { status: targetStatus });
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {BOARD_COLUMNS.map((col) => (
          <div
            key={col}
            className="h-64 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Filter & View Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو در تسک‌ها..."
              className="w-full pr-9 pl-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            aria-label="فیلتر بر اساس عضو تیم"
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
          >
            <option value="all">همه اعضای تیم</option>
            {members.map((m) => (
              <option key={m.uid} value={m.uid}>
                {m.displayName}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(e.target.value as 'all' | TaskPriority)
            }
            aria-label="فیلتر بر اساس اولویت"
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
          >
            <option value="all">همه اولویت‌ها</option>
            <option value="high">{PRIORITY_LABELS.high}</option>
            <option value="medium">{PRIORITY_LABELS.medium}</option>
            <option value="low">{PRIORITY_LABELS.low}</option>
          </select>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => setLayoutMode('board')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              layoutMode === 'board'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>بورد کانبان</span>
          </button>
          <button
            type="button"
            onClick={() => setLayoutMode('list')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              layoutMode === 'list'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <ListIcon className="w-3.5 h-3.5" />
            <span>نمای لیست</span>
          </button>
        </div>
      </div>

      {filteredTasks.length === 0 && tasks.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center space-y-3">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            هنوز تسکی برای تیم تعریف نشده است
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            اولین تسک را بسازید تا اعضای تیم بتوانند روی آن ویس، تصویر و پیام به اشتراک بگذارند.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNewTask('todo')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>ثبت اولین تسک</span>
            </button>
          </div>
        </div>
      ) : layoutMode === 'board' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {BOARD_COLUMNS.map((colStatus) => {
            const colTasks = filteredTasks.filter((t) => t.status === colStatus);
            const isDropTarget = dragOverCol === colStatus;
            return (
              <section
                key={colStatus}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverCol(colStatus);
                }}
                onDragLeave={() => setDragOverCol(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDropOnColumn(colStatus);
                }}
                className={`rounded-xl p-3 space-y-3 border transition-colors ${
                  isDropTarget
                    ? 'bg-indigo-50/60 dark:bg-indigo-950/20 border-indigo-400 dark:border-indigo-700'
                    : 'bg-slate-100/80 dark:bg-slate-900/50 border-slate-200/80 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <span>{STATUS_LABELS[colStatus]}</span>
                    <span className="text-slate-400 font-mono-num">
                      {colTasks.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNewTask(colStatus)}
                    aria-label={`افزودن تسک به ${STATUS_LABELS[colStatus]}`}
                    className="w-7 h-7 rounded-md hover:bg-white dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2.5 min-h-[120px]">
                  {colTasks.map((task) => (
                    <div
                      key={task.id}
                      draggable
                      onDragStart={() => setDraggedTaskId(task.id)}
                      onDragEnd={() => {
                        setDraggedTaskId(null);
                        setDragOverCol(null);
                      }}
                      onClick={() => onSelectTask(task)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectTask(task);
                        }
                      }}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 rounded-xl p-4 space-y-3 text-right transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                    >
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                        {task.title}
                      </h3>

                      {task.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                          {task.description}
                        </p>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          {task.assigneeId ? (
                            <>
                              <MemberAvatar
                                name={task.assigneeName || 'عضو'}
                                photoURL={memberPhotoMap.get(task.assigneeId)}
                                size="sm"
                              />
                              <span className="text-slate-600 dark:text-slate-300 truncate max-w-[90px]">
                                {task.assigneeName}
                              </span>
                            </>
                          ) : (
                            <span className="text-slate-400">بدون مسئول</span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-[11px] font-mono-num text-slate-500 dark:text-slate-400 shrink-0">
                          <span className={`font-sans font-medium ${priorityTextColor(task.priority)}`}>
                            {PRIORITY_LABELS[task.priority]}
                          </span>
                          {task.voiceCount > 0 && (
                            <span className="inline-flex items-center gap-0.5" title="تعداد ویس">
                              <Mic className="w-3 h-3" />
                              {task.voiceCount}
                            </span>
                          )}
                          {task.imageCount > 0 && (
                            <span className="inline-flex items-center gap-0.5" title="تعداد تصویر">
                              <ImageIcon className="w-3 h-3" />
                              {task.imageCount}
                            </span>
                          )}
                          {task.messageCount > 0 && (
                            <span className="inline-flex items-center gap-0.5" title="کل پیام‌ها">
                              <MessageSquare className="w-3 h-3" />
                              {task.messageCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        /* High-density list table view */
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">عنوان تسک</th>
                <th className="py-3 px-4 whitespace-nowrap">وضعیت</th>
                <th className="py-3 px-4 whitespace-nowrap">اولویت</th>
                <th className="py-3 px-4 whitespace-nowrap">مسئول</th>
                <th className="py-3 px-4 whitespace-nowrap text-left">رسانه و پیام</th>
                <th className="py-3 px-4 whitespace-nowrap text-left">سررسید</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {filteredTasks.map((task) => (
                <tr
                  key={task.id}
                  onClick={() => onSelectTask(task)}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                >
                  <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100 max-w-md truncate">
                    {task.title}
                  </td>
                  <td
                    className="py-2.5 px-4 whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <select
                      value={task.status}
                      onChange={(e) =>
                        updateTaskFields(workspaceId, task.id, {
                          status: e.target.value as TaskStatus,
                        })
                      }
                      className="px-2 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200"
                    >
                      <option value="todo">{STATUS_LABELS.todo}</option>
                      <option value="in_progress">{STATUS_LABELS.in_progress}</option>
                      <option value="review">{STATUS_LABELS.review}</option>
                      <option value="done">{STATUS_LABELS.done}</option>
                      {isWorkspaceOwner && (
                        <option value="archived">{STATUS_LABELS.archived}</option>
                      )}
                    </select>
                  </td>
                  <td className={`py-2.5 px-4 text-xs font-medium whitespace-nowrap ${priorityTextColor(task.priority)}`}>
                    {PRIORITY_LABELS[task.priority]}
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                      {task.assigneeId ? (
                        <>
                          <MemberAvatar
                            name={task.assigneeName || 'عضو'}
                            photoURL={memberPhotoMap.get(task.assigneeId)}
                            size="sm"
                          />
                          <span>{task.assigneeName}</span>
                        </>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-4 text-xs font-mono-num text-slate-500 dark:text-slate-400 text-left whitespace-nowrap">
                    {task.voiceCount} ویس · {task.imageCount} تصویر · {task.messageCount} پیام
                  </td>
                  <td className="py-2.5 px-4 text-xs font-mono-num text-slate-500 dark:text-slate-400 text-left whitespace-nowrap" dir="ltr">
                    {task.dueDate || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

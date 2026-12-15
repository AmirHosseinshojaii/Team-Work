import { useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  CheckSquare,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  Sun,
  Users,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './firebase';
import {
  LIMITS,
  type SharedMessage,
  type TaskItem,
  type TaskStatus,
  type UserMembership,
  type Workspace,
  type WorkspaceMember,
} from './types';
import {
  createTask,
  createWorkspace,
  joinWorkspaceByCode,
  removeStaleMembership,
  syncUserProfile,
} from './services/firestoreService';
import { AuthScreen } from './components/AuthScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ImageLightbox } from './components/ImageLightbox';
import { MemberAvatar } from './components/MemberAvatar';
import { NewTaskModal } from './components/NewTaskModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { TaskBoardView } from './components/TaskBoardView';
import { TaskDetailDrawer } from './components/TaskDetailDrawer';
import { TeamFeedView } from './components/TeamFeedView';
import { TeamMembersPanel } from './components/TeamMembersPanel';
import { WorkspaceSetupModal } from './components/WorkspaceSetupModal';

type ActiveTab = 'tasks' | 'feed' | 'team';

function WorkspaceApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isDark, setIsDark] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('hamrah_theme') === 'dark';
  });

  const [memberships, setMemberships] = useState<UserMembership[]>([]);
  const [membershipsLoaded, setMembershipsLoaded] = useState(false);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>('');

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [feedPosts, setFeedPosts] = useState<SharedMessage[]>([]);

  const [activeTab, setActiveTab] = useState<ActiveTab>('tasks');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showWorkspaceModal, setShowWorkspaceModal] = useState(false);
  const [newTaskStatus, setNewTaskStatus] = useState<TaskStatus | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{
    src: string;
    caption?: string;
  } | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      localStorage.setItem('hamrah_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('hamrah_theme', 'light');
    }
  }, [isDark]);

  useEffect(() => {
    testConnection();
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          await syncUserProfile(nextUser);
        } catch (err) {
          console.error(err);
        }
      } else {
        setMemberships([]);
        setMembershipsLoaded(false);
        setActiveWorkspaceId('');
        setWorkspace(null);
        setMembers([]);
        setTasks([]);
        setFeedPosts([]);
      }
    });
    return unsubscribe;
  }, []);

  // Load user's workspace memberships
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;
    const path = `userMemberships/${uid}/workspaces`;
    const q = query(collection(db, 'userMemberships', uid, 'workspaces'), limit(20));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as UserMembership);
        setMemberships(list);
        setMembershipsLoaded(true);

        const savedWs = localStorage.getItem(`hamrah_ws_${uid}`);
        if (savedWs && list.some((m) => m.workspaceId === savedWs)) {
          setActiveWorkspaceId(savedWs);
        } else if (list.length > 0) {
          setActiveWorkspaceId(list[0].workspaceId);
        } else {
          setActiveWorkspaceId('');
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsubscribe;
  }, [authReady, uid]);

  // Subscribe to active workspace, members, tasks, and feed
  useEffect(() => {
    if (!authReady || !uid || !activeWorkspaceId) {
      setWorkspace(null);
      setMembers([]);
      setTasks([]);
      setFeedPosts([]);
      return;
    }

    localStorage.setItem(`hamrah_ws_${uid}`, activeWorkspaceId);
    setTasksLoading(true);

    const wsRef = doc(db, 'workspaces', activeWorkspaceId);
    const unsubWs = onSnapshot(
      wsRef,
      (snap) => {
        if (!snap.exists()) {
          setWorkspace(null);
          return;
        }
        setWorkspace({
          id: snap.id,
          ...(snap.data() as Omit<Workspace, 'id'>),
        });
      },
      async (error) => {
        if (
          error instanceof Error &&
          error.message.toLowerCase().includes('permission')
        ) {
          await removeStaleMembership(uid, activeWorkspaceId);
          setActiveWorkspaceId('');
          return;
        }
        handleFirestoreError(
          error,
          OperationType.GET,
          `workspaces/${activeWorkspaceId}`
        );
      }
    );

    const unsubMembers = onSnapshot(
      query(
        collection(db, 'workspaces', activeWorkspaceId, 'members'),
        limit(LIMITS.MAX_TEAM_MEMBERS)
      ),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as WorkspaceMember);
        setMembers(list);
      },
      (error) => {
        if (
          error instanceof Error &&
          error.message.toLowerCase().includes('permission')
        ) {
          return;
        }
        handleFirestoreError(
          error,
          OperationType.LIST,
          `workspaces/${activeWorkspaceId}/members`
        );
      }
    );

    const unsubTasks = onSnapshot(
      query(
        collection(db, 'workspaces', activeWorkspaceId, 'tasks'),
        orderBy('updatedAt', 'desc'),
        limit(100)
      ),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TaskItem, 'id'>),
        }));
        setTasks(list);
        setTasksLoading(false);
      },
      (error) => {
        setTasksLoading(false);
        if (
          error instanceof Error &&
          error.message.toLowerCase().includes('permission')
        ) {
          return;
        }
        handleFirestoreError(
          error,
          OperationType.LIST,
          `workspaces/${activeWorkspaceId}/tasks`
        );
      }
    );

    const unsubFeed = onSnapshot(
      query(
        collection(db, 'workspaces', activeWorkspaceId, 'feed'),
        orderBy('createdAt', 'desc'),
        limit(50)
      ),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SharedMessage, 'id'>),
        }));
        setFeedPosts(list);
      },
      (error) => {
        if (
          error instanceof Error &&
          error.message.toLowerCase().includes('permission')
        ) {
          return;
        }
        handleFirestoreError(
          error,
          OperationType.LIST,
          `workspaces/${activeWorkspaceId}/feed`
        );
      }
    );

    return () => {
      unsubWs();
      unsubMembers();
      unsubTasks();
      unsubFeed();
    };
  }, [authReady, uid, activeWorkspaceId]);

  const handleSignIn = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="w-8 h-8 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        onSignIn={handleSignIn}
        isDark={isDark}
        onToggleTheme={() => setIsDark((v) => !v)}
      />
    );
  }

  const selectedTask = tasks.find((t) => t.id === selectedTaskId) || null;
  const isWorkspaceOwner = workspace?.ownerId === user.uid;
  const needsOnboarding = membershipsLoaded && memberships.length === 0;

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="text-base font-bold tracking-tight whitespace-nowrap">
            همراه‌تیم
          </span>
          <button
            type="button"
            onClick={() => setIsDark((v) => !v)}
            aria-label="تغییر تم"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        {/* Workspace selector */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-2">
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
            فضای کاری فعال
          </label>
          <select
            value={activeWorkspaceId}
            onChange={(e) => {
              setActiveWorkspaceId(e.target.value);
              setSelectedTaskId(null);
            }}
            className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            {memberships.map((m) => (
              <option key={m.workspaceId} value={m.workspaceId}>
                {m.workspaceName}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowWorkspaceModal(true)}
            className="w-full py-1.5 px-3 text-xs font-medium rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
          >
            + تیم جدید یا ورود با کد
          </button>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 p-3 space-y-1">
          <button
            type="button"
            onClick={() => setActiveTab('tasks')}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'tasks'
                ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <CheckSquare className="w-4 h-4" />
              <span>تسک‌های تیم</span>
            </span>
            <span className="text-xs font-mono-num">
              {tasks.filter((t) => t.status !== 'archived').length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('feed')}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'feed'
                ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <MessageSquare className="w-4 h-4" />
              <span>جریان ویس و تصویر</span>
            </span>
            <span className="text-xs font-mono-num">{feedPosts.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('team')}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'team'
                ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Users className="w-4 h-4" />
              <span>اعضا و گیت‌هاب</span>
            </span>
            <span className="text-xs font-mono-num">
              {members.length}/{LIMITS.MAX_TEAM_MEMBERS}
            </span>
          </button>

          <div className="pt-2">
            <PWAInstallButton variant="full" />
          </div>
        </nav>

        {/* User profile footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <MemberAvatar
              name={user.displayName || user.email || 'کاربر'}
              photoURL={user.photoURL || ''}
              size="md"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                {user.displayName || 'کاربر گوگل'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {user.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            title="خروج"
            aria-label="خروج از حساب"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="منو"
              className="lg:hidden w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0 flex items-center gap-2 text-sm">
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {workspace?.name || 'فضای کار تیمی'}
              </span>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                /
              </span>
              <span className="text-slate-500 dark:text-slate-400 truncate">
                {activeTab === 'tasks'
                  ? 'تسک‌ها'
                  : activeTab === 'feed'
                  ? 'جریان ویس و تصویر'
                  : 'اعضا و گیت‌هاب'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton />
            {workspace && (
              <button
                type="button"
                onClick={() => setNewTaskStatus('todo')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>تسک جدید</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          {!workspace ? (
            <div className="max-w-md mx-auto mt-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center space-y-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                هنوز عضو هیچ تیمی نیستید
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                یک فضای کار جدید برای تیم ۴ نفره خود بسازید یا با کد دعوت وارد شوید.
              </p>
              <button
                type="button"
                onClick={() => setShowWorkspaceModal(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>شروع با ساخت یا عضویت در تیم</span>
              </button>
            </div>
          ) : activeTab === 'tasks' ? (
            <TaskBoardView
              workspaceId={workspace.id}
              tasks={tasks}
              members={members}
              loading={tasksLoading}
              isWorkspaceOwner={isWorkspaceOwner}
              onSelectTask={(task) => setSelectedTaskId(task.id)}
              onNewTask={(st) => setNewTaskStatus(st || 'todo')}
            />
          ) : activeTab === 'feed' ? (
            <TeamFeedView
              workspaceId={workspace.id}
              isWorkspaceOwner={isWorkspaceOwner}
              currentUser={user}
              feedPosts={feedPosts}
              tasks={tasks}
              onOpenTask={(id) => {
                setActiveTab('tasks');
                setSelectedTaskId(id);
              }}
              onPreviewImage={(src, caption) =>
                setLightboxImage({ src, caption })
              }
            />
          ) : (
            <TeamMembersPanel
              workspace={workspace}
              members={members}
              currentUser={user}
              onLeftWorkspace={() => {
                setActiveWorkspaceId('');
                setActiveTab('tasks');
              }}
            />
          )}
        </main>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-slate-950/50 flex"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-72 max-w-[85vw] h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col p-4 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <span className="text-base font-bold">همراه‌تیم</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setIsDark((v) => !v)}
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <select
                value={activeWorkspaceId}
                onChange={(e) => setActiveWorkspaceId(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                {memberships.map((m) => (
                  <option key={m.workspaceId} value={m.workspaceId}>
                    {m.workspaceName}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setShowWorkspaceModal(true);
                }}
                className="w-full py-2 px-3 text-xs rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                + تیم جدید یا ورود با کد
              </button>
            </div>

            <nav className="flex-1 space-y-1">
              {(
                [
                  ['tasks', 'تسک‌های تیم', CheckSquare],
                  ['feed', 'جریان ویس و تصویر', MessageSquare],
                  ['team', 'اعضا و گیت‌هاب', Users],
                ] as const
              ).map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setActiveTab(key);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                    activeTab === key
                      ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              ))}
            </nav>

            <button
              type="button"
              onClick={handleSignOut}
              className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>خروج از حساب</span>
            </button>
          </div>
        </div>
      )}

      {/* Modals & Drawers */}
      {(needsOnboarding || showWorkspaceModal) && (
        <WorkspaceSetupModal
          canClose={!needsOnboarding}
          onClose={() => setShowWorkspaceModal(false)}
          onCreateWorkspace={async (name) => {
            const wsId = await createWorkspace(user, name);
            setActiveWorkspaceId(wsId);
          }}
          onJoinWorkspace={async (code) => {
            const wsId = await joinWorkspaceByCode(user, code);
            setActiveWorkspaceId(wsId);
          }}
        />
      )}

      {newTaskStatus && workspace && (
        <NewTaskModal
          members={members}
          initialStatus={newTaskStatus}
          onClose={() => setNewTaskStatus(null)}
          onCreate={async (payload) => {
            await createTask(workspace.id, user, payload);
          }}
        />
      )}

      {selectedTask && workspace && (
        <TaskDetailDrawer
          workspaceId={workspace.id}
          isWorkspaceOwner={isWorkspaceOwner}
          currentUser={user}
          task={selectedTask}
          members={members}
          onClose={() => setSelectedTaskId(null)}
          onPreviewImage={(src, caption) => setLightboxImage({ src, caption })}
        />
      )}

      {lightboxImage && (
        <ImageLightbox
          src={lightboxImage.src}
          caption={lightboxImage.caption}
          onClose={() => setLightboxImage(null)}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}

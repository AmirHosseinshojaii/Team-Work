import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  LIMITS,
  type MediaKind,
  type TaskItem,
  type TaskPriority,
  type TaskStatus,
} from '../types';

function safeDisplayName(user: User): string {
  const raw = user.displayName || user.email?.split('@')[0] || 'عضو تیم';
  return raw.trim().slice(0, LIMITS.DISPLAY_NAME_MAX) || 'عضو تیم';
}

function safePhotoUrl(user: User): string {
  return (user.photoURL || '').slice(0, 500);
}

function generateId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now().toString(36)}_${randomPart}`;
}

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export async function syncUserProfile(user: User): Promise<void> {
  const profilePath = `users/${user.uid}`;
  const privatePath = `users/${user.uid}/private/info`;

  try {
    await setDoc(
      doc(db, 'users', user.uid),
      {
        uid: user.uid,
        displayName: safeDisplayName(user),
        photoURL: safePhotoUrl(user),
        roleTitle: 'عضو تیم',
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }

  if (user.email) {
    try {
      await setDoc(
        doc(db, 'users', user.uid, 'private', 'info'),
        {
          uid: user.uid,
          email: user.email.slice(0, 254),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, privatePath);
    }
  }
}

export async function createWorkspace(
  user: User,
  rawName: string
): Promise<string> {
  const name = rawName.trim().slice(0, LIMITS.WORKSPACE_NAME_MAX);
  if (!name) {
    throw new Error('نام فضای کاری را وارد کنید.');
  }

  const workspaceId = generateId('ws');
  const inviteCode = generateInviteCode();
  const displayName = safeDisplayName(user);
  const photoURL = safePhotoUrl(user);

  const batch = writeBatch(db);

  batch.set(doc(db, 'workspaces', workspaceId), {
    name,
    ownerId: user.uid,
    inviteCode,
    memberCount: 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'workspaces', workspaceId, 'members', user.uid), {
    uid: user.uid,
    role: 'owner',
    displayName,
    photoURL,
    inviteCode,
    joinedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'workspaceInvites', inviteCode), {
    workspaceId,
    workspaceName: name,
    ownerId: user.uid,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'userMemberships', user.uid, 'workspaces', workspaceId), {
    workspaceId,
    workspaceName: name,
    role: 'owner',
    joinedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return workspaceId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${workspaceId}`);
  }
}

export async function joinWorkspaceByCode(
  user: User,
  rawCode: string
): Promise<string> {
  const code = rawCode.trim().toUpperCase();
  if (!/^[A-Z0-9]{6,16}$/.test(code)) {
    throw new Error('کد دعوت باید ۶ تا ۱۶ کاراکتر حروف انگلیسی و عدد باشد.');
  }

  let inviteSnap;
  try {
    inviteSnap = await getDoc(doc(db, 'workspaceInvites', code));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `workspaceInvites/${code}`);
  }

  if (!inviteSnap.exists()) {
    throw new Error('کد دعوت پیدا نشد یا منقضی شده است.');
  }

  const inviteData = inviteSnap.data() as {
    workspaceId: string;
    workspaceName: string;
    ownerId: string;
  };
  const { workspaceId, workspaceName } = inviteData;

  const batch = writeBatch(db);
  batch.update(doc(db, 'workspaces', workspaceId), {
    memberCount: increment(1),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'workspaces', workspaceId, 'members', user.uid), {
    uid: user.uid,
    role: 'member',
    displayName: safeDisplayName(user),
    photoURL: safePhotoUrl(user),
    inviteCode: code,
    joinedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'userMemberships', user.uid, 'workspaces', workspaceId), {
    workspaceId,
    workspaceName: workspaceName.slice(0, LIMITS.WORKSPACE_NAME_MAX),
    role: 'member',
    joinedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return workspaceId;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `workspaces/${workspaceId}/members/${user.uid}`
    );
  }
}

export async function renameWorkspace(
  workspaceId: string,
  newName: string
): Promise<void> {
  const name = newName.trim().slice(0, LIMITS.WORKSPACE_NAME_MAX);
  if (!name) return;
  const path = `workspaces/${workspaceId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId), {
      name,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeWorkspaceMember(
  workspaceId: string,
  targetUid: string,
  isSelfLeave: boolean
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'workspaces', workspaceId, 'members', targetUid));
  if (isSelfLeave) {
    batch.delete(doc(db, 'userMemberships', targetUid, 'workspaces', workspaceId));
  }
  batch.update(doc(db, 'workspaces', workspaceId), {
    memberCount: increment(-1),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `workspaces/${workspaceId}/members/${targetUid}`
    );
  }
}

export async function removeStaleMembership(
  uid: string,
  workspaceId: string
): Promise<void> {
  const path = `userMemberships/${uid}/workspaces/${workspaceId}`;
  try {
    await deleteDoc(doc(db, 'userMemberships', uid, 'workspaces', workspaceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface CreateTaskPayload {
  title: string;
  description: string;
  priority: TaskPriority;
  status?: TaskStatus;
  assigneeId: string;
  assigneeName: string;
  dueDate: string;
}

export async function createTask(
  workspaceId: string,
  user: User,
  payload: CreateTaskPayload
): Promise<string> {
  const title = payload.title.trim().slice(0, LIMITS.TASK_TITLE_MAX);
  if (!title) {
    throw new Error('عنوان تسک نمی‌تواند خالی باشد.');
  }

  const taskId = generateId('task');
  const path = `workspaces/${workspaceId}/tasks/${taskId}`;

  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'tasks', taskId), {
      title,
      description: payload.description.trim().slice(0, LIMITS.TASK_DESC_MAX),
      status: payload.status || 'todo',
      priority: payload.priority,
      assigneeId: payload.assigneeId.slice(0, 128),
      assigneeName: payload.assigneeName.slice(0, 80),
      creatorId: user.uid,
      creatorName: safeDisplayName(user),
      dueDate: payload.dueDate.slice(0, 20),
      messageCount: 0,
      voiceCount: 0,
      imageCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return taskId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTaskFields(
  workspaceId: string,
  taskId: string,
  patch: Partial<{
    title: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    assigneeId: string;
    assigneeName: string;
    dueDate: string;
  }>
): Promise<void> {
  const cleanPatch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (patch.title !== undefined) {
    const trimmed = patch.title.trim().slice(0, LIMITS.TASK_TITLE_MAX);
    if (!trimmed) throw new Error('عنوان تسک نمی‌تواند خالی باشد.');
    cleanPatch.title = trimmed;
  }
  if (patch.description !== undefined) {
    cleanPatch.description = patch.description.trim().slice(0, LIMITS.TASK_DESC_MAX);
  }
  if (patch.status !== undefined) cleanPatch.status = patch.status;
  if (patch.priority !== undefined) cleanPatch.priority = patch.priority;
  if (patch.assigneeId !== undefined) {
    cleanPatch.assigneeId = patch.assigneeId.slice(0, 128);
  }
  if (patch.assigneeName !== undefined) {
    cleanPatch.assigneeName = patch.assigneeName.slice(0, 80);
  }
  if (patch.dueDate !== undefined) {
    cleanPatch.dueDate = patch.dueDate.slice(0, 20);
  }

  const path = `workspaces/${workspaceId}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'tasks', taskId), cleanPatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTask(
  workspaceId: string,
  taskId: string
): Promise<void> {
  const path = `workspaces/${workspaceId}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface MediaPostInput {
  kind: MediaKind;
  text: string;
  mediaDataUrl: string;
  mediaMimeType: string;
  mediaDurationSec: number;
}

export async function postTaskMessage(
  workspaceId: string,
  task: TaskItem,
  user: User,
  input: MediaPostInput
): Promise<void> {
  const text = input.text.trim().slice(0, LIMITS.MESSAGE_TEXT_MAX);
  if (input.kind === 'text' && !text) {
    throw new Error('متن پیام را وارد کنید.');
  }
  if (input.kind !== 'text' && input.mediaDataUrl.length > LIMITS.MEDIA_DATA_URL_MAX) {
    throw new Error('حجم فایل ارسالی بیش از حد مجاز است.');
  }

  const messageId = generateId('msg');
  const batch = writeBatch(db);

  batch.set(
    doc(db, 'workspaces', workspaceId, 'tasks', task.id, 'messages', messageId),
    {
      kind: input.kind,
      text,
      mediaDataUrl: input.kind === 'text' ? '' : input.mediaDataUrl,
      mediaMimeType: input.kind === 'text' ? '' : input.mediaMimeType.slice(0, 64),
      mediaDurationSec: Math.min(300, Math.max(0, Math.round(input.mediaDurationSec))),
      taskId: task.id,
      taskTitle: task.title.slice(0, LIMITS.TASK_TITLE_MAX),
      authorId: user.uid,
      authorName: safeDisplayName(user),
      authorPhoto: safePhotoUrl(user),
      createdAt: serverTimestamp(),
    }
  );

  const taskPatch: Record<string, unknown> = {
    messageCount: increment(1),
    updatedAt: serverTimestamp(),
  };
  if (input.kind === 'voice') taskPatch.voiceCount = increment(1);
  if (input.kind === 'image') taskPatch.imageCount = increment(1);

  batch.update(doc(db, 'workspaces', workspaceId, 'tasks', task.id), taskPatch);

  const path = `workspaces/${workspaceId}/tasks/${task.id}/messages/${messageId}`;
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteTaskMessage(
  workspaceId: string,
  taskId: string,
  messageId: string
): Promise<void> {
  const path = `workspaces/${workspaceId}/tasks/${taskId}/messages/${messageId}`;
  try {
    await deleteDoc(
      doc(db, 'workspaces', workspaceId, 'tasks', taskId, 'messages', messageId)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function postFeedMessage(
  workspaceId: string,
  user: User,
  input: MediaPostInput & { taskId?: string; taskTitle?: string }
): Promise<void> {
  const text = input.text.trim().slice(0, LIMITS.MESSAGE_TEXT_MAX);
  if (input.kind === 'text' && !text) {
    throw new Error('متن پیام را وارد کنید.');
  }
  if (input.kind !== 'text' && input.mediaDataUrl.length > LIMITS.MEDIA_DATA_URL_MAX) {
    throw new Error('حجم فایل ارسالی بیش از حد مجاز است.');
  }

  const postId = generateId('post');
  const path = `workspaces/${workspaceId}/feed/${postId}`;

  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'feed', postId), {
      kind: input.kind,
      text,
      mediaDataUrl: input.kind === 'text' ? '' : input.mediaDataUrl,
      mediaMimeType: input.kind === 'text' ? '' : input.mediaMimeType.slice(0, 64),
      mediaDurationSec: Math.min(300, Math.max(0, Math.round(input.mediaDurationSec))),
      taskId: (input.taskId || '').slice(0, 128),
      taskTitle: (input.taskTitle || '').slice(0, LIMITS.TASK_TITLE_MAX),
      authorId: user.uid,
      authorName: safeDisplayName(user),
      authorPhoto: safePhotoUrl(user),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteFeedMessage(
  workspaceId: string,
  postId: string
): Promise<void> {
  const path = `workspaces/${workspaceId}/feed/${postId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'feed', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

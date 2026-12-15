import type { Timestamp } from 'firebase/firestore';

export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done' | 'archived';
export type TaskPriority = 'low' | 'medium' | 'high';
export type MediaKind = 'text' | 'voice' | 'image';
export type MemberRole = 'owner' | 'member';

export const LIMITS = {
  WORKSPACE_NAME_MAX: 80,
  DISPLAY_NAME_MAX: 80,
  TASK_TITLE_MAX: 140,
  TASK_DESC_MAX: 2000,
  MESSAGE_TEXT_MAX: 2000,
  MEDIA_DATA_URL_MAX: 750000,
  MAX_TEAM_MEMBERS: 4,
  MAX_VOICE_SECONDS: 90,
} as const;

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL: string;
  roleTitle: string;
  updatedAt: Timestamp | null;
}

export interface UserMembership {
  workspaceId: string;
  workspaceName: string;
  role: MemberRole;
  joinedAt: Timestamp | null;
}

export interface Workspace {
  id: string;
  name: string;
  ownerId: string;
  inviteCode: string;
  memberCount: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface WorkspaceMember {
  uid: string;
  role: MemberRole;
  displayName: string;
  photoURL: string;
  inviteCode: string;
  joinedAt: Timestamp | null;
}

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string;
  assigneeName: string;
  creatorId: string;
  creatorName: string;
  dueDate: string;
  messageCount: number;
  voiceCount: number;
  imageCount: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface SharedMessage {
  id: string;
  kind: MediaKind;
  text: string;
  mediaDataUrl: string;
  mediaMimeType: string;
  mediaDurationSec: number;
  taskId: string;
  taskTitle: string;
  authorId: string;
  authorName: string;
  authorPhoto: string;
  createdAt: Timestamp | null;
}

export const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'در صف انجام',
  in_progress: 'در حال انجام',
  review: 'در حال بررسی',
  done: 'انجام‌شده',
  archived: 'بایگانی',
};

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: 'کم',
  medium: 'متوسط',
  high: 'فوری',
};

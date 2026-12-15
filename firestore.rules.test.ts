/**
 * Security Rules Dirty Dozen Verification Harness
 * Mirrors the exact invariants enforced by firestore.rules and firebase-blueprint.json.
 */

export interface DirtyDozenCase {
  id: string;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    name: 'Unauthenticated workspace read',
    collectionPath: 'workspaces/ws_alpha',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    payload: { auth: null },
  },
  {
    id: 'DD-02',
    name: 'Unverified email user creates workspace',
    collectionPath: 'workspaces/ws_alpha',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { auth: { uid: 'u1', email_verified: false }, name: 'Team', memberCount: 1 },
  },
  {
    id: 'DD-03',
    name: 'Shadow field injection on task creation',
    collectionPath: 'workspaces/ws_alpha/tasks/task_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { title: 'Test', status: 'todo', isVerified: true },
  },
  {
    id: 'DD-04',
    name: 'Workspace memberCount tampering without atomic member doc',
    collectionPath: 'workspaces/ws_alpha',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { memberCount: 99 },
  },
  {
    id: 'DD-05',
    name: 'Fifth member overflow beyond 4-person limit',
    collectionPath: 'workspaces/ws_alpha/members/u5',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'u5', role: 'member', existingMemberCount: 4 },
  },
  {
    id: 'DD-06',
    name: 'Invite code bypass on member join',
    collectionPath: 'workspaces/ws_alpha/members/u2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'u2', role: 'member', inviteCode: 'WRONG999' },
  },
  {
    id: 'DD-07',
    name: 'Non-member lists tasks of private workspace',
    collectionPath: 'workspaces/ws_alpha/tasks',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: { auth: { uid: 'outsider' } },
  },
  {
    id: 'DD-08',
    name: 'Author impersonation on voice message',
    collectionPath: 'workspaces/ws_alpha/tasks/t1/messages/m1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { kind: 'voice', authorId: 'other_teammate_uid' },
  },
  {
    id: 'DD-09',
    name: 'Client timestamp forgery on message',
    collectionPath: 'workspaces/ws_alpha/feed/p1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { kind: 'text', text: 'Hi', createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 'DD-10',
    name: 'Document ID poisoning with invalid characters',
    collectionPath: 'workspaces/ws_alpha/tasks/' + 'x'.repeat(200),
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { title: 'Poison ID' },
  },
  {
    id: 'DD-11',
    name: 'Cross-user PII email read',
    collectionPath: 'users/u1/private/info',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    payload: { auth: { uid: 'u2' } },
  },
  {
    id: 'DD-12',
    name: 'Non-owner modifies archived task',
    collectionPath: 'workspaces/ws_alpha/tasks/t_archived',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'todo', existingStatus: 'archived' },
  },
];

# Security Specification — HamrahTeam 4-Person Task & Media Manager

## 1. Data Invariants
1. **4-Member Team Cap**: A workspace (`workspaces/{workspaceId}`) can never exceed `memberCount == 4`. Joining requires a valid secret `inviteCode` matching the workspace's `inviteCode` and atomically increments `memberCount` while creating `members/{uid}`.
2. **Master Gate Isolation**: Every subcollection (`members`, `tasks`, `tasks/{taskId}/messages`, `feed`) is accessible only to verified members of that parent workspace (`exists(/databases/$(database)/documents/workspaces/$(workspaceId)/members/$(request.auth.uid))`).
3. **PII Isolation**: User email addresses are stored exclusively in `/users/{userId}/private/info` and are readable/writable only by that user (`request.auth.uid == userId`).
4. **Identity & Temporal Integrity**: `creatorId`, `ownerId`, and `authorId` must equal `request.auth.uid` on create and remain immutable on update. `createdAt` and `updatedAt` must equal `request.time`.
5. **Payload Size Guards**: Strings have strict `.size()` bounds; `mediaDataUrl` is capped at `750000` bytes and verified by `kind` (`text` has empty `mediaDataUrl`, `voice` starts with `data:audio/`, `image` starts with `data:image/`).

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Read/Write**: Any operation with `request.auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: User with `email_verified: false` attempting workspace creation -> `PERMISSION_DENIED`.
3. **Shadow Field Injection on Task**: Task payload with extra field `isVerified: true` -> `PERMISSION_DENIED` via `hasOnly()`.
4. **Ghost Field on Workspace Update**: Updating workspace with `memberCount: 99` without atomic member creation -> `PERMISSION_DENIED`.
5. **5th Member Overflow**: Attempting to join a workspace when `memberCount == 4` -> `PERMISSION_DENIED`.
6. **Invite Code Bypass**: Creating `workspaces/{workspaceId}/members/{uid}` directly with a forged `inviteCode` -> `PERMISSION_DENIED`.
7. **Cross-Workspace Read**: Authenticated user who is NOT in `workspaces/ws_A/members` attempting to list `workspaces/ws_A/tasks` -> `PERMISSION_DENIED`.
8. **Author Impersonation**: Creating a task or voice message with `authorId` set to another teammate's UID -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Creating a message with backdated `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
10. **ID Poisoning**: Creating a task with a 500-character or invalid-symbol `taskId` -> `PERMISSION_DENIED` via `isValidId()`.
11. **PII Leakage**: Teammate B attempting to `get` `/users/userA/private/info` -> `PERMISSION_DENIED`.
12. **Archived Task Tampering**: Non-owner attempting to modify a task whose `status == 'archived'` -> `PERMISSION_DENIED`.

## 3. Test Verification
See `firestore.rules.test.ts` for the structured Dirty Dozen payload definitions and validation harness.

# Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Owner-Only Root Isolation (PII Protection)**: `/users/{userId}` stores `email`, so only `request.auth.uid == userId` with `request.auth.token.email_verified == true` may read (`get`), create, or update their own user document; `list` on `/users` is strictly denied.
2. **Master Gate Parent Existence**: Subcollections `/users/{userId}/engine_profiles/{profileId}` and `/users/{userId}/workspace_notes/{noteId}` verify `exists(/databases/$(database)/documents/users/$(userId))` on writes and enforce `ownerId == request.auth.uid`.
3. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` cannot change after creation; `createdAt == request.time` on create and `updatedAt == request.time` on every write.
4. **Strict Key & Value Validation**: `hasAll` + `hasOnly` on creates, action-scoped `affectedKeys().hasOnly(...)` on updates, numeric physics range bounds, string `.size()` bounds, regex-checked IDs (`^[a-zA-Z0-9_\-]+$`), and bounded `tags` array (`<= 10`).

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read on `/users/uid_1/engine_profiles/p1`.
2. Unverified email token (`email_verified: false`) writing `/users/uid_1`.
3. Cross-tenant read (`uid_2` reading `/users/uid_1`).
4. Cross-tenant create (`uid_2` creating `/users/uid_1/engine_profiles/p1` with `ownerId: 'uid_2'`).
5. Identity spoofing (`uid_1` creating profile with `ownerId: 'uid_2'`).
6. Shadow field injection (`isAdmin: true` in `EngineSnapshot`).
7. ID poisoning (1,500-char document ID or path characters in `{profileId}`).
8. Type mismatch (`curveExponent: "fast"` string instead of number).
9. Out-of-bounds value (`supersonicVelocity: 99999` exceeding `2300`).
10. Immutable field tampering (`createdAt` or `ownerId` modified on `update`).
11. Fake client timestamp (`updatedAt` != `request.time`).
12. Unbounded tags list (11+ elements in `WorkspaceNote.tags`).

# Security Specification — Gương sáng Kỹ thuật Bảo vệ

## 1. Data Invariants
1. Only authenticated users with verified email matching the bootstrapped admin (`buocngoat2020@gmail.com`) or an active `users/{uid}` document with `role == 'admin'` may perform administrative actions (manage departments, KPI criteria, personnel, settings, user accounts, approve/publish/reject/delete evaluations, read audit logs).
2. `data_entry` users may only create/update `monthlyEvaluations` in `DRAFT`, `SUBMITTED`, or `REJECTED` status (never `APPROVED` or `PUBLISHED`), only when `submittedBy == request.auth.uid`, and never delete approved/published evaluations.
3. Unauthenticated visitors may ONLY read `monthlyEvaluations` where `resource.data.status == 'PUBLISHED'`, plus active public catalogs (`departments`, `personnel`, `kpiCriteria`, `systemSettings/global`).
4. `users/{uid}` contains PII (`email`) and is restricted strictly to `isOwner(userId)` or `isAdmin()`. No blanket `isSignedIn()` reads.
5. `auditLogs` are append-only (`create` allowed for active staff/admin with `userId == request.auth.uid`; `update` and `delete` forbidden; `read` restricted to `isAdmin()`).
6. All string fields carry `.size()` bounds; all IDs match `^[a-zA-Z0-9_\\-]+$`; all arrays (`kpiScores`, `achievements`, `classificationBands`) are bounded; timestamps use `request.time`.
7. No self-assigned admin role during user creation. Non-bootstrapped users can only register their `users/{uid}` document if a matching active `invites/{emailKey}` exists and matches their `role` and `email`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read of a `DRAFT` or `SUBMITTED` `monthlyEvaluations` doc.
2. Unauthenticated list of `monthlyEvaluations` without `where('status', '==', 'PUBLISHED')`.
3. `data_entry` user creating a `users/{uid}` doc with `role: "admin"` without an admin invite.
4. `data_entry` user updating their own `users/{uid}` doc to change `role` from `"data_entry"` to `"admin"`.
5. `data_entry` user updating a `monthlyEvaluations` doc to set `status: "PUBLISHED"`.
6. `data_entry` user modifying another user's `monthlyEvaluations` doc (`existing().submittedBy != request.auth.uid`).
7. `data_entry` user deleting an `APPROVED` or `PUBLISHED` `monthlyEvaluations` doc.
8. Non-admin reading another user's `users/{otherUid}` document (PII leak).
9. Spoofed admin email with `email_verified: false`.
10. Shadow update injecting ghost field `{ isVerified: true }` on `monthlyEvaluations` or `personnel`.
11. Poisoned document ID exceeding 128 chars or containing invalid characters (`../admin`).
12. `auditLogs` mutation (`update` or `delete`) even by an active admin.

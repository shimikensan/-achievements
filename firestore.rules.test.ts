/**
 * Security Rule Unit Test Blueprint — Dirty Dozen Verification
 * Run with Firebase Emulator Suite:
 *   npm install -D @firebase/rules-unit-testing vitest
 *   firebase emulators:exec --only firestore "npx vitest run firestore.rules.test.ts"
 */
export const DIRTY_DOZEN_CASES = [
  '1. Unauthenticated GET /monthlyEvaluations/{draftId} -> PERMISSION_DENIED',
  '2. Unauthenticated LIST /monthlyEvaluations (unfiltered) -> PERMISSION_DENIED',
  '3. data_entry CREATE /users/{uid} with role="admin" without invite -> PERMISSION_DENIED',
  '4. data_entry UPDATE /users/{uid} escalating role to "admin" -> PERMISSION_DENIED',
  '5. data_entry UPDATE /monthlyEvaluations/{id} setting status="PUBLISHED" -> PERMISSION_DENIED',
  '6. data_entry UPDATE another user evaluation -> PERMISSION_DENIED',
  '7. data_entry DELETE APPROVED/PUBLISHED evaluation -> PERMISSION_DENIED',
  '8. Non-admin GET /users/{otherUid} (PII leak) -> PERMISSION_DENIED',
  '9. Spoofed admin email with email_verified=false -> PERMISSION_DENIED',
  '10. Shadow update injecting ghost field { isVerified: true } -> PERMISSION_DENIED',
  '11. Poisoned document ID (>128 chars or invalid regex) -> PERMISSION_DENIED',
  '12. Admin UPDATE or DELETE /auditLogs/{logId} -> PERMISSION_DENIED',
];

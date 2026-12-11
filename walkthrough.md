# Security Summary

**Reviewed Files**: 22  
**Issues Resolved**: 6  

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Client-Only Content Access Check | `lib/authContext.tsx` | 632 | Access verification for Good Manners and premium videos previously checked local `localStorage` access-request state without live Firestore `/contentAccess` grants or server-side rule enforcement. | High | Fixed | Replaced client-only checks with real-time `onSnapshot` subscriptions on `/contentAccess` (`{userId}__{contentId}`) combined with server-confirmed verification (`verifyContentAccessFromServer`) against `/contentAccess` and `/protectedContent`. |
| Premium Payload Exposure in Public Catalog | `lib/firestoreService.ts` | 121 | Premium media URLs, full transcripts, notes, quizzes, practical examples, and reflection prompts were stored directly on publicly readable `/content` documents. | High | Fixed | Split protected fields into `/protectedContent/{contentId}` gated by `firestore.rules` (`isFreeContent`, `isAdmin`, or active `/contentAccess` grant) and stripped sensitive fields from non-admin catalog reads via `sanitizeCatalogItemForViewer`. |
| Unauthenticated Demo Admin / Persona Switching | `lib/authContext.tsx` | 204 | Previously initialized default signed-in user state from hardcoded local mock arrays and exposed passwordless persona switching. | High | Fixed | Removed default mock auto-login and `switchPersona`; authentication now relies exclusively on Firebase Auth (`onAuthStateChanged`), server-validated roles from `/users/{uid}`, and suspended-account blocking. |
| Missing Server-Side Admin Role & RBAC Enforcement | `firestore.rules` | 33 | Firestore rules lacked per-role helpers (`isContentAdmin`, `isSupportAdmin`, `isFinanceAdmin`), lacked active-status enforcement (`hasActiveUserDoc`), and did not protect `/contentAccess` or `/protectedContent` from unauthorized reads/writes. | High | Fixed | Hardened and deployed `firestore.rules` with default-deny fallback, active-user role checks, deterministic `/contentAccess/{userId}__{contentId}` guards, immutable `/activityLogs`, and strict schema/ownership checks across all 12 collections. |
| Unsafe Media & Thumbnail URL Input | `lib/firestoreService.ts` | 73 | Video lesson and catalog URLs saved through the Admin Console could contain non-HTTP/relative schemes such as `javascript:` or malformed values. | Medium | Fixed | Added `sanitizeSafeUrl` validation inside Admin Console forms and Firestore transactional writers (`saveCourseLessonTx`, `saveContentItemTx`), permitting only `http://`, `https://`, or app-relative `/` paths. |
| Asynchronous/Fire-and-Forget Admin Mutations | `lib/firebase-ready/firebaseService.ts` | 88 | Admin actions previously mutated `localStorage` immediately and ignored background Firestore errors, causing Admin Console state and database state to diverge without user feedback. | Medium | Fixed | Converted every Admin Console mutation to await Firestore `runTransaction` writes with optimistic concurrency checks (`expectedUpdatedAt`) before updating UI/cache state and showing explicit error messages. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Firebase Auth & Admin Claims | `app/api/admin/set-claims/route.ts` | Verifies Bearer Firebase ID tokens cryptographically with `adminAuth.verifyIdToken(idToken, true)` and restricts owner custom-claim issuance strictly to verified allowlisted owner UID/email records. |
| No Exposed Secrets | `.env.example`, `lib/firebase.ts` | Private credentials (`FIREBASE_SERVICE_ACCOUNT_KEY`, `GEMINI_API_KEY`) remain strictly server-side; client Firebase config uses only public project identifiers in `firebase-applet-config.json`. |
| Safe React Rendering & XSS Prevention | `components/GoodMannersDetailModal.tsx`, `components/VideoPlayerModal.tsx` | All admin-authored titles, notes, reflection prompts, and practical scenarios render via JSX text bindings; `dangerouslySetInnerHTML` in `app/layout.tsx` contains only a static literal string with zero user input. |
| Real-Time Listener Lifecycle & Bounded Queries | `lib/firestoreService.ts` | Every Firestore query is bounded with explicit `limit(...)`, admin dashboard subscriptions run only for active admin roles, and all `onSnapshot` subscriptions return unsubscribe functions cleaned up on unmount/sign-out. |
| Firestore Rules ESLint & Production Deployment | `eslint.config.mjs`, `firestore.rules` | Validated `DRAFT_firestore.rules` and `firestore.rules` using `@firebase/eslint-plugin-security-rules` (exit code 0) and deployed live via `DeployRules`. |
| Dependency Audit | `bun.lock` | Ran read-only `bun audit`; noted upstream transitive advisories in build/SDK packages (`next`, `postcss`, `node-tar`, `websocket-driver`, `ws`, `uuid`) for tracked maintenance. |

---

## PoC Verification

### 1. Direct Deep-Link & Premium Good Manners Bypass Attempt

#### Summary
| Field | Value |
|---|---|
| Issue Type | Broken Access Control (Missing Server-Confirmed Authorization) |
| Impact | High |
| Affected File | `components/GoodMannersDetailModal.tsx:55`, `lib/firestoreService.ts:930`, `firestore.rules:370` |
| Test Scenario | An unauthenticated visitor or a student without an active grant opens `/?tab=manners&id=gm-05` directly or clicks a locked Good Manners module while tampering with client state. |

#### How It Was Fixed
Protected Good Manners details (`practicalExamples`, `reflectionQuestions`, reflection input, completion button) are stripped from public `/content` catalog responses (`sanitizeCatalogItemForViewer`) and stored in `/protectedContent/{contentId}`. When opening `GoodMannersDetailModal`, the app calls `verifyContentAccessFromServer`, which reads both `/users/{uid}` (verifying active status) and `/contentAccess/{userId}__{contentId}` directly from Firestore server, then fetches `/protectedContent/{contentId}` under Firestore Rules enforcement.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Visitor or unauthorized student navigates to `/?tab=manners&id=gm-05`; `app/page.tsx:219` matches the catalog item and opens `GoodMannersDetailModal`. | Modal enters verification gate |
| 2 | `GoodMannersDetailModal.tsx:68` calls `verifyContentAccess(item.id, true)` (`lib/authContext.tsx:654` -> `lib/firestoreService.ts:930`). | Server verification triggered |
| 3 | `verifyContentAccessFromServer` checks `contentAccess/{userId}__{contentId}` (`status == 'active'`) via `getDocPreferServer` and refuses if absent/revoked; any direct Firestore client request to `protectedContent/gm-05` hits `firestore.rules:370` (`hasActiveUserDoc() && hasActiveContentAccess(request.auth.uid, contentId)`), returning `permission-denied`. | Unauthorized fetch blocked at DB & client gate |
| 4 | `GoodMannersDetailModal.tsx:112` keeps `isUnlocked = false` and `isLocked = true`; lines 117–120 omit `practicalExamples` and `reflectionQuestions`, rendering the locked prompt and Request Access CTA instead. | **Handled Safely** |

#### Conclusion
**Fix Verified** — Deep-linking or opening locked Good Manners items cannot reveal protected examples, reflection prompts, or completion controls unless `/contentAccess/{userId}__{contentId}` has `status === 'active'` in Firestore.

---

### 2. Immediate Access Revocation Synchronization

#### Summary
| Field | Value |
|---|---|
| Issue Type | Stale Authorization State After Revocation |
| Impact | High |
| Affected File | `lib/firestoreService.ts:1075`, `lib/authContext.tsx:282`, `components/VideoPlayerModal.tsx:126` |
| Test Scenario | Administrator grants access to `gm-05`, learner unlocks it, then Administrator clicks Revoke in the Admin Console (Content Access or Access Requests tab) while the learner still has the app open. |

#### How It Was Fixed
Revocation executes `revokeContentAccessTx` (`runTransaction`) atomically updating `/contentAccess/{userId}__{contentId}` to `status: 'revoked'`, syncing linked `/accessRequests/{requestId}` to `'declined'`, and appending an immutable audit log. Simultaneously, the learner's active `subscribeToUserContentAccess` listener (`onSnapshot`) updates `grantedContentAccess`, and any open `GoodMannersDetailModal`, `VideoPlayerModal`, or `WeeklyLessonsView` immediately re-evaluates `verificationKey` and locks content.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Admin clicks **Revoke** in `AdminDashboard.tsx`, invoking `FirebaseReadyService.revokeContentAccess` -> `FirestoreService.revokeContentAccessTx`. | Firestore transaction starts |
| 2 | `firestore.rules:386` verifies `isSupportAdmin()` and `isValidContentAccess(incoming())`; `runTransaction` commits `status: 'revoked'` and syncs request/log atomically. | DB record updated to `'revoked'` |
| 3 | Learner's `onSnapshot` listener (`lib/authContext.tsx:282`) receives the snapshot, updating `grantedContentAccess`. | Live client permission state updated |
| 4 | `hasContentAccess` (`lib/authContext.tsx:639`) finds the matching grant with `status !== 'active'` and returns `false` (short-circuiting before `userAccessRequests`); open modals re-run `verifyContentAccess` and lock immediately, while `firestore.rules:373` denies subsequent `/protectedContent` reads. | **Handled Safely** |

#### Conclusion
**Fix Verified** — Revoking access in the Admin Console updates `/contentAccess` atomically and immediately locks the item on both the database rules layer and live learner sessions.

---

### 3. Self-Promotion & Unauthorized Admin Dashboard Access

#### Summary
| Field | Value |
|---|---|
| Issue Type | Privilege Escalation / Unauthorized Administrative Mutation |
| Impact | High |
| Affected File | `firestore.rules:309`, `components/admin/AdminDashboard.tsx:235`, `lib/authContext.tsx:204` |
| Test Scenario | A signed-in student attempts to open `/admin`, forge their own `/users/{uid}` role field to `'owner'`, or write directly to `/content`, `/contentAccess`, `/staffInvitations`, or `/appSettings`. |

#### How It Was Fixed
Enforced dual-layer authorization: Firebase Auth + active database role validation in `AdminDashboard.tsx` (`hasAdminAccess` requires `status === 'active'` and an admin role) and strict field-diff constraints in `firestore.rules` blocking students from modifying `role`, `status`, `email`, or `createdAt` on `/users/{userId}`, while locking all administrative collections (`contentAccess`, `protectedContent`, `staffInvitations`, `appSettings`, `payments`) to verified active staff/owner roles.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | A student with `role: 'student'` attempts to modify `/users/{uid}` to `{ role: 'owner' }`. | Write reaches `/users/{userId}` rule |
| 2 | `firestore.rules:324` checks `isOwner()` (false) and falls into student self-update rules requiring `incoming().role == existing().role` and `affectedKeys().hasOnly(['displayName', 'learningLevel', 'photoUrl', 'avatar', 'updatedAt'])`. | Rejected (`permission-denied`) |
| 3 | Visiting `/admin` evaluates `AdminDashboard.tsx:235` (`hasAdminAccess === false`), preventing any admin Firestore subscriptions (`useEffect` line 245 returns early) and displaying an Access Restricted gate instead of admin controls. | **Handled Safely** |

#### Conclusion
**Fix Verified** — Students and suspended users cannot self-promote roles, read admin collections, or execute admin mutations either via the `/admin` UI or direct Firestore SDK calls.

---

### 4. Malicious Media URL Injection in Admin Course/Content Editors

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsafe URL Scheme Injection |
| Impact | Medium |
| Affected File | `lib/firestoreService.ts:73`, `components/admin/CourseLessonsAdminTab.tsx`, `components/admin/AdminDashboard.tsx` |
| Test Scenario | An admin editor submits `javascript:alert(1)` or `data:text/html,<script>...` in the video URL or thumbnail field when saving a course lesson or catalog item. |

#### How It Was Fixed
Added `sanitizeSafeUrl` (`lib/firestoreService.ts:73`) to parse external URLs with `new URL(...)` and reject any scheme other than `http:`, `https:`, or relative `/` asset paths before initiating any Firestore transaction.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Input `javascript:alert(1)` enters the lesson/content form handler. | Passes to `sanitizeSafeUrl` |
| 2 | `sanitizeSafeUrl` detects `!trimmed.startsWith('/')` and `parsed.protocol !== 'http:' && parsed.protocol !== 'https:'`. | Throws validation Error |
| 3 | Transaction aborts before writing to Firestore; modal stays open displaying the validation error message. | **Handled Safely** |

#### Conclusion
**Fix Verified** — Non-HTTP(S) and non-relative URL payloads are rejected cleanly before database persistence or video/image rendering.

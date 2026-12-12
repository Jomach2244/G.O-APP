# Security Specification: G.O. Speak and Sound English

## 1. Data Invariants

1. **User Identity Invariant**: A user document at `/users/{userId}` can only be created by an authenticated user matching `request.auth.uid == userId`, or by a verified `owner`.
2. **Zero Self-Promotion Invariant**: During user registration (`create`), a non-owner cannot set their role to `owner`, `content_manager`, `customer_support`, or `payment_manager`. Non-owners must strictly register with `role: "student"` and `status: "active"`.
3. **Role & Status Immutability Invariant**: A standard student cannot modify their `role`, `id`, `email`, or `status` during document updates. Only verified owners (`isOwner()`) can promote, change roles, or suspend/activate accounts.
4. **Student Privacy (PII Protection)**: Normal students cannot list or read other students' profile records, payment records, access requests, or content access permissions. Only the document owner (`request.auth.uid == userId`) or an authorized active admin can read them.
5. **Progress Integrity Invariant**: Student learning progress (`/progress/{userId}`) can only be read or modified by the authenticated student themselves or an admin.
6. **Curriculum & Catalog Mutation Protection**: Weekly course lessons (`/courseLessons/{lessonId}`) and catalog metadata (`/content/{contentId}`) can be read by learners, but only active content admins or owners (`isContentAdmin()`) can create, edit, or delete them.
7. **Root Owner Verification**: Root owner privileges are tied to verified owner UID (`NGxoTGmMotNnwzd2Dv4kuepyymy2`), verified email `johnmaduka2244@gmail.com` with `email_verified == true`, entries in `/admins/{adminId}`, or active `/users/{uid}` with `role == 'owner'`.
8. **Authoritative Content Access Invariant**: Per-user permissions at `/contentAccess/{userId}__{contentId}` are deterministic (`id == userId + '__' + contentId`) to prevent duplicate grants. Only active support/owner admins (`isSupportAdmin()`) can grant or revoke content access, and `/protectedContent/{contentId}` enforces `isAdmin() || isFreeContent(contentId) || (hasActiveUserDoc() && hasActiveContentAccess(request.auth.uid, contentId))`.
9. **Suspended Staff & User Revocation Invariant**: Any `/users/{uid}` document with `status != 'active'` immediately fails `hasActiveUserDoc()` and loses all staff/admin privileges as well as premium `protectedContent` access.
10. **Audit Log Immutability & Settings Ownership**: `/activityLogs/{logId}` entries can only be created by active admins and can never be updated or deleted. Application settings (`/appSettings/{settingId}`) are publicly readable for school defaults and writable only by `isOwner()`.
11. **AI Analysis & Draft Review Isolation**: AI video analysis endpoints (`/api/ai/analyze-lesson`, `/api/ai/regenerate-section`) require verified Firebase ID tokens belonging to active `owner` or `content_manager` accounts and enforce SSRF guards on remote URLs. Unapproved AI drafts stored in `aiMetadata.draft` are excluded from `/protectedContent` and stripped for non-admin learners.
12. **Multi-Provider Video Inspection & Protected Playback Metadata**: Video link inspection (`/api/video/inspect`) requires verified active staff authentication (`owner` or `content_manager`), blocks private/internal/SSRF addresses, validates remote MIME types and framing policies, and persists normalized `videoMetadata` safely inside `/courseLessons`, `/content` (free items), and `/protectedContent` (stripped from public catalog for premium items).

---

## 2. The "Dirty Dozen" Threat Payloads

| # | Threat Vector | Target Path | Malicious Payload / Action | Expected Result |
|---|---------------|-------------|----------------------------|-----------------|
| 1 | Self-Privilege Escalation | `/users/attacker-uid` | Create user with `role: "owner"` | `PERMISSION_DENIED` |
| 2 | Ghost Field Injection | `/users/attacker-uid` | Create user with shadow field `isSuperAdmin: true` | `PERMISSION_DENIED` |
| 3 | Identity Spoofing | `/users/victim-uid` | Attacker attempts to update victim's profile | `PERMISSION_DENIED` |
| 4 | Role Mutation on Update | `/users/attacker-uid` | Attacker tries to update their own `role: "student"` -> `"owner"` | `PERMISSION_DENIED` |
| 5 | Unauthorized PII Listing | `/users` | Student attempts `getDocs(collection(db, "users"))` | `PERMISSION_DENIED` |
| 6 | Unauthenticated Curriculum Tampering | `/courseLessons/rec1-w1-l1` | Anonymous write to modify lesson title or video URL | `PERMISSION_DENIED` |
| 7 | Student Curriculum Creation | `/courseLessons/fake-lesson` | Standard student attempts to insert unauthorized lesson | `PERMISSION_DENIED` |
| 8 | Path ID Poisoning | `/users/..%2Fjunk-string-` | 1.5KB string with illegal characters as document ID | `PERMISSION_DENIED` |
| 9 | Progress Hijacking | `/progress/victim-uid` | Attacker attempts to write or read another student's progress | `PERMISSION_DENIED` |
| 10 | Unbounded Array Exhaustion | `/progress/attacker-uid` | Attempting to write array with 10,000 items | `PERMISSION_DENIED` |
| 11 | Unverified Email Admin Spoofing | `/courseLessons/rec1-w1-l1` | Token with email `johnmaduka2244@gmail.com` but `email_verified: false` | `PERMISSION_DENIED` |
| 12 | Admin Document Self-Creation | `/admins/attacker-uid` | Attacker writes to `/admins` collection to make themselves admin | `PERMISSION_DENIED` |
| 13 | Client Content Grant Forgery | `/contentAccess/attacker-uid__gm-05` | Student writes `status: "active"` directly to grant locked Good Manners access | `PERMISSION_DENIED` |
| 14 | Locked Protected Payload Scrape | `/protectedContent/gm-05` | Unapproved or revoked student calls `getDoc` on premium Good Manners payload | `PERMISSION_DENIED` |
| 15 | Cross-Student Access Request Tampering | `/accessRequests/req-101` | Student updates their own request `status` from `"pending"` to `"approved"` | `PERMISSION_DENIED` |
| 16 | Suspended Staff Mutation | `/content/gm-05` | Suspended `content_manager` attempts to edit or publish content | `PERMISSION_DENIED` |
| 17 | Student AI Endpoint Invocation | `POST /api/ai/analyze-lesson` | Student Bearer token requests AI generation | `403 FORBIDDEN` |
| 18 | Localhost / Metadata SSRF Video URL | `POST /api/ai/analyze-lesson` | Admin submits `http://169.254.169.254/latest/meta-data` | `422 / Blocked` |


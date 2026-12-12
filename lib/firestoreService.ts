import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  runTransaction,
  writeBatch,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  Unsubscribe,
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from './firebase';
import {
  User,
  UserProgress,
  CourseLesson,
  ContentItem,
  ProtectedContent,
  ContentAccessGrant,
  AccessRequest,
  PaymentRecord,
  StaffInvitation,
  ActivityLog,
  AppSettings,
  Role,
  ContentCategory,
  ThemePreference,
} from './types';
import { parseVideoSource, toStoredVideoMetadata } from './videoUtils';
import {
  INITIAL_COURSE_LESSONS,
  getDeletedCourseLessonIds,
  recordDeletedCourseLessonId,
} from './courseData';
import {
  INITIAL_LESSONS,
  INITIAL_MANNERS,
  INITIAL_GAMES,
  INITIAL_ACCESS_REQUESTS,
  INITIAL_PAYMENTS,
  INITIAL_STAFF_INVITATIONS,
  INITIAL_ACTIVITY_LOGS,
  INITIAL_USERS,
} from './storage';

export const ROOT_OWNER_EMAIL = 'johnmaduka2244@gmail.com';
export const ROOT_OWNER_UID = 'NGxoTGmMotNnwzd2Dv4kuepyymy2';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  id: 'global',
  schoolName: 'G.O. Speak and Sound English',
  supportEmail: 'johnmaduka2244@gmail.com',
  defaultCurrency: 'USD',
  allowPayLaterRequests: true,
  requireAuthForFreePreviews: false,
  announcementBanner: '',
  updatedAt: '2026-10-01T00:00:00.000Z',
};

const ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

export function buildContentAccessId(userId: string, contentId: string): string {
  return `${userId}__${contentId}`;
}

export function isValidFirestoreId(value: string): boolean {
  return typeof value === 'string' && ID_PATTERN.test(value);
}

export function sanitizeSafeUrl(rawUrl?: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
    throw new Error('Only HTTP, HTTPS, or relative media URLs are permitted.');
  } catch (err) {
    if (err instanceof Error && err.message.includes('Only HTTP')) {
      throw err;
    }
    throw new Error('Please enter a valid video or image URL starting with https:// or /.');
  }
}

export function extractFriendlyFirestoreError(err: unknown, fallback = 'Database operation failed.'): string {
  if (!err) return fallback;
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.includes('permission-denied') || parsed.error.includes('Missing or insufficient permissions')) {
        return 'Permission denied by database security rules. Verify your account role and active status.';
      }
      return parsed.error;
    }
  } catch {
    // Plain Error message
  }
  if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
    return 'Permission denied by database security rules.';
  }
  return raw || fallback;
}

function deepStripUndefinedValue(value: unknown): unknown {
  if (value === undefined) return undefined;
  if (Array.isArray(value)) {
    return value
      .map((item) => deepStripUndefinedValue(item))
      .filter((item) => item !== undefined);
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const cleaned = deepStripUndefinedValue(v);
      if (cleaned !== undefined) {
        out[k] = cleaned;
      }
    }
    return out;
  }
  return value;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  return deepStripUndefinedValue(obj) as Record<string, unknown>;
}

export function sanitizeCourseLessonForViewer(lesson: CourseLesson, isAdmin: boolean): CourseLesson {
  if (isAdmin) {
    return lesson;
  }
  return {
    ...lesson,
    aiMetadata: undefined,
  };
}

export function sanitizeCatalogItemForViewer(item: ContentItem, isAdmin: boolean): ContentItem {
  if (isAdmin) {
    return item;
  }
  if (!item.isPremium) {
    return {
      ...item,
      aiMetadata: undefined,
    };
  }
  return {
    ...item,
    mediaUrl: undefined,
    videoMetadata: undefined,
    transcript: undefined,
    notes: undefined,
    structuredNotes: undefined,
    keyVocabulary: undefined,
    vocabularyItems: undefined,
    reflectionQuestions: undefined,
    practicalExamples: undefined,
    quizQuestions: undefined,
    assessmentQuestions: undefined,
    aiMetadata: undefined,
  };
}

function buildPublicContentDoc(item: ContentItem): Record<string, unknown> {
  const base = stripUndefined({
    id: item.id,
    title: item.title,
    slug: item.slug,
    description: item.description,
    category: item.category,
    thumbnail: item.thumbnail,
    isPremium: Boolean(item.isPremium),
    level: item.level,
    durationMinutes: item.durationMinutes ?? 8,
    published: Boolean(item.published),
    topic: item.topic,
    objectives: item.objectives,
    aiMetadata: item.aiMetadata,
    viewCount: item.viewCount ?? 0,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  });

  if (!item.isPremium) {
    if (item.mediaUrl !== undefined) base.mediaUrl = item.mediaUrl;
    if (item.videoMetadata !== undefined) base.videoMetadata = deepStripUndefinedValue(item.videoMetadata);
    if (item.notes !== undefined) base.notes = item.notes;
    if (item.structuredNotes !== undefined) base.structuredNotes = deepStripUndefinedValue(item.structuredNotes);
    if (item.keyVocabulary !== undefined) base.keyVocabulary = item.keyVocabulary;
    if (item.vocabularyItems !== undefined) base.vocabularyItems = deepStripUndefinedValue(item.vocabularyItems);
    if (item.transcript !== undefined) base.transcript = item.transcript;
    if (item.reflectionQuestions !== undefined) base.reflectionQuestions = item.reflectionQuestions;
    if (item.practicalExamples !== undefined) base.practicalExamples = item.practicalExamples;
    if (item.quizQuestions !== undefined) base.quizQuestions = deepStripUndefinedValue(item.quizQuestions);
    if (item.assessmentQuestions !== undefined) {
      base.assessmentQuestions = deepStripUndefinedValue(item.assessmentQuestions);
    }
  }

  return base;
}

function buildProtectedContentDoc(
  contentId: string,
  isPremium: boolean,
  updatedAt: string,
  payload: Partial<ProtectedContent>
): Record<string, unknown> {
  return stripUndefined({
    id: contentId,
    contentId,
    isPremium,
    mediaUrl: payload.mediaUrl,
    videoMetadata: payload.videoMetadata,
    transcript: payload.transcript,
    notes: payload.notes,
    structuredNotes: payload.structuredNotes,
    keyVocabulary: payload.keyVocabulary,
    vocabularyItems: payload.vocabularyItems,
    reflectionQuestions: payload.reflectionQuestions,
    practicalExamples: payload.practicalExamples,
    quizQuestions: payload.quizQuestions,
    assessmentQuestions: payload.assessmentQuestions,
    updatedAt,
  });
}

function createLogRecord(
  actor: User,
  actionType: ActivityLog['actionType'],
  affectedRecord: string,
  details: string,
  timestamp: string
): ActivityLog {
  return {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actorId: actor.id,
    actorName: actor.displayName,
    actorRole: actor.role,
    actionType,
    affectedRecord: affectedRecord.slice(0, 200),
    details: details.slice(0, 2000),
    timestamp,
  };
}

async function getDocPreferServer<T>(pathSegments: [string, ...string[]]): Promise<{ exists: boolean; data: T | null }> {
  const ref = doc(db, ...pathSegments);
  try {
    const snap = await getDocFromServer(ref);
    return { exists: snap.exists(), data: snap.exists() ? (snap.data() as T) : null };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
      throw err;
    }
    const cachedSnap = await getDoc(ref);
    return { exists: cachedSnap.exists(), data: cachedSnap.exists() ? (cachedSnap.data() as T) : null };
  }
}

export class FirestoreService {
  /**
   * Determine if the current user is an active owner/admin
   */
  static async checkIsAdmin(userId?: string): Promise<boolean> {
    if (!auth.currentUser) return false;
    if (auth.currentUser.uid === ROOT_OWNER_UID) return true;
    const targetUid = userId || auth.currentUser.uid;
    try {
      const tokenResult = await auth.currentUser.getIdTokenResult();
      if (tokenResult.claims.admin === true || tokenResult.claims.role === 'owner') {
        return true;
      }
      const adminSnap = await getDoc(doc(db, 'admins', targetUid));
      if (adminSnap.exists()) {
        return true;
      }
      const userSnap = await getDoc(doc(db, 'users', targetUid));
      if (userSnap.exists()) {
        const data = userSnap.data();
        return (
          data?.status === 'active' &&
          ['owner', 'content_manager', 'customer_support', 'payment_manager'].includes(data?.role)
        );
      }
      return false;
    } catch {
      return false;
    }
  }

  // ==========================================
  // 1. USERS COLLECTION (/users/{userId})
  // ==========================================

  static async getUsers(): Promise<User[]> {
    const path = 'users';
    try {
      const snap = await getDocs(query(collection(db, 'users'), limit(300)));
      const users: User[] = [];
      snap.forEach((d) => users.push(d.data() as User));
      return users;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  static async getUserProfile(userId: string): Promise<User | null> {
    if (!userId || userId === 'guest' || !isValidFirestoreId(userId)) return null;
    const path = `users/${userId}`;
    try {
      const snap = await getDocFromServer(doc(db, 'users', userId)).catch(() => getDoc(doc(db, 'users', userId)));
      return snap.exists() ? (snap.data() as User) : null;
    } catch (error) {
      console.warn(`Firestore read ${path} failed:`, error);
      return null;
    }
  }

  static async saveUserProfile(user: User): Promise<void> {
    if (!user.id || user.id === 'guest' || !isValidFirestoreId(user.id)) {
      throw new Error('Valid user ID is required.');
    }
    const path = `users/${user.id}`;
    const now = new Date().toISOString();
    try {
      await setDoc(
        doc(db, 'users', user.id),
        stripUndefined({
          id: user.id,
          displayName: user.displayName.trim(),
          email: user.email.trim(),
          role: user.role === 'guest' ? 'student' : user.role,
          status: user.status || 'active',
          createdAt: user.createdAt || now,
          updatedAt: now,
          learningLevel: user.learningLevel || 'Beginner',
          avatar: user.avatar,
          photoUrl: user.photoUrl,
          themePreference: user.themePreference,
        }),
        { merge: true }
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  static async updateUserThemePreference(userId: string, themePreference: ThemePreference): Promise<void> {
    if (!userId || userId === 'guest' || !isValidFirestoreId(userId)) return;
    if (!auth.currentUser || auth.currentUser.uid !== userId) return;
    try {
      await updateDoc(doc(db, 'users', userId), {
        themePreference,
        updatedAt: new Date().toISOString(),
      });
    } catch {
      // Non-blocking UI preference sync; localStorage retains the user's choice immediately
    }
  }

  static async createOrUpdateUserTx(
    payload: {
      id?: string;
      displayName: string;
      email: string;
      role: Role;
      status: 'active' | 'suspended';
      learningLevel?: User['learningLevel'];
      expectedUpdatedAt?: string;
    },
    actor: User
  ): Promise<User> {
    const cleanName = payload.displayName.trim();
    const cleanEmail = payload.email.trim().toLowerCase();
    if (!cleanName || cleanName.length > 100) {
      throw new Error('Display name is required (max 100 characters).');
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new Error('A valid email address is required.');
    }
    if (payload.role === 'guest') {
      throw new Error('Cannot save a user with guest role.');
    }

    const userId = payload.id && payload.id.trim()
      ? payload.id.trim()
      : `usr-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 5)}`;

    if (!isValidFirestoreId(userId)) {
      throw new Error('User ID may only contain letters, numbers, hyphens, and underscores.');
    }

    // Prevent duplicate email accounts on create
    if (!payload.id) {
      const dupSnap = await getDocs(query(collection(db, 'users'), where('email', '==', cleanEmail), limit(5)));
      if (!dupSnap.empty) {
        throw new Error(`A user account with email "${cleanEmail}" already exists.`);
      }
    }

    const now = new Date().toISOString();
    const userRef = doc(db, 'users', userId);
    const path = `users/${userId}`;

    try {
      const savedUser = await runTransaction(db, async (tx) => {
        const snap = await tx.get(userRef);
        const existing = snap.exists() ? (snap.data() as User) : null;

        if (
          existing &&
          payload.expectedUpdatedAt &&
          existing.updatedAt &&
          existing.updatedAt !== payload.expectedUpdatedAt
        ) {
          throw new Error('Conflict: This user profile was modified by another administrator. Please refresh.');
        }

        const nextUser: User = {
          id: userId,
          displayName: cleanName,
          email: cleanEmail,
          role: payload.role,
          status: payload.status,
          createdAt: existing?.createdAt || now,
          updatedAt: now,
          learningLevel: payload.learningLevel || existing?.learningLevel || 'Beginner',
        };

        tx.set(userRef, stripUndefined(nextUser as unknown as Record<string, unknown>));

        const log = createLogRecord(
          actor,
          existing ? 'user_status_changed' : 'user_created',
          `${nextUser.displayName} (${nextUser.email})`,
          existing
            ? `Updated user ${nextUser.email}: role=${nextUser.role}, status=${nextUser.status}`
            : `Created user account ${nextUser.email} with role ${nextUser.role}`,
          now
        );
        tx.set(doc(db, 'activityLogs', log.id), log);

        return nextUser;
      });
      return savedUser;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  static async updateUserRoleTx(
    userId: string,
    role: Role,
    actor: User,
    expectedUpdatedAt?: string
  ): Promise<void> {
    if (!isValidFirestoreId(userId) || role === 'guest') {
      throw new Error('Invalid user ID or role.');
    }
    const path = `users/${userId}`;
    const now = new Date().toISOString();
    try {
      await runTransaction(db, async (tx) => {
        const userRef = doc(db, 'users', userId);
        const snap = await tx.get(userRef);
        if (!snap.exists()) {
          throw new Error('User document not found in Firestore.');
        }
        const existing = snap.data() as User;
        if (expectedUpdatedAt && existing.updatedAt && existing.updatedAt !== expectedUpdatedAt) {
          throw new Error('Conflict: User was updated by another administrator.');
        }

        tx.update(userRef, { role, updatedAt: now });
        const log = createLogRecord(
          actor,
          'user_status_changed',
          `${existing.displayName} (${existing.email})`,
          `Role updated from ${existing.role} to ${role}`,
          now
        );
        tx.set(doc(db, 'activityLogs', log.id), log);
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  static async updateUserStatusTx(
    userId: string,
    status: 'active' | 'suspended',
    actor: User,
    expectedUpdatedAt?: string
  ): Promise<void> {
    if (!isValidFirestoreId(userId)) {
      throw new Error('Invalid user ID.');
    }
    const path = `users/${userId}`;
    const now = new Date().toISOString();
    try {
      await runTransaction(db, async (tx) => {
        const userRef = doc(db, 'users', userId);
        const snap = await tx.get(userRef);
        if (!snap.exists()) {
          throw new Error('User document not found in Firestore.');
        }
        const existing = snap.data() as User;
        if (expectedUpdatedAt && existing.updatedAt && existing.updatedAt !== expectedUpdatedAt) {
          throw new Error('Conflict: User was updated by another administrator.');
        }

        tx.update(userRef, { status, updatedAt: now });
        const log = createLogRecord(
          actor,
          'user_status_changed',
          `${existing.displayName} (${existing.email})`,
          `Account status changed from ${existing.status} to ${status}`,
          now
        );
        tx.set(doc(db, 'activityLogs', log.id), log);
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  // ==========================================
  // 2. USER PROGRESS (/progress/{userId})
  // ==========================================

  static async getUserProgress(userId: string): Promise<UserProgress | null> {
    if (!userId || userId === 'guest' || !isValidFirestoreId(userId)) return null;
    try {
      const snap = await getDoc(doc(db, 'progress', userId));
      if (snap.exists()) {
        const data = snap.data();
        return {
          userId: data.userId || userId,
          completedLessonIds: data.completedLessonIds || [],
          bookmarkedLessonIds: data.bookmarkedLessonIds || [],
          inProgressLessonIds: data.inProgressLessonIds || [],
          courseLessonProgress: data.courseLessonProgress || {},
          lastWatchedLesson: data.lastWatchedLesson || undefined,
          gameScores: data.gameScores || {},
        };
      }
      return null;
    } catch (error) {
      console.warn('Firestore read progress failed:', error);
      return null;
    }
  }

  static async saveUserProgress(progress: UserProgress): Promise<void> {
    if (!progress.userId || progress.userId === 'guest' || !isValidFirestoreId(progress.userId)) return;
    if (!auth.currentUser) return;
    const path = `progress/${progress.userId}`;
    try {
      await setDoc(
        doc(db, 'progress', progress.userId),
        {
          userId: progress.userId,
          completedLessonIds: progress.completedLessonIds || [],
          bookmarkedLessonIds: progress.bookmarkedLessonIds || [],
          inProgressLessonIds: progress.inProgressLessonIds || [],
          courseLessonProgress: progress.courseLessonProgress || {},
          lastWatchedLesson: progress.lastWatchedLesson || null,
          gameScores: progress.gameScores || {},
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    } catch (error) {
      console.warn(`Firestore write ${path} failed:`, error);
    }
  }

  // ==========================================
  // 3. COURSE LESSONS (/courseLessons/{id})
  // ==========================================

  static async getCourseLessons(): Promise<CourseLesson[]> {
    const deleted = getDeletedCourseLessonIds();
    const mergedMap = new Map<string, CourseLesson>();
    for (const starter of INITIAL_COURSE_LESSONS) {
      if (!deleted.has(starter.id)) {
        mergedMap.set(starter.id, starter);
      }
    }
    try {
      const snap = await getDocs(query(collection(db, 'courseLessons'), limit(500)));
      snap.forEach((d) => {
        const item = d.data() as CourseLesson;
        if (item?.id && !deleted.has(item.id)) {
          mergedMap.set(item.id, item);
        }
      });
      return Array.from(mergedMap.values());
    } catch (error) {
      console.warn('Firestore read courseLessons fallback:', error);
      return Array.from(mergedMap.values());
    }
  }

  static async saveCourseLessonTx(
    lesson: CourseLesson,
    actor: User,
    expectedUpdatedAt?: string
  ): Promise<CourseLesson> {
    if (!lesson.title?.trim()) {
      throw new Error('Lesson title is required.');
    }
      const cleanUrl = sanitizeSafeUrl(lesson.videoUrl);
      const parsedLessonVideo = parseVideoSource(cleanUrl, lesson.videoMetadata);
      const resolvedVideoMetadata = cleanUrl
        ? lesson.videoMetadata ?? toStoredVideoMetadata(parsedLessonVideo)
        : undefined;
      const cleanThumb = sanitizeSafeUrl(lesson.thumbnail) || '/images/category_video_lessons.jpg';
      const lessonId = lesson.id && isValidFirestoreId(lesson.id)
        ? lesson.id
        : `les-${Date.now().toString().slice(-6)}`;

      const now = new Date().toISOString();
      const path = `courseLessons/${lessonId}`;

      try {
        const saved = await runTransaction(db, async (tx) => {
          const ref = doc(db, 'courseLessons', lessonId);
          const existingSnap = await tx.get(ref);
          const existing = existingSnap.exists() ? (existingSnap.data() as CourseLesson) : null;

          if (existing && expectedUpdatedAt && existing.updatedAt && existing.updatedAt !== expectedUpdatedAt) {
            throw new Error('Conflict: This curriculum lesson was edited by someone else. Please refresh.');
          }

          const nextLesson: CourseLesson = {
            ...lesson,
            id: lessonId,
            title: lesson.title.trim(),
            slug:
              lesson.slug ||
              lesson.title
                .trim()
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/(^-|-$)/g, ''),
            videoUrl: cleanUrl,
            videoMetadata: resolvedVideoMetadata,
            thumbnail: cleanThumb,
            createdAt: existing?.createdAt || lesson.createdAt || now,
            updatedAt: now,
          };

          tx.set(ref, stripUndefined(nextLesson as unknown as Record<string, unknown>));

          const protRef = doc(db, 'protectedContent', lessonId);
          tx.set(
            protRef,
            buildProtectedContentDoc(lessonId, Boolean(nextLesson.isPremium), now, {
              mediaUrl: cleanUrl,
              videoMetadata: resolvedVideoMetadata,
              notes: nextLesson.notes,
              structuredNotes: nextLesson.structuredNotes,
              keyVocabulary: nextLesson.keyVocabulary,
              vocabularyItems: nextLesson.vocabularyItems,
              quizQuestions: nextLesson.quizQuestions,
              assessmentQuestions: nextLesson.assessmentQuestions,
            })
          );

        const log = createLogRecord(
          actor,
          existing ? 'content_updated' : 'content_created',
          `${nextLesson.title} (${lessonId})`,
          `${existing ? 'Updated' : 'Created'} curriculum lesson in ${nextLesson.classId} / ${nextLesson.termId} / Week ${nextLesson.weekNumber}`,
          now
        );
        tx.set(doc(db, 'activityLogs', log.id), log);

        return nextLesson;
      });
      return saved;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  static async deleteCourseLessonTx(lessonId: string, actor: User): Promise<void> {
    if (!isValidFirestoreId(lessonId)) {
      throw new Error('Invalid lesson ID.');
    }
    const path = `courseLessons/${lessonId}`;
    const now = new Date().toISOString();
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'courseLessons', lessonId);
        const snap = await tx.get(ref);
        const existingTitle = snap.exists() ? (snap.data() as CourseLesson).title : lessonId;
        tx.delete(ref);
        tx.delete(doc(db, 'protectedContent', lessonId));

        const log = createLogRecord(
          actor,
          'content_deleted',
          `${existingTitle} (${lessonId})`,
          `Deleted curriculum lesson ${existingTitle}`,
          now
        );
        tx.set(doc(db, 'activityLogs', log.id), log);
      });
      recordDeletedCourseLessonId(lessonId);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  // ==========================================
  // 4. CONTENT & PROTECTED CONTENT
  // ==========================================

  static async getContent(isAdmin = false): Promise<ContentItem[]> {
    try {
      const snap = await getDocs(query(collection(db, 'content'), limit(300)));
      if (snap.empty) {
        const starter = [...INITIAL_LESSONS, ...INITIAL_MANNERS, ...INITIAL_GAMES];
        return starter.map((item) => sanitizeCatalogItemForViewer(item, isAdmin));
      }
      const items: ContentItem[] = [];
      snap.forEach((d) => {
        items.push(sanitizeCatalogItemForViewer(d.data() as ContentItem, isAdmin));
      });
      return items;
    } catch (error) {
      console.warn('Firestore read content fallback:', error);
      const starter = [...INITIAL_LESSONS, ...INITIAL_MANNERS, ...INITIAL_GAMES];
      return starter.map((item) => sanitizeCatalogItemForViewer(item, isAdmin));
    }
  }

  static async saveContentItemTx(
    item: ContentItem,
    actor: User,
    expectedUpdatedAt?: string
  ): Promise<ContentItem> {
    if (!item.title?.trim()) {
      throw new Error('Content title is required.');
    }
    const cleanMediaUrl = sanitizeSafeUrl(item.mediaUrl);
    const parsedContentVideo = parseVideoSource(cleanMediaUrl, item.videoMetadata);
    const resolvedVideoMetadata = cleanMediaUrl
      ? item.videoMetadata ?? toStoredVideoMetadata(parsedContentVideo)
      : undefined;
    const cleanThumb = sanitizeSafeUrl(item.thumbnail) || '/images/category_video_lessons.jpg';
    const contentId = item.id && isValidFirestoreId(item.id)
      ? item.id
      : `item-${Date.now().toString().slice(-6)}`;

    const now = new Date().toISOString();
    const path = `content/${contentId}`;

    try {
      const saved = await runTransaction(db, async (tx) => {
        const contentRef = doc(db, 'content', contentId);
        const protRef = doc(db, 'protectedContent', contentId);
        const existingSnap = await tx.get(contentRef);
        const existing = existingSnap.exists() ? (existingSnap.data() as ContentItem) : null;

        if (existing && expectedUpdatedAt && existing.updatedAt && existing.updatedAt !== expectedUpdatedAt) {
          throw new Error('Conflict: This content item was modified by another administrator. Please refresh.');
        }

        const completeItem: ContentItem = {
          ...item,
          id: contentId,
          title: item.title.trim(),
          slug:
            item.slug ||
            item.title
              .trim()
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/(^-|-$)/g, ''),
          mediaUrl: cleanMediaUrl,
          videoMetadata: resolvedVideoMetadata,
          thumbnail: cleanThumb,
          createdAt: existing?.createdAt || item.createdAt || now,
          updatedAt: now,
          viewCount: existing?.viewCount ?? item.viewCount ?? 0,
        };

        tx.set(contentRef, buildPublicContentDoc(completeItem));
        tx.set(
          protRef,
          buildProtectedContentDoc(contentId, Boolean(completeItem.isPremium), now, {
            mediaUrl: completeItem.mediaUrl,
            videoMetadata: completeItem.videoMetadata,
            transcript: completeItem.transcript,
            notes: completeItem.notes,
            structuredNotes: completeItem.structuredNotes,
            keyVocabulary: completeItem.keyVocabulary,
            vocabularyItems: completeItem.vocabularyItems,
            reflectionQuestions: completeItem.reflectionQuestions,
            practicalExamples: completeItem.practicalExamples,
            quizQuestions: completeItem.quizQuestions,
            assessmentQuestions: completeItem.assessmentQuestions,
          })
        );

        const log = createLogRecord(
          actor,
          existing ? 'content_updated' : 'content_created',
          `${completeItem.title} (${contentId})`,
          `${existing ? 'Updated' : 'Created'} ${completeItem.category} "${completeItem.title}" (isPremium=${completeItem.isPremium}, published=${completeItem.published})`,
          now
        );
        tx.set(doc(db, 'activityLogs', log.id), log);

        return completeItem;
      });
      return saved;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  static async togglePublishContentTx(
    contentId: string,
    published: boolean,
    actor: User,
    expectedUpdatedAt?: string
  ): Promise<void> {
    if (!isValidFirestoreId(contentId)) {
      throw new Error('Invalid content ID.');
    }
    const path = `content/${contentId}`;
    const now = new Date().toISOString();
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'content', contentId);
        const snap = await tx.get(ref);
        if (!snap.exists()) {
          throw new Error('Content item not found in Firestore.');
        }
        const existing = snap.data() as ContentItem;
        if (expectedUpdatedAt && existing.updatedAt && existing.updatedAt !== expectedUpdatedAt) {
          throw new Error('Conflict: Content item was updated by another administrator.');
        }
        tx.update(ref, { published, updatedAt: now });
        const log = createLogRecord(
          actor,
          published ? 'content_published' : 'content_unpublished',
          `${existing.title} (${contentId})`,
          `${published ? 'Published' : 'Unpublished'} "${existing.title}"`,
          now
        );
        tx.set(doc(db, 'activityLogs', log.id), log);
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  static async togglePremiumContentTx(
    contentId: string,
    isPremium: boolean,
    actor: User,
    fallbackItem?: ContentItem
  ): Promise<void> {
    if (!isValidFirestoreId(contentId)) {
      throw new Error('Invalid content ID.');
    }
    const path = `content/${contentId}`;
    const now = new Date().toISOString();
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'content', contentId);
        const protRef = doc(db, 'protectedContent', contentId);
        const snap = await tx.get(ref);
        const protSnap = await tx.get(protRef);

        if (!snap.exists()) {
          throw new Error('Content item not found in Firestore.');
        }
        const existing = snap.data() as ContentItem;
        const protData = protSnap.exists() ? (protSnap.data() as ProtectedContent) : null;

        const merged: ContentItem = {
          ...fallbackItem,
          ...existing,
          mediaUrl: protData?.mediaUrl ?? existing.mediaUrl ?? fallbackItem?.mediaUrl,
          videoMetadata: protData?.videoMetadata ?? existing.videoMetadata ?? fallbackItem?.videoMetadata,
          transcript: protData?.transcript ?? existing.transcript ?? fallbackItem?.transcript,
          notes: protData?.notes ?? existing.notes ?? fallbackItem?.notes,
          structuredNotes: protData?.structuredNotes ?? existing.structuredNotes ?? fallbackItem?.structuredNotes,
          keyVocabulary: protData?.keyVocabulary ?? existing.keyVocabulary ?? fallbackItem?.keyVocabulary,
          vocabularyItems: protData?.vocabularyItems ?? existing.vocabularyItems ?? fallbackItem?.vocabularyItems,
          reflectionQuestions:
            protData?.reflectionQuestions ?? existing.reflectionQuestions ?? fallbackItem?.reflectionQuestions,
          practicalExamples:
            protData?.practicalExamples ?? existing.practicalExamples ?? fallbackItem?.practicalExamples,
          quizQuestions: protData?.quizQuestions ?? existing.quizQuestions ?? fallbackItem?.quizQuestions,
          assessmentQuestions:
            protData?.assessmentQuestions ?? existing.assessmentQuestions ?? fallbackItem?.assessmentQuestions,
          isPremium,
          updatedAt: now,
        };

        tx.set(ref, buildPublicContentDoc(merged));
        tx.set(
          protRef,
          buildProtectedContentDoc(contentId, isPremium, now, {
            mediaUrl: merged.mediaUrl,
            videoMetadata: merged.videoMetadata,
            transcript: merged.transcript,
            notes: merged.notes,
            structuredNotes: merged.structuredNotes,
            keyVocabulary: merged.keyVocabulary,
            vocabularyItems: merged.vocabularyItems,
            reflectionQuestions: merged.reflectionQuestions,
            practicalExamples: merged.practicalExamples,
            quizQuestions: merged.quizQuestions,
            assessmentQuestions: merged.assessmentQuestions,
          })
        );

        const log = createLogRecord(
          actor,
          'content_updated',
          `${existing.title} (${contentId})`,
          `Changed access tier of "${existing.title}" to ${isPremium ? 'Premium' : 'Free'}`,
          now
        );
        tx.set(doc(db, 'activityLogs', log.id), log);
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  static async deleteContentItemTx(contentId: string, actor: User): Promise<void> {
    if (!isValidFirestoreId(contentId)) {
      throw new Error('Invalid content ID.');
    }
    const path = `content/${contentId}`;
    const now = new Date().toISOString();
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'content', contentId);
        const snap = await tx.get(ref);
        const title = snap.exists() ? (snap.data() as ContentItem).title : contentId;

        tx.delete(ref);
        tx.delete(doc(db, 'protectedContent', contentId));

        const log = createLogRecord(
          actor,
          'content_deleted',
          `${title} (${contentId})`,
          `Deleted content item "${title}"`,
          now
        );
        tx.set(doc(db, 'activityLogs', log.id), log);
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  static async getAuthorizedContentPayload(contentId: string): Promise<ProtectedContent | null> {
    if (!isValidFirestoreId(contentId)) return null;
    const path = `protectedContent/${contentId}`;
    try {
      const res = await getDocPreferServer<ProtectedContent>(['protectedContent', contentId]);
      return res.exists ? res.data : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  // ==========================================
  // 5. AUTHORITATIVE PER-USER CONTENT ACCESS (/contentAccess/{userId}__{contentId})
  // ==========================================

  static async getUserContentAccess(userId: string): Promise<ContentAccessGrant[]> {
    if (!userId || userId === 'guest' || !isValidFirestoreId(userId)) return [];
    const path = 'contentAccess';
    try {
      const q = query(collection(db, 'contentAccess'), where('userId', '==', userId), limit(200));
      const snap = await getDocs(q);
      const grants: ContentAccessGrant[] = [];
      snap.forEach((d) => grants.push(d.data() as ContentAccessGrant));
      return grants;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  static async getAllContentAccess(): Promise<ContentAccessGrant[]> {
    const path = 'contentAccess';
    try {
      const snap = await getDocs(query(collection(db, 'contentAccess'), limit(400)));
      const grants: ContentAccessGrant[] = [];
      snap.forEach((d) => grants.push(d.data() as ContentAccessGrant));
      return grants.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  /**
   * Authoritative server-side verification for a user & contentId.
   * Used when opening Good Manners / Video modals or deep-linking via URL.
   */
  static async verifyContentAccessFromServer(params: {
    userId?: string | null;
    contentId: string;
    isPremium?: boolean;
    isAdminRole?: boolean;
  }): Promise<{
    hasAccess: boolean;
    reason?: 'free' | 'admin' | 'active_grant' | 'revoked' | 'unauthenticated' | 'suspended' | 'locked';
    grant?: ContentAccessGrant | null;
    protectedPayload?: ProtectedContent | null;
  }> {
    const { userId, contentId, isPremium, isAdminRole } = params;
    if (!isValidFirestoreId(contentId)) {
      return { hasAccess: false, reason: 'locked' };
    }

    if (!isPremium) {
      const protectedPayload = await this.getAuthorizedContentPayload(contentId).catch(() => null);
      return { hasAccess: true, reason: 'free', protectedPayload };
    }

    if (isAdminRole) {
      const protectedPayload = await this.getAuthorizedContentPayload(contentId).catch(() => null);
      return { hasAccess: true, reason: 'admin', protectedPayload };
    }

    if (!userId || userId === 'guest' || !auth.currentUser) {
      return { hasAccess: false, reason: 'unauthenticated' };
    }

    // Check active user status
    const userRes = await getDocPreferServer<User>(['users', userId]).catch(() => ({ exists: false, data: null }));
    if (userRes.exists && userRes.data?.status === 'suspended') {
      return { hasAccess: false, reason: 'suspended' };
    }

    const accessId = buildContentAccessId(userId, contentId);
    const grantRes = await getDocPreferServer<ContentAccessGrant>(['contentAccess', accessId]).catch(() => ({
      exists: false,
      data: null,
    }));

    if (grantRes.exists && grantRes.data) {
      if (grantRes.data.status === 'active') {
        const protectedPayload = await this.getAuthorizedContentPayload(contentId).catch(() => null);
        return {
          hasAccess: true,
          reason: 'active_grant',
          grant: grantRes.data,
          protectedPayload,
        };
      }
      return {
        hasAccess: false,
        reason: 'revoked',
        grant: grantRes.data,
      };
    }

    return { hasAccess: false, reason: 'locked', grant: null };
  }

  static async grantContentAccessTx(params: {
    user: Pick<User, 'id' | 'displayName' | 'email'>;
    content: { id: string; title: string; category?: ContentCategory | 'course_lesson' };
    actor: User;
    source?: ContentAccessGrant['source'];
    requestId?: string;
    notes?: string;
    expectedUpdatedAt?: string;
  }): Promise<ContentAccessGrant> {
    const { user, content, actor, source = 'admin_grant', requestId, notes, expectedUpdatedAt } = params;

    if (!isValidFirestoreId(user.id) || !isValidFirestoreId(content.id)) {
      throw new Error('Valid user ID and content ID are required.');
    }

    const accessId = buildContentAccessId(user.id, content.id);
    const path = `contentAccess/${accessId}`;
    const now = new Date().toISOString();

    try {
      const savedGrant = await runTransaction(db, async (tx) => {
        const accessRef = doc(db, 'contentAccess', accessId);
        const accessSnap = await tx.get(accessRef);
        const reqRef = requestId && isValidFirestoreId(requestId) ? doc(db, 'accessRequests', requestId) : null;
        const reqSnap = reqRef ? await tx.get(reqRef) : null;

        const existingAccess = accessSnap.exists() ? (accessSnap.data() as ContentAccessGrant) : null;
        if (
          existingAccess &&
          expectedUpdatedAt &&
          existingAccess.updatedAt &&
          existingAccess.updatedAt !== expectedUpdatedAt
        ) {
          throw new Error('Conflict: This permission record was updated by another administrator.');
        }

        const nextGrant: ContentAccessGrant = {
          id: accessId,
          userId: user.id,
          userEmail: user.email,
          userName: user.displayName,
          contentId: content.id,
          contentTitle: content.title,
          category: content.category || 'good_manners',
          status: 'active',
          source,
          requestId: requestId || existingAccess?.requestId,
          grantedBy: actor.id,
          grantedByName: actor.displayName,
          grantedAt: now,
          notes: (notes || '').trim(),
          updatedAt: now,
        };

        tx.set(accessRef, stripUndefined(nextGrant as unknown as Record<string, unknown>));

        if (reqRef && reqSnap?.exists()) {
          tx.update(reqRef, {
            status: 'approved',
            reviewedBy: actor.displayName,
            reviewedAt: now,
            updatedAt: now,
            reviewNotes: notes?.trim() || 'Access granted by administrator.',
          });
        }

        const log = createLogRecord(
          actor,
          'access_granted',
          `${user.displayName} -> ${content.title} (${content.id})`,
          `Granted access to "${content.title}" (${content.id}) for ${user.displayName} (${user.email})`,
          now
        );
        tx.set(doc(db, 'activityLogs', log.id), log);

        return nextGrant;
      });
      return savedGrant;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  static async revokeContentAccessTx(params: {
    userId: string;
    contentId: string;
    actor: User;
    notes?: string;
    requestId?: string;
    userMeta?: { displayName?: string; email?: string; contentTitle?: string; category?: ContentCategory | 'course_lesson' };
    expectedUpdatedAt?: string;
  }): Promise<ContentAccessGrant> {
    const { userId, contentId, actor, notes, requestId, userMeta, expectedUpdatedAt } = params;
    if (!isValidFirestoreId(userId) || !isValidFirestoreId(contentId)) {
      throw new Error('Valid user ID and content ID are required.');
    }

    const accessId = buildContentAccessId(userId, contentId);
    const path = `contentAccess/${accessId}`;
    const now = new Date().toISOString();

    try {
      const updatedGrant = await runTransaction(db, async (tx) => {
        const accessRef = doc(db, 'contentAccess', accessId);
        const accessSnap = await tx.get(accessRef);
        const reqRef = requestId && isValidFirestoreId(requestId) ? doc(db, 'accessRequests', requestId) : null;
        const reqSnap = reqRef ? await tx.get(reqRef) : null;

        const existing = accessSnap.exists() ? (accessSnap.data() as ContentAccessGrant) : null;
        if (
          existing &&
          expectedUpdatedAt &&
          existing.updatedAt &&
          existing.updatedAt !== expectedUpdatedAt
        ) {
          throw new Error('Conflict: This permission record was updated by another administrator.');
        }

        const nextGrant: ContentAccessGrant = {
          id: accessId,
          userId,
          userEmail: existing?.userEmail || userMeta?.email,
          userName: existing?.userName || userMeta?.displayName,
          contentId,
          contentTitle: existing?.contentTitle || userMeta?.contentTitle,
          category: existing?.category || userMeta?.category,
          status: 'revoked',
          source: existing?.source || 'admin_grant',
          requestId: requestId || existing?.requestId,
          grantedBy: existing?.grantedBy || actor.id,
          grantedByName: existing?.grantedByName || actor.displayName,
          grantedAt: existing?.grantedAt || now,
          revokedBy: actor.id,
          revokedByName: actor.displayName,
          revokedAt: now,
          notes: notes?.trim() || existing?.notes || 'Access revoked by administrator.',
          updatedAt: now,
        };

        tx.set(accessRef, stripUndefined(nextGrant as unknown as Record<string, unknown>));

        if (reqRef && reqSnap?.exists()) {
          tx.update(reqRef, {
            status: 'declined',
            reviewedBy: actor.displayName,
            reviewedAt: now,
            updatedAt: now,
            reviewNotes: notes?.trim() || 'Access revoked by administrator.',
          });
        }

        const log = createLogRecord(
          actor,
          'access_revoked',
          `${nextGrant.userName || userId} -> ${nextGrant.contentTitle || contentId}`,
          `Revoked access to "${nextGrant.contentTitle || contentId}" for ${nextGrant.userEmail || userId}`,
          now
        );
        tx.set(doc(db, 'activityLogs', log.id), log);

        return nextGrant;
      });
      return updatedGrant;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  // ==========================================
  // 6. ACCESS REQUESTS (/accessRequests/{id})
  // ==========================================

  static async getAccessRequests(isAdmin = false, currentUid?: string): Promise<AccessRequest[]> {
    const path = 'accessRequests';
    try {
      if (!isAdmin) {
        if (!currentUid || !isValidFirestoreId(currentUid)) return [];
        const snap = await getDocs(
          query(collection(db, 'accessRequests'), where('userId', '==', currentUid), limit(100))
        );
        const list: AccessRequest[] = [];
        snap.forEach((d) => list.push(d.data() as AccessRequest));
        return list;
      }

      const snap = await getDocs(query(collection(db, 'accessRequests'), limit(250)));
      const requests: AccessRequest[] = [];
      snap.forEach((d) => requests.push(d.data() as AccessRequest));
      return requests.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  static async submitAccessRequestTx(
    user: User,
    content: ContentItem,
    message: string
  ): Promise<AccessRequest> {
    if (!auth.currentUser || !isValidFirestoreId(user.id) || !isValidFirestoreId(content.id)) {
      throw new Error('You must sign in with a valid account to request content access.');
    }
    const trimmedMessage = message.trim();
    if (!trimmedMessage) {
      throw new Error('Please enter a short reason or payment reference.');
    }

    // Duplicate prevention: check existing pending request for same user + content
    const existingSnap = await getDocs(
      query(
        collection(db, 'accessRequests'),
        where('userId', '==', user.id),
        where('contentId', '==', content.id),
        limit(10)
      )
    );
    let existingPending: AccessRequest | null = null;
    existingSnap.forEach((d) => {
      const reqData = d.data() as AccessRequest;
      if (reqData.status === 'pending') {
        existingPending = reqData;
      }
    });
    if (existingPending) {
      throw new Error('You already have a pending access request for this item. Please wait for staff review.');
    }

    const requestId = `req-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 5)}`;
    const now = new Date().toISOString();
    const path = `accessRequests/${requestId}`;

    const newReq: AccessRequest = {
      id: requestId,
      userId: user.id,
      userName: user.displayName,
      userEmail: user.email,
      contentId: content.id,
      contentTitle: content.title,
      category: content.category,
      message: trimmedMessage.slice(0, 2000),
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };

    try {
      await runTransaction(db, async (tx) => {
        const accessSnap = await tx.get(doc(db, 'contentAccess', buildContentAccessId(user.id, content.id)));
        if (accessSnap.exists() && accessSnap.data()?.status === 'active') {
          throw new Error('You already have active access to this content!');
        }
        tx.set(doc(db, 'accessRequests', requestId), newReq);
      });
      return newReq;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  static async reviewAccessRequestTx(params: {
    requestId: string;
    status: 'approved' | 'declined';
    actor: User;
    reviewNotes?: string;
    expectedUpdatedAt?: string;
    expectedStatus?: AccessRequest['status'];
  }): Promise<{ request: AccessRequest; grant: ContentAccessGrant }> {
    const { requestId, status, actor, reviewNotes, expectedUpdatedAt, expectedStatus } = params;
    if (!isValidFirestoreId(requestId)) {
      throw new Error('Invalid access request ID.');
    }

    const path = `accessRequests/${requestId}`;
    const now = new Date().toISOString();

    try {
      const result = await runTransaction(db, async (tx) => {
        const reqRef = doc(db, 'accessRequests', requestId);
        const reqSnap = await tx.get(reqRef);
        if (!reqSnap.exists()) {
          throw new Error('Access request no longer exists.');
        }

        const existingReq = reqSnap.data() as AccessRequest;
        const currentVersion = existingReq.updatedAt || existingReq.reviewedAt;
        if (expectedUpdatedAt && currentVersion && currentVersion !== expectedUpdatedAt) {
          throw new Error('Conflict: Another administrator already reviewed this request. Please refresh.');
        }
        if (expectedStatus && existingReq.status !== expectedStatus) {
          throw new Error(`Conflict: Request status is already "${existingReq.status}". Please refresh.`);
        }

        const accessId = buildContentAccessId(existingReq.userId, existingReq.contentId);
        const accessRef = doc(db, 'contentAccess', accessId);
        const existingAccessSnap = await tx.get(accessRef);
        const existingAccess = existingAccessSnap.exists()
          ? (existingAccessSnap.data() as ContentAccessGrant)
          : null;

        const cleanNotes =
          reviewNotes?.trim() ||
          (status === 'approved' ? 'Access request approved by administrator.' : 'Access request declined/revoked.');

        const updatedReq: AccessRequest = {
          ...existingReq,
          status,
          reviewedBy: actor.displayName,
          reviewedAt: now,
          updatedAt: now,
          reviewNotes: cleanNotes,
        };

        const nextGrant: ContentAccessGrant = {
          id: accessId,
          userId: existingReq.userId,
          userEmail: existingReq.userEmail,
          userName: existingReq.userName,
          contentId: existingReq.contentId,
          contentTitle: existingReq.contentTitle,
          category: existingReq.category,
          status: status === 'approved' ? 'active' : 'revoked',
          source: 'request_approval',
          requestId: existingReq.id,
          grantedBy: status === 'approved' ? actor.id : existingAccess?.grantedBy || actor.id,
          grantedByName: status === 'approved' ? actor.displayName : existingAccess?.grantedByName || actor.displayName,
          grantedAt: status === 'approved' ? now : existingAccess?.grantedAt || now,
          ...(status === 'declined'
            ? {
                revokedBy: actor.id,
                revokedByName: actor.displayName,
                revokedAt: now,
              }
            : {}),
          notes: cleanNotes,
          updatedAt: now,
        };

        tx.set(reqRef, stripUndefined(updatedReq as unknown as Record<string, unknown>));
        tx.set(accessRef, stripUndefined(nextGrant as unknown as Record<string, unknown>));

        const log = createLogRecord(
          actor,
          status === 'approved' ? 'access_granted' : 'access_revoked',
          `${existingReq.id} (${existingReq.contentTitle})`,
          `${actor.displayName} marked request ${existingReq.id} as ${status} for ${existingReq.userName} (${existingReq.contentId}). Notes: ${cleanNotes}`,
          now
        );
        tx.set(doc(db, 'activityLogs', log.id), log);

        return { request: updatedReq, grant: nextGrant };
      });
      return result;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  // ==========================================
  // 7. PAYMENTS (/payments/{id})
  // ==========================================

  static async getPayments(): Promise<PaymentRecord[]> {
    const path = 'payments';
    try {
      const snap = await getDocs(query(collection(db, 'payments'), limit(300)));
      const payments: PaymentRecord[] = [];
      snap.forEach((d) => payments.push(d.data() as PaymentRecord));
      return payments.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  static async recordPaymentTx(
    payload: {
      user: Pick<User, 'id' | 'displayName' | 'email'>;
      provider: PaymentRecord['provider'];
      providerRef: string;
      amount: number;
      currency: string;
      status: PaymentRecord['status'];
      notes?: string;
    },
    actor: User
  ): Promise<PaymentRecord> {
    if (!isValidFirestoreId(payload.user.id)) {
      throw new Error('Valid student account is required.');
    }
    if (!payload.providerRef.trim()) {
      throw new Error('Payment provider reference is required.');
    }
    if (Number.isNaN(payload.amount) || payload.amount < 0) {
      throw new Error('Amount must be zero or greater.');
    }

    const paymentId = `pay-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 5)}`;
    const now = new Date().toISOString();
    const path = `payments/${paymentId}`;

    const record: PaymentRecord = {
      id: paymentId,
      userId: payload.user.id,
      userName: payload.user.displayName,
      userEmail: payload.user.email,
      provider: payload.provider,
      providerRef: payload.providerRef.trim(),
      amount: Number(payload.amount),
      currency: (payload.currency || 'USD').trim().toUpperCase(),
      status: payload.status,
      createdAt: now,
      updatedAt: now,
      verifiedBy: payload.status === 'verified' ? actor.id : undefined,
      notes: payload.notes?.trim() || '',
    };

    try {
      await runTransaction(db, async (tx) => {
        tx.set(doc(db, 'payments', paymentId), stripUndefined(record as unknown as Record<string, unknown>));
        const log = createLogRecord(
          actor,
          'payment_verified',
          `${paymentId} (${record.amount} ${record.currency})`,
          `Recorded ${record.status} payment ${record.providerRef} for ${record.userName}`,
          now
        );
        tx.set(doc(db, 'activityLogs', log.id), log);
      });
      return record;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  static async updatePaymentStatusTx(
    paymentId: string,
    status: 'verified' | 'failed',
    actor: User,
    expectedUpdatedAt?: string
  ): Promise<void> {
    if (!isValidFirestoreId(paymentId)) {
      throw new Error('Invalid payment ID.');
    }
    const path = `payments/${paymentId}`;
    const now = new Date().toISOString();
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'payments', paymentId);
        const snap = await tx.get(ref);
        if (!snap.exists()) {
          throw new Error('Payment record not found.');
        }
        const existing = snap.data() as PaymentRecord;
        if (expectedUpdatedAt && existing.updatedAt && existing.updatedAt !== expectedUpdatedAt) {
          throw new Error('Conflict: Payment status was already changed by another administrator.');
        }

        tx.update(ref, {
          status,
          verifiedBy: actor.id,
          updatedAt: now,
        });
        const log = createLogRecord(
          actor,
          'payment_verified',
          `${paymentId} (${existing.providerRef})`,
          `Marked payment ${paymentId} as ${status}`,
          now
        );
        tx.set(doc(db, 'activityLogs', log.id), log);
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  // ==========================================
  // 8. STAFF INVITATIONS (/staffInvitations/{id})
  // ==========================================

  static async getStaffInvitations(): Promise<StaffInvitation[]> {
    const path = 'staffInvitations';
    try {
      const snap = await getDocs(query(collection(db, 'staffInvitations'), limit(200)));
      const invites: StaffInvitation[] = [];
      snap.forEach((d) => invites.push(d.data() as StaffInvitation));
      return invites.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  static async inviteStaffTx(
    email: string,
    role: 'content_manager' | 'customer_support' | 'payment_manager',
    owner: User
  ): Promise<StaffInvitation> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new Error('Please provide a valid staff email address.');
    }

    const dupSnap = await getDocs(
      query(collection(db, 'staffInvitations'), where('email', '==', cleanEmail), limit(10))
    );
    let hasPending = false;
    dupSnap.forEach((d) => {
      if (d.data()?.status === 'pending') hasPending = true;
    });
    if (hasPending) {
      throw new Error(`A pending staff invitation already exists for ${cleanEmail}.`);
    }

    const invId = `inv-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 4)}`;
    const now = new Date().toISOString();
    const path = `staffInvitations/${invId}`;

    const newInv: StaffInvitation = {
      id: invId,
      email: cleanEmail,
      role,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
      expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
      invitedBy: owner.displayName,
    };

    try {
      await runTransaction(db, async (tx) => {
        tx.set(doc(db, 'staffInvitations', invId), newInv);
        const log = createLogRecord(
          owner,
          'staff_invited',
          cleanEmail,
          `Owner ${owner.displayName} invited ${cleanEmail} as ${role}`,
          now
        );
        tx.set(doc(db, 'activityLogs', log.id), log);
      });
      return newInv;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  static async revokeStaffInvitationTx(
    invitationId: string,
    owner: User,
    expectedUpdatedAt?: string
  ): Promise<void> {
    if (!isValidFirestoreId(invitationId)) {
      throw new Error('Invalid invitation ID.');
    }
    const path = `staffInvitations/${invitationId}`;
    const now = new Date().toISOString();
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'staffInvitations', invitationId);
        const snap = await tx.get(ref);
        if (!snap.exists()) {
          throw new Error('Staff invitation not found.');
        }
        const existing = snap.data() as StaffInvitation;
        if (expectedUpdatedAt && existing.updatedAt && existing.updatedAt !== expectedUpdatedAt) {
          throw new Error('Conflict: Staff invitation was updated concurrently.');
        }
        tx.update(ref, { status: 'revoked', updatedAt: now });
        const log = createLogRecord(
          owner,
          'staff_revoked',
          existing.email,
          `Revoked staff invitation for ${existing.email}`,
          now
        );
        tx.set(doc(db, 'activityLogs', log.id), log);
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  // ==========================================
  // 9. ACTIVITY LOGS (/activityLogs/{id})
  // ==========================================

  static async getActivityLogs(): Promise<ActivityLog[]> {
    const path = 'activityLogs';
    try {
      const snap = await getDocs(
        query(collection(db, 'activityLogs'), orderBy('timestamp', 'desc'), limit(200))
      );
      const logs: ActivityLog[] = [];
      snap.forEach((d) => logs.push(d.data() as ActivityLog));
      return logs;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  static async addActivityLog(log: ActivityLog): Promise<void> {
    if (!isValidFirestoreId(log.id) || !isValidFirestoreId(log.actorId)) return;
    const path = `activityLogs/${log.id}`;
    try {
      await setDoc(doc(db, 'activityLogs', log.id), stripUndefined(log as unknown as Record<string, unknown>));
    } catch (error) {
      console.warn(`Activity log write ${path} failed:`, error);
    }
  }

  // ==========================================
  // 10. APPLICATION SETTINGS (/appSettings/global)
  // ==========================================

  static async getAppSettings(): Promise<AppSettings> {
    try {
      const snap = await getDoc(doc(db, 'appSettings', 'global'));
      if (snap.exists()) {
        return { ...DEFAULT_APP_SETTINGS, ...(snap.data() as AppSettings) };
      }
      return DEFAULT_APP_SETTINGS;
    } catch {
      return DEFAULT_APP_SETTINGS;
    }
  }

  static async saveAppSettingsTx(
    settings: AppSettings,
    owner: User,
    expectedUpdatedAt?: string
  ): Promise<AppSettings> {
    if (!settings.schoolName.trim()) {
      throw new Error('School name is required.');
    }
    if (!settings.supportEmail.trim() || !settings.supportEmail.includes('@')) {
      throw new Error('Valid support email is required.');
    }
    const now = new Date().toISOString();
    const path = 'appSettings/global';
    try {
      const saved = await runTransaction(db, async (tx) => {
        const ref = doc(db, 'appSettings', 'global');
        const snap = await tx.get(ref);
        const existing = snap.exists() ? (snap.data() as AppSettings) : null;
        if (existing && expectedUpdatedAt && existing.updatedAt && existing.updatedAt !== expectedUpdatedAt) {
          throw new Error('Conflict: Settings were updated concurrently. Please refresh.');
        }

        const nextSettings: AppSettings = {
          id: 'global',
          schoolName: settings.schoolName.trim(),
          supportEmail: settings.supportEmail.trim(),
          defaultCurrency: (settings.defaultCurrency || 'USD').trim().toUpperCase(),
          allowPayLaterRequests: Boolean(settings.allowPayLaterRequests),
          requireAuthForFreePreviews: Boolean(settings.requireAuthForFreePreviews),
          announcementBanner: (settings.announcementBanner || '').trim(),
          updatedAt: now,
          updatedBy: owner.id,
        };

        tx.set(ref, stripUndefined(nextSettings as unknown as Record<string, unknown>));
        const log = createLogRecord(
          owner,
          'settings_updated',
          'appSettings/global',
          `Updated application settings (${nextSettings.schoolName}, PayLater=${nextSettings.allowPayLaterRequests})`,
          now
        );
        tx.set(doc(db, 'activityLogs', log.id), log);

        return nextSettings;
      });
      return saved;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  // ==========================================
  // 11. REAL-TIME SUBSCRIPTIONS (WITH CLEANUP)
  // ==========================================

  static subscribeToUserProfile(
    userId: string,
    onData: (user: User | null) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    if (!isValidFirestoreId(userId)) {
      return () => {};
    }
    return onSnapshot(
      doc(db, 'users', userId),
      (snap) => {
        onData(snap.exists() ? (snap.data() as User) : null);
      },
      (err) => {
        if (onError) onError(err);
      }
    );
  }

  static subscribeToUserContentAccess(
    userId: string,
    onData: (grants: ContentAccessGrant[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    if (!isValidFirestoreId(userId)) {
      return () => {};
    }
    const q = query(collection(db, 'contentAccess'), where('userId', '==', userId), limit(200));
    return onSnapshot(
      q,
      (snap) => {
        const list: ContentAccessGrant[] = [];
        snap.forEach((d) => list.push(d.data() as ContentAccessGrant));
        onData(list);
      },
      (err) => {
        if (onError) onError(err);
      }
    );
  }

  static subscribeToUserAccessRequests(
    userId: string,
    onData: (requests: AccessRequest[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    if (!isValidFirestoreId(userId)) {
      return () => {};
    }
    const q = query(collection(db, 'accessRequests'), where('userId', '==', userId), limit(100));
    return onSnapshot(
      q,
      (snap) => {
        const list: AccessRequest[] = [];
        snap.forEach((d) => list.push(d.data() as AccessRequest));
        onData(list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      },
      (err) => {
        if (onError) onError(err);
      }
    );
  }

  static subscribeToPublicCatalog(
    isAdmin: boolean,
    onContent: (items: ContentItem[]) => void,
    onCourseLessons: (lessons: CourseLesson[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    const unsubContent = onSnapshot(
      query(collection(db, 'content'), limit(300)),
      (snap) => {
        if (snap.empty) {
          const starter = [...INITIAL_LESSONS, ...INITIAL_MANNERS, ...INITIAL_GAMES];
          onContent(starter.map((item) => sanitizeCatalogItemForViewer(item, isAdmin)));
          return;
        }
        const items: ContentItem[] = [];
        snap.forEach((d) => items.push(sanitizeCatalogItemForViewer(d.data() as ContentItem, isAdmin)));
        onContent(items);
      },
      (err) => {
        if (onError) onError(err);
      }
    );

    const unsubLessons = onSnapshot(
      query(collection(db, 'courseLessons'), limit(500)),
      (snap) => {
        const deleted = getDeletedCourseLessonIds();
        const merged = new Map<string, CourseLesson>();
        for (const starter of INITIAL_COURSE_LESSONS) {
          if (!deleted.has(starter.id)) merged.set(starter.id, starter);
        }
        snap.forEach((d) => {
          const lesson = d.data() as CourseLesson;
          if (lesson?.id && !deleted.has(lesson.id)) {
            merged.set(lesson.id, sanitizeCourseLessonForViewer(lesson, isAdmin));
          }
        });
        onCourseLessons(Array.from(merged.values()));
      },
      (err) => {
        if (onError) onError(err);
      }
    );

    return () => {
      unsubContent();
      unsubLessons();
    };
  }

  static subscribeToAppSettings(
    onData: (settings: AppSettings) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    return onSnapshot(
      doc(db, 'appSettings', 'global'),
      (snap) => {
        if (snap.exists()) {
          onData({ ...DEFAULT_APP_SETTINGS, ...(snap.data() as AppSettings) });
        } else {
          onData(DEFAULT_APP_SETTINGS);
        }
      },
      (err) => {
        if (onError) onError(err);
      }
    );
  }

  static subscribeToAdminDashboard(
    role: Role,
    callbacks: {
      onUsers?: (users: User[]) => void;
      onContent?: (content: ContentItem[]) => void;
      onCourseLessons?: (lessons: CourseLesson[]) => void;
      onContentAccess?: (grants: ContentAccessGrant[]) => void;
      onAccessRequests?: (requests: AccessRequest[]) => void;
      onPayments?: (payments: PaymentRecord[]) => void;
      onStaffInvitations?: (invitations: StaffInvitation[]) => void;
      onActivityLogs?: (logs: ActivityLog[]) => void;
      onAppSettings?: (settings: AppSettings) => void;
    },
    onError?: (collectionName: string, err: Error) => void
  ): Unsubscribe {
    const unsubs: Unsubscribe[] = [];
    const isOwner = role === 'owner';

    if (callbacks.onUsers) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), limit(300)),
          (snap) => {
            const list: User[] = [];
            snap.forEach((d) => list.push(d.data() as User));
            callbacks.onUsers?.(list);
          },
          (err) => onError?.('users', err)
        )
      );
    }

    if (callbacks.onContent) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'content'), limit(300)),
          (snap) => {
            const list: ContentItem[] = [];
            snap.forEach((d) => list.push(d.data() as ContentItem));
            callbacks.onContent?.(list);
          },
          (err) => onError?.('content', err)
        )
      );
    }

    if (callbacks.onCourseLessons) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'courseLessons'), limit(500)),
          (snap) => {
            const deleted = getDeletedCourseLessonIds();
            const merged = new Map<string, CourseLesson>();
            for (const starter of INITIAL_COURSE_LESSONS) {
              if (!deleted.has(starter.id)) merged.set(starter.id, starter);
            }
            snap.forEach((d) => {
              const lesson = d.data() as CourseLesson;
              if (lesson?.id && !deleted.has(lesson.id)) merged.set(lesson.id, lesson);
            });
            callbacks.onCourseLessons?.(Array.from(merged.values()));
          },
          (err) => onError?.('courseLessons', err)
        )
      );
    }

    if (callbacks.onContentAccess) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'contentAccess'), limit(400)),
          (snap) => {
            const list: ContentAccessGrant[] = [];
            snap.forEach((d) => list.push(d.data() as ContentAccessGrant));
            list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
            callbacks.onContentAccess?.(list);
          },
          (err) => onError?.('contentAccess', err)
        )
      );
    }

    if (callbacks.onAccessRequests) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'accessRequests'), limit(250)),
          (snap) => {
            const list: AccessRequest[] = [];
            snap.forEach((d) => list.push(d.data() as AccessRequest));
            list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
            callbacks.onAccessRequests?.(list);
          },
          (err) => onError?.('accessRequests', err)
        )
      );
    }

    if (callbacks.onPayments && (isOwner || role === 'payment_manager' || role === 'customer_support')) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'payments'), limit(300)),
          (snap) => {
            const list: PaymentRecord[] = [];
            snap.forEach((d) => list.push(d.data() as PaymentRecord));
            list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
            callbacks.onPayments?.(list);
          },
          (err) => onError?.('payments', err)
        )
      );
    }

    if (callbacks.onStaffInvitations && isOwner) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'staffInvitations'), limit(200)),
          (snap) => {
            const list: StaffInvitation[] = [];
            snap.forEach((d) => list.push(d.data() as StaffInvitation));
            list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
            callbacks.onStaffInvitations?.(list);
          },
          (err) => onError?.('staffInvitations', err)
        )
      );
    }

    if (callbacks.onActivityLogs) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'activityLogs'), orderBy('timestamp', 'desc'), limit(200)),
          (snap) => {
            const list: ActivityLog[] = [];
            snap.forEach((d) => list.push(d.data() as ActivityLog));
            callbacks.onActivityLogs?.(list);
          },
          (err) => onError?.('activityLogs', err)
        )
      );
    }

    if (callbacks.onAppSettings) {
      unsubs.push(this.subscribeToAppSettings(callbacks.onAppSettings, (err) => onError?.('appSettings', err)));
    }

    return () => {
      for (const unsub of unsubs) {
        unsub();
      }
    };
  }

  // ==========================================
  // 12. AUTOMATIC & MANUAL DATABASE SEEDING
  // ==========================================

  static async seedAllCollectionsIfEmpty(): Promise<{ seeded: boolean; counts: Record<string, number> }> {
    const counts: Record<string, number> = {
      courseLessons: 0,
      content: 0,
      protectedContent: 0,
      users: 0,
      accessRequests: 0,
      contentAccess: 0,
      payments: 0,
      staffInvitations: 0,
      activityLogs: 0,
      appSettings: 0,
    };

    const now = new Date().toISOString();

    try {
      const lessonsSnap = await getDocs(query(collection(db, 'courseLessons'), limit(5)));
      if (lessonsSnap.empty) {
        const deleted = getDeletedCourseLessonIds();
        const batch = writeBatch(db);
        for (const lesson of INITIAL_COURSE_LESSONS) {
          if (deleted.has(lesson.id)) continue;
          batch.set(doc(db, 'courseLessons', lesson.id), {
            ...lesson,
            createdAt: lesson.createdAt || now,
            updatedAt: now,
          });
          counts.courseLessons++;
        }
        await batch.commit();
      }

      const contentSnap = await getDocs(query(collection(db, 'content'), limit(5)));
      const allItems = [...INITIAL_LESSONS, ...INITIAL_MANNERS, ...INITIAL_GAMES];
      if (contentSnap.empty) {
        const batch = writeBatch(db);
        for (const item of allItems) {
          const itemWithTs = {
            ...item,
            createdAt: item.createdAt || now,
            updatedAt: item.updatedAt || now,
          };
          batch.set(doc(db, 'content', item.id), buildPublicContentDoc(itemWithTs));
          batch.set(
            doc(db, 'protectedContent', item.id),
            buildProtectedContentDoc(item.id, item.isPremium, now, {
              mediaUrl: item.mediaUrl,
              transcript: item.transcript,
              notes: item.notes,
              reflectionQuestions: item.reflectionQuestions,
              practicalExamples: item.practicalExamples,
              quizQuestions: item.quizQuestions,
            })
          );
          counts.content++;
          counts.protectedContent++;
        }
        await batch.commit();
      } else {
        // Ensure protectedContent exists for seeded items
        const protSnap = await getDocs(query(collection(db, 'protectedContent'), limit(5)));
        if (protSnap.empty) {
          const existingContentSnap = await getDocs(query(collection(db, 'content'), limit(300)));
          const batch = writeBatch(db);
          existingContentSnap.forEach((d) => {
            const c = d.data() as ContentItem;
            batch.set(
              doc(db, 'protectedContent', c.id),
              buildProtectedContentDoc(c.id, Boolean(c.isPremium), now, {
                mediaUrl: c.mediaUrl,
                transcript: c.transcript,
                notes: c.notes,
                reflectionQuestions: c.reflectionQuestions,
                practicalExamples: c.practicalExamples,
                quizQuestions: c.quizQuestions,
              })
            );
            counts.protectedContent++;
          });
          await batch.commit();
        }
      }

      const usersSnap = await getDocs(query(collection(db, 'users'), limit(5)));
      if (usersSnap.empty) {
        const batch = writeBatch(db);
        for (const user of INITIAL_USERS) {
          batch.set(doc(db, 'users', user.id), { ...user, updatedAt: now });
          counts.users++;
        }
        await batch.commit();
      }

      const reqSnap = await getDocs(query(collection(db, 'accessRequests'), limit(5)));
      if (reqSnap.empty) {
        const batch = writeBatch(db);
        for (const r of INITIAL_ACCESS_REQUESTS) {
          batch.set(doc(db, 'accessRequests', r.id), { ...r, updatedAt: r.reviewedAt || r.createdAt });
          counts.accessRequests++;
          if (r.status === 'approved') {
            const accessId = buildContentAccessId(r.userId, r.contentId);
            batch.set(doc(db, 'contentAccess', accessId), {
              id: accessId,
              userId: r.userId,
              userEmail: r.userEmail,
              userName: r.userName,
              contentId: r.contentId,
              contentTitle: r.contentTitle,
              category: r.category,
              status: 'active',
              source: 'request_approval',
              requestId: r.id,
              grantedBy: ROOT_OWNER_UID,
              grantedByName: r.reviewedBy || 'Administrator',
              grantedAt: r.reviewedAt || now,
              notes: r.reviewNotes || 'Seeded initial approval',
              updatedAt: now,
            });
            counts.contentAccess++;
          }
        }
        await batch.commit();
      }

      const paySnap = await getDocs(query(collection(db, 'payments'), limit(5)));
      if (paySnap.empty) {
        const batch = writeBatch(db);
        for (const p of INITIAL_PAYMENTS) {
          batch.set(doc(db, 'payments', p.id), { ...p, updatedAt: p.createdAt });
          counts.payments++;
        }
        await batch.commit();
      }

      const invSnap = await getDocs(query(collection(db, 'staffInvitations'), limit(5)));
      if (invSnap.empty) {
        const batch = writeBatch(db);
        for (const inv of INITIAL_STAFF_INVITATIONS) {
          batch.set(doc(db, 'staffInvitations', inv.id), { ...inv, updatedAt: inv.createdAt });
          counts.staffInvitations++;
        }
        await batch.commit();
      }

      const logsSnap = await getDocs(query(collection(db, 'activityLogs'), limit(5)));
      if (logsSnap.empty) {
        const batch = writeBatch(db);
        for (const l of INITIAL_ACTIVITY_LOGS) {
          batch.set(doc(db, 'activityLogs', l.id), l);
          counts.activityLogs++;
        }
        await batch.commit();
      }

      const settingsSnap = await getDoc(doc(db, 'appSettings', 'global'));
      if (!settingsSnap.exists()) {
        await setDoc(doc(db, 'appSettings', 'global'), {
          ...DEFAULT_APP_SETTINGS,
          updatedAt: now,
          updatedBy: ROOT_OWNER_UID,
        });
        counts.appSettings++;
      }

      const totalSeeded = Object.values(counts).reduce((a, b) => a + b, 0);
      return { seeded: totalSeeded > 0, counts };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'seedAllCollectionsIfEmpty');
    }
  }
}

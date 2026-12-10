/**
 * Firebase-Connected Architecture Interface for G.O. Speak and Sound English
 *
 * All administrative and user permission mutations await Cloud Firestore
 * server-confirmed transactions before updating client caches.
 */

import {
  ContentItem,
  ContentAccessGrant,
  AccessRequest,
  StaffInvitation,
  PaymentRecord,
  ActivityLog,
  AppSettings,
  User,
  UserProgress,
  CourseLesson,
  Role,
  ContentCategory,
} from '../types';
import {
  INITIAL_LESSONS,
  INITIAL_MANNERS,
  INITIAL_GAMES,
  INITIAL_ACCESS_REQUESTS,
  INITIAL_STAFF_INVITATIONS,
  INITIAL_PAYMENTS,
  INITIAL_ACTIVITY_LOGS,
  INITIAL_USERS,
  getStoredData,
  setStoredData,
} from '../storage';
import {
  INITIAL_COURSE_LESSONS,
  setCourseLessonsStore,
  addCourseLessonToStore,
  removeCourseLessonFromStore,
  getDeletedCourseLessonIds,
  recordDeletedCourseLessonId,
} from '../courseData';
import { FirestoreService, DEFAULT_APP_SETTINGS } from '../firestoreService';

export class FirebaseReadyService {
  // --- Content operations ---
  static getLessons(): ContentItem[] {
    return getStoredData<ContentItem[]>('lessons', INITIAL_LESSONS);
  }

  static saveLessons(items: ContentItem[]): void {
    setStoredData('lessons', items);
  }

  static getManners(): ContentItem[] {
    return getStoredData<ContentItem[]>('manners', INITIAL_MANNERS);
  }

  static saveManners(items: ContentItem[]): void {
    setStoredData('manners', items);
  }

  static getGames(): ContentItem[] {
    return getStoredData<ContentItem[]>('games', INITIAL_GAMES);
  }

  static saveGames(items: ContentItem[]): void {
    setStoredData('games', items);
  }

  static getAllContent(): ContentItem[] {
    return [...this.getLessons(), ...this.getManners(), ...this.getGames()];
  }

  static cacheContentList(items: ContentItem[]): void {
    const vLessons = items.filter((c) => c.category === 'video_lesson');
    const vManners = items.filter((c) => c.category === 'good_manners');
    const vGames = items.filter((c) => c.category === 'learning_game');
    this.saveLessons(vLessons);
    this.saveManners(vManners);
    this.saveGames(vGames);
  }

  static upsertLocalContent(item: ContentItem): void {
    if (item.category === 'video_lesson') {
      const current = [...this.getLessons()];
      const idx = current.findIndex((c) => c.id === item.id);
      if (idx >= 0) current[idx] = item;
      else current.unshift(item);
      this.saveLessons(current);
    } else if (item.category === 'good_manners') {
      const current = [...this.getManners()];
      const idx = current.findIndex((c) => c.id === item.id);
      if (idx >= 0) current[idx] = item;
      else current.unshift(item);
      this.saveManners(current);
    } else {
      const current = [...this.getGames()];
      const idx = current.findIndex((c) => c.id === item.id);
      if (idx >= 0) current[idx] = item;
      else current.unshift(item);
      this.saveGames(current);
    }
  }

  static async addOrUpdateContent(
    item: ContentItem,
    actor: User,
    expectedUpdatedAt?: string
  ): Promise<ContentItem> {
    const saved = await FirestoreService.saveContentItemTx(item, actor, expectedUpdatedAt);
    this.upsertLocalContent(saved);
    return saved;
  }

  static async togglePublishContent(
    item: ContentItem,
    actor: User,
    expectedUpdatedAt?: string
  ): Promise<ContentItem> {
    const nextPublished = !item.published;
    await FirestoreService.togglePublishContentTx(item.id, nextPublished, actor, expectedUpdatedAt);
    const updated = { ...item, published: nextPublished, updatedAt: new Date().toISOString() };
    this.upsertLocalContent(updated);
    return updated;
  }

  static async togglePremiumContent(item: ContentItem, actor: User): Promise<ContentItem> {
    const nextPremium = !item.isPremium;
    await FirestoreService.togglePremiumContentTx(item.id, nextPremium, actor, item);
    const updated = { ...item, isPremium: nextPremium, updatedAt: new Date().toISOString() };
    this.upsertLocalContent(updated);
    return updated;
  }

  static async deleteContent(contentId: string, actor: User): Promise<void> {
    await FirestoreService.deleteContentItemTx(contentId, actor);
    this.saveLessons(this.getLessons().filter((i) => i.id !== contentId));
    this.saveManners(this.getManners().filter((i) => i.id !== contentId));
    this.saveGames(this.getGames().filter((i) => i.id !== contentId));
  }

  // --- Authoritative Per-User Content Access ---
  static getContentAccessCache(): ContentAccessGrant[] {
    return getStoredData<ContentAccessGrant[]>('content_access', []);
  }

  static saveContentAccessCache(grants: ContentAccessGrant[]): void {
    setStoredData('content_access', grants);
  }

  static async grantContentAccess(params: {
    user: Pick<User, 'id' | 'displayName' | 'email'>;
    content: { id: string; title: string; category?: ContentCategory | 'course_lesson' };
    actor: User;
    source?: ContentAccessGrant['source'];
    requestId?: string;
    notes?: string;
    expectedUpdatedAt?: string;
  }): Promise<ContentAccessGrant> {
    const saved = await FirestoreService.grantContentAccessTx(params);
    const current = this.getContentAccessCache().filter((g) => g.id !== saved.id);
    current.unshift(saved);
    this.saveContentAccessCache(current);
    return saved;
  }

  static async revokeContentAccess(params: {
    userId: string;
    contentId: string;
    actor: User;
    notes?: string;
    requestId?: string;
    userMeta?: { displayName?: string; email?: string; contentTitle?: string; category?: ContentCategory | 'course_lesson' };
    expectedUpdatedAt?: string;
  }): Promise<ContentAccessGrant> {
    const updated = await FirestoreService.revokeContentAccessTx(params);
    const current = this.getContentAccessCache().filter((g) => g.id !== updated.id);
    current.unshift(updated);
    this.saveContentAccessCache(current);
    return updated;
  }

  // --- Access Requests operations ---
  static getAccessRequests(): AccessRequest[] {
    return getStoredData<AccessRequest[]>('requests', INITIAL_ACCESS_REQUESTS);
  }

  static saveAccessRequestsCache(reqs: AccessRequest[]): void {
    setStoredData('requests', reqs);
  }

  static async submitAccessRequest(
    user: User,
    content: ContentItem,
    message: string
  ): Promise<AccessRequest> {
    const newReq = await FirestoreService.submitAccessRequestTx(user, content, message);
    const current = this.getAccessRequests().filter((r) => r.id !== newReq.id);
    current.unshift(newReq);
    setStoredData('requests', current);
    return newReq;
  }

  static async reviewAccessRequest(
    requestId: string,
    newStatus: 'approved' | 'declined',
    reviewer: User,
    notes?: string,
    expectedUpdatedAt?: string,
    expectedStatus?: AccessRequest['status']
  ): Promise<{ request: AccessRequest; grant: ContentAccessGrant }> {
    const result = await FirestoreService.reviewAccessRequestTx({
      requestId,
      status: newStatus,
      actor: reviewer,
      reviewNotes: notes,
      expectedUpdatedAt,
      expectedStatus,
    });

    const currentReqs = this.getAccessRequests().filter((r) => r.id !== result.request.id);
    currentReqs.unshift(result.request);
    setStoredData('requests', currentReqs);

    const currentGrants = this.getContentAccessCache().filter((g) => g.id !== result.grant.id);
    currentGrants.unshift(result.grant);
    this.saveContentAccessCache(currentGrants);

    return result;
  }

  // --- Staff Invitations ---
  static getStaffInvitations(): StaffInvitation[] {
    return getStoredData<StaffInvitation[]>('staff', INITIAL_STAFF_INVITATIONS);
  }

  static async inviteStaff(
    email: string,
    role: 'content_manager' | 'customer_support' | 'payment_manager',
    owner: User
  ): Promise<StaffInvitation> {
    const newInv = await FirestoreService.inviteStaffTx(email, role, owner);
    const current = this.getStaffInvitations().filter((i) => i.id !== newInv.id);
    current.unshift(newInv);
    setStoredData('staff', current);
    return newInv;
  }

  static async revokeStaffInvitation(
    invitationId: string,
    owner: User,
    expectedUpdatedAt?: string
  ): Promise<void> {
    await FirestoreService.revokeStaffInvitationTx(invitationId, owner, expectedUpdatedAt);
    const current = this.getStaffInvitations().map((i) =>
      i.id === invitationId ? { ...i, status: 'revoked' as const, updatedAt: new Date().toISOString() } : i
    );
    setStoredData('staff', current);
  }

  // --- Payments ---
  static getPayments(): PaymentRecord[] {
    return getStoredData<PaymentRecord[]>('payments', INITIAL_PAYMENTS);
  }

  static async recordPayment(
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
    const created = await FirestoreService.recordPaymentTx(payload, actor);
    const current = this.getPayments().filter((p) => p.id !== created.id);
    current.unshift(created);
    setStoredData('payments', current);
    return created;
  }

  static async updatePaymentStatus(
    paymentId: string,
    status: 'verified' | 'failed',
    actor: User,
    expectedUpdatedAt?: string
  ): Promise<void> {
    await FirestoreService.updatePaymentStatusTx(paymentId, status, actor, expectedUpdatedAt);
    const current = this.getPayments().map((p) =>
      p.id === paymentId
        ? { ...p, status, verifiedBy: actor.id, updatedAt: new Date().toISOString() }
        : p
    );
    setStoredData('payments', current);
  }

  // --- Activity Logs ---
  static getActivityLogs(): ActivityLog[] {
    return getStoredData<ActivityLog[]>('logs', INITIAL_ACTIVITY_LOGS);
  }

  // --- Users ---
  static getUsers(): User[] {
    return getStoredData<User[]>('users', INITIAL_USERS);
  }

  static async createOrUpdateUser(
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
    const saved = await FirestoreService.createOrUpdateUserTx(payload, actor);
    const users = this.getUsers().filter((u) => u.id !== saved.id);
    users.unshift(saved);
    setStoredData('users', users);
    return saved;
  }

  static async updateUserStatus(
    userId: string,
    newStatus: 'active' | 'suspended',
    actor: User,
    expectedUpdatedAt?: string
  ): Promise<void> {
    await FirestoreService.updateUserStatusTx(userId, newStatus, actor, expectedUpdatedAt);
    const users = this.getUsers().map((u) =>
      u.id === userId ? { ...u, status: newStatus, updatedAt: new Date().toISOString() } : u
    );
    setStoredData('users', users);
  }

  static async updateUserRole(
    userId: string,
    newRole: User['role'],
    actor: User,
    expectedUpdatedAt?: string
  ): Promise<void> {
    await FirestoreService.updateUserRoleTx(userId, newRole, actor, expectedUpdatedAt);
    const users = this.getUsers().map((u) =>
      u.id === userId ? { ...u, role: newRole, updatedAt: new Date().toISOString() } : u
    );
    setStoredData('users', users);
  }

  // --- User Progress ---
  static getUserProgress(userId: string): UserProgress {
    const stored = getStoredData<UserProgress | null>('progress_' + userId, null);
    if (stored) {
      if (!stored.courseLessonProgress) stored.courseLessonProgress = {};
      return stored;
    }
    return {
      userId,
      completedLessonIds: [],
      bookmarkedLessonIds: [],
      inProgressLessonIds: [],
      courseLessonProgress: {},
      gameScores: {},
    };
  }

  static saveUserProgress(progress: UserProgress): void {
    setStoredData('progress_' + progress.userId, progress);
    FirestoreService.saveUserProgress(progress).catch(() => {});
  }

  // --- School Course Lessons ---
  static getCourseLessons(): CourseLesson[] {
    const deleted = getDeletedCourseLessonIds();
    const stored = getStoredData<CourseLesson[]>('course_lessons', INITIAL_COURSE_LESSONS);
    return stored.filter((l) => !deleted.has(l.id));
  }

  static saveCourseLessons(items: CourseLesson[]): void {
    const deleted = getDeletedCourseLessonIds();
    const filtered = items.filter((l) => !deleted.has(l.id));
    setStoredData('course_lessons', filtered);
    setCourseLessonsStore(filtered);
  }

  static async addOrUpdateCourseLesson(
    lesson: CourseLesson,
    actor: User,
    expectedUpdatedAt?: string
  ): Promise<CourseLesson> {
    const saved = await FirestoreService.saveCourseLessonTx(lesson, actor, expectedUpdatedAt);
    const current = this.getCourseLessons();
    const idx = current.findIndex((l) => l.id === saved.id);
    if (idx >= 0) current[idx] = saved;
    else current.push(saved);
    this.saveCourseLessons(current);
    addCourseLessonToStore(saved);
    return saved;
  }

  static async deleteCourseLesson(lessonId: string, actor: User): Promise<void> {
    await FirestoreService.deleteCourseLessonTx(lessonId, actor);
    recordDeletedCourseLessonId(lessonId);
    const deleted = getDeletedCourseLessonIds();
    const current = this.getCourseLessons().filter((l) => l.id !== lessonId && !deleted.has(l.id));
    this.saveCourseLessons(current);
    removeCourseLessonFromStore(lessonId);
  }

  // --- App Settings ---
  static getAppSettings(): AppSettings {
    return getStoredData<AppSettings>('app_settings', DEFAULT_APP_SETTINGS);
  }

  static async saveAppSettings(
    settings: AppSettings,
    owner: User,
    expectedUpdatedAt?: string
  ): Promise<AppSettings> {
    const saved = await FirestoreService.saveAppSettingsTx(settings, owner, expectedUpdatedAt);
    setStoredData('app_settings', saved);
    return saved;
  }

  /**
   * Role-scoped pull from Cloud Firestore. Non-admins never query admin-only collections.
   */
  static async syncWithFirestore(options?: {
    isAdmin?: boolean;
    role?: Role;
    currentUid?: string;
  }): Promise<void> {
    const isAdmin = Boolean(options?.isAdmin);
    const role = options?.role || 'guest';
    const currentUid = options?.currentUid;

    try {
      const content = await FirestoreService.getContent(isAdmin);
      if (content && content.length > 0) {
        this.cacheContentList(content);
      }

      const courseLessons = await FirestoreService.getCourseLessons();
      if (courseLessons) {
        this.saveCourseLessons(courseLessons);
      }

      const appSettings = await FirestoreService.getAppSettings();
      setStoredData('app_settings', appSettings);

      if (currentUid && currentUid !== 'guest') {
        const grants = isAdmin
          ? await FirestoreService.getAllContentAccess()
          : await FirestoreService.getUserContentAccess(currentUid);
        this.saveContentAccessCache(grants);

        const reqs = await FirestoreService.getAccessRequests(isAdmin, currentUid);
        this.saveAccessRequestsCache(reqs);
      }

      if (isAdmin) {
        const users = await FirestoreService.getUsers();
        setStoredData('users', users);

        if (role === 'owner' || role === 'payment_manager' || role === 'customer_support') {
          const payments = await FirestoreService.getPayments();
          setStoredData('payments', payments);
        }

        if (role === 'owner') {
          const staff = await FirestoreService.getStaffInvitations();
          setStoredData('staff', staff);
        }

        const logs = await FirestoreService.getActivityLogs();
        setStoredData('logs', logs);
      }
    } catch (err) {
      console.warn('Firestore scoped sync warning:', err);
    }
  }
}

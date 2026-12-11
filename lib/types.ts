export type Role =
  | 'guest'
  | 'student'
  | 'content_manager'
  | 'customer_support'
  | 'payment_manager'
  | 'owner';

export type ContentCategory = 'video_lesson' | 'good_manners' | 'learning_game';
export type LearningLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export type ThemePreference = 'light' | 'dark' | 'system';

export interface User {
  id: string;
  displayName: string;
  email: string;
  role: Role;
  status: 'active' | 'suspended';
  createdAt: string;
  updatedAt?: string;
  avatar?: string;
  photoUrl?: string;
  learningLevel?: LearningLevel;
  themePreference?: ThemePreference;
}

export interface ContentItem {
  id: string;
  title: string;
  slug: string;
  description: string;
  category: ContentCategory;
  thumbnail: string;
  mediaUrl?: string;
  isPremium: boolean;
  level: LearningLevel;
  durationMinutes?: number;
  published: boolean;
  topic: string;
  objectives?: string[];
  notes?: string[];
  transcript?: string;
  reflectionQuestions?: string[];
  practicalExamples?: {
    good: string;
    avoid: string;
  }[];
  quizQuestions?: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }[];
  createdAt: string;
  updatedAt: string;
  viewCount: number;
}

export interface ProtectedContent {
  id: string;
  contentId: string;
  isPremium: boolean;
  mediaUrl?: string;
  transcript?: string;
  notes?: string[];
  reflectionQuestions?: string[];
  practicalExamples?: {
    good: string;
    avoid: string;
  }[];
  quizQuestions?: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }[];
  updatedAt: string;
}

export interface ContentAccessGrant {
  id: string;
  userId: string;
  userEmail?: string;
  userName?: string;
  contentId: string;
  contentTitle?: string;
  category?: ContentCategory | 'course_lesson';
  status: 'active' | 'revoked';
  source: 'admin_grant' | 'request_approval' | 'payment';
  requestId?: string;
  grantedBy: string;
  grantedByName?: string;
  grantedAt: string;
  revokedBy?: string;
  revokedByName?: string;
  revokedAt?: string;
  notes?: string;
  updatedAt: string;
}

export interface AccessRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  contentId: string;
  contentTitle: string;
  category: ContentCategory;
  message: string;
  status: 'pending' | 'approved' | 'declined';
  createdAt: string;
  updatedAt?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNotes?: string;
}

export interface StaffInvitation {
  id: string;
  email: string;
  role: 'content_manager' | 'customer_support' | 'payment_manager';
  status: 'pending' | 'accepted' | 'revoked';
  createdAt: string;
  updatedAt?: string;
  expiresAt: string;
  invitedBy: string;
}

export interface PaymentRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  provider: 'bank_transfer' | 'card' | 'mobile_money';
  providerRef: string;
  amount: number;
  currency: string;
  status: 'verified' | 'pending' | 'failed';
  createdAt: string;
  updatedAt?: string;
  verifiedBy?: string;
  notes?: string;
}

export interface ActivityLog {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  actionType:
    | 'content_created'
    | 'content_updated'
    | 'content_deleted'
    | 'content_published'
    | 'content_unpublished'
    | 'access_reviewed'
    | 'access_granted'
    | 'access_revoked'
    | 'staff_invited'
    | 'staff_revoked'
    | 'payment_verified'
    | 'user_created'
    | 'user_status_changed'
    | 'settings_updated';
  affectedRecord: string;
  details: string;
  timestamp: string;
}

export interface AppSettings {
  id: string;
  schoolName: string;
  supportEmail: string;
  defaultCurrency: string;
  allowPayLaterRequests: boolean;
  requireAuthForFreePreviews?: boolean;
  announcementBanner?: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface CourseProgressRecord {
  percent: number;
  completed: boolean;
  lastWatchedAt: string;
}

export interface LastWatchedLesson {
  classId: SchoolClassId;
  termId: TermId;
  weekNumber: number;
  lessonId: string;
  lessonTitle: string;
  timestamp: string;
  progressPercent: number;
}

export interface UserProgress {
  userId: string;
  completedLessonIds: string[];
  bookmarkedLessonIds: string[];
  inProgressLessonIds: { id: string; percent: number }[];
  courseLessonProgress?: Record<string, CourseProgressRecord>;
  lastWatchedLesson?: LastWatchedLesson;
  gameScores: {
    word_match?: number;
    grammar_challenge?: number;
    spelling_challenge?: number;
  };
}

export type SchoolClassId =
  | 'reception-1'
  | 'reception-2'
  | 'nursery-1'
  | 'nursery-2'
  | 'year-1'
  | 'year-2'
  | 'year-3'
  | 'year-4'
  | 'year-5'
  | 'year-6'
  | 'year-7'
  | 'year-8'
  | 'year-9'
  | 'year-10'
  | 'year-11'
  | 'year-12';

export type TermId = 'first-term' | 'second-term' | 'third-term';

export interface SchoolClass {
  id: SchoolClassId;
  name: string;
  stage: 'Early Years' | 'Primary' | 'Junior Secondary' | 'Senior Secondary';
  ageRange: string;
  description: string;
  badgeLabel: string;
  themeGradient: string;
  iconName: string;
  order: number;
}

export interface CourseTerm {
  id: TermId;
  name: 'First Term' | 'Second Term' | 'Third Term';
  termNumber: 1 | 2 | 3;
  description: string;
  themeColor: string;
}

export interface CourseWeek {
  weekNumber: number;
  title: string;
  isMidTermBreak: boolean;
  summary: string;
  optionalActivity?: {
    title: string;
    description: string;
    type: 'revision' | 'phonics_drill' | 'rhyme_practice';
  };
}

export interface CourseLesson {
  id: string;
  classId: SchoolClassId;
  termId: TermId;
  weekNumber: number;
  lessonOrder: number;
  lessonNumber?: number;
  title: string;
  slug: string;
  description: string;
  thumbnail: string;
  thumbnailUrl?: string;
  videoUrl?: string;
  videoDuration?: string;
  durationMinutes: number;
  durationSeconds?: number;
  isPremium: boolean;
  isPublished?: boolean;
  topic: string;
  objectives?: string[];
  learningObjectives?: string[];
  notes?: string[];
  keyVocabulary?: string[];
  practicePrompt?: string;
  quizQuestions?: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }[];
  createdAt: string;
  updatedAt?: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'warning' | 'error' | 'info';
  title: string;
  message?: string;
}

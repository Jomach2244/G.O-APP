'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import {
  LayoutDashboard,
  Film,
  Users,
  FileCheck,
  CreditCard,
  UserCheck,
  History,
  Plus,
  CheckCircle2,
  Lock,
  Unlock,
  Edit2,
  Trash2,
  Shield,
  ArrowLeft,
  Heart,
  Database,
  RefreshCw,
  Gamepad2,
  GraduationCap,
  MoreHorizontal,
  X,
  ExternalLink,
  LogIn,
  KeyRound,
  Settings,
  AlertCircle,
  ShieldOff,
  UserPlus,
} from 'lucide-react';
import { auth } from '@/lib/firebase';
import { useAuth } from '@/lib/authContext';
import { FirebaseReadyService } from '@/lib/firebase-ready/firebaseService';
import {
  FirestoreService,
  DEFAULT_APP_SETTINGS,
  extractFriendlyFirestoreError,
  sanitizeSafeUrl,
} from '@/lib/firestoreService';
import {
  ContentItem,
  ContentAccessGrant,
  AccessRequest,
  StaffInvitation,
  PaymentRecord,
  ActivityLog,
  User,
  CourseLesson,
  AppSettings,
  ContentCategory,
  DetectedVideoMetadata,
  LearningLevel,
  LessonAiMetadata,
  Role,
} from '@/lib/types';
import {
  isConfiguredNextImageUrl,
  parseVideoSource,
  toStoredVideoMetadata,
  VideoInspectionResponse,
} from '@/lib/videoUtils';
import { soundFx } from '@/lib/soundEffects';
import { AppMascot } from '@/components/app/AppMascot';
import ThemeToggle from '@/components/app/ThemeToggle';
import CourseLessonsAdminTab from './CourseLessonsAdminTab';
import AiLessonGeneratorPanel, { ApprovedMaterialsPatch } from './AiLessonGeneratorPanel';
import VideoUrlInputSection from './VideoUrlInputSection';

type AdminSection =
  | 'overview'
  | 'course_lessons'
  | 'content'
  | 'good_manners'
  | 'games'
  | 'access_grants'
  | 'requests'
  | 'payments'
  | 'users'
  | 'staff'
  | 'settings'
  | 'logs';

const SECTION_LABELS: Record<AdminSection, string> = {
  overview: 'Overview',
  course_lessons: 'Curriculum',
  content: 'Catalog & Videos',
  good_manners: 'Good Manners',
  games: 'Games Lab',
  access_grants: 'Content Access',
  requests: 'Access Requests',
  payments: 'Payments',
  users: 'Users',
  staff: 'Staff Team',
  settings: 'App Settings',
  logs: 'Audit Logs',
};

interface AdminDashboardProps {
  onBackToApp?: () => void;
}

export default function AdminDashboard({ onBackToApp }: AdminDashboardProps) {
  const router = useRouter();
  const { currentUser, role, authLoading, addToast, logout } = useAuth();
  const [activeSection, setActiveSection] = useState<AdminSection>('overview');
  const [isMobileMoreOpen, setIsMobileMoreOpen] = useState(false);

  // Live Firestore-synchronized collections
  const [lessons, setLessons] = useState<ContentItem[]>(() => FirebaseReadyService.getLessons());
  const [manners, setManners] = useState<ContentItem[]>(() => FirebaseReadyService.getManners());
  const [games, setGames] = useState<ContentItem[]>(() => FirebaseReadyService.getGames());
  const [courseLessons, setCourseLessons] = useState<CourseLesson[]>(() =>
    FirebaseReadyService.getCourseLessons()
  );
  const [contentGrants, setContentGrants] = useState<ContentAccessGrant[]>(() =>
    FirebaseReadyService.getContentAccessCache()
  );
  const [requests, setRequests] = useState<AccessRequest[]>(() =>
    FirebaseReadyService.getAccessRequests()
  );
  const [payments, setPayments] = useState<PaymentRecord[]>(() =>
    FirebaseReadyService.getPayments()
  );
  const [staff, setStaff] = useState<StaffInvitation[]>(() =>
    FirebaseReadyService.getStaffInvitations()
  );
  const [logs, setLogs] = useState<ActivityLog[]>(() => FirebaseReadyService.getActivityLogs());
  const [users, setUsers] = useState<User[]>(() => FirebaseReadyService.getUsers());
  const [appSettings, setAppSettings] = useState<AppSettings>(() =>
    FirebaseReadyService.getAppSettings()
  );

  // Real-time listener status & sync state
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isSyncingFirestore, setIsSyncingFirestore] = useState(false);

  // Filter states
  const [contentCategoryFilter, setContentCategoryFilter] = useState<'all' | ContentCategory>('all');
  const [mannersLevelFilter, setMannersLevelFilter] = useState<'all' | LearningLevel>('all');
  const [mannersTierFilter, setMannersTierFilter] = useState<'all' | 'free' | 'premium'>('all');

  const [gamesLevelFilter, setGamesLevelFilter] = useState<'all' | LearningLevel>('all');
  const [gamesTierFilter, setGamesTierFilter] = useState<'all' | 'free' | 'premium'>('all');

  const [grantFilter, setGrantFilter] = useState<'all' | 'active' | 'revoked'>('all');
  const [requestFilter, setRequestFilter] = useState<'all' | 'pending' | 'approved' | 'declined'>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'verified' | 'pending' | 'failed'>('all');

  // Operation loading guards (prevents duplicate submissions)
  const [togglingContentId, setTogglingContentId] = useState<string | null>(null);
  const [isSavingContent, setIsSavingContent] = useState(false);
  const [contentModalError, setContentModalError] = useState('');
  const [deletingContentItem, setDeletingContentItem] = useState<ContentItem | null>(null);
  const [isDeletingContent, setIsDeletingContent] = useState(false);

  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [reviewingRequest, setReviewingRequest] = useState<AccessRequest | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [isReviewingRequest, setIsReviewingRequest] = useState(false);

  // Grant / Revoke Content Access modal
  const [isGrantModalOpen, setIsGrantModalOpen] = useState(false);
  const [grantUserId, setGrantUserId] = useState('');
  const [grantContentId, setGrantContentId] = useState('');
  const [grantNotes, setGrantNotes] = useState('');
  const [isSavingGrant, setIsSavingGrant] = useState(false);
  const [busyGrantId, setBusyGrantId] = useState<string | null>(null);

  // Content Editor modal state
  const [isContentModalOpen, setIsContentModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Partial<ContentItem> | null>(null);
  const [contentVideoFile, setContentVideoFile] = useState<File | null>(null);
  const [goodExampleDraft, setGoodExampleDraft] = useState('');
  const [avoidExampleDraft, setAvoidExampleDraft] = useState('');
  const [reflectionPromptDraft, setReflectionPromptDraft] = useState('');

  // Staff modal state
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'content_manager' | 'customer_support' | 'payment_manager'>('content_manager');
  const [isSendingInvite, setIsSendingInvite] = useState(false);
  const [revokingInviteId, setRevokingInviteId] = useState<string | null>(null);

  // User Create / Edit modal state
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [userForm, setUserForm] = useState<{
    displayName: string;
    email: string;
    role: Role;
    status: 'active' | 'suspended';
    learningLevel: LearningLevel;
  }>({
    displayName: '',
    email: '',
    role: 'student',
    status: 'active',
    learningLevel: 'Beginner',
  });
  const [isSavingUser, setIsSavingUser] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  // Payment Create modal state
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentForm, setPaymentForm] = useState<{
    userId: string;
    provider: PaymentRecord['provider'];
    providerRef: string;
    amount: string;
    currency: string;
    status: PaymentRecord['status'];
    notes: string;
  }>({
    userId: '',
    provider: 'bank_transfer',
    providerRef: '',
    amount: '25',
    currency: 'USD',
    status: 'verified',
    notes: '',
  });
  const [isRecordingPayment, setIsRecordingPayment] = useState(false);
  const [busyPaymentId, setBusyPaymentId] = useState<string | null>(null);

  // Application Settings form state
  const [settingsForm, setSettingsForm] = useState<AppSettings>(appSettings);
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  const isActiveAdminAccount = currentUser?.status === 'active';
  const isOwner = Boolean(isActiveAdminAccount && role === 'owner');
  const isContentManager = Boolean(isActiveAdminAccount && (role === 'content_manager' || isOwner));
  const isSupport = Boolean(
    isActiveAdminAccount &&
      (role === 'customer_support' || role === 'content_manager' || role === 'payment_manager' || isOwner)
  );
  const isFinance = Boolean(isActiveAdminAccount && (role === 'payment_manager' || isOwner));
  const hasAdminAccess = isOwner || isContentManager || isSupport || isFinance;

  // Real-time Firestore listener subscription with full unmount cleanup
  useEffect(() => {
    if (!hasAdminAccess || !currentUser?.id) return;
    let mounted = true;

    const unsubscribe = FirestoreService.subscribeToAdminDashboard(
      role,
      {
        onUsers: (liveUsers) => {
          if (!mounted) return;
          setSyncError(null);
          setUsers(liveUsers);
        },
        onContent: (liveContent) => {
          if (!mounted) return;
          setSyncError(null);
          FirebaseReadyService.cacheContentList(liveContent);
          setLessons(liveContent.filter((c) => c.category === 'video_lesson'));
          setManners(liveContent.filter((c) => c.category === 'good_manners'));
          setGames(liveContent.filter((c) => c.category === 'learning_game'));
        },
        onCourseLessons: (liveCourseLessons) => {
          if (!mounted) return;
          FirebaseReadyService.saveCourseLessons(liveCourseLessons);
          setCourseLessons(liveCourseLessons);
        },
        onContentAccess: (liveGrants) => {
          if (!mounted) return;
          FirebaseReadyService.saveContentAccessCache(liveGrants);
          setContentGrants(liveGrants);
        },
        onAccessRequests: (liveRequests) => {
          if (!mounted) return;
          FirebaseReadyService.saveAccessRequestsCache(liveRequests);
          setRequests(liveRequests);
        },
        onPayments: (livePayments) => {
          if (!mounted) return;
          setPayments(livePayments);
        },
        onStaffInvitations: (liveStaff) => {
          if (!mounted) return;
          setStaff(liveStaff);
        },
        onActivityLogs: (liveLogs) => {
          if (!mounted) return;
          setLogs(liveLogs);
        },
        onAppSettings: (liveSettings) => {
          if (!mounted) return;
          setAppSettings(liveSettings);
          setSettingsForm(liveSettings);
        },
      },
      (colName, err) => {
        if (!mounted) return;
        console.warn(`Admin real-time listener error (${colName}):`, err);
        setSyncError(`Firestore listener warning on ${colName}: ${extractFriendlyFirestoreError(err)}`);
      }
    );

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [hasAdminAccess, role, currentUser?.id]);

  const allContent = useMemo(() => [...lessons, ...manners, ...games], [lessons, manners, games]);

  const grantableTargets = useMemo(() => {
    const catalogTargets = allContent.map((c) => ({
      id: c.id,
      title: c.title,
      category: c.category as ContentCategory | 'course_lesson',
      isPremium: c.isPremium,
    }));
    const courseTargets = courseLessons.map((cl) => ({
      id: cl.id,
      title: `[Curriculum] ${cl.title}`,
      category: 'course_lesson' as const,
      isPremium: cl.isPremium,
    }));
    return [...catalogTargets, ...courseTargets];
  }, [allContent, courseLessons]);

  const refreshLocalSnapshots = () => {
    setLessons(FirebaseReadyService.getLessons());
    setManners(FirebaseReadyService.getManners());
    setGames(FirebaseReadyService.getGames());
    setCourseLessons(FirebaseReadyService.getCourseLessons());
    setContentGrants(FirebaseReadyService.getContentAccessCache());
    setRequests(FirebaseReadyService.getAccessRequests());
    setPayments(FirebaseReadyService.getPayments());
    setStaff(FirebaseReadyService.getStaffInvitations());
    setLogs(FirebaseReadyService.getActivityLogs());
    setUsers(FirebaseReadyService.getUsers());
    setAppSettings(FirebaseReadyService.getAppSettings());
  };

  useEffect(() => {
    if (!authLoading && !currentUser) {
      router.replace('/login?redirect=/admin');
    }
  }, [authLoading, currentUser, router]);

  // Loading or redirecting unauthenticated visitors to /login
  if (authLoading || !currentUser) {
    return (
      <div className="min-h-screen bg-[#F6F4FB] dark:bg-[#0D0B14] flex items-center justify-center p-6 text-center transition-colors">
        <div className="w-full max-w-sm bg-white dark:bg-[#171324] rounded-3xl p-7 border border-[#E4DFEF] dark:border-[#2E2646] space-y-4">
          <AppMascot mood="happy" size="md" className="mx-auto" />
          <div className="space-y-1">
            <h1 className="font-display font-extrabold text-base text-[#1E162B] dark:text-[#F4F1FA]">
              {authLoading ? 'Checking Admin Session...' : 'Redirecting to Sign In...'}
            </h1>
            <p className="text-xs text-[#6B607C] dark:text-[#A79BBF]">
              Administrator authentication is required to access the Admin Console.
            </p>
          </div>
          <div className="w-full h-2 bg-[#F0EDF8] dark:bg-[#221C36] rounded-full overflow-hidden">
            <div className="h-full w-2/3 bg-[#6D28D9] rounded-full animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  // Dedicated RBAC access gate for authenticated non-admin or suspended accounts
  if (!hasAdminAccess) {
    return (
      <div className="min-h-screen bg-[#F6F4FB] dark:bg-[#0D0B14] flex items-center justify-center p-5 transition-colors">
        <div className="max-w-md w-full bg-white dark:bg-[#171324] rounded-3xl p-7 border-2 border-[#E4DFEF] dark:border-[#2E2646] text-center space-y-5">
          <div className="flex justify-end">
            <ThemeToggle variant="icon" />
          </div>
          <div className="w-16 h-16 rounded-2xl bg-[#EDE9FE] dark:bg-[#2E1F5E] text-[#6D28D9] dark:text-[#C4B5FD] flex items-center justify-center mx-auto">
            <Shield className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display font-extrabold text-xl text-[#1E162B] dark:text-[#F4F1FA]">
              Admin Console Access Restricted
            </h1>
            <p className="text-xs text-[#6B607C] dark:text-[#A79BBF] leading-relaxed">
              This dedicated workspace is restricted to active authorized school owners and staff members.
            </p>
          </div>

          <div className="p-3.5 bg-[#F6F4FB] dark:bg-[#221C36] rounded-2xl border border-[#E4DFEF] dark:border-[#2E2646] text-xs text-[#6B607C] dark:text-[#A79BBF]">
            Signed in as:{' '}
            <strong className="text-[#1E162B] dark:text-[#F4F1FA]">
              {`${currentUser.email} (${role.replace('_', ' ')} · ${currentUser.status})`}
            </strong>
          </div>

          <div className="space-y-2.5">
            <button
              onClick={async () => {
                soundFx.playClick();
                await logout();
                router.replace('/login?redirect=/admin');
              }}
              className="w-full py-3 bg-[#6D28D9] hover:bg-[#5B21B6] text-white font-bold text-xs rounded-2xl border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-[2px] flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign Out &amp; Switch to Admin Account</span>
            </button>

            {onBackToApp ? (
              <button
                onClick={onBackToApp}
                className="w-full py-3 bg-white dark:bg-[#221C36] hover:bg-[#FAF9FD] dark:hover:bg-[#2A2342] text-[#1E162B] dark:text-[#F4F1FA] font-bold text-xs rounded-2xl border-2 border-[#E4DFEF] dark:border-[#3D325B] flex items-center justify-center gap-2 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Return to Student App</span>
              </button>
            ) : (
              <Link
                href="/"
                className="w-full py-3 bg-white dark:bg-[#221C36] hover:bg-[#FAF9FD] dark:hover:bg-[#2A2342] text-[#1E162B] dark:text-[#F4F1FA] font-bold text-xs rounded-2xl border-2 border-[#E4DFEF] dark:border-[#3D325B] flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Return to Student App</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  const filteredContent = allContent.filter(
    (c) => contentCategoryFilter === 'all' || c.category === contentCategoryFilter
  );

  const filteredManners = manners.filter((m) => {
    if (mannersLevelFilter !== 'all' && m.level !== mannersLevelFilter) return false;
    if (mannersTierFilter === 'free' && m.isPremium) return false;
    if (mannersTierFilter === 'premium' && !m.isPremium) return false;
    return true;
  });

  const filteredGames = games.filter((g) => {
    if (gamesLevelFilter !== 'all' && g.level !== gamesLevelFilter) return false;
    if (gamesTierFilter === 'free' && g.isPremium) return false;
    if (gamesTierFilter === 'premium' && !g.isPremium) return false;
    return true;
  });

  const filteredGrants = contentGrants.filter(
    (g) => grantFilter === 'all' || g.status === grantFilter
  );

  const activeGrantsCount = contentGrants.filter((g) => g.status === 'active').length;

  const filteredRequests = requests.filter(
    (r) => requestFilter === 'all' || r.status === requestFilter
  );
  const pendingRequestsCount = requests.filter((r) => r.status === 'pending').length;

  const filteredPayments = payments.filter(
    (p) => paymentFilter === 'all' || p.status === paymentFilter
  );

  // ==========================================
  // HANDLERS (All await Firestore confirmation)
  // ==========================================

  const handleSyncFirestore = async () => {
    if (!currentUser || isSyncingFirestore) return;
    setIsSyncingFirestore(true);
    setSyncError(null);
    try {
      await FirebaseReadyService.syncWithFirestore({
        isAdmin: true,
        role,
        currentUid: currentUser.id,
      });
      refreshLocalSnapshots();
      addToast('success', 'Firestore Synced', 'All collections refreshed from Cloud Firestore.');
    } catch (err) {
      const msg = extractFriendlyFirestoreError(err, 'Could not refresh from Cloud Firestore.');
      setSyncError(msg);
      addToast('error', 'Sync Failed', msg);
    } finally {
      setIsSyncingFirestore(false);
    }
  };

  const handleSeedFirestore = async () => {
    if (!isOwner || isSyncingFirestore || !currentUser) return;
    setIsSyncingFirestore(true);
    try {
      const res = await FirestoreService.seedAllCollectionsIfEmpty();
      await FirebaseReadyService.syncWithFirestore({
        isAdmin: true,
        role,
        currentUid: currentUser.id,
      });
      refreshLocalSnapshots();
      if (res.seeded) {
        addToast('success', 'Database Seeded', 'Initialized catalog, curriculum, and permissions in Firestore.');
      } else {
        addToast('info', 'Already Populated', 'Cloud Firestore already contains active records.');
      }
    } catch (err) {
      addToast('error', 'Seed Failed', extractFriendlyFirestoreError(err));
    } finally {
      setIsSyncingFirestore(false);
    }
  };

  const openEditContentModal = async (item: ContentItem) => {
    setContentModalError('');
    setContentVideoFile(null);
    setEditingItem(item);
    setGoodExampleDraft(item.practicalExamples?.[0]?.good || '');
    setAvoidExampleDraft(item.practicalExamples?.[0]?.avoid || '');
    setReflectionPromptDraft(item.reflectionQuestions?.[0] || '');
    setIsContentModalOpen(true);

    // Fetch latest protectedContent fields if available so admin never overwrites protected scenarios/media
    try {
      const prot = await FirestoreService.getAuthorizedContentPayload(item.id);
      if (prot) {
        setEditingItem((prev) =>
          prev && prev.id === item.id
            ? {
                ...prev,
                mediaUrl: prot.mediaUrl ?? prev.mediaUrl,
                notes: prot.notes ?? prev.notes,
                structuredNotes: prot.structuredNotes ?? prev.structuredNotes,
                keyVocabulary: prot.keyVocabulary ?? prev.keyVocabulary,
                vocabularyItems: prot.vocabularyItems ?? prev.vocabularyItems,
                transcript: prot.transcript ?? prev.transcript,
                practicalExamples: prot.practicalExamples ?? prev.practicalExamples,
                reflectionQuestions: prot.reflectionQuestions ?? prev.reflectionQuestions,
                quizQuestions: prot.quizQuestions ?? prev.quizQuestions,
                assessmentQuestions: prot.assessmentQuestions ?? prev.assessmentQuestions,
              }
            : prev
        );
        if (prot.practicalExamples?.[0]) {
          setGoodExampleDraft(prot.practicalExamples[0].good || '');
          setAvoidExampleDraft(prot.practicalExamples[0].avoid || '');
        }
        if (prot.reflectionQuestions?.[0]) {
          setReflectionPromptDraft(prot.reflectionQuestions[0] || '');
        }
      }
    } catch {
      // Non-blocking: admin already has catalog item loaded
    }
  };

  const openCreateContentModal = (category: ContentCategory) => {
    setContentModalError('');
    setContentVideoFile(null);
    setEditingItem({
      id: `item-${Date.now().toString().slice(-6)}`,
      title: '',
      category,
      level: 'Beginner',
      durationMinutes: category === 'good_manners' ? 10 : 8,
      published: true,
      isPremium: false,
      topic:
        category === 'good_manners'
          ? 'Social Etiquette & Courtesy'
          : category === 'learning_game'
          ? 'Vocabulary & Memory'
          : 'Phonics & Speech',
      description: '',
      mediaUrl: '',
    });
    setGoodExampleDraft('');
    setAvoidExampleDraft('');
    setReflectionPromptDraft('');
    setIsContentModalOpen(true);
  };

  const handleApplyCatalogApprovedMaterials = (patch: ApprovedMaterialsPatch) => {
    setEditingItem((prev) =>
      prev
        ? {
            ...prev,
            ...(patch.objectives ? { objectives: patch.objectives } : {}),
            ...(patch.vocabularyItems ? { vocabularyItems: patch.vocabularyItems } : {}),
            ...(patch.keyVocabulary ? { keyVocabulary: patch.keyVocabulary } : {}),
            ...(patch.structuredNotes ? { structuredNotes: patch.structuredNotes } : {}),
            ...(patch.notes ? { notes: patch.notes } : {}),
            ...(patch.assessmentQuestions ? { assessmentQuestions: patch.assessmentQuestions } : {}),
            ...(patch.quizQuestions ? { quizQuestions: patch.quizQuestions } : {}),
          }
        : prev
    );
  };

  const handleTogglePublish = async (item: ContentItem) => {
    if (!currentUser || togglingContentId) return;
    setTogglingContentId(item.id);
    try {
      const updated = await FirebaseReadyService.togglePublishContent(
        item,
        currentUser,
        item.updatedAt
      );
      addToast('success', updated.published ? 'Published' : 'Moved to Draft', `"${item.title}" saved.`);
    } catch (err) {
      addToast('error', 'Update Failed', extractFriendlyFirestoreError(err));
    } finally {
      setTogglingContentId(null);
    }
  };

  const handleTogglePremium = async (item: ContentItem) => {
    if (!currentUser || togglingContentId) return;
    setTogglingContentId(item.id);
    try {
      const updated = await FirebaseReadyService.togglePremiumContent(item, currentUser);
      addToast(
        'info',
        updated.isPremium ? 'Marked as Premium' : 'Marked as Free Preview',
        `"${item.title}" access tier updated in Firestore.`
      );
    } catch (err) {
      addToast('error', 'Update Failed', extractFriendlyFirestoreError(err));
    } finally {
      setTogglingContentId(null);
    }
  };

  const confirmDeleteContent = async () => {
    if (!deletingContentItem || !currentUser || isDeletingContent) return;
    setIsDeletingContent(true);
    const itemToDelete = deletingContentItem;
    try {
      await FirebaseReadyService.deleteContent(itemToDelete.id, currentUser);
      setDeletingContentItem(null);
      addToast('success', 'Content Deleted', `Removed "${itemToDelete.title}" from Firestore.`);
    } catch (err) {
      addToast('error', 'Delete Failed', extractFriendlyFirestoreError(err));
    } finally {
      setIsDeletingContent(false);
    }
  };

  const handleSaveContent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !editingItem || isSavingContent) return;
    setContentModalError('');

    if (!editingItem.title?.trim()) {
      setContentModalError('Title is required.');
      return;
    }

    setIsSavingContent(true);
    try {
      const cat = editingItem.category || 'video_lesson';
      const rawMediaInput = (editingItem.mediaUrl || '').trim();
      let effectiveMeta = editingItem.videoMetadata;
      let parsedVideo = parseVideoSource(rawMediaInput, effectiveMeta);

      if (
        rawMediaInput &&
        parsedVideo.playbackMethod === 'invalid' &&
        parsedVideo.needsServerInspection &&
        auth.currentUser
      ) {
        try {
          const idToken = await auth.currentUser.getIdToken();
          const res = await fetch('/api/video/inspect', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({ url: rawMediaInput }),
          });
          const inspected = (await res.json()) as VideoInspectionResponse;
          effectiveMeta = toStoredVideoMetadata(parsedVideo, inspected);
          parsedVideo = parseVideoSource(rawMediaInput, effectiveMeta);
        } catch {
          // Fall through to validation error below
        }
      }

      if (
        rawMediaInput &&
        (parsedVideo.playbackMethod === 'invalid' || effectiveMeta?.accessible === false)
      ) {
        const msg =
          effectiveMeta?.statusMessage ||
          parsedVideo.errorMessage ||
          'This video URL is invalid, private, or cannot be played.';
        setContentModalError(msg);
        addToast('error', 'Invalid Video Link', msg);
        return;
      }

      const cleanMediaUrl = rawMediaInput
        ? sanitizeSafeUrl(parsedVideo.normalizedUrl || parsedVideo.originalUrl || rawMediaInput)
        : '';

      const baseStoredMeta = rawMediaInput ? toStoredVideoMetadata(parsedVideo) : undefined;
      const resolvedVideoMetadata: DetectedVideoMetadata | undefined = baseStoredMeta
        ? effectiveMeta && effectiveMeta.normalizedUrl === baseStoredMeta.normalizedUrl
          ? { ...baseStoredMeta, ...effectiveMeta }
          : baseStoredMeta
        : undefined;

      const candidateParsedThumb =
        resolvedVideoMetadata?.thumbnailUrl || parsedVideo.thumbnailUrl;
      const safeParsedThumb = isConfiguredNextImageUrl(candidateParsedThumb)
        ? candidateParsedThumb
        : undefined;

      const defaultThumbnail =
        cat === 'good_manners'
          ? '/images/category_good_manners.jpg'
          : cat === 'learning_game'
          ? '/images/category_learning_games.jpg'
          : safeParsedThumb || '/images/category_video_lessons.jpg';

      const cleanThumb = editingItem.thumbnail
        ? sanitizeSafeUrl(editingItem.thumbnail)
        : defaultThumbnail;

      let practicalExamples = editingItem.practicalExamples;
      if (goodExampleDraft.trim() || avoidExampleDraft.trim()) {
        const rest = (editingItem.practicalExamples || []).slice(1);
        practicalExamples = [
          {
            good: goodExampleDraft.trim() || 'Use kind, respectful words.',
            avoid: avoidExampleDraft.trim() || 'Avoid interrupting or speaking harshly.',
          },
          ...rest,
        ];
      }

      let reflectionQuestions = editingItem.reflectionQuestions;
      if (reflectionPromptDraft.trim()) {
        const rest = (editingItem.reflectionQuestions || []).slice(1);
        reflectionQuestions = [reflectionPromptDraft.trim(), ...rest];
      }

      const completeItem: ContentItem = {
        id: editingItem.id || `item-${Date.now().toString().slice(-6)}`,
        title: editingItem.title.trim(),
        slug: editingItem.title
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, ''),
        description: editingItem.description?.trim() || '',
        category: cat,
        thumbnail: cleanThumb,
        mediaUrl: cleanMediaUrl,
        videoMetadata: resolvedVideoMetadata,
        isPremium: Boolean(editingItem.isPremium),
        level: editingItem.level || 'Beginner',
        durationMinutes: Math.max(1, Number(editingItem.durationMinutes) || 8),
        published: editingItem.published ?? true,
        topic: editingItem.topic?.trim() || 'General Learning',
        objectives: editingItem.objectives || ['Understand core principles and practice'],
        notes: editingItem.notes || ['Practice pronunciation and manners daily'],
        structuredNotes: editingItem.structuredNotes,
        keyVocabulary: editingItem.keyVocabulary,
        vocabularyItems: editingItem.vocabularyItems,
        practicalExamples,
        reflectionQuestions,
        quizQuestions: editingItem.quizQuestions,
        assessmentQuestions: editingItem.assessmentQuestions,
        aiMetadata: editingItem.aiMetadata,
        transcript: editingItem.transcript,
        createdAt: editingItem.createdAt || new Date().toISOString(),
        updatedAt: editingItem.updatedAt || editingItem.createdAt || new Date().toISOString(),
        viewCount: editingItem.viewCount || 0,
      };

      const saved = await FirebaseReadyService.addOrUpdateContent(
        completeItem,
        currentUser,
        editingItem.updatedAt
      );
      setIsContentModalOpen(false);
      setEditingItem(null);
      addToast('success', 'Content Saved', `Persisted "${saved.title}" to Firestore.`);
    } catch (err) {
      const friendly = extractFriendlyFirestoreError(err, 'Could not save content item.');
      setContentModalError(friendly);
      addToast('error', 'Save Failed', friendly);
    } finally {
      setIsSavingContent(false);
    }
  };

  const openGrantAccessModal = (preselectedContentId?: string, preselectedUserId?: string) => {
    const defaultUser = preselectedUserId || users[0]?.id || '';
    const defaultContent = preselectedContentId || manners[0]?.id || grantableTargets[0]?.id || '';
    setGrantUserId(defaultUser);
    setGrantContentId(defaultContent);
    setGrantNotes('');
    setIsGrantModalOpen(true);
  };

  const handleSubmitGrantAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !isSupport || isSavingGrant) return;

    const targetUser = users.find((u) => u.id === grantUserId);
    const targetContent = grantableTargets.find((c) => c.id === grantContentId);
    if (!targetUser || !targetContent) {
      addToast('error', 'Selection Required', 'Select both a user account and content item.');
      return;
    }

    setIsSavingGrant(true);
    try {
      const existingGrant = contentGrants.find(
        (g) => g.userId === targetUser.id && g.contentId === targetContent.id
      );

      await FirebaseReadyService.grantContentAccess({
        user: targetUser,
        content: {
          id: targetContent.id,
          title: targetContent.title.replace(/^\[Curriculum\]\s*/, ''),
          category: targetContent.category,
        },
        actor: currentUser,
        source: 'admin_grant',
        notes: grantNotes || 'Granted via Admin Console',
        expectedUpdatedAt: existingGrant?.updatedAt,
      });

      setIsGrantModalOpen(false);
      setGrantNotes('');
      addToast(
        'success',
        'Access Granted',
        `${targetUser.displayName} now has immediate access to "${targetContent.title}".`
      );
    } catch (err) {
      addToast('error', 'Grant Failed', extractFriendlyFirestoreError(err));
    } finally {
      setIsSavingGrant(false);
    }
  };

  const handleToggleExistingGrant = async (grant: ContentAccessGrant) => {
    if (!currentUser || !isSupport || busyGrantId) return;
    setBusyGrantId(grant.id);
    try {
      if (grant.status === 'active') {
        await FirebaseReadyService.revokeContentAccess({
          userId: grant.userId,
          contentId: grant.contentId,
          actor: currentUser,
          requestId: grant.requestId,
          notes: 'Revoked via Admin Console',
          expectedUpdatedAt: grant.updatedAt,
        });
        addToast(
          'warning',
          'Access Revoked',
          `Removed access to "${grant.contentTitle || grant.contentId}" for ${grant.userName || grant.userEmail}.`
        );
      } else {
        await FirebaseReadyService.grantContentAccess({
          user: {
            id: grant.userId,
            displayName: grant.userName || 'Student',
            email: grant.userEmail || '',
          },
          content: {
            id: grant.contentId,
            title: grant.contentTitle || grant.contentId,
            category: grant.category,
          },
          actor: currentUser,
          source: 'admin_grant',
          requestId: grant.requestId,
          notes: 'Re-activated via Admin Console',
          expectedUpdatedAt: grant.updatedAt,
        });
        addToast(
          'success',
          'Access Restored',
          `Re-granted "${grant.contentTitle || grant.contentId}" to ${grant.userName || grant.userEmail}.`
        );
      }
    } catch (err) {
      addToast('error', 'Permission Update Failed', extractFriendlyFirestoreError(err));
    } finally {
      setBusyGrantId(null);
    }
  };

  const handleReview = async (status: 'approved' | 'declined') => {
    if (!reviewingRequest || !currentUser || isReviewingRequest) return;
    setIsReviewingRequest(true);
    try {
      await FirebaseReadyService.reviewAccessRequest(
        reviewingRequest.id,
        status,
        currentUser,
        reviewNotes,
        reviewingRequest.updatedAt || reviewingRequest.reviewedAt,
        reviewingRequest.status
      );
      setIsReviewModalOpen(false);
      setReviewingRequest(null);
      setReviewNotes('');
      addToast(
        status === 'approved' ? 'success' : 'warning',
        status === 'approved' ? 'Access Approved & Unlocked' : 'Access Declined / Revoked',
        `${reviewingRequest.userName} (${reviewingRequest.contentTitle})`
      );
    } catch (err) {
      addToast('error', 'Review Failed', extractFriendlyFirestoreError(err));
    } finally {
      setIsReviewingRequest(false);
    }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !isOwner || isSendingInvite) return;
    if (!inviteEmail.trim() || !inviteEmail.includes('@')) {
      addToast('error', 'Invalid Email', 'Please provide a valid staff email.');
      return;
    }

    setIsSendingInvite(true);
    try {
      await FirebaseReadyService.inviteStaff(inviteEmail.trim(), inviteRole, currentUser);
      setIsStaffModalOpen(false);
      setInviteEmail('');
      addToast('success', 'Invitation Saved', `Invited ${inviteEmail.trim()} as ${inviteRole.replace('_', ' ')}.`);
    } catch (err) {
      addToast('error', 'Invitation Failed', extractFriendlyFirestoreError(err));
    } finally {
      setIsSendingInvite(false);
    }
  };

  const handleRevokeStaff = async (inv: StaffInvitation) => {
    if (!currentUser || !isOwner || revokingInviteId) return;
    setRevokingInviteId(inv.id);
    try {
      await FirebaseReadyService.revokeStaffInvitation(inv.id, currentUser, inv.updatedAt);
      addToast('warning', 'Invitation Revoked', `${inv.email} invitation revoked.`);
    } catch (err) {
      addToast('error', 'Revoke Failed', extractFriendlyFirestoreError(err));
    } finally {
      setRevokingInviteId(null);
    }
  };

  const openCreateUserModal = () => {
    setEditingUser(null);
    setUserForm({
      displayName: '',
      email: '',
      role: 'student',
      status: 'active',
      learningLevel: 'Beginner',
    });
    setIsUserModalOpen(true);
  };

  const openEditUserModal = (u: User) => {
    setEditingUser(u);
    setUserForm({
      displayName: u.displayName,
      email: u.email,
      role: u.role,
      status: u.status,
      learningLevel: u.learningLevel || 'Beginner',
    });
    setIsUserModalOpen(true);
  };

  const handleSaveUserModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !isOwner || isSavingUser) return;
    setIsSavingUser(true);
    try {
      const saved = await FirebaseReadyService.createOrUpdateUser(
        {
          id: editingUser?.id,
          displayName: userForm.displayName,
          email: userForm.email,
          role: userForm.role,
          status: userForm.status,
          learningLevel: userForm.learningLevel,
          expectedUpdatedAt: editingUser?.updatedAt,
        },
        currentUser
      );
      setIsUserModalOpen(false);
      setEditingUser(null);
      addToast('success', editingUser ? 'User Updated' : 'User Created', `${saved.displayName} saved in Firestore.`);
    } catch (err) {
      addToast('error', 'User Save Failed', extractFriendlyFirestoreError(err));
    } finally {
      setIsSavingUser(false);
    }
  };

  const handleToggleUserStatus = async (u: User) => {
    if (!currentUser || !isOwner || busyUserId) return;
    if (u.id === currentUser.id) return;
    const nextStatus = u.status === 'active' ? 'suspended' : 'active';
    setBusyUserId(u.id);
    try {
      await FirebaseReadyService.updateUserStatus(u.id, nextStatus, currentUser, u.updatedAt);
      addToast('info', `User ${nextStatus === 'active' ? 'Activated' : 'Suspended'}`, u.displayName);
    } catch (err) {
      addToast('error', 'Status Update Failed', extractFriendlyFirestoreError(err));
    } finally {
      setBusyUserId(null);
    }
  };

  const handleUpdateUserRole = async (u: User, nextRole: Role) => {
    if (!currentUser || !isOwner || busyUserId) return;
    if (u.id === currentUser.id || u.role === nextRole) return;
    setBusyUserId(u.id);
    try {
      await FirebaseReadyService.updateUserRole(u.id, nextRole, currentUser, u.updatedAt);
      addToast('success', 'Role Updated', `${u.displayName} is now ${nextRole.replace('_', ' ')}.`);
    } catch (err) {
      addToast('error', 'Role Update Failed', extractFriendlyFirestoreError(err));
    } finally {
      setBusyUserId(null);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !isFinance || isRecordingPayment) return;
    const student = users.find((u) => u.id === paymentForm.userId);
    if (!student) {
      addToast('error', 'Select Student', 'Choose a student account for this payment.');
      return;
    }

    setIsRecordingPayment(true);
    try {
      const created = await FirebaseReadyService.recordPayment(
        {
          user: student,
          provider: paymentForm.provider,
          providerRef: paymentForm.providerRef,
          amount: Number(paymentForm.amount),
          currency: paymentForm.currency,
          status: paymentForm.status,
          notes: paymentForm.notes,
        },
        currentUser
      );
      setIsPaymentModalOpen(false);
      setPaymentForm({
        userId: users[0]?.id || '',
        provider: 'bank_transfer',
        providerRef: '',
        amount: '25',
        currency: appSettings.defaultCurrency || 'USD',
        status: 'verified',
        notes: '',
      });
      addToast('success', 'Payment Recorded', `Saved ${created.providerRef} (${created.currency} ${created.amount}).`);
    } catch (err) {
      addToast('error', 'Payment Save Failed', extractFriendlyFirestoreError(err));
    } finally {
      setIsRecordingPayment(false);
    }
  };

  const handlePaymentAction = async (p: PaymentRecord, status: 'verified' | 'failed') => {
    if (!currentUser || !isFinance || busyPaymentId) return;
    setBusyPaymentId(p.id);
    try {
      await FirebaseReadyService.updatePaymentStatus(p.id, status, currentUser, p.updatedAt);
      addToast(
        status === 'verified' ? 'success' : 'warning',
        status === 'verified' ? 'Payment Verified' : 'Payment Marked Failed',
        p.providerRef
      );
    } catch (err) {
      addToast('error', 'Payment Update Failed', extractFriendlyFirestoreError(err));
    } finally {
      setBusyPaymentId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !isOwner || isSavingSettings) return;
    setIsSavingSettings(true);
    try {
      const saved = await FirebaseReadyService.saveAppSettings(
        settingsForm,
        currentUser,
        appSettings.updatedAt
      );
      setAppSettings(saved);
      setSettingsForm(saved);
      addToast('success', 'Settings Saved', 'Application settings updated in Firestore.');
    } catch (err) {
      addToast('error', 'Settings Save Failed', extractFriendlyFirestoreError(err));
    } finally {
      setIsSavingSettings(false);
    }
  };

  const switchSection = (section: AdminSection) => {
    soundFx.playClick();
    setActiveSection(section);
    setIsMobileMoreOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Build visible nav items based on RBAC
  const navItems: {
    id: AdminSection;
    label: string;
    icon: React.FC<{ className?: string }>;
    accent: string;
    activeClass: string;
    count?: number;
  }[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: LayoutDashboard,
      accent: 'text-[#6D28D9] dark:text-[#C4B5FD]',
      activeClass: 'bg-[#EDE9FE] dark:bg-[#2E1F5E] border-[#C4B5FD] dark:border-[#6D28D9] text-[#5B21B6] dark:text-[#EDE9FE]',
    },
    ...(isContentManager
      ? [
          {
            id: 'course_lessons' as AdminSection,
            label: 'Curriculum',
            icon: GraduationCap,
            accent: 'text-[#0284C7] dark:text-[#7DD3FC]',
            activeClass: 'bg-[#E0F2FE] dark:bg-[#0C4A6E]/55 border-[#7DD3FC] dark:border-[#0284C7] text-[#0369A1] dark:text-[#BAE6FD]',
          },
          {
            id: 'content' as AdminSection,
            label: 'Catalog & Videos',
            icon: Film,
            accent: 'text-[#6D28D9] dark:text-[#C4B5FD]',
            activeClass: 'bg-[#EDE9FE] dark:bg-[#2E1F5E] border-[#C4B5FD] dark:border-[#6D28D9] text-[#5B21B6] dark:text-[#EDE9FE]',
            count: allContent.length,
          },
          {
            id: 'good_manners' as AdminSection,
            label: 'Good Manners',
            icon: Heart,
            accent: 'text-[#E11D48] dark:text-[#FDA4AF]',
            activeClass: 'bg-[#FFE4E6] dark:bg-[#881337]/50 border-[#FDA4AF] dark:border-[#E11D48] text-[#BE123C] dark:text-[#FECDD3]',
            count: manners.length,
          },
          {
            id: 'games' as AdminSection,
            label: 'Games Lab',
            icon: Gamepad2,
            accent: 'text-[#059669] dark:text-[#6EE7B7]',
            activeClass: 'bg-[#D1FAE5] dark:bg-[#064E3B]/55 border-[#6EE7B7] dark:border-[#059669] text-[#047857] dark:text-[#A7F3D0]',
            count: games.length,
          },
        ]
      : []),
    ...(isSupport
      ? [
          {
            id: 'access_grants' as AdminSection,
            label: 'Content Access',
            icon: KeyRound,
            accent: 'text-[#6D28D9] dark:text-[#C4B5FD]',
            activeClass: 'bg-[#EDE9FE] dark:bg-[#2E1F5E] border-[#C4B5FD] dark:border-[#6D28D9] text-[#5B21B6] dark:text-[#EDE9FE]',
            count: activeGrantsCount,
          },
          {
            id: 'requests' as AdminSection,
            label: 'Access Requests',
            icon: FileCheck,
            accent: 'text-[#D97706] dark:text-[#FCD34D]',
            activeClass: 'bg-[#FEF3C7] dark:bg-[#78350F]/45 border-[#FCD34D] dark:border-[#D97706] text-[#B45309] dark:text-[#FDE68A]',
            count: pendingRequestsCount > 0 ? pendingRequestsCount : undefined,
          },
        ]
      : []),
    ...(isFinance
      ? [
          {
            id: 'payments' as AdminSection,
            label: 'Payments',
            icon: CreditCard,
            accent: 'text-[#059669] dark:text-[#6EE7B7]',
            activeClass: 'bg-[#D1FAE5] dark:bg-[#064E3B]/55 border-[#6EE7B7] dark:border-[#059669] text-[#047857] dark:text-[#A7F3D0]',
          },
        ]
      : []),
    ...(isOwner
      ? [
          {
            id: 'users' as AdminSection,
            label: 'Users',
            icon: Users,
            accent: 'text-[#6D28D9] dark:text-[#C4B5FD]',
            activeClass: 'bg-[#EDE9FE] dark:bg-[#2E1F5E] border-[#C4B5FD] dark:border-[#6D28D9] text-[#5B21B6] dark:text-[#EDE9FE]',
            count: users.length,
          },
          {
            id: 'staff' as AdminSection,
            label: 'Staff Team',
            icon: UserCheck,
            accent: 'text-[#0284C7] dark:text-[#7DD3FC]',
            activeClass: 'bg-[#E0F2FE] dark:bg-[#0C4A6E]/55 border-[#7DD3FC] dark:border-[#0284C7] text-[#0369A1] dark:text-[#BAE6FD]',
          },
          {
            id: 'settings' as AdminSection,
            label: 'App Settings',
            icon: Settings,
            accent: 'text-[#6D28D9] dark:text-[#C4B5FD]',
            activeClass: 'bg-[#EDE9FE] dark:bg-[#2E1F5E] border-[#C4B5FD] dark:border-[#6D28D9] text-[#5B21B6] dark:text-[#EDE9FE]',
          },
        ]
      : []),
    {
      id: 'logs',
      label: 'Audit Logs',
      icon: History,
      accent: 'text-[#6B607C] dark:text-[#A79BBF]',
      activeClass: 'bg-[#F0EDF8] dark:bg-[#221C36] border-[#D8D0E8] dark:border-[#3D325B] text-[#1E162B] dark:text-[#F4F1FA]',
    },
  ];

  const primaryMobileIds: AdminSection[] = ['overview', 'good_manners', 'access_grants', 'requests'];
  const mobilePrimaryItems = navItems
    .filter((item) => primaryMobileIds.includes(item.id))
    .slice(0, 4);
  const mobileMoreItems = navItems.filter(
    (item) => !mobilePrimaryItems.some((m) => m.id === item.id)
  );

  return (
    <div className="min-h-screen bg-[#F6F4FB] dark:bg-[#0D0B14] text-[#1E162B] dark:text-[#F4F1FA] flex flex-row font-sans antialiased">
      {/* 1. Desktop Persistent Admin App Rail */}
      <aside className="hidden md:flex flex-col w-20 lg:w-64 bg-white dark:bg-[#171324] border-r border-[#E4DFEF] dark:border-[#2E2646] h-screen sticky top-0 shrink-0 select-none z-30">
        <div className="p-3 lg:px-5 lg:py-4 flex items-center justify-center lg:justify-between border-b border-[#F0EDF8] dark:border-[#26203B]">
          <button
            onClick={() => switchSection('overview')}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <AppMascot mood="happy" size="sm" />
            <div className="hidden lg:block min-w-0">
              <div className="font-display font-extrabold text-base tracking-tight text-[#6D28D9] dark:text-[#C4B5FD] leading-none">
                Admin Console
              </div>
              <div className="text-[11px] font-medium text-[#6B607C] dark:text-[#A79BBF] mt-0.5 capitalize truncate">
                {role.replace('_', ' ')}
              </div>
            </div>
          </button>
        </div>

        <nav className="flex-1 px-2.5 lg:px-3.5 py-3.5 space-y-1 overflow-y-auto no-scrollbar">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                onClick={() => switchSection(item.id)}
                title={item.label}
                className={`w-full flex items-center justify-center lg:justify-between gap-2.5 px-2.5 lg:px-3.5 py-2.5 rounded-2xl border-2 text-xs font-bold transition-all cursor-pointer active:scale-[0.98] ${
                  isActive
                    ? item.activeClass
                    : 'border-transparent text-[#6B607C] dark:text-[#A79BBF] hover:bg-[#F6F4FB] dark:hover:bg-[#221C36] hover:text-[#1E162B] dark:hover:text-[#F4F1FA]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`w-4.5 h-4.5 shrink-0 ${isActive ? '' : item.accent}`} />
                  <span className="hidden lg:inline truncate">{item.label}</span>
                </div>
                {item.count !== undefined && (
                  <span className="hidden lg:inline font-mono tabular-nums text-[11px] opacity-80">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-2.5 lg:p-3.5 border-t border-[#F0EDF8] dark:border-[#26203B] space-y-2">
          <div className="hidden lg:flex items-center gap-2.5 px-2 py-1.5">
            <div className="w-8 h-8 rounded-xl bg-[#6D28D9] text-white flex items-center justify-center font-display font-bold text-xs shrink-0">
              {currentUser?.displayName?.[0]?.toUpperCase() || 'A'}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#1E162B] dark:text-[#F4F1FA] truncate">
                {currentUser?.displayName}
              </div>
              <div className="text-[10px] text-[#6B607C] dark:text-[#A79BBF] truncate">{currentUser?.email}</div>
            </div>
          </div>

          <ThemeToggle variant="sidebar" />

          {onBackToApp ? (
            <button
              onClick={onBackToApp}
              className="w-full py-2.5 px-3 bg-[#F6F4FB] dark:bg-[#221C36] hover:bg-[#EDE9FE] dark:hover:bg-[#2E1F5E] text-[#1E162B] dark:text-[#F4F1FA] rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0 text-[#6D28D9] dark:text-[#C4B5FD]" />
              <span className="hidden lg:inline">Student App</span>
            </button>
          ) : (
            <Link
              href="/"
              className="w-full py-2.5 px-3 bg-[#F6F4FB] dark:bg-[#221C36] hover:bg-[#EDE9FE] dark:hover:bg-[#2E1F5E] text-[#1E162B] dark:text-[#F4F1FA] rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <ArrowLeft className="w-4 h-4 shrink-0 text-[#6D28D9] dark:text-[#C4B5FD]" />
              <span className="hidden lg:inline">Student App</span>
            </Link>
          )}
        </div>
      </aside>

      {/* 2. Main Admin Viewport */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Sticky 3-Zone Top Bar */}
        <header className="sticky top-0 z-30 h-14 bg-[#F6F4FB]/92 dark:bg-[#0D0B14]/90 backdrop-blur-md border-b border-[#E4DFEF] dark:border-[#2E2646] px-3.5 sm:px-6 flex items-center justify-between gap-2 select-none">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/"
              className="md:hidden w-9 h-9 rounded-xl bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#2E2646] flex items-center justify-center text-[#6D28D9] dark:text-[#C4B5FD] shrink-0 active:scale-95"
              title="Return to Student App"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="min-w-0 flex items-center gap-1.5 text-sm sm:text-base font-display font-extrabold text-[#1E162B] dark:text-[#F4F1FA] truncate">
              <span className="hidden sm:inline text-[#6B607C] dark:text-[#A79BBF] font-semibold">Admin</span>
              <span className="hidden sm:inline text-[#6B607C] dark:text-[#A79BBF]">/</span>
              <span className="truncate">{SECTION_LABELS[activeSection]}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle variant="icon" className="bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#2E2646]" />

            <button
              onClick={handleSyncFirestore}
              disabled={isSyncingFirestore}
              className="h-9 px-3 bg-white dark:bg-[#171324] hover:bg-[#FAF9FD] dark:hover:bg-[#221C36] text-[#1E162B] dark:text-[#F4F1FA] border border-[#E4DFEF] dark:border-[#2E2646] rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
              title="Sync Firestore collections"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#6D28D9] dark:text-[#C4B5FD] ${isSyncingFirestore ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Sync</span>
            </button>

            {isOwner && (
              <button
                onClick={handleSeedFirestore}
                disabled={isSyncingFirestore}
                className="h-9 px-3 bg-[#6D28D9] hover:bg-[#5B21B6] text-white rounded-xl text-xs font-bold border-b-2 border-[#4C1D95] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                <Database className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Seed Data</span>
              </button>
            )}

            <Link
              href="/"
              className="hidden sm:inline-flex md:hidden h-9 px-3 bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#2E2646] rounded-xl text-xs font-bold text-[#6D28D9] dark:text-[#C4B5FD] items-center gap-1.5 whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>App</span>
            </Link>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 p-3.5 sm:p-6 pb-24 md:pb-10 max-w-6xl w-full mx-auto space-y-4">
          {syncError && (
            <div className="p-3.5 rounded-2xl bg-[#FFE4E6] dark:bg-[#881337]/40 border-2 border-rose-200 dark:border-[#BE123C]/60 text-rose-900 dark:text-[#FDA4AF] text-xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-semibold">
                <AlertCircle className="w-4 h-4 text-[#E11D48] dark:text-[#FDA4AF] shrink-0" />
                <span>{syncError}</span>
              </div>
              <button
                onClick={() => setSyncError(null)}
                className="text-xs font-bold underline shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14 }}
            >
              {/* SECTION 1: OVERVIEW */}
              {activeSection === 'overview' && (
                <div className="space-y-5">
                  <div className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-[#ECFDF5] dark:bg-[#064E3B]/45 text-[#059669] dark:text-[#6EE7B7] flex items-center justify-center shrink-0">
                        <Database className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-display font-extrabold text-sm sm:text-base text-[#1E162B] dark:text-[#F4F1FA]">
                          Cloud Firestore Real-Time Sync Active
                        </div>
                        <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] font-mono truncate">
                          {activeGrantsCount} active content grants · {pendingRequestsCount} pending requests
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {isSupport && (
                        <button
                          onClick={() => switchSection('access_grants')}
                          className="px-4 py-2.5 min-h-[42px] bg-[#F6F4FB] dark:bg-[#221C36] hover:bg-[#EDE9FE] dark:hover:bg-[#2E1F5E] text-[#5B21B6] dark:text-[#C4B5FD] text-xs font-bold rounded-2xl border border-[#DDD6FE] dark:border-[#3D325B] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <KeyRound className="w-4 h-4" />
                          <span>Grant / Revoke Access</span>
                        </button>
                      )}
                      {isContentManager && (
                        <button
                          onClick={() => switchSection('course_lessons')}
                          className="px-4 py-2.5 min-h-[42px] bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-bold rounded-2xl border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-[2px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <GraduationCap className="w-4 h-4" />
                          <span>Manage Curriculum</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 4 Metric Cards */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="p-4 bg-white dark:bg-[#171324] rounded-2xl border border-[#E4DFEF] dark:border-[#2E2646]">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#6B607C] dark:text-[#A79BBF]">
                        <span>Users</span>
                        <Users className="w-4 h-4 text-[#6D28D9] dark:text-[#C4B5FD]" />
                      </div>
                      <div className="font-display font-extrabold text-2xl text-[#1E162B] dark:text-[#F4F1FA] mt-1.5 font-mono tabular-nums">
                        {users.length}
                      </div>
                      <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] mt-0.5">Firestore profiles</div>
                    </div>

                    <div className="p-4 bg-white dark:bg-[#171324] rounded-2xl border border-[#E4DFEF] dark:border-[#2E2646]">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#6B607C] dark:text-[#A79BBF]">
                        <span>Content Grants</span>
                        <KeyRound className="w-4 h-4 text-[#059669] dark:text-[#6EE7B7]" />
                      </div>
                      <div className="font-display font-extrabold text-2xl text-[#059669] dark:text-[#6EE7B7] mt-1.5 font-mono tabular-nums">
                        {activeGrantsCount}
                      </div>
                      <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] mt-0.5">Active unlocked records</div>
                    </div>

                    <div className="p-4 bg-white dark:bg-[#171324] rounded-2xl border border-[#E4DFEF] dark:border-[#2E2646]">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#6B607C] dark:text-[#A79BBF]">
                        <span>Good Manners</span>
                        <Heart className="w-4 h-4 text-[#E11D48] dark:text-[#FDA4AF]" />
                      </div>
                      <div className="font-display font-extrabold text-2xl text-[#1E162B] dark:text-[#F4F1FA] mt-1.5 font-mono tabular-nums">
                        {manners.filter((m) => m.published).length}
                      </div>
                      <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] mt-0.5">Etiquette modules</div>
                    </div>

                    <button
                      onClick={() => switchSection('requests')}
                      className="p-4 bg-white dark:bg-[#171324] hover:border-[#F59E0B] rounded-2xl border border-[#E4DFEF] dark:border-[#2E2646] text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-xs font-semibold text-[#6B607C] dark:text-[#A79BBF]">
                        <span>Pending Requests</span>
                        <FileCheck className="w-4 h-4 text-[#F59E0B]" />
                      </div>
                      <div className="font-display font-extrabold text-2xl text-[#D97706] dark:text-[#FCD34D] mt-1.5 font-mono tabular-nums">
                        {pendingRequestsCount}
                      </div>
                      <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] mt-0.5">Tap to review</div>
                    </button>
                  </div>

                  {/* Catalog Summary + Activity Stream */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <div className="p-5 bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] space-y-3">
                      <h2 className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA]">
                        Catalog Breakdown
                      </h2>
                      <div className="divide-y divide-[#F0EDF8] dark:divide-[#26203B] text-xs">
                        <div className="py-2.5 flex justify-between items-center">
                          <span className="text-[#6B607C] dark:text-[#A79BBF]">Video Lessons</span>
                          <span className="font-bold font-mono tabular-nums text-[#1E162B] dark:text-[#F4F1FA]">{lessons.length}</span>
                        </div>
                        <div className="py-2.5 flex justify-between items-center">
                          <span className="text-[#6B607C] dark:text-[#A79BBF]">Good Manners</span>
                          <span className="font-bold font-mono tabular-nums text-[#1E162B] dark:text-[#F4F1FA]">{manners.length}</span>
                        </div>
                        <div className="py-2.5 flex justify-between items-center">
                          <span className="text-[#6B607C] dark:text-[#A79BBF]">Interactive Games</span>
                          <span className="font-bold font-mono tabular-nums text-[#1E162B] dark:text-[#F4F1FA]">{games.length}</span>
                        </div>
                        <div className="py-2.5 flex justify-between items-center">
                          <span className="text-[#6B607C] dark:text-[#A79BBF]">Curriculum Lessons</span>
                          <span className="font-bold font-mono tabular-nums text-[#6D28D9] dark:text-[#C4B5FD]">
                            {courseLessons.length}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-2 p-5 bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA]">
                          Recent Activity
                        </h2>
                        <button
                          onClick={() => switchSection('logs')}
                          className="text-xs font-bold text-[#6D28D9] dark:text-[#C4B5FD] hover:underline cursor-pointer"
                        >
                          View All
                        </button>
                      </div>
                      <div className="divide-y divide-[#F0EDF8] dark:divide-[#26203B]">
                        {logs.slice(0, 5).map((log) => (
                          <div key={log.id} className="py-2.5 flex items-start gap-3 text-xs">
                            <div className="w-8 h-8 rounded-xl bg-[#F6F4FB] dark:bg-[#221C36] text-[#6D28D9] dark:text-[#C4B5FD] flex items-center justify-center shrink-0 mt-0.5">
                              <History className="w-3.5 h-3.5" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-[#1E162B] dark:text-[#F4F1FA] truncate">{log.actorName}</span>
                                <span suppressHydrationWarning className="text-[11px] font-mono text-[#6B607C] dark:text-[#A79BBF] shrink-0">
                                  {new Date(log.timestamp).toLocaleDateString()}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] mt-0.5 line-clamp-1">{log.details}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* SECTION 2: SCHOOL COURSE LESSONS */}
              {activeSection === 'course_lessons' && isContentManager && (
                <CourseLessonsAdminTab
                  currentUser={currentUser}
                  addToast={addToast}
                  lessonsFromParent={courseLessons}
                />
              )}

              {/* SECTION 3: CATALOG & VIDEO LESSONS */}
              {activeSection === 'content' && isContentManager && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display font-extrabold text-xl text-[#1E162B] dark:text-[#F4F1FA]">
                        Catalog & Video Library
                      </h2>
                      <p className="text-xs text-[#6B607C] dark:text-[#A79BBF]">
                        Create and publish standalone video lessons, manners modules, and games.
                      </p>
                    </div>
                    <button
                      onClick={() => openCreateContentModal('video_lesson')}
                      className="px-4 py-2.5 min-h-[44px] bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-bold rounded-2xl border-b-4 border-[#4C1D95] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Catalog Item</span>
                    </button>
                  </div>

                  {/* Category Tabs */}
                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                    {(['all', 'video_lesson', 'good_manners', 'learning_game'] as const).map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setContentCategoryFilter(cat)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          contentCategoryFilter === cat
                            ? 'bg-[#6D28D9] text-white'
                            : 'bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#2E2646] text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA]'
                        }`}
                      >
                        {cat === 'all'
                          ? 'All Items'
                          : cat === 'video_lesson'
                          ? 'Video Lessons'
                          : cat === 'good_manners'
                          ? 'Good Manners'
                          : 'Games'}
                      </button>
                    ))}
                  </div>

                  <div className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] overflow-hidden">
                    <div className="divide-y divide-[#F0EDF8] dark:divide-[#26203B] text-xs">
                      {filteredContent.map((item) => {
                        const vidSrc = parseVideoSource(item.mediaUrl, item.videoMetadata);
                        const isBusy = togglingContentId === item.id;
                        return (
                          <div
                            key={item.id}
                            className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF9FD] dark:hover:bg-[#1F1A30]"
                          >
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="text-[11px] font-semibold text-[#6B607C] dark:text-[#A79BBF] capitalize">
                                {item.category.replace('_', ' ')} · {item.level} · {item.durationMinutes}m
                                {vidSrc.playbackMethod !== 'none' && (
                                  <span
                                    className={`font-bold ${
                                      vidSrc.provider === 'youtube'
                                        ? 'text-[#E11D48] dark:text-[#FDA4AF]'
                                        : vidSrc.playbackMethod === 'invalid'
                                        ? 'text-rose-600 dark:text-rose-300'
                                        : 'text-[#6D28D9] dark:text-[#C4B5FD]'
                                    }`}
                                  >
                                    {' '}
                                    · {vidSrc.providerLabel}
                                  </span>
                                )}
                              </div>
                              <div className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA] truncate">
                                {item.title}
                              </div>
                              <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] truncate">{item.topic}</div>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 flex-wrap">
                              <div className="flex items-center gap-1.5">
                                {isSupport && item.isPremium && (
                                  <button
                                    onClick={() => openGrantAccessModal(item.id)}
                                    className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-[#EDE9FE] dark:bg-[#2E1F5E] hover:bg-[#DDD6FE] dark:hover:bg-[#3B2978] text-[#5B21B6] dark:text-[#C4B5FD] inline-flex items-center gap-1 cursor-pointer"
                                    title="Grant access to a student"
                                  >
                                    <KeyRound className="w-3 h-3" />
                                    <span>Grant</span>
                                  </button>
                                )}

                                <button
                                  onClick={() => handleTogglePremium(item)}
                                  disabled={isBusy}
                                  className={`px-2.5 py-1 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                                    item.isPremium
                                      ? 'bg-[#FEF3C7] dark:bg-[#78350F]/45 text-[#B45309] dark:text-[#FCD34D]'
                                      : 'bg-[#D1FAE5] dark:bg-[#064E3B]/45 text-[#047857] dark:text-[#6EE7B7]'
                                  }`}
                                >
                                  {item.isPremium ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                                  <span>{isBusy ? '...' : item.isPremium ? 'Premium' : 'Free'}</span>
                                </button>

                                <button
                                  onClick={() => handleTogglePublish(item)}
                                  disabled={isBusy}
                                  className={`px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer disabled:opacity-50 ${
                                    item.published
                                      ? 'bg-[#EDE9FE] dark:bg-[#2E1F5E] text-[#5B21B6] dark:text-[#C4B5FD]'
                                      : 'bg-[#F6F4FB] dark:bg-[#221C36] text-[#6B607C] dark:text-[#A79BBF]'
                                  }`}
                                >
                                  {item.published ? 'Published' : 'Draft'}
                                </button>
                              </div>

                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => openEditContentModal(item)}
                                  className="w-8 h-8 text-[#6B607C] dark:text-[#A79BBF] hover:text-[#6D28D9] dark:hover:text-[#C4B5FD] hover:bg-[#EDE9FE] dark:hover:bg-[#2E1F5E] rounded-xl flex items-center justify-center cursor-pointer"
                                  title="Edit"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => setDeletingContentItem(item)}
                                  className="w-8 h-8 text-[#6B607C] dark:text-[#A79BBF] hover:text-[#E11D48] dark:hover:text-[#FDA4AF] hover:bg-rose-50 dark:hover:bg-[#881337]/40 rounded-xl flex items-center justify-center cursor-pointer"
                                  title="Delete"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* SECTION 4: GOOD MANNERS */}
              {activeSection === 'good_manners' && isContentManager && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display font-extrabold text-xl text-[#1E162B] dark:text-[#F4F1FA]">
                        Good Manners & Etiquette
                      </h2>
                      <p className="text-xs text-[#6B607C] dark:text-[#A79BBF]">
                        Manage character guides, grant/revoke per-student permissions, and update tiers.
                      </p>
                    </div>
                    <div className="grid grid-cols-2 sm:flex items-center gap-2">
                      {isSupport && (
                        <button
                          onClick={() => openGrantAccessModal(manners[0]?.id)}
                          className="w-full sm:w-auto px-3.5 sm:px-4 py-2.5 min-h-[44px] bg-white dark:bg-[#171324] hover:bg-[#FAF9FD] dark:hover:bg-[#221C36] text-[#5B21B6] dark:text-[#C4B5FD] border-2 border-[#DDD6FE] dark:border-[#3D325B] text-xs font-bold rounded-2xl inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <KeyRound className="w-4 h-4 shrink-0" />
                          <span>Grant Access</span>
                        </button>
                      )}
                      <button
                        onClick={() => openCreateContentModal('good_manners')}
                        className={`${isSupport ? 'w-full sm:w-auto' : 'col-span-2 sm:w-auto'} px-3.5 sm:px-4 py-2.5 min-h-[44px] bg-[#E11D48] hover:bg-rose-700 text-white text-xs font-bold rounded-2xl border-b-4 border-rose-900 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer`}
                      >
                        <Plus className="w-4 h-4 shrink-0" />
                        <span>Add Topic</span>
                      </button>
                    </div>
                  </div>

                  <div className="bg-white dark:bg-[#171324] rounded-2xl border border-[#E4DFEF] dark:border-[#2E2646] p-3 grid grid-cols-2 sm:flex gap-2.5">
                    <select
                      value={mannersLevelFilter}
                      onChange={(e) => setMannersLevelFilter(e.target.value as 'all' | LearningLevel)}
                      className="w-full sm:w-44 min-h-[40px] text-xs bg-[#F6F4FB] dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl px-3 py-2 font-semibold text-[#1E162B] dark:text-[#F4F1FA]"
                    >
                      <option value="all">All Levels</option>
                      <option value="Beginner">Beginner</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Advanced">Advanced</option>
                    </select>
                    <select
                      value={mannersTierFilter}
                      onChange={(e) => setMannersTierFilter(e.target.value as 'all' | 'free' | 'premium')}
                      className="w-full sm:w-44 min-h-[40px] text-xs bg-[#F6F4FB] dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl px-3 py-2 font-semibold text-[#1E162B] dark:text-[#F4F1FA]"
                    >
                      <option value="all">All Tiers</option>
                      <option value="free">Free</option>
                      <option value="premium">Premium</option>
                    </select>
                  </div>

                  <div className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] divide-y divide-[#F0EDF8] dark:divide-[#26203B] overflow-hidden text-xs">
                    {filteredManners.map((item) => {
                      const isBusy = togglingContentId === item.id;
                      const activeGrantUsers = contentGrants.filter(
                        (g) => g.contentId === item.id && g.status === 'active'
                      ).length;

                      return (
                        <div key={item.id} className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF9FD] dark:hover:bg-[#1F1A30]">
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-semibold text-[#6B607C] dark:text-[#A79BBF]">
                              {item.level} · {item.topic} ·{' '}
                              <span className={item.isPremium ? 'text-amber-700 dark:text-[#FCD34D] font-bold' : 'text-[#059669] dark:text-[#6EE7B7] font-bold'}>
                                {item.isPremium ? `Premium (${activeGrantUsers} granted)` : 'Free'}
                              </span>
                            </div>
                            <div className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA] truncate">
                              {item.title}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                            {isSupport && (
                              <button
                                onClick={() => openGrantAccessModal(item.id)}
                                className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-[#EDE9FE] dark:bg-[#2E1F5E] hover:bg-[#DDD6FE] dark:hover:bg-[#3B2978] text-[#5B21B6] dark:text-[#C4B5FD] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <KeyRound className="w-3 h-3" />
                                <span>Grant User</span>
                              </button>
                            )}
                            <button
                              onClick={() => handleTogglePremium(item)}
                              disabled={isBusy}
                              className={`px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer disabled:opacity-50 ${
                                item.isPremium
                                  ? 'bg-[#FEF3C7] dark:bg-[#78350F]/45 text-[#B45309] dark:text-[#FCD34D]'
                                  : 'bg-[#D1FAE5] dark:bg-[#064E3B]/45 text-[#047857] dark:text-[#6EE7B7]'
                              }`}
                            >
                              {item.isPremium ? 'Premium' : 'Free'}
                            </button>
                            <button
                              onClick={() => handleTogglePublish(item)}
                              disabled={isBusy}
                              className={`px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer disabled:opacity-50 ${
                                item.published
                                  ? 'bg-[#D1FAE5] dark:bg-[#064E3B]/45 text-[#047857] dark:text-[#6EE7B7]'
                                  : 'bg-[#F6F4FB] dark:bg-[#221C36] text-[#6B607C] dark:text-[#A79BBF]'
                              }`}
                            >
                              {item.published ? 'Published' : 'Draft'}
                            </button>
                            <button
                              onClick={() => openEditContentModal(item)}
                              className="w-8 h-8 text-[#6B607C] dark:text-[#A79BBF] hover:text-[#6D28D9] dark:hover:text-[#C4B5FD] rounded-xl flex items-center justify-center cursor-pointer"
                              title="Edit"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setDeletingContentItem(item)}
                              className="w-8 h-8 text-[#6B607C] dark:text-[#A79BBF] hover:text-[#E11D48] dark:hover:text-[#FDA4AF] rounded-xl flex items-center justify-center cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SECTION 5: LEARNING GAMES */}
              {activeSection === 'games' && isContentManager && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display font-extrabold text-xl text-[#1E162B] dark:text-[#F4F1FA]">
                        Games Lab Management
                      </h2>
                      <p className="text-xs text-[#6B607C] dark:text-[#A79BBF]">
                        Manage interactive phonics challenges, grammar quizzes, and spelling games.
                      </p>
                    </div>
                    <button
                      onClick={() => openCreateContentModal('learning_game')}
                      className="px-4 py-2.5 min-h-[44px] bg-[#10B981] hover:bg-[#059669] text-white text-xs font-bold rounded-2xl border-b-4 border-[#047857] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Game</span>
                    </button>
                  </div>

                  <div className="bg-white dark:bg-[#171324] rounded-2xl border border-[#E4DFEF] dark:border-[#2E2646] p-3 grid grid-cols-2 sm:flex gap-2.5">
                    <select
                      value={gamesLevelFilter}
                      onChange={(e) => setGamesLevelFilter(e.target.value as 'all' | LearningLevel)}
                      className="w-full sm:w-44 min-h-[40px] text-xs bg-[#F6F4FB] dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl px-3 py-2 font-semibold text-[#1E162B] dark:text-[#F4F1FA]"
                    >
                      <option value="all">All Levels</option>
                      <option value="Beginner">Beginner</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Advanced">Advanced</option>
                    </select>
                    <select
                      value={gamesTierFilter}
                      onChange={(e) => setGamesTierFilter(e.target.value as 'all' | 'free' | 'premium')}
                      className="w-full sm:w-44 min-h-[40px] text-xs bg-[#F6F4FB] dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl px-3 py-2 font-semibold text-[#1E162B] dark:text-[#F4F1FA]"
                    >
                      <option value="all">All Tiers</option>
                      <option value="free">Free</option>
                      <option value="premium">Premium</option>
                    </select>
                  </div>

                  <div className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] divide-y divide-[#F0EDF8] dark:divide-[#26203B] overflow-hidden text-xs">
                    {filteredGames.map((item) => {
                      const isBusy = togglingContentId === item.id;
                      return (
                        <div key={item.id} className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 hover:bg-[#FAF9FD] dark:hover:bg-[#1F1A30]">
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-semibold text-[#6B607C] dark:text-[#A79BBF]">
                              {item.level} · {item.topic} · {item.isPremium ? 'Premium' : 'Free'}
                            </div>
                            <div className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA] truncate">
                              {item.title}
                            </div>
                          </div>
                          <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0 flex-wrap">
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => handleTogglePremium(item)}
                                disabled={isBusy}
                                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer disabled:opacity-50 ${
                                  item.isPremium
                                    ? 'bg-[#FEF3C7] dark:bg-[#78350F]/45 text-[#B45309] dark:text-[#FCD34D]'
                                    : 'bg-[#D1FAE5] dark:bg-[#064E3B]/45 text-[#047857] dark:text-[#6EE7B7]'
                                }`}
                              >
                                {item.isPremium ? 'Premium' : 'Free'}
                              </button>
                              <button
                                onClick={() => handleTogglePublish(item)}
                                disabled={isBusy}
                                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer disabled:opacity-50 ${
                                  item.published
                                    ? 'bg-[#D1FAE5] dark:bg-[#064E3B]/45 text-[#047857] dark:text-[#6EE7B7]'
                                    : 'bg-[#F6F4FB] dark:bg-[#221C36] text-[#6B607C] dark:text-[#A79BBF]'
                                }`}
                              >
                                {item.published ? 'Published' : 'Draft'}
                              </button>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => openEditContentModal(item)}
                                className="w-9 h-9 text-[#6B607C] dark:text-[#A79BBF] hover:text-[#6D28D9] dark:hover:text-[#C4B5FD] rounded-xl flex items-center justify-center cursor-pointer"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setDeletingContentItem(item)}
                                className="w-9 h-9 text-[#6B607C] dark:text-[#A79BBF] hover:text-[#E11D48] dark:hover:text-[#FDA4AF] rounded-xl flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SECTION 6: CONTENT ACCESS PERMISSIONS (/contentAccess) */}
              {activeSection === 'access_grants' && isSupport && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display font-extrabold text-xl text-[#1E162B] dark:text-[#F4F1FA]">
                        Content Access Permissions
                      </h2>
                      <p className="text-xs text-[#6B607C] dark:text-[#A79BBF]">
                        Grant or revoke individual Good Manners, Video Lesson, and Curriculum permissions in real time.
                      </p>
                    </div>
                    <button
                      onClick={() => openGrantAccessModal()}
                      className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-bold rounded-2xl border-b-4 border-[#4C1D95] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Grant Content Access</span>
                    </button>
                  </div>

                  <div className="bg-white dark:bg-[#171324] rounded-2xl border border-[#E4DFEF] dark:border-[#2E2646] p-2.5">
                    <div className="grid grid-cols-3 sm:inline-flex gap-1.5">
                      {(['all', 'active', 'revoked'] as const).map((st) => (
                        <button
                          key={st}
                          onClick={() => setGrantFilter(st)}
                          className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold capitalize cursor-pointer ${
                            grantFilter === st
                              ? 'bg-[#6D28D9] text-white'
                              : 'bg-[#F6F4FB] dark:bg-[#221C36] text-[#6B607C] dark:text-[#A79BBF]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] divide-y divide-[#F0EDF8] dark:divide-[#26203B] overflow-hidden text-xs">
                    {filteredGrants.length === 0 ? (
                      <div className="p-10 text-center space-y-2 text-[#6B607C] dark:text-[#A79BBF]">
                        <KeyRound className="w-8 h-8 text-[#C4B5FD] dark:text-[#6D28D9] mx-auto" />
                        <p className="font-bold text-[#1E162B] dark:text-[#F4F1FA]">No content access records match</p>
                        <p className="text-xs">Use &ldquo;Grant Content Access&rdquo; to unlock a Good Manners or Video item for a user.</p>
                      </div>
                    ) : (
                      filteredGrants.map((grant) => {
                        const isBusy = busyGrantId === grant.id;
                        return (
                          <div
                            key={grant.id}
                            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF9FD] dark:hover:bg-[#1F1A30]"
                          >
                            <div className="space-y-0.5 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA]">
                                  {grant.userName || grant.userId}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase ${
                                    grant.status === 'active'
                                      ? 'bg-[#D1FAE5] dark:bg-[#064E3B]/45 text-[#047857] dark:text-[#6EE7B7]'
                                      : 'bg-[#FFE4E6] dark:bg-[#881337]/45 text-[#BE123C] dark:text-[#FDA4AF]'
                                  }`}
                                >
                                  {grant.status}
                                </span>
                                <span className="text-[10px] font-mono text-[#6B607C] dark:text-[#A79BBF]">
                                  {grant.source.replace('_', ' ')}
                                </span>
                              </div>
                              <div className="text-xs font-semibold text-[#6D28D9] dark:text-[#C4B5FD] truncate">
                                {grant.contentTitle || grant.contentId}{' '}
                                <span className="font-mono text-[11px] text-[#6B607C] dark:text-[#A79BBF]">({grant.contentId})</span>
                              </div>
                              <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] font-mono truncate">
                                {grant.userEmail || grant.userId} · Updated{' '}
                                <span suppressHydrationWarning>
                                  {new Date(grant.updatedAt).toLocaleDateString()}
                                </span>
                              </div>
                            </div>

                            <button
                              onClick={() => handleToggleExistingGrant(grant)}
                              disabled={isBusy}
                              className={`w-full sm:w-auto min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50 ${
                                grant.status === 'active'
                                  ? 'bg-rose-50 dark:bg-[#881337]/40 hover:bg-rose-100 dark:hover:bg-[#881337]/60 text-[#E11D48] dark:text-[#FDA4AF]'
                                  : 'bg-[#ECFDF5] dark:bg-[#064E3B]/45 hover:bg-emerald-100 dark:hover:bg-[#064E3B]/70 text-[#059669] dark:text-[#6EE7B7]'
                              }`}
                            >
                              {grant.status === 'active' ? (
                                <>
                                  <ShieldOff className="w-3.5 h-3.5" />
                                  <span>{isBusy ? 'Updating...' : 'Revoke Access'}</span>
                                </>
                              ) : (
                                <>
                                  <Unlock className="w-3.5 h-3.5" />
                                  <span>{isBusy ? 'Updating...' : 'Restore Access'}</span>
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* SECTION 7: ACCESS REQUESTS */}
              {activeSection === 'requests' && isSupport && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display font-extrabold text-xl text-[#1E162B] dark:text-[#F4F1FA]">
                        Pay Later Access Queue
                      </h2>
                      <p className="text-xs text-[#6B607C] dark:text-[#A79BBF]">
                        Approving or declining atomically syncs the user&apos;s Firestore access grant.
                      </p>
                    </div>
                    <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                      {(['all', 'pending', 'approved', 'declined'] as const).map((st) => (
                        <button
                          key={st}
                          onClick={() => setRequestFilter(st)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize cursor-pointer ${
                            requestFilter === st
                              ? 'bg-[#6D28D9] text-white'
                              : 'bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#2E2646] text-[#6B607C] dark:text-[#A79BBF]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] divide-y divide-[#F0EDF8] dark:divide-[#26203B] overflow-hidden text-xs">
                    {filteredRequests.map((req) => (
                      <div key={req.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF9FD] dark:hover:bg-[#1F1A30]">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA]">{req.userName}</span>
                            <span
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase ${
                                req.status === 'approved'
                                  ? 'bg-[#D1FAE5] dark:bg-[#064E3B]/45 text-[#047857] dark:text-[#6EE7B7]'
                                  : req.status === 'declined'
                                  ? 'bg-[#FFE4E6] dark:bg-[#881337]/45 text-[#BE123C] dark:text-[#FDA4AF]'
                                  : 'bg-[#FEF3C7] dark:bg-[#78350F]/45 text-[#B45309] dark:text-[#FCD34D]'
                              }`}
                            >
                              {req.status}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] font-mono truncate">
                            {req.userEmail} · {req.contentTitle} ({req.contentId})
                          </div>
                          {req.message && (
                            <p className="text-xs text-[#1E162B] dark:text-[#F4F1FA] italic line-clamp-1">&ldquo;{req.message}&rdquo;</p>
                          )}
                        </div>

                        <button
                          onClick={() => {
                            setReviewingRequest(req);
                            setReviewNotes(req.reviewNotes || '');
                            setIsReviewModalOpen(true);
                          }}
                          className="px-4 py-2 bg-[#EDE9FE] dark:bg-[#2E1F5E] hover:bg-[#DDD6FE] dark:hover:bg-[#3B2978] text-[#5B21B6] dark:text-[#C4B5FD] font-bold rounded-xl text-xs shrink-0 self-start sm:self-center cursor-pointer"
                        >
                          {req.status === 'approved' ? 'Manage / Revoke' : 'Review'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SECTION 8: PAYMENTS */}
              {activeSection === 'payments' && isFinance && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display font-extrabold text-xl text-[#1E162B] dark:text-[#F4F1FA]">
                        Payment Records
                      </h2>
                      <p className="text-xs text-[#6B607C] dark:text-[#A79BBF]">
                        Verified receipts, gateway references, and manual reconciliation.
                      </p>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                        {(['all', 'verified', 'pending', 'failed'] as const).map((st) => (
                          <button
                            key={st}
                            onClick={() => setPaymentFilter(st)}
                            className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold capitalize whitespace-nowrap cursor-pointer ${
                              paymentFilter === st
                                ? 'bg-[#6D28D9] text-white'
                                : 'bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#2E2646] text-[#6B607C] dark:text-[#A79BBF]'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                      <button
                        onClick={() => {
                          setPaymentForm((prev) => ({
                            ...prev,
                            userId: prev.userId || users[0]?.id || '',
                            currency: appSettings.defaultCurrency || 'USD',
                          }));
                          setIsPaymentModalOpen(true);
                        }}
                        className="w-full sm:w-auto min-h-[42px] px-3.5 py-2 bg-[#10B981] hover:bg-[#059669] text-white text-xs font-bold rounded-xl border-b-3 border-[#047857] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Record Payment</span>
                      </button>
                    </div>
                  </div>

                  <div className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] overflow-hidden">
                    {/* Mobile Cards */}
                    <div className="sm:hidden divide-y divide-[#F0EDF8] dark:divide-[#26203B] text-xs">
                      {filteredPayments.map((p) => {
                        const isBusy = busyPaymentId === p.id;
                        return (
                          <div key={p.id} className="p-3.5 space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA] truncate">
                                  {p.userName}
                                </div>
                                <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] truncate">
                                  {p.userEmail}
                                </div>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase shrink-0 ${
                                  p.status === 'verified'
                                    ? 'bg-[#D1FAE5] dark:bg-[#064E3B]/45 text-[#047857] dark:text-[#6EE7B7]'
                                    : p.status === 'failed'
                                    ? 'bg-[#FFE4E6] dark:bg-[#881337]/45 text-[#BE123C] dark:text-[#FDA4AF]'
                                    : 'bg-[#FEF3C7] dark:bg-[#78350F]/45 text-[#B45309] dark:text-[#FCD34D]'
                                }`}
                              >
                                {p.status}
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B607C] dark:text-[#A79BBF]">
                              <span className="font-mono font-bold text-xs text-[#1E162B] dark:text-[#F4F1FA] tabular-nums">
                                {p.currency} {p.amount.toFixed(2)}
                              </span>
                              <span className="font-mono truncate">{p.providerRef}</span>
                              <span suppressHydrationWarning className="font-mono shrink-0">
                                {new Date(p.createdAt).toLocaleDateString()}
                              </span>
                            </div>

                            {p.status === 'pending' ? (
                              <div className="grid grid-cols-2 gap-2 pt-0.5">
                                <button
                                  onClick={() => handlePaymentAction(p, 'verified')}
                                  disabled={isBusy}
                                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#D1FAE5] dark:bg-[#064E3B]/45 hover:bg-emerald-200 dark:hover:bg-[#064E3B]/70 text-[#047857] dark:text-[#6EE7B7] font-bold text-xs cursor-pointer disabled:opacity-50"
                                >
                                  {isBusy ? '...' : 'Verify'}
                                </button>
                                <button
                                  onClick={() => handlePaymentAction(p, 'failed')}
                                  disabled={isBusy}
                                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-[#881337]/40 hover:bg-rose-100 dark:hover:bg-[#881337]/60 text-[#BE123C] dark:text-[#FDA4AF] font-bold text-xs cursor-pointer disabled:opacity-50"
                                >
                                  Fail
                                </button>
                              </div>
                            ) : (
                              <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] capitalize">
                                Method: {p.provider.replace('_', ' ')}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden sm:block overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#FAF9FD] dark:bg-[#120F1D] border-b border-[#E4DFEF] dark:border-[#2E2646] text-[#6B607C] dark:text-[#A79BBF] font-bold">
                          <tr>
                            <th className="py-3 px-4">Student</th>
                            <th className="py-3 px-3">Ref</th>
                            <th className="py-3 px-3">Amount</th>
                            <th className="py-3 px-3">Status</th>
                            <th className="py-3 px-3">Date</th>
                            <th className="py-3 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F0EDF8] dark:divide-[#26203B]">
                          {filteredPayments.map((p) => {
                            const isBusy = busyPaymentId === p.id;
                            return (
                              <tr key={p.id} className="hover:bg-[#FAF9FD] dark:hover:bg-[#1F1A30]">
                                <td className="py-3 px-4">
                                  <div className="font-bold text-[#1E162B] dark:text-[#F4F1FA]">{p.userName}</div>
                                  <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF]">{p.userEmail}</div>
                                </td>
                                <td className="py-3 px-3 font-mono text-[#6B607C] dark:text-[#A79BBF]">{p.providerRef}</td>
                                <td className="py-3 px-3 font-bold font-mono tabular-nums text-[#1E162B] dark:text-[#F4F1FA]">
                                  {p.currency} {p.amount.toFixed(2)}
                                </td>
                                <td className="py-3 px-3">
                                  <span
                                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase ${
                                      p.status === 'verified'
                                        ? 'bg-[#D1FAE5] dark:bg-[#064E3B]/45 text-[#047857] dark:text-[#6EE7B7]'
                                        : p.status === 'failed'
                                        ? 'bg-[#FFE4E6] dark:bg-[#881337]/45 text-[#BE123C] dark:text-[#FDA4AF]'
                                        : 'bg-[#FEF3C7] dark:bg-[#78350F]/45 text-[#B45309] dark:text-[#FCD34D]'
                                    }`}
                                  >
                                    {p.status}
                                  </span>
                                </td>
                                <td suppressHydrationWarning className="py-3 px-3 font-mono text-[#6B607C] dark:text-[#A79BBF]">
                                  {new Date(p.createdAt).toLocaleDateString()}
                                </td>
                                <td className="py-3 px-4 text-right">
                                  {p.status === 'pending' ? (
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        onClick={() => handlePaymentAction(p, 'verified')}
                                        disabled={isBusy}
                                        className="px-2.5 py-1 rounded-lg bg-[#D1FAE5] dark:bg-[#064E3B]/45 hover:bg-emerald-200 dark:hover:bg-[#064E3B]/70 text-[#047857] dark:text-[#6EE7B7] font-bold text-[11px] cursor-pointer disabled:opacity-50"
                                      >
                                        {isBusy ? '...' : 'Verify'}
                                      </button>
                                      <button
                                        onClick={() => handlePaymentAction(p, 'failed')}
                                        disabled={isBusy}
                                        className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-[#881337]/40 hover:bg-rose-100 dark:hover:bg-[#881337]/60 text-[#BE123C] dark:text-[#FDA4AF] font-bold text-[11px] cursor-pointer disabled:opacity-50"
                                      >
                                        Fail
                                      </button>
                                    </div>
                                  ) : (
                                    <span className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] capitalize">{p.provider.replace('_', ' ')}</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* SECTION 9: USERS */}
              {activeSection === 'users' && isOwner && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display font-extrabold text-xl text-[#1E162B] dark:text-[#F4F1FA]">
                        User Accounts
                      </h2>
                      <p className="text-xs text-[#6B607C] dark:text-[#A79BBF]">
                        Create, update, suspend, and assign roles across registered user profiles.
                      </p>
                    </div>
                    <button
                      onClick={openCreateUserModal}
                      className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-bold rounded-2xl border-b-4 border-[#4C1D95] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Add User</span>
                    </button>
                  </div>

                  <div className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] divide-y divide-[#F0EDF8] dark:divide-[#26203B] overflow-hidden text-xs">
                    {users.map((u) => {
                      const isSelf = u.id === currentUser?.id;
                      const isBusy = busyUserId === u.id;
                      return (
                        <div key={u.id} className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF9FD] dark:hover:bg-[#1F1A30]">
                          <div className="min-w-0">
                            <div className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA] truncate">
                              {u.displayName}{' '}
                              {isSelf && <span className="text-[11px] font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">(You)</span>}
                            </div>
                            <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] truncate">
                              {u.email} · <span className="capitalize font-semibold">{u.role.replace('_', ' ')}</span> ·{' '}
                              <span className={u.status === 'active' ? 'text-[#059669] dark:text-[#6EE7B7] font-bold' : 'text-[#E11D48] dark:text-[#FDA4AF] font-bold'}>
                                {u.status}
                              </span>
                            </div>
                          </div>
                          {!isSelf && (
                            <div className="w-full sm:w-auto flex items-center gap-2 shrink-0 flex-wrap">
                              <select
                                value={u.role}
                                disabled={isBusy}
                                onChange={(e) => handleUpdateUserRole(u, e.target.value as Role)}
                                aria-label={`Role for ${u.displayName}`}
                                className="flex-1 sm:flex-none min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#F6F4FB] dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] text-[#1E162B] dark:text-[#F4F1FA] font-semibold text-xs cursor-pointer focus:outline-none focus:border-[#6D28D9] dark:focus:border-[#A78BFA] disabled:opacity-50"
                              >
                                <option value="student">Student</option>
                                <option value="content_manager">Content Manager</option>
                                <option value="customer_support">Customer Support</option>
                                <option value="payment_manager">Payment Manager</option>
                                <option value="owner">Owner (Full Admin)</option>
                              </select>
                              <button
                                onClick={() => openEditUserModal(u)}
                                disabled={isBusy}
                                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] hover:border-[#6D28D9] dark:hover:border-[#8B5CF6] text-[#1E162B] dark:text-[#F4F1FA] font-bold text-xs cursor-pointer disabled:opacity-50"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => handleToggleUserStatus(u)}
                                disabled={isBusy}
                                className={`min-h-[38px] px-3 py-1.5 rounded-xl font-bold text-xs shrink-0 cursor-pointer disabled:opacity-50 ${
                                  u.status === 'active'
                                    ? 'bg-rose-50 dark:bg-[#881337]/40 hover:bg-rose-100 dark:hover:bg-[#881337]/60 text-[#E11D48] dark:text-[#FDA4AF]'
                                    : 'bg-[#ECFDF5] dark:bg-[#064E3B]/45 hover:bg-emerald-100 dark:hover:bg-[#064E3B]/70 text-[#059669] dark:text-[#6EE7B7]'
                                }`}
                              >
                                {isBusy ? '...' : u.status === 'active' ? 'Suspend' : 'Activate'}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SECTION 10: STAFF INVITATIONS */}
              {activeSection === 'staff' && isOwner && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display font-extrabold text-xl text-[#1E162B] dark:text-[#F4F1FA]">
                        Staff Team
                      </h2>
                      <p className="text-xs text-[#6B607C] dark:text-[#A79BBF]">Invite educators, support, and payment managers.</p>
                    </div>
                    <button
                      onClick={() => setIsStaffModalOpen(true)}
                      className="px-4 py-2.5 min-h-[44px] bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-bold rounded-2xl border-b-4 border-[#4C1D95] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Invite Staff</span>
                    </button>
                  </div>

                  <div className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] divide-y divide-[#F0EDF8] dark:divide-[#26203B] overflow-hidden text-xs">
                    {staff.map((inv) => {
                      const isBusy = revokingInviteId === inv.id;
                      return (
                        <div key={inv.id} className="p-3.5 sm:p-4 flex items-center justify-between gap-3 hover:bg-[#FAF9FD] dark:hover:bg-[#1F1A30]">
                          <div className="min-w-0">
                            <div className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA] truncate">{inv.email}</div>
                            <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] capitalize">
                              {inv.role.replace('_', ' ')} · {inv.status}
                            </div>
                          </div>
                          {inv.status === 'pending' && (
                            <button
                              onClick={() => handleRevokeStaff(inv)}
                              disabled={isBusy}
                              className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-[#881337]/40 hover:bg-rose-100 dark:hover:bg-[#881337]/60 text-[#E11D48] dark:text-[#FDA4AF] font-bold text-xs shrink-0 cursor-pointer disabled:opacity-50"
                            >
                              {isBusy ? 'Revoking...' : 'Revoke'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SECTION 11: APPLICATION SETTINGS */}
              {activeSection === 'settings' && isOwner && (
                <div className="space-y-4">
                  <div>
                    <h2 className="font-display font-extrabold text-xl text-[#1E162B] dark:text-[#F4F1FA]">
                      Application Settings
                    </h2>
                    <p className="text-xs text-[#6B607C] dark:text-[#A79BBF]">
                      Global school configuration stored in Firestore (`/appSettings/global`) and synced live to learners.
                    </p>
                  </div>

                  {/* Personal Console Theme Switcher */}
                  <div className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA]">
                        Console Appearance
                      </div>
                      <p className="text-xs text-[#6B607C] dark:text-[#A79BBF]">
                        Switch between Light, Dark, or System appearance across your account.
                      </p>
                    </div>
                    <ThemeToggle variant="segmented" className="w-full sm:w-56 shrink-0" />
                  </div>

                  <form
                    onSubmit={handleSaveSettings}
                    className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] p-5 sm:p-6 space-y-4 text-xs"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">School Name</label>
                        <input
                          type="text"
                          value={settingsForm.schoolName}
                          onChange={(e) => setSettingsForm({ ...settingsForm, schoolName: e.target.value })}
                          className="w-full px-3 py-2.5 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] focus:outline-none focus:border-[#6D28D9] dark:focus:border-[#A78BFA]"
                          required
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Support Email</label>
                        <input
                          type="email"
                          value={settingsForm.supportEmail}
                          onChange={(e) => setSettingsForm({ ...settingsForm, supportEmail: e.target.value })}
                          className="w-full px-3 py-2.5 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] focus:outline-none focus:border-[#6D28D9] dark:focus:border-[#A78BFA]"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Default Currency</label>
                        <select
                          value={settingsForm.defaultCurrency}
                          onChange={(e) => setSettingsForm({ ...settingsForm, defaultCurrency: e.target.value })}
                          className="w-full px-3 py-2.5 bg-[#F6F4FB] dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] font-semibold"
                        >
                          <option value="USD">USD ($)</option>
                          <option value="NGN">NGN (₦)</option>
                          <option value="GBP">GBP (£)</option>
                          <option value="EUR">EUR (€)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Announcement Banner (Optional)</label>
                        <input
                          type="text"
                          value={settingsForm.announcementBanner || ''}
                          onChange={(e) => setSettingsForm({ ...settingsForm, announcementBanner: e.target.value })}
                          placeholder="e.g. Second Term assessments open next Monday"
                          className="w-full px-3 py-2.5 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#6B607C] dark:placeholder:text-[#A79BBF] focus:outline-none focus:border-[#6D28D9] dark:focus:border-[#A78BFA]"
                        />
                      </div>
                    </div>

                    <div className="space-y-2.5 pt-2 border-t border-[#F0EDF8] dark:border-[#26203B]">
                      <label className="flex items-center gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settingsForm.allowPayLaterRequests}
                          onChange={(e) =>
                            setSettingsForm({ ...settingsForm, allowPayLaterRequests: e.target.checked })
                          }
                          className="rounded border-[#E4DFEF] dark:border-[#3D325B] text-[#6D28D9]"
                        />
                        <span className="font-semibold text-[#1E162B] dark:text-[#F4F1FA]">
                          Allow Students to Submit Pay Later Access Requests
                        </span>
                      </label>

                      <label className="flex items-center gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(settingsForm.requireAuthForFreePreviews)}
                          onChange={(e) =>
                            setSettingsForm({
                              ...settingsForm,
                              requireAuthForFreePreviews: e.target.checked,
                            })
                          }
                          className="rounded border-[#E4DFEF] dark:border-[#3D325B] text-[#6D28D9]"
                        />
                        <span className="font-semibold text-[#1E162B] dark:text-[#F4F1FA]">
                          Encourage Student Sign-In for Free Preview Modules
                        </span>
                      </label>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-[#F0EDF8] dark:border-[#26203B]">
                      <span suppressHydrationWarning className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] font-mono">
                        Last updated: {new Date(appSettings.updatedAt || DEFAULT_APP_SETTINGS.updatedAt).toLocaleString()}
                      </span>
                      <button
                        type="submit"
                        disabled={isSavingSettings}
                        className="px-5 py-2.5 bg-[#6D28D9] hover:bg-[#5B21B6] disabled:opacity-60 text-white font-bold rounded-xl border-b-4 border-[#4C1D95] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{isSavingSettings ? 'Saving Settings...' : 'Save Settings'}</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* SECTION 12: AUDIT LOGS */}
              {activeSection === 'logs' && (
                <div className="space-y-4">
                  <div>
                    <h2 className="font-display font-extrabold text-xl text-[#1E162B] dark:text-[#F4F1FA]">
                      Audit Activity Logs
                    </h2>
                    <p className="text-xs text-[#6B607C] dark:text-[#A79BBF]">Immutable chronological log of admin actions and permissions.</p>
                  </div>

                  <div className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] divide-y divide-[#F0EDF8] dark:divide-[#26203B] overflow-hidden text-xs">
                    {logs.map((log) => (
                      <div key={log.id} className="p-3.5 sm:p-4 space-y-1 hover:bg-[#FAF9FD] dark:hover:bg-[#1F1A30]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA]">
                            {log.actorName}{' '}
                            <span className="text-[11px] font-mono text-[#6D28D9] dark:text-[#C4B5FD]">· {log.actionType}</span>
                          </span>
                          <span suppressHydrationWarning className="text-[11px] font-mono text-[#6B607C] dark:text-[#A79BBF] shrink-0">
                            {new Date(log.timestamp).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="text-xs text-[#6B607C] dark:text-[#A79BBF]">{log.details}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* 3. Mobile Persistent Bottom Navigation Dock */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#171324]/95 backdrop-blur-md border-t border-[#E4DFEF] dark:border-[#2E2646] px-2 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] select-none">
        <div className="grid grid-cols-5 gap-1 max-w-md mx-auto">
          {mobilePrimaryItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                onClick={() => switchSection(item.id)}
                className="flex flex-col items-center justify-center py-1 min-h-[48px] rounded-xl transition-transform active:scale-95 cursor-pointer relative"
              >
                <div
                  className={`px-2.5 py-1 rounded-xl transition-colors ${
                    isActive ? 'bg-[#EDE9FE] dark:bg-[#2E1F5E]' : 'bg-transparent'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${isActive ? item.accent : 'text-[#6B607C] dark:text-[#A79BBF]'}`} />
                </div>
                <span
                  className={`text-[10px] mt-0.5 font-bold truncate max-w-full ${
                    isActive ? 'text-[#1E162B] dark:text-[#F4F1FA]' : 'text-[#6B607C] dark:text-[#A79BBF]'
                  }`}
                >
                  {item.id === 'good_manners'
                    ? 'Manners'
                    : item.id === 'access_grants'
                    ? 'Access'
                    : item.id === 'requests'
                    ? 'Requests'
                    : 'Overview'}
                </span>
                {item.id === 'requests' && pendingRequestsCount > 0 && (
                  <span className="absolute top-1 right-3 px-1 min-w-[16px] h-4 rounded-full bg-[#F59E0B] text-white text-[9px] font-mono font-bold flex items-center justify-center">
                    {pendingRequestsCount}
                  </span>
                )}
              </button>
            );
          })}

          <button
            onClick={() => {
              soundFx.playClick();
              setIsMobileMoreOpen(true);
            }}
            className="flex flex-col items-center justify-center py-1 min-h-[48px] rounded-xl transition-transform active:scale-95 cursor-pointer"
          >
            <div className="px-2.5 py-1 rounded-xl">
              <MoreHorizontal className="w-5 h-5 text-[#6B607C] dark:text-[#A79BBF]" />
            </div>
            <span className="text-[10px] mt-0.5 font-bold text-[#6B607C] dark:text-[#A79BBF]">More</span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Admin Sections Sheet */}
      {isMobileMoreOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex items-end bg-black/50 dark:bg-black/70 backdrop-blur-xs"
          onClick={() => setIsMobileMoreOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full bg-white dark:bg-[#171324] rounded-t-3xl border-t-2 border-[#E4DFEF] dark:border-[#2E2646] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 max-h-[82dvh] overflow-y-auto"
          >
            <div className="w-10 h-1 bg-[#D8D0E8] dark:bg-[#3D325B] rounded-full mx-auto" />
            <div className="flex items-center justify-between">
              <h3 className="font-display font-extrabold text-base text-[#1E162B] dark:text-[#F4F1FA]">
                More Admin Tools
              </h3>
              <button
                onClick={() => setIsMobileMoreOpen(false)}
                className="w-9 h-9 rounded-xl bg-[#F6F4FB] dark:bg-[#221C36] flex items-center justify-center text-[#6B607C] dark:text-[#A79BBF]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {mobileMoreItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => switchSection(item.id)}
                    className={`p-3.5 min-h-[48px] rounded-2xl border-2 text-left flex items-center gap-2.5 text-xs font-bold cursor-pointer ${
                      isActive
                        ? item.activeClass
                        : 'bg-[#F6F4FB] dark:bg-[#221C36] border-[#E4DFEF] dark:border-[#2E2646] text-[#1E162B] dark:text-[#F4F1FA]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${item.accent}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <ThemeToggle variant="segmented" />

            <Link
              href="/"
              className="w-full min-h-[46px] py-3 bg-[#1E162B] dark:bg-[#6D28D9] text-white rounded-2xl text-xs font-bold flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return to Student App</span>
            </Link>
          </div>
        </div>
      )}

      {/* MODAL: Grant Content Access to User */}
      {isGrantModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 dark:bg-black/75 backdrop-blur-xs"
          onClick={() => !isSavingGrant && setIsGrantModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#171324] rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 max-h-[90dvh] overflow-y-auto"
          >
            <div className="sm:hidden -mt-2 mb-1 flex justify-center">
              <div className="w-10 h-1 bg-[#D8D0E8] dark:bg-[#3D325B] rounded-full" />
            </div>
            <div className="flex items-center justify-between">
              <h3 className="font-display font-extrabold text-base text-[#1E162B] dark:text-[#F4F1FA]">
                Grant Content Access
              </h3>
              <button
                onClick={() => !isSavingGrant && setIsGrantModalOpen(false)}
                className="w-8 h-8 rounded-xl hover:bg-[#F6F4FB] dark:hover:bg-[#221C36] flex items-center justify-center text-[#6B607C] dark:text-[#A79BBF] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitGrantAccess} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Student / User Account</label>
                <select
                  value={grantUserId}
                  onChange={(e) => setGrantUserId(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#F6F4FB] dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl font-semibold text-[#1E162B] dark:text-[#F4F1FA]"
                  required
                >
                  <option value="">Select a user...</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.displayName} ({u.email}) — {u.status}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">
                  Target Module (Good Manners / Video / Course)
                </label>
                <select
                  value={grantContentId}
                  onChange={(e) => setGrantContentId(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#F6F4FB] dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl font-semibold text-[#1E162B] dark:text-[#F4F1FA]"
                  required
                >
                  <option value="">Select content item...</option>
                  {grantableTargets.map((item) => (
                    <option key={item.id} value={item.id}>
                      [{item.category.replace('_', ' ')}] {item.title} {item.isPremium ? '(Premium)' : '(Free)'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Admin Note (Optional)</label>
                <input
                  type="text"
                  value={grantNotes}
                  onChange={(e) => setGrantNotes(e.target.value)}
                  placeholder="e.g. Approved fee waiver or bank transfer verified"
                  className="w-full px-3 py-2.5 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#8E82A6] dark:placeholder:text-[#A79BBF]"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isSavingGrant}
                  onClick={() => setIsGrantModalOpen(false)}
                  className="w-full sm:w-auto min-h-[44px] px-4 py-2 bg-[#F6F4FB] dark:bg-[#221C36] rounded-xl font-bold text-[#6B607C] dark:text-[#A79BBF] hover:bg-[#EDE9F7] dark:hover:bg-[#2B2344] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingGrant}
                  className="w-full sm:w-auto min-h-[44px] px-4 py-2 bg-[#6D28D9] hover:bg-[#5B21B6] disabled:opacity-60 text-white rounded-xl font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{isSavingGrant ? 'Saving Grant...' : 'Grant Access Now'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Content Editor */}
      {isContentModalOpen && editingItem && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 dark:bg-black/75 backdrop-blur-xs"
          onClick={() => !isSavingContent && setIsContentModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white dark:bg-[#171324] rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] max-h-[92dvh] flex flex-col overflow-hidden"
          >
            <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#FAF9FD] dark:bg-[#120F1D]">
              <div className="w-10 h-1 bg-[#D8D0E8] dark:bg-[#3D325B] rounded-full" />
            </div>

            <div className="px-5 py-3.5 border-b border-[#E4DFEF] dark:border-[#2E2646] bg-[#FAF9FD] dark:bg-[#120F1D] flex items-center justify-between">
              <h3 className="font-display font-extrabold text-base text-[#1E162B] dark:text-[#F4F1FA]">
                {editingItem.id ? 'Edit Catalog Item' : 'Create Catalog Item'}
              </h3>
              <button
                onClick={() => !isSavingContent && setIsContentModalOpen(false)}
                className="w-8 h-8 rounded-xl hover:bg-[#F0EDF8] dark:hover:bg-[#221C36] flex items-center justify-center text-[#6B607C] dark:text-[#A79BBF] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveContent} className="p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 text-xs overflow-y-auto flex-1 text-[#1E162B] dark:text-[#F4F1FA]">
              {contentModalError && (
                <div className="p-3 bg-[#FFE4E6] dark:bg-[#881337]/40 border-2 border-rose-200 dark:border-rose-500/30 text-rose-900 dark:text-[#FDA4AF] rounded-xl font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-[#E11D48] dark:text-[#FDA4AF] shrink-0" />
                  <span>{contentModalError}</span>
                </div>
              )}

              <div>
                <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Title</label>
                <input
                  type="text"
                  value={editingItem.title || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, title: e.target.value })}
                  placeholder="e.g. Master Common Vowels"
                  className="w-full px-3 py-2.5 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#8E82A6] dark:placeholder:text-[#A79BBF] focus:outline-none focus:border-[#6D28D9] dark:focus:border-[#8B5CF6]"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Description</label>
                <textarea
                  rows={2}
                  value={editingItem.description || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, description: e.target.value })}
                  placeholder="Summary of what the learner will gain..."
                  className="w-full px-3 py-2.5 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#8E82A6] dark:placeholder:text-[#A79BBF] focus:outline-none focus:border-[#6D28D9] dark:focus:border-[#8B5CF6]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Category</label>
                  <select
                    value={editingItem.category || 'video_lesson'}
                    onChange={(e) => setEditingItem({ ...editingItem, category: e.target.value as ContentCategory })}
                    className="w-full px-3 py-2.5 border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl bg-[#F6F4FB] dark:bg-[#221C36] text-[#1E162B] dark:text-[#F4F1FA]"
                  >
                    <option value="video_lesson">Video Lesson</option>
                    <option value="good_manners">Good Manners</option>
                    <option value="learning_game">Learning Game</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Level</label>
                  <select
                    value={editingItem.level || 'Beginner'}
                    onChange={(e) => setEditingItem({ ...editingItem, level: e.target.value as LearningLevel })}
                    className="w-full px-3 py-2.5 border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl bg-[#F6F4FB] dark:bg-[#221C36] text-[#1E162B] dark:text-[#F4F1FA]"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>
              </div>

              {/* Multi-Provider Video URL & Verification */}
              <div className="space-y-3">
                <VideoUrlInputSection
                  label="Video Link or Embed URL (Optional)"
                  value={editingItem.mediaUrl || ''}
                  onChange={(nextUrl) =>
                    setEditingItem((prev) => (prev ? { ...prev, mediaUrl: nextUrl } : prev))
                  }
                  videoMetadata={editingItem.videoMetadata}
                  onChangeVideoMetadata={(meta) =>
                    setEditingItem((prev) => (prev ? { ...prev, videoMetadata: meta } : prev))
                  }
                  titleForPreview={editingItem.title}
                  currentThumbnail={editingItem.thumbnail}
                  onSuggestThumbnail={(thumbUrl) =>
                    setEditingItem((prev) => (prev ? { ...prev, thumbnail: thumbUrl } : prev))
                  }
                  onSuggestDuration={(mins) =>
                    setEditingItem((prev) => (prev ? { ...prev, durationMinutes: mins } : prev))
                  }
                  addToast={addToast}
                  compact
                />

                {editingItem.category !== 'learning_game' && (
                  <AiLessonGeneratorPanel
                    lessonId={editingItem.id || 'draft-catalog-item'}
                    lessonTitle={editingItem.title || ''}
                    topic={editingItem.topic || ''}
                    targetAudienceLevel={`${editingItem.level || 'Beginner'} English Learner`}
                    videoUrl={editingItem.mediaUrl || ''}
                    onChangeVideoUrl={(nextUrl) =>
                      setEditingItem((prev) =>
                        prev ? { ...prev, mediaUrl: nextUrl, videoMetadata: undefined } : prev
                      )
                    }
                    selectedFile={contentVideoFile}
                    onSelectFile={setContentVideoFile}
                    aiMetadata={editingItem.aiMetadata}
                    onChangeAiMetadata={(nextMeta: LessonAiMetadata) =>
                      setEditingItem((prev) => (prev ? { ...prev, aiMetadata: nextMeta } : prev))
                    }
                    onApplyApprovedSections={handleApplyCatalogApprovedMaterials}
                    currentUser={currentUser}
                    addToast={addToast}
                  />
                )}
              </div>

              {editingItem.category === 'good_manners' && (
                <div className="p-3.5 bg-[#FFF1F2]/60 dark:bg-[#881337]/20 rounded-2xl border border-[#FDA4AF]/60 dark:border-rose-500/30 space-y-3">
                  <div className="font-bold text-[#BE123C] dark:text-[#FDA4AF]">Good Manners Practice & Reflection (Protected)</div>
                  <div>
                    <label className="block font-semibold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Polite Behavior Example</label>
                    <input
                      type="text"
                      value={goodExampleDraft}
                      onChange={(e) => setGoodExampleDraft(e.target.value)}
                      placeholder="e.g. Saying 'Excuse me, may I pass?' calmly"
                      className="w-full px-3 py-2 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#8E82A6] dark:placeholder:text-[#A79BBF]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Behavior to Avoid</label>
                    <input
                      type="text"
                      value={avoidExampleDraft}
                      onChange={(e) => setAvoidExampleDraft(e.target.value)}
                      placeholder="e.g. Pushing past someone without speaking"
                      className="w-full px-3 py-2 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#8E82A6] dark:placeholder:text-[#A79BBF]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Personal Reflection Question</label>
                    <input
                      type="text"
                      value={reflectionPromptDraft}
                      onChange={(e) => setReflectionPromptDraft(e.target.value)}
                      placeholder="e.g. How did politeness help you today?"
                      className="w-full px-3 py-2 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#8E82A6] dark:placeholder:text-[#A79BBF]"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Topic</label>
                  <input
                    type="text"
                    value={editingItem.topic || ''}
                    onChange={(e) => setEditingItem({ ...editingItem, topic: e.target.value })}
                    placeholder="e.g. Phonics, Etiquette"
                    className="w-full px-3 py-2.5 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#8E82A6] dark:placeholder:text-[#A79BBF]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Duration (Mins)</label>
                  <input
                    type="number"
                    min="1"
                    value={editingItem.durationMinutes || 8}
                    onChange={(e) => setEditingItem({ ...editingItem, durationMinutes: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl font-mono text-[#1E162B] dark:text-[#F4F1FA]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1">
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-[#1E162B] dark:text-[#F4F1FA]">
                  <input
                    type="checkbox"
                    checked={editingItem.isPremium || false}
                    onChange={(e) => setEditingItem({ ...editingItem, isPremium: e.target.checked })}
                    className="rounded text-[#6D28D9] dark:accent-[#8B5CF6]"
                  />
                  <span>Premium Access</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer font-semibold text-[#1E162B] dark:text-[#F4F1FA]">
                  <input
                    type="checkbox"
                    checked={editingItem.published ?? true}
                    onChange={(e) => setEditingItem({ ...editingItem, published: e.target.checked })}
                    className="rounded text-[#6D28D9] dark:accent-[#8B5CF6]"
                  />
                  <span>Published</span>
                </label>
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-4 border-t border-[#F0EDF8] dark:border-[#2E2646]">
                <button
                  type="button"
                  disabled={isSavingContent}
                  onClick={() => setIsContentModalOpen(false)}
                  className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 bg-[#F6F4FB] dark:bg-[#221C36] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] font-bold hover:bg-[#EDE9F7] dark:hover:bg-[#2B2344] cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingContent}
                  className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-[#6D28D9] hover:bg-[#5B21B6] disabled:opacity-60 text-white font-bold rounded-xl border-b-4 border-[#4C1D95] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isSavingContent ? 'Saving to Firestore...' : 'Save Item'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Review Access Request */}
      {isReviewModalOpen && reviewingRequest && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 dark:bg-black/75 backdrop-blur-xs"
          onClick={() => !isReviewingRequest && setIsReviewModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#171324] rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 max-h-[90dvh] overflow-y-auto"
          >
            <div className="sm:hidden -mt-2 mb-1 flex justify-center">
              <div className="w-10 h-1 bg-[#D8D0E8] dark:bg-[#3D325B] rounded-full" />
            </div>
            <h3 className="font-display font-extrabold text-base text-[#1E162B] dark:text-[#F4F1FA]">
              Review Access Request
            </h3>

            <div className="p-3.5 bg-[#F6F4FB] dark:bg-[#1F1A30] rounded-2xl border border-[#E4DFEF] dark:border-[#2E2646] text-xs text-[#1E162B] dark:text-[#F4F1FA] space-y-1">
              <div><strong>Student:</strong> {reviewingRequest.userName} ({reviewingRequest.userEmail})</div>
              <div><strong>Content:</strong> {reviewingRequest.contentTitle} ({reviewingRequest.contentId})</div>
              <div><strong>Current Status:</strong> <span className="uppercase font-bold">{reviewingRequest.status}</span></div>
              <div><strong>Note:</strong> &ldquo;{reviewingRequest.message}&rdquo;</div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Review Notes</label>
              <textarea
                rows={2}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Reason or verification note..."
                className="w-full text-base sm:text-xs p-2.5 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#8E82A6] dark:placeholder:text-[#A79BBF]"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button
                type="button"
                disabled={isReviewingRequest}
                onClick={() => setIsReviewModalOpen(false)}
                className="w-full sm:w-auto min-h-[44px] px-3.5 py-2 bg-[#F6F4FB] dark:bg-[#221C36] rounded-xl text-xs font-bold text-[#6B607C] dark:text-[#A79BBF] hover:bg-[#EDE9F7] dark:hover:bg-[#2B2344] cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isReviewingRequest}
                onClick={() => handleReview('declined')}
                className="w-full sm:w-auto min-h-[44px] px-3.5 py-2 bg-[#E11D48] hover:bg-rose-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                {isReviewingRequest ? 'Saving...' : reviewingRequest.status === 'approved' ? 'Revoke Access' : 'Decline'}
              </button>
              <button
                type="button"
                disabled={isReviewingRequest}
                onClick={() => handleReview('approved')}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2 bg-[#10B981] hover:bg-[#059669] disabled:opacity-60 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                {isReviewingRequest ? 'Saving...' : 'Approve & Grant'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Create / Edit User */}
      {isUserModalOpen && isOwner && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 dark:bg-black/75 backdrop-blur-xs"
          onClick={() => !isSavingUser && setIsUserModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#171324] rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 max-h-[90dvh] overflow-y-auto"
          >
            <div className="sm:hidden -mt-2 mb-1 flex justify-center">
              <div className="w-10 h-1 bg-[#D8D0E8] dark:bg-[#3D325B] rounded-full" />
            </div>
            <h3 className="font-display font-extrabold text-base text-[#1E162B] dark:text-[#F4F1FA]">
              {editingUser ? 'Edit User Profile' : 'Create User Profile'}
            </h3>

            <form onSubmit={handleSaveUserModal} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Full Name</label>
                <input
                  type="text"
                  value={userForm.displayName}
                  onChange={(e) => setUserForm({ ...userForm, displayName: e.target.value })}
                  placeholder="Amina Bello"
                  className="w-full px-3 py-2.5 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#8E82A6] dark:placeholder:text-[#A79BBF]"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Email</label>
                <input
                  type="email"
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  placeholder="student@example.com"
                  className="w-full px-3 py-2.5 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#8E82A6] dark:placeholder:text-[#A79BBF]"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Role</label>
                  <select
                    value={userForm.role}
                    onChange={(e) => setUserForm({ ...userForm, role: e.target.value as Role })}
                    className="w-full px-3 py-2.5 border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl bg-[#F6F4FB] dark:bg-[#221C36] text-[#1E162B] dark:text-[#F4F1FA]"
                  >
                    <option value="student">Student</option>
                    <option value="content_manager">Content Manager</option>
                    <option value="customer_support">Customer Support</option>
                    <option value="payment_manager">Payment Manager</option>
                    <option value="owner">Owner</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Status</label>
                  <select
                    value={userForm.status}
                    onChange={(e) =>
                      setUserForm({ ...userForm, status: e.target.value as 'active' | 'suspended' })
                    }
                    className="w-full px-3 py-2.5 border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl bg-[#F6F4FB] dark:bg-[#221C36] text-[#1E162B] dark:text-[#F4F1FA]"
                  >
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Learning Level</label>
                <select
                  value={userForm.learningLevel}
                  onChange={(e) =>
                    setUserForm({ ...userForm, learningLevel: e.target.value as LearningLevel })
                  }
                  className="w-full px-3 py-2.5 border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl bg-[#F6F4FB] dark:bg-[#221C36] text-[#1E162B] dark:text-[#F4F1FA]"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isSavingUser}
                  onClick={() => setIsUserModalOpen(false)}
                  className="w-full sm:w-auto min-h-[44px] px-4 py-2 bg-[#F6F4FB] dark:bg-[#221C36] rounded-xl font-bold text-[#6B607C] dark:text-[#A79BBF] hover:bg-[#EDE9F7] dark:hover:bg-[#2B2344] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingUser}
                  className="w-full sm:w-auto min-h-[44px] px-4 py-2 bg-[#6D28D9] hover:bg-[#5B21B6] disabled:opacity-60 text-white rounded-xl font-bold cursor-pointer"
                >
                  {isSavingUser ? 'Saving...' : editingUser ? 'Save User' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Record Payment */}
      {isPaymentModalOpen && isFinance && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 dark:bg-black/75 backdrop-blur-xs"
          onClick={() => !isRecordingPayment && setIsPaymentModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#171324] rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 max-h-[90dvh] overflow-y-auto"
          >
            <div className="sm:hidden -mt-2 mb-1 flex justify-center">
              <div className="w-10 h-1 bg-[#D8D0E8] dark:bg-[#3D325B] rounded-full" />
            </div>
            <h3 className="font-display font-extrabold text-base text-[#1E162B] dark:text-[#F4F1FA]">
              Record Student Payment
            </h3>

            <form onSubmit={handleRecordPayment} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Student</label>
                <select
                  value={paymentForm.userId}
                  onChange={(e) => setPaymentForm({ ...paymentForm, userId: e.target.value })}
                  className="w-full px-3 py-2.5 bg-[#F6F4FB] dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl font-semibold text-[#1E162B] dark:text-[#F4F1FA]"
                  required
                >
                  <option value="">Select student...</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.displayName} ({u.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Provider</label>
                  <select
                    value={paymentForm.provider}
                    onChange={(e) =>
                      setPaymentForm({
                        ...paymentForm,
                        provider: e.target.value as PaymentRecord['provider'],
                      })
                    }
                    className="w-full px-3 py-2.5 bg-[#F6F4FB] dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA]"
                  >
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="card">Card</option>
                    <option value="mobile_money">Mobile Money</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Status</label>
                  <select
                    value={paymentForm.status}
                    onChange={(e) =>
                      setPaymentForm({
                        ...paymentForm,
                        status: e.target.value as PaymentRecord['status'],
                      })
                    }
                    className="w-full px-3 py-2.5 bg-[#F6F4FB] dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA]"
                  >
                    <option value="verified">Verified</option>
                    <option value="pending">Pending</option>
                    <option value="failed">Failed</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Amount</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={paymentForm.amount}
                    onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                    className="w-full px-3 py-2.5 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl font-mono text-[#1E162B] dark:text-[#F4F1FA]"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Currency</label>
                  <input
                    type="text"
                    value={paymentForm.currency}
                    onChange={(e) => setPaymentForm({ ...paymentForm, currency: e.target.value })}
                    className="w-full px-3 py-2.5 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl font-mono uppercase text-[#1E162B] dark:text-[#F4F1FA]"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Provider Reference</label>
                <input
                  type="text"
                  value={paymentForm.providerRef}
                  onChange={(e) => setPaymentForm({ ...paymentForm, providerRef: e.target.value })}
                  placeholder="TRF-90211-GSP"
                  className="w-full px-3 py-2.5 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl font-mono text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#8E82A6] dark:placeholder:text-[#A79BBF]"
                  required
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isRecordingPayment}
                  onClick={() => setIsPaymentModalOpen(false)}
                  className="w-full sm:w-auto min-h-[44px] px-4 py-2 bg-[#F6F4FB] dark:bg-[#221C36] rounded-xl font-bold text-[#6B607C] dark:text-[#A79BBF] hover:bg-[#EDE9F7] dark:hover:bg-[#2B2344] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isRecordingPayment}
                  className="w-full sm:w-auto min-h-[44px] px-4 py-2 bg-[#10B981] hover:bg-[#059669] disabled:opacity-60 text-white rounded-xl font-bold cursor-pointer"
                >
                  {isRecordingPayment ? 'Recording...' : 'Record Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Invite Staff */}
      {isStaffModalOpen && isOwner && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 dark:bg-black/75 backdrop-blur-xs"
          onClick={() => !isSendingInvite && setIsStaffModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#171324] rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 max-h-[90dvh] overflow-y-auto"
          >
            <div className="sm:hidden -mt-2 mb-1 flex justify-center">
              <div className="w-10 h-1 bg-[#D8D0E8] dark:bg-[#3D325B] rounded-full" />
            </div>
            <h3 className="font-display font-extrabold text-base text-[#1E162B] dark:text-[#F4F1FA]">
              Invite Staff Member
            </h3>

            <form onSubmit={handleSendInvite} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Staff Email</label>
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="colleague@gspeak.edu"
                  className="w-full px-3 py-2.5 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-base sm:text-xs text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#8E82A6] dark:placeholder:text-[#A79BBF]"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Role</label>
                <select
                  value={inviteRole}
                  onChange={(e) =>
                    setInviteRole(
                      e.target.value as 'content_manager' | 'customer_support' | 'payment_manager'
                    )
                  }
                  className="w-full px-3 py-2.5 border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl bg-[#F6F4FB] dark:bg-[#221C36] text-[#1E162B] dark:text-[#F4F1FA]"
                >
                  <option value="content_manager">Content Manager</option>
                  <option value="customer_support">Customer Support Staff</option>
                  <option value="payment_manager">Payment Manager</option>
                </select>
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isSendingInvite}
                  onClick={() => setIsStaffModalOpen(false)}
                  className="w-full sm:w-auto min-h-[44px] px-4 py-2 bg-[#F6F4FB] dark:bg-[#221C36] rounded-xl text-xs font-bold text-[#6B607C] dark:text-[#A79BBF] hover:bg-[#EDE9F7] dark:hover:bg-[#2B2344] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSendingInvite}
                  className="w-full sm:w-auto min-h-[44px] px-4 py-2 bg-[#6D28D9] hover:bg-[#5B21B6] disabled:opacity-60 text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  {isSendingInvite ? 'Sending...' : 'Send Invite'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Delete Content Item Confirmation */}
      {deletingContentItem && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 dark:bg-black/75 backdrop-blur-xs"
          onClick={() => !isDeletingContent && setDeletingContentItem(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#171324] rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4"
          >
            <div className="sm:hidden -mt-2 mb-1 flex justify-center">
              <div className="w-10 h-1 bg-[#D8D0E8] dark:bg-[#3D325B] rounded-full" />
            </div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-[#881337]/40 text-[#E11D48] dark:text-[#FDA4AF] flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-base text-[#1E162B] dark:text-[#F4F1FA]">Delete Content</h3>
                <p className="text-xs text-[#6B607C] dark:text-[#A79BBF] capitalize">
                  {deletingContentItem.category.replace('_', ' ')}
                </p>
              </div>
            </div>

            <p className="text-xs text-[#6B607C] dark:text-[#A79BBF] leading-relaxed">
              Permanently delete <strong className="text-[#1E162B] dark:text-[#F4F1FA]">&ldquo;{deletingContentItem.title}&rdquo;</strong> from the catalog?
            </p>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeletingContent}
                onClick={() => setDeletingContentItem(null)}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2 bg-[#F6F4FB] dark:bg-[#221C36] rounded-xl text-xs font-bold text-[#6B607C] dark:text-[#A79BBF] hover:bg-[#EDE9F7] dark:hover:bg-[#2B2344] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingContent}
                onClick={confirmDeleteContent}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2 bg-[#E11D48] hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeletingContent ? 'Deleting...' : 'Delete'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

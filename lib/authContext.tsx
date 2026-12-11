'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
  User as FirebaseUser,
} from 'firebase/auth';
import { auth, testConnection } from './firebase';
import {
  FirestoreService,
  DEFAULT_APP_SETTINGS,
  ROOT_OWNER_EMAIL,
  ROOT_OWNER_UID as SERVICE_ROOT_OWNER_UID,
} from './firestoreService';
import {
  User,
  Role,
  UserProgress,
  ToastMessage,
  CourseLesson,
  ContentAccessGrant,
  AccessRequest,
  ProtectedContent,
  AppSettings,
} from './types';
import { FirebaseReadyService } from './firebase-ready/firebaseService';

export const ROOT_OWNER_UID = SERVICE_ROOT_OWNER_UID;
export const ADMIN_ROLES: Role[] = ['owner', 'content_manager', 'customer_support', 'payment_manager'];

const EMPTY_GUEST_PROGRESS: UserProgress = {
  userId: 'guest',
  completedLessonIds: [],
  bookmarkedLessonIds: [],
  inProgressLessonIds: [],
  courseLessonProgress: {},
  gameScores: {},
};

interface AuthContextType {
  currentUser: User | null;
  role: Role;
  isAdmin: boolean;
  isOwner: boolean;
  grantedContentAccess: ContentAccessGrant[];
  userAccessRequests: AccessRequest[];
  appSettings: AppSettings;
  hasContentAccess: (contentId?: string, isPremium?: boolean) => boolean;
  verifyContentAccess: (
    contentId: string,
    isPremium?: boolean
  ) => Promise<{
    hasAccess: boolean;
    reason?: string;
    grant?: ContentAccessGrant | null;
    protectedPayload?: ProtectedContent | null;
  }>;
  progress: UserProgress;
  toasts: ToastMessage[];
  isFirebaseConnected: boolean;
  authLoading: boolean;
  addToast: (type: 'success' | 'warning' | 'error' | 'info', title: string, message?: string) => void;
  removeToast: (id: string) => void;
  login: (email: string, password: string) => Promise<boolean>;
  signup: (displayName: string, email: string, password: string) => Promise<boolean>;
  resetPassword: (email: string) => Promise<boolean>;
  logout: () => Promise<void>;
  toggleBookmark: (contentId: string) => void;
  markCompleted: (contentId: string) => void;
  saveGameScore: (gameId: 'word_match' | 'grammar_challenge' | 'spelling_challenge', score: number) => void;
  isBookmarked: (contentId: string) => boolean;
  isCompleted: (contentId: string) => boolean;
  markCourseLessonProgress: (lesson: CourseLesson, percent: number, completed?: boolean) => void;
  markCourseLessonCompleted: (lesson: CourseLesson) => void;
  isCourseLessonCompleted: (lessonId: string) => boolean;
  getCourseLessonProgress: (lessonId: string) => number;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function syncAdminClaimsIfEligible(fbUser: FirebaseUser): Promise<boolean> {
  try {
    let tokenResult = await fbUser.getIdTokenResult();
    let hasClaim = Boolean(tokenResult.claims.admin || tokenResult.claims.role === 'owner');

    if (hasClaim || fbUser.uid === ROOT_OWNER_UID) {
      return true;
    }

    const email = (fbUser.email || '').toLowerCase().trim();
    if (email === ROOT_OWNER_EMAIL.toLowerCase() && fbUser.emailVerified) {
      const idToken = await fbUser.getIdToken();
      const res = await fetch('/api/admin/set-claims', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });

      if (res.ok) {
        const data = await res.json().catch(() => null);
        if (data?.success) {
          tokenResult = await fbUser.getIdTokenResult(true);
          hasClaim = Boolean(tokenResult.claims.admin || tokenResult.claims.role === 'owner');
          return hasClaim;
        }
      }
    }
  } catch {
    // Endpoint unavailable or unverified
  }
  return fbUser.uid === ROOT_OWNER_UID;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [progress, setProgress] = useState<UserProgress>(EMPTY_GUEST_PROGRESS);
  const [grantedContentAccess, setGrantedContentAccess] = useState<ContentAccessGrant[]>([]);
  const [userAccessRequests, setUserAccessRequests] = useState<AccessRequest[]>([]);
  const [appSettings, setAppSettings] = useState<AppSettings>(() => FirebaseReadyService.getAppSettings());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isFirebaseConnected, setIsFirebaseConnected] = useState<boolean>(true);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  const addToast = useCallback(
    (type: 'success' | 'warning' | 'error' | 'info', title: string, message?: string) => {
      const id = Math.random().toString(36).substring(2, 9);
      setToasts((prev) => [...prev, { id, type, title, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Subscribe to app settings (needed on /login for school branding) and catalog (only for active authenticated users)
  useEffect(() => {
    let mounted = true;
    const isAuthenticatedActive = Boolean(currentUser?.id && currentUser.status === 'active');
    const isCurrentAdmin =
      isAuthenticatedActive && ADMIN_ROLES.includes(currentUser?.role || 'guest');

    const unsubCatalog = isAuthenticatedActive
      ? FirestoreService.subscribeToPublicCatalog(
          isCurrentAdmin,
          (items) => {
            if (!mounted) return;
            FirebaseReadyService.cacheContentList(items);
          },
          (courseLessons) => {
            if (!mounted) return;
            FirebaseReadyService.saveCourseLessons(courseLessons);
          },
          (err) => {
            console.warn('Public catalog real-time listener warning:', err.message);
          }
        )
      : () => {};

    const unsubSettings = FirestoreService.subscribeToAppSettings(
      (settings) => {
        if (mounted) setAppSettings(settings);
      },
      () => {
        if (mounted) setAppSettings(DEFAULT_APP_SETTINGS);
      }
    );

    return () => {
      mounted = false;
      unsubCatalog();
      unsubSettings();
    };
  }, [currentUser?.id, currentUser?.role, currentUser?.status]);

  // Listen to Firebase Auth state & per-user Firestore subscriptions
  useEffect(() => {
    let mounted = true;
    let unsubUserProfile: (() => void) | null = null;
    let unsubUserGrants: (() => void) | null = null;
    let unsubUserRequests: (() => void) | null = null;

    const cleanupUserListeners = () => {
      unsubUserProfile?.();
      unsubUserGrants?.();
      unsubUserRequests?.();
      unsubUserProfile = null;
      unsubUserGrants = null;
      unsubUserRequests = null;
    };

    testConnection().then((connected) => {
      if (mounted) {
        setIsFirebaseConnected(connected);
      }
    });

    const unsubscribeAuth = onAuthStateChanged(auth, async (fbUser: FirebaseUser | null) => {
      if (!mounted) return;
      cleanupUserListeners();
      setAuthLoading(true);

      if (fbUser) {
        const hasAdminClaim = await syncAdminClaimsIfEligible(fbUser);
        const email = fbUser.email || '';
        const existingProfile = await FirestoreService.getUserProfile(fbUser.uid);

        const isOwnerAccount =
          fbUser.uid === ROOT_OWNER_UID ||
          hasAdminClaim ||
          (fbUser.emailVerified && email.toLowerCase() === ROOT_OWNER_EMAIL.toLowerCase());

        let assignedRole: Role = 'student';
        if (isOwnerAccount) {
          assignedRole = 'owner';
        } else if (existingProfile?.role && existingProfile.role !== 'guest') {
          assignedRole = existingProfile.role;
        }

        const userObj: User = {
          id: fbUser.uid,
          displayName:
            fbUser.displayName || existingProfile?.displayName || email.split('@')[0] || 'Student',
          email,
          role: assignedRole,
          status: existingProfile?.status || 'active',
          createdAt: existingProfile?.createdAt || new Date().toISOString(),
          updatedAt: existingProfile?.updatedAt,
          learningLevel: existingProfile?.learningLevel || 'Beginner',
          themePreference: existingProfile?.themePreference,
        };

        if (userObj.status === 'suspended' && !isOwnerAccount) {
          await signOut(auth).catch(() => {});
          if (mounted) {
            setCurrentUser(null);
            setGrantedContentAccess([]);
            setUserAccessRequests([]);
            setProgress(EMPTY_GUEST_PROGRESS);
            setAuthLoading(false);
            addToast(
              'error',
              'Account Suspended',
              'Your account has been suspended. Please contact school administration.'
            );
          }
          return;
        }

        if (!mounted) return;
        setCurrentUser(userObj);

        // Ensure authenticated user profile exists in Firestore
        if (!existingProfile || isOwnerAccount) {
          FirestoreService.saveUserProfile(userObj).catch(() => {});
        }

        if (isOwnerAccount) {
          FirestoreService.seedAllCollectionsIfEmpty()
            .then((res) => {
              if (res.seeded && mounted) {
                FirebaseReadyService.syncWithFirestore({
                  isAdmin: true,
                  role: 'owner',
                  currentUid: fbUser.uid,
                }).catch(() => {});
              }
            })
            .catch(() => {});
        }

        // Real-time listener on /users/{uid} so role/status changes apply live
        unsubUserProfile = FirestoreService.subscribeToUserProfile(
          fbUser.uid,
          (profile) => {
            if (!mounted || !profile) return;
            if (profile.status === 'suspended' && !isOwnerAccount) {
              signOut(auth).catch(() => {});
              setCurrentUser(null);
              setGrantedContentAccess([]);
              setUserAccessRequests([]);
              setProgress(EMPTY_GUEST_PROGRESS);
              addToast(
                'error',
                'Account Suspended',
                'Your access has been restricted. Please contact school administration.'
              );
              return;
            }
            setCurrentUser((prev) =>
              prev
                ? {
                    ...prev,
                    displayName: profile.displayName || prev.displayName,
                    role: isOwnerAccount ? 'owner' : profile.role,
                    status: profile.status,
                    learningLevel: profile.learningLevel || prev.learningLevel,
                    themePreference: profile.themePreference ?? prev.themePreference,
                    updatedAt: profile.updatedAt,
                  }
                : profile
            );
          },
          (err) => console.warn('User profile listener warning:', err.message)
        );

        // Real-time listener on /contentAccess where userId == uid
        unsubUserGrants = FirestoreService.subscribeToUserContentAccess(
          fbUser.uid,
          (grants) => {
            if (!mounted) return;
            setGrantedContentAccess(grants);
            FirebaseReadyService.saveContentAccessCache(grants);
          },
          (err) => console.warn('Content access listener warning:', err.message)
        );

        // Real-time listener on /accessRequests where userId == uid
        unsubUserRequests = FirestoreService.subscribeToUserAccessRequests(
          fbUser.uid,
          (reqs) => {
            if (!mounted) return;
            setUserAccessRequests(reqs);
          },
          (err) => console.warn('User access request listener warning:', err.message)
        );

        const firestoreProgress = await FirestoreService.getUserProgress(fbUser.uid);
        if (mounted) {
          if (firestoreProgress) {
            setProgress(firestoreProgress);
          } else {
            const initProg = FirebaseReadyService.getUserProgress(fbUser.uid);
            setProgress(initProg);
            FirestoreService.saveUserProgress(initProg).catch(() => {});
          }
        }

        FirebaseReadyService.syncWithFirestore({
          isAdmin: userObj.status === 'active' && ADMIN_ROLES.includes(userObj.role),
          role: userObj.role,
          currentUid: fbUser.uid,
        }).catch(() => {});
      } else {
        setCurrentUser(null);
        setGrantedContentAccess([]);
        setUserAccessRequests([]);
        setProgress(EMPTY_GUEST_PROGRESS);
      }

      if (mounted) {
        setAuthLoading(false);
      }
    });

    return () => {
      mounted = false;
      cleanupUserListeners();
      unsubscribeAuth();
    };
  }, [addToast]);

  const login = async (email: string, password: string): Promise<boolean> => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password?.trim()) {
      addToast('error', 'Missing Credentials', 'Please provide both your email and password.');
      return false;
    }

    try {
      const userCredential = await signInWithEmailAndPassword(auth, trimmedEmail, password);
      const fbUser = userCredential.user;
      const hasAdminClaim = await syncAdminClaimsIfEligible(fbUser);
      const profile = await FirestoreService.getUserProfile(fbUser.uid);

      if (profile?.status === 'suspended') {
        await signOut(auth);
        addToast(
          'error',
          'Account Suspended',
          'Your account has been suspended. Please contact school administration.'
        );
        return false;
      }

      const isOwnerAccount =
        fbUser.uid === ROOT_OWNER_UID ||
        hasAdminClaim ||
        (fbUser.emailVerified && trimmedEmail.toLowerCase() === ROOT_OWNER_EMAIL.toLowerCase());

      let roleToAssign: Role = 'student';
      if (isOwnerAccount) {
        roleToAssign = 'owner';
      } else if (profile?.role && profile.role !== 'guest') {
        roleToAssign = profile.role;
      }

      const loggedUser: User = {
        id: fbUser.uid,
        displayName: fbUser.displayName || profile?.displayName || trimmedEmail.split('@')[0],
        email: trimmedEmail,
        role: roleToAssign,
        status: profile?.status || 'active',
        createdAt: profile?.createdAt || new Date().toISOString(),
        updatedAt: profile?.updatedAt,
        learningLevel: profile?.learningLevel || 'Beginner',
        themePreference: profile?.themePreference,
      };

      setCurrentUser(loggedUser);
      if (!profile) {
        await FirestoreService.saveUserProfile(loggedUser).catch(() => {});
      }

      const isAdminRole = loggedUser.status === 'active' && ADMIN_ROLES.includes(loggedUser.role);
      addToast(
        'success',
        `Welcome back, ${loggedUser.displayName}!`,
        `Signed in as ${
          loggedUser.role === 'owner'
            ? 'Administrator (Full Access)'
            : isAdminRole
            ? loggedUser.role.replace('_', ' ')
            : 'Student'
        }.`
      );
      return true;
    } catch (err: unknown) {
      const errObj = err as { code?: string; message?: string };
      if (errObj?.code === 'auth/invalid-credential' || errObj?.code === 'auth/wrong-password') {
        addToast('error', 'Authentication Failed', 'Invalid email or password combination.');
      } else if (errObj?.code === 'auth/user-not-found') {
        addToast('error', 'Account Not Found', 'No account exists with this email. Please sign up.');
      } else if (errObj?.code === 'auth/too-many-requests') {
        addToast('error', 'Too Many Attempts', 'Please wait a moment before trying again.');
      } else {
        addToast('error', 'Sign In Error', errObj?.message || 'Could not complete sign in.');
      }
      return false;
    }
  };

  const signup = async (displayName: string, email: string, password: string): Promise<boolean> => {
    const trimmedEmail = email.trim();
    const trimmedName = displayName.trim();

    if (!trimmedName || !trimmedEmail || !password || password.trim().length < 6) {
      addToast('error', 'Invalid Registration', 'Name, email, and a 6+ character password are required.');
      return false;
    }

    try {
      const userCredential = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
      const fbUser = userCredential.user;
      await updateProfile(fbUser, { displayName: trimmedName });

      const newUser: User = {
        id: fbUser.uid,
        displayName: trimmedName,
        email: trimmedEmail,
        role: 'student',
        status: 'active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        learningLevel: 'Beginner',
      };

      await FirestoreService.saveUserProfile(newUser);

      const initialProg: UserProgress = {
        userId: fbUser.uid,
        completedLessonIds: [],
        bookmarkedLessonIds: [],
        inProgressLessonIds: [],
        courseLessonProgress: {},
        gameScores: {},
      };
      await FirestoreService.saveUserProgress(initialProg);

      setCurrentUser(newUser);
      setProgress(initialProg);

      addToast('success', 'Account Created!', `Welcome to GO Speak and Sound English, ${trimmedName}.`);
      return true;
    } catch (err: unknown) {
      const errObj = err as { code?: string; message?: string };
      if (errObj?.code === 'auth/email-already-in-use') {
        addToast('error', 'Email Already In Use', 'An account already exists with this email address.');
      } else if (errObj?.code === 'auth/weak-password') {
        addToast('error', 'Weak Password', 'Please choose a password with at least 6 characters.');
      } else {
        addToast('error', 'Registration Error', errObj?.message || 'Could not complete registration.');
      }
      return false;
    }
  };

  const resetPassword = async (email: string): Promise<boolean> => {
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes('@')) {
      addToast('error', 'Invalid Email', 'Please provide a valid registered email address.');
      return false;
    }

    try {
      await sendPasswordResetEmail(auth, trimmed);
      addToast('success', 'Password Reset Email Sent', `Check your inbox at ${trimmed} for reset instructions.`);
      return true;
    } catch (err: unknown) {
      const errObj = err as { code?: string };
      if (errObj?.code === 'auth/user-not-found') {
        addToast('error', 'Account Not Found', 'No registered account found with that email address.');
        return false;
      }
      addToast(
        'info',
        'Password Reset Requested',
        `If ${trimmed} matches a registered account, a reset email has been dispatched.`
      );
      return true;
    }
  };

  const logout = async (): Promise<void> => {
    try {
      await signOut(auth);
    } catch (err) {
      console.warn('Sign out error:', err);
    }
    setCurrentUser(null);
    setGrantedContentAccess([]);
    setUserAccessRequests([]);
    setProgress(EMPTY_GUEST_PROGRESS);
    addToast('info', 'Signed Out', 'You have been signed out. Sign in anytime to continue.');
  };

  const toggleBookmark = (contentId: string) => {
    if (!currentUser) {
      addToast('warning', 'Sign In Required', 'Create a student account to bookmark lessons.');
      return;
    }
    const exists = progress.bookmarkedLessonIds.includes(contentId);
    const updated = {
      ...progress,
      bookmarkedLessonIds: exists
        ? progress.bookmarkedLessonIds.filter((id) => id !== contentId)
        : [...progress.bookmarkedLessonIds, contentId],
    };
    setProgress(updated);
    FirebaseReadyService.saveUserProgress(updated);
    addToast('success', exists ? 'Bookmark Removed' : 'Lesson Bookmarked');
  };

  const markCompleted = (contentId: string) => {
    if (!currentUser) {
      addToast('warning', 'Sign In Required', 'Sign in to save your completion progress.');
      return;
    }
    const isComp = progress.completedLessonIds.includes(contentId);
    const updated = {
      ...progress,
      completedLessonIds: isComp
        ? progress.completedLessonIds
        : [...progress.completedLessonIds, contentId],
    };
    setProgress(updated);
    FirebaseReadyService.saveUserProgress(updated);
    addToast('success', 'Lesson Completed!', 'Your learning progress has been updated.');
  };

  const saveGameScore = (
    gameId: 'word_match' | 'grammar_challenge' | 'spelling_challenge',
    score: number
  ) => {
    if (!currentUser) return;
    const currentHigh = progress.gameScores[gameId] || 0;
    const updated = {
      ...progress,
      gameScores: {
        ...progress.gameScores,
        [gameId]: Math.max(currentHigh, score),
      },
    };
    setProgress(updated);
    FirebaseReadyService.saveUserProgress(updated);
    addToast('success', 'New High Score!', `Saved ${score} points in ${gameId.replace('_', ' ')}.`);
  };

  const isBookmarked = (contentId: string): boolean => {
    return progress.bookmarkedLessonIds.includes(contentId);
  };

  const isCompleted = (contentId: string): boolean => {
    return progress.completedLessonIds.includes(contentId);
  };

  const markCourseLessonProgress = (lesson: CourseLesson, percent: number, completed: boolean = false) => {
    const isComp = completed || percent >= 95;
    const currentCourse = progress.courseLessonProgress || {};
    const existing = currentCourse[lesson.id];
    const prevCompleted = existing?.completed || false;
    const finalCompleted = isComp || prevCompleted;
    const finalPercent = Math.max(existing?.percent || 0, Math.min(100, Math.round(percent)));

    const updatedCourse = {
      ...currentCourse,
      [lesson.id]: {
        percent: finalPercent,
        completed: finalCompleted,
        lastWatchedAt: new Date().toISOString(),
      },
    };

    const updated: UserProgress = {
      ...progress,
      courseLessonProgress: updatedCourse,
      lastWatchedLesson: {
        classId: lesson.classId,
        termId: lesson.termId,
        weekNumber: lesson.weekNumber,
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        timestamp: new Date().toISOString(),
        progressPercent: finalPercent,
      },
      completedLessonIds:
        finalCompleted && !progress.completedLessonIds.includes(lesson.id)
          ? [...progress.completedLessonIds, lesson.id]
          : progress.completedLessonIds,
    };

    setProgress(updated);
    if (currentUser) {
      FirebaseReadyService.saveUserProgress(updated);
    }
  };

  const markCourseLessonCompleted = (lesson: CourseLesson) => {
    markCourseLessonProgress(lesson, 100, true);
    addToast('success', 'Lesson Completed!', `Mastered: ${lesson.title}`);
  };

  const isCourseLessonCompleted = (lessonId: string): boolean => {
    if (progress.completedLessonIds.includes(lessonId)) return true;
    return Boolean(progress.courseLessonProgress?.[lessonId]?.completed);
  };

  const getCourseLessonProgress = (lessonId: string): number => {
    if (isCourseLessonCompleted(lessonId)) return 100;
    return progress.courseLessonProgress?.[lessonId]?.percent || 0;
  };

  const currentRole: Role = currentUser?.role || 'guest';
  const isActiveAccount = currentUser?.status === 'active';
  const isOwner = isActiveAccount && currentRole === 'owner';
  const isAdmin = isActiveAccount && ADMIN_ROLES.includes(currentRole);

  const hasContentAccess = useCallback(
    (contentId?: string, isPremium?: boolean): boolean => {
      if (!isPremium) return true;
      if (isAdmin) return true;
      if (!currentUser || currentUser.status !== 'active' || !contentId) return false;

      // Authoritative check against /contentAccess real-time state
      const grant = grantedContentAccess.find(
        (g) => g.userId === currentUser.id && g.contentId === contentId
      );
      if (grant) {
        return grant.status === 'active';
      }

      // Secondary check only if no explicit contentAccess grant/revocation doc exists yet
      return userAccessRequests.some(
        (r) => r.userId === currentUser.id && r.contentId === contentId && r.status === 'approved'
      );
    },
    [isAdmin, currentUser, grantedContentAccess, userAccessRequests]
  );

  const verifyContentAccess = useCallback(
    async (contentId: string, isPremium?: boolean) => {
      return FirestoreService.verifyContentAccessFromServer({
        userId: currentUser?.id || null,
        contentId,
        isPremium,
        isAdminRole: isAdmin,
      });
    },
    [currentUser?.id, isAdmin]
  );

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        role: currentRole,
        isAdmin,
        isOwner,
        grantedContentAccess,
        userAccessRequests,
        appSettings,
        hasContentAccess,
        verifyContentAccess,
        progress,
        toasts,
        isFirebaseConnected,
        authLoading,
        addToast,
        removeToast,
        login,
        signup,
        resetPassword,
        logout,
        toggleBookmark,
        markCompleted,
        saveGameScore,
        isBookmarked,
        isCompleted,
        markCourseLessonProgress,
        markCourseLessonCompleted,
        isCourseLessonCompleted,
        getCourseLessonProgress,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

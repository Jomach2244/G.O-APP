'use client';

import React, { useState, useEffect, useSyncExternalStore } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Flame, Zap, Trophy, ArrowRight, Sparkles, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/lib/authContext';
import AppSidebar, { AppNavTab } from '@/components/app/AppSidebar';
import AppTopBar from '@/components/app/AppTopBar';
import AppMobileNav from '@/components/app/AppMobileNav';
import { AppMascot, CircularProgressRing } from '@/components/app/AppMascot';
import DailyHubView from '@/components/app/DailyHubView';
import QuickSearchModal from '@/components/app/QuickSearchModal';
import CoursePlatformView from '@/components/course/CoursePlatformView';
import LessonsLibraryView from '@/components/LessonsLibraryView';
import MannersLibraryView from '@/components/MannersLibraryView';
import GamesLibraryView from '@/components/GamesLibraryView';
import StudentDashboard from '@/components/StudentDashboard';
import VideoPlayerModal from '@/components/VideoPlayerModal';
import GoodMannersDetailModal from '@/components/GoodMannersDetailModal';
import PayLaterModal from '@/components/PayLaterModal';
import AuthModal from '@/components/AuthModal';
import NotificationDrawer from '@/components/NotificationDrawer';
import { FirebaseReadyService } from '@/lib/firebase-ready/firebaseService';
import { INITIAL_LESSONS, INITIAL_MANNERS } from '@/lib/storage';
import { useClientValue } from '@/lib/useClientValue';
import { ContentItem, SchoolClass, LastWatchedLesson } from '@/lib/types';
import { computeLearningStats } from '@/lib/gamification';
import { soundFx } from '@/lib/soundEffects';

function DesktopCompanionPanel({
  onNavigate,
  onOpenAuth,
}: {
  onNavigate: (tab: AppNavTab) => void;
  onOpenAuth: (mode?: 'signin' | 'signup') => void;
}) {
  const { currentUser, progress } = useAuth();
  const stats = computeLearningStats(progress);
  const unlockedBadges = stats.badges.filter((b) => b.unlocked);

  return (
    <aside className="hidden xl:flex flex-col w-80 shrink-0 gap-4 pt-5 pr-5 pb-8 sticky top-13 self-start">
      {/* Level & XP Ring Card */}
      <div className="bg-white rounded-3xl border border-[#E4DFEF] p-5 space-y-4">
        <div className="flex items-center gap-3.5">
          <CircularProgressRing
            percent={stats.levelProgressPercent}
            size={60}
            strokeWidth={6}
            progressColor="#6D28D9"
          >
            <span className="font-display font-extrabold text-sm text-[#6D28D9] tabular-nums">
              L{stats.level}
            </span>
          </CircularProgressRing>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B607C]">
              English Track
            </div>
            <div className="font-display font-bold text-base text-[#1E162B] truncate">
              {currentUser ? currentUser.displayName : 'Guest Explorer'}
            </div>
            <div className="text-xs text-[#6B607C] tabular-nums">
              {stats.xpIntoLevel} / 150 XP to Level {stats.level + 1}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <div className="p-3 rounded-2xl bg-[#FFFBEB] border border-amber-200/70">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
              <Flame className="w-4 h-4 fill-orange-500 text-orange-500" />
              <span className="tabular-nums">{stats.streakDays} Days</span>
            </div>
            <div className="text-[11px] text-amber-700/80 mt-0.5">Active Streak</div>
          </div>
          <div className="p-3 rounded-2xl bg-[#F0F9FF] border border-sky-200/70">
            <div className="flex items-center gap-1.5 text-xs font-bold text-sky-900">
              <Zap className="w-4 h-4 fill-amber-400 text-amber-500" />
              <span className="tabular-nums">{stats.totalXp} XP</span>
            </div>
            <div className="text-[11px] text-sky-800/80 mt-0.5">Total Earned</div>
          </div>
        </div>
      </div>

      {/* Achievements Preview */}
      <div className="bg-white rounded-3xl border border-[#E4DFEF] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-display font-bold text-sm text-[#1E162B] flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-[#F59E0B]" />
            <span>Achievements</span>
          </span>
          <button
            onClick={() => {
              soundFx.playClick();
              onNavigate('mylearning');
            }}
            className="text-xs font-bold text-[#6D28D9] hover:underline cursor-pointer"
          >
            {unlockedBadges.length}/{stats.badges.length}
          </button>
        </div>

        <div className="space-y-2">
          {stats.badges.slice(0, 3).map((badge) => (
            <div
              key={badge.id}
              className={`flex items-center gap-2.5 p-2.5 rounded-2xl border ${
                badge.unlocked
                  ? 'bg-[#ECFDF5]/60 border-emerald-200'
                  : 'bg-[#F6F4FB] border-[#E4DFEF] opacity-75'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  badge.unlocked
                    ? 'bg-emerald-500 text-white'
                    : 'bg-white text-[#6B607C] border border-[#E4DFEF]'
                }`}
              >
                {badge.unlocked ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#1E162B] truncate">{badge.title}</div>
                <div className="text-[11px] text-[#6B607C] truncate">{badge.description}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Sign in prompt or Pip tip */}
      {!currentUser ? (
        <div className="bg-white rounded-3xl border border-[#E4DFEF] p-5 space-y-3">
          <div className="flex items-center gap-3">
            <AppMascot mood="cheering" size="sm" />
            <div className="text-xs font-bold text-[#1E162B] leading-snug">
              Save your XP, badges, and class progress!
            </div>
          </div>
          <button
            onClick={() => onOpenAuth('signup')}
            className="w-full py-2.5 bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-bold rounded-2xl border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-[3px] transition-all cursor-pointer"
          >
            Create Free Profile
          </button>
        </div>
      ) : (
        <button
          onClick={() => {
            soundFx.playClick();
            onNavigate('games');
          }}
          className="w-full p-4 bg-[#1E162B] hover:bg-[#2E2242] text-white rounded-3xl border-b-4 border-black/40 active:border-b-0 active:translate-y-[3px] transition-all flex items-center justify-between text-left cursor-pointer"
        >
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
              Quick Practice
            </div>
            <div className="font-display font-bold text-sm mt-0.5">Jump into Games Lab</div>
          </div>
          <ArrowRight className="w-4 h-4 text-amber-300 shrink-0" />
        </button>
      )}
    </aside>
  );
}

function MainApp() {
  const { authLoading } = useAuth();
  const [currentTab, setCurrentTab] = useState<AppNavTab>('home');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals & Drawers
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  const soundEnabled = useSyncExternalStore(
    soundFx.subscribe,
    soundFx.getSnapshot,
    soundFx.getServerSnapshot
  );

  useEffect(() => {
    soundFx.init();
  }, []);

  // Active items for interactive player/detail modals
  const [selectedLesson, setSelectedLesson] = useState<ContentItem | null>(null);
  const [selectedManners, setSelectedManners] = useState<ContentItem | null>(null);
  const [payLaterItem, setPayLaterItem] = useState<ContentItem | null>(null);

  // Deep linking into CoursePlatformView
  const [curriculumSelectedClass, setCurriculumSelectedClass] = useState<SchoolClass | null>(null);
  const [curriculumResumeLesson, setCurriculumResumeLesson] = useState<LastWatchedLesson | null>(null);

  // Synchronized catalog items
  const lessons = useClientValue(() => FirebaseReadyService.getLessons(), INITIAL_LESSONS);
  const manners = useClientValue(() => FirebaseReadyService.getManners(), INITIAL_MANNERS);

  // Handle URL query deep links (?tab=manners&id=gm-05 or ?tab=lessons&id=vl-05)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab') as AppNavTab | null;
    const idParam = params.get('id');
    const validTabs: AppNavTab[] = ['home', 'curriculum', 'lessons', 'manners', 'games', 'mylearning'];

    if (!tabParam && !idParam) return;

    Promise.resolve().then(() => {
      if (!active) return;
      if (tabParam && validTabs.includes(tabParam)) {
        setCurrentTab(tabParam);
      }

      if (idParam) {
        const matchedManners = manners.find((m) => m.id === idParam);
        if (matchedManners) {
          setCurrentTab('manners');
          setSelectedManners(matchedManners);
          return;
        }
        const matchedLesson = lessons.find((l) => l.id === idParam);
        if (matchedLesson) {
          setCurrentTab('lessons');
          setSelectedLesson(matchedLesson);
        }
      }
    });

    return () => {
      active = false;
    };
  }, [lessons, manners]);

  // Global keyboard shortcut: Cmd+K / Ctrl+K opens quick command palette
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleOpenAuth = (mode: 'signin' | 'signup' = 'signin') => {
    setAuthMode(mode);
    setIsAuthOpen(true);
  };

  const handleOpenPayLater = (item: ContentItem) => {
    setPayLaterItem(item);
  };

  const handleToggleSound = () => {
    soundFx.toggleSound();
  };

  const handleNavigate = (tab: AppNavTab) => {
    setCurrentTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectClassFromSearch = (schoolClass: SchoolClass) => {
    setCurriculumSelectedClass(schoolClass);
    setCurriculumResumeLesson(null);
    setCurrentTab('curriculum');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResumeCourseLesson = (lastWatched: LastWatchedLesson) => {
    setCurriculumResumeLesson(lastWatched);
    setCurriculumSelectedClass(null);
    setCurrentTab('curriculum');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F6F4FB] text-[#1E162B] flex flex-row font-sans selection:bg-[#DDD6FE] selection:text-[#4C1D95] antialiased">
      {/* 1. Desktop & Tablet Persistent Tactile App Rail */}
      <AppSidebar
        currentTab={currentTab}
        onNavigate={handleNavigate}
        onOpenAuth={handleOpenAuth}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
      />

      {/* 2. Main Application Viewport Frame */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <AppTopBar
          currentTab={currentTab}
          onNavigate={handleNavigate}
          onOpenSearch={() => setIsSearchOpen(true)}
          onOpenNotifications={() => setIsNotificationsOpen(true)}
          onOpenAuth={handleOpenAuth}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
        />

        <div className="flex-1 flex justify-center">
          {/* Primary App Screen Area */}
          <main className="flex-1 min-w-0 overflow-x-hidden pb-24 md:pb-10 max-w-3xl xl:max-w-[780px]">
            {authLoading && currentTab === 'home' ? (
              <div className="px-4 py-5 space-y-4">
                <div className="h-24 rounded-3xl bg-white border border-[#E4DFEF] animate-pulse" />
                <div className="h-44 rounded-3xl bg-white border border-[#E4DFEF] animate-pulse" />
                <div className="grid grid-cols-2 gap-3">
                  <div className="h-28 rounded-2xl bg-white border border-[#E4DFEF] animate-pulse" />
                  <div className="h-28 rounded-2xl bg-white border border-[#E4DFEF] animate-pulse" />
                </div>
              </div>
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentTab}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                >
                  {currentTab === 'home' && (
                    <DailyHubView
                      onNavigateTab={(tab) => handleNavigate(tab)}
                      onOpenLesson={(les) => setSelectedLesson(les)}
                      onOpenManners={(item) => setSelectedManners(item)}
                      onRequestAccess={(item) => handleOpenPayLater(item)}
                      onResumeCourseLesson={handleResumeCourseLesson}
                      lessons={lessons}
                      manners={manners}
                    />
                  )}

                  {currentTab === 'curriculum' && (
                    <CoursePlatformView
                      key={
                        curriculumSelectedClass?.id ||
                        curriculumResumeLesson?.lessonId ||
                        'curriculum-default'
                      }
                      onRequestAccess={(les) => handleOpenPayLater(les)}
                      onOpenGamesTab={() => handleNavigate('games')}
                      selectedClassFromParent={curriculumSelectedClass}
                      resumeLessonFromParent={curriculumResumeLesson}
                    />
                  )}

                  {currentTab === 'lessons' && (
                    <LessonsLibraryView
                      lessons={lessons}
                      onOpenLesson={(les) => setSelectedLesson(les)}
                      onRequestAccess={(les) => handleOpenPayLater(les)}
                      searchQuery={searchQuery}
                      onSearchChange={setSearchQuery}
                    />
                  )}

                  {currentTab === 'manners' && (
                    <MannersLibraryView
                      manners={manners}
                      onOpenManners={(item) => setSelectedManners(item)}
                      onRequestAccess={(item) => handleOpenPayLater(item)}
                      searchQuery={searchQuery}
                      onSearchChange={setSearchQuery}
                    />
                  )}

                  {currentTab === 'games' && <GamesLibraryView />}

                  {currentTab === 'mylearning' && (
                    <StudentDashboard
                      onOpenLesson={(les) => setSelectedLesson(les)}
                      onOpenManners={(item) => setSelectedManners(item)}
                      onOpenGame={() => handleNavigate('games')}
                      onOpenAuth={handleOpenAuth}
                      onNavigateTab={(tab) => handleNavigate(tab as AppNavTab)}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            )}
          </main>

          {/* Desktop Right Companion Panel for App Balance */}
          <DesktopCompanionPanel
            onNavigate={handleNavigate}
            onOpenAuth={handleOpenAuth}
          />
        </div>
      </div>

      {/* 3. Persistent Mobile Bottom App Dock */}
      <AppMobileNav currentTab={currentTab} onNavigate={handleNavigate} />

      {/* 4. Global Quick Search Sheet */}
      <QuickSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectClass={handleSelectClassFromSearch}
        onSelectLesson={(les) => setSelectedLesson(les)}
        onSelectManners={(m) => setSelectedManners(m)}
        onSelectGamesTab={() => handleNavigate('games')}
      />

      {/* 5. Interactive Content Sheets & Drawers */}
      <VideoPlayerModal
        lesson={selectedLesson}
        onClose={() => setSelectedLesson(null)}
        onRequestAccess={(les) => {
          setSelectedLesson(null);
          handleOpenPayLater(les);
        }}
        onSelectLesson={(les) => setSelectedLesson(les)}
      />

      <GoodMannersDetailModal
        item={selectedManners}
        onClose={() => setSelectedManners(null)}
        onRequestAccess={(item) => {
          setSelectedManners(null);
          handleOpenPayLater(item);
        }}
        onSelectItem={(item) => setSelectedManners(item)}
      />

      <PayLaterModal
        isOpen={!!payLaterItem}
        contentItem={payLaterItem}
        onClose={() => setPayLaterItem(null)}
        onOpenAuth={() => handleOpenAuth('signin')}
      />

      <AuthModal
        isOpen={isAuthOpen}
        initialMode={authMode}
        onClose={() => setIsAuthOpen(false)}
      />

      <NotificationDrawer
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        onOpenLesson={(id) => {
          const found = lessons.find((l) => l.id === id);
          if (found) setSelectedLesson(found);
        }}
      />
    </div>
  );
}

export default function Home() {
  return <MainApp />;
}

'use client';

import React from 'react';
import Link from 'next/link';
import {
  Bookmark,
  CheckCircle2,
  Trophy,
  Play,
  UserPlus,
  Flame,
  Zap,
  ShieldCheck,
  LogOut,
  ChevronRight,
  Lock,
  Palette,
} from 'lucide-react';
import { useAuth } from '@/lib/authContext';
import { FirebaseReadyService } from '@/lib/firebase-ready/firebaseService';
import { ContentItem } from '@/lib/types';
import { computeLearningStats } from '@/lib/gamification';
import { soundFx } from '@/lib/soundEffects';
import { AppMascot, CircularProgressRing } from './app/AppMascot';
import ThemeToggle from './app/ThemeToggle';

interface StudentDashboardProps {
  onOpenLesson: (lesson: ContentItem) => void;
  onOpenManners: (item: ContentItem) => void;
  onOpenGame: (gameId: string) => void;
  onOpenAuth: (mode?: 'signin' | 'signup') => void;
  onNavigateTab: (tab: string) => void;
}

export default function StudentDashboard({
  onOpenLesson,
  onOpenGame,
  onOpenAuth,
  onNavigateTab,
}: StudentDashboardProps) {
  const { currentUser, role, progress, logout } = useAuth();
  const stats = computeLearningStats(progress);
  const isStaffOrOwner = ['content_manager', 'customer_support', 'payment_manager', 'owner'].includes(role);

  const allLessons = FirebaseReadyService.getLessons();
  const allManners = FirebaseReadyService.getManners();

  if (!currentUser) {
    return (
      <div className="px-4 py-8 sm:py-12 text-center space-y-5 text-[#1E162B] dark:text-[#F4F1FA]">
        <AppMascot mood="happy" size="lg" className="mx-auto" />
        <div className="space-y-1.5">
          <h2 className="font-display font-extrabold text-xl sm:text-2xl text-[#1E162B] dark:text-[#F4F1FA]">
            Create Your Learner Profile
          </h2>
          <p className="text-xs sm:text-sm text-[#6B607C] dark:text-[#A79BBF] max-w-sm mx-auto leading-relaxed">
            Save your streak, earn XP badges, bookmark lessons, and keep your game high scores across devices.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row justify-center gap-2.5 max-w-xs sm:max-w-sm mx-auto">
          <button
            onClick={() => {
              soundFx.playClick();
              onOpenAuth('signup');
            }}
            className="w-full py-3 px-5 bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs sm:text-sm font-display font-bold rounded-2xl border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-[3px] flex items-center justify-center gap-2 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Create Free Account</span>
          </button>
          <button
            onClick={() => {
              soundFx.playClick();
              onOpenAuth('signin');
            }}
            className="w-full py-3 px-5 bg-white dark:bg-[#171324] border-2 border-[#E4DFEF] dark:border-[#2E2646] border-b-4 text-[#1E162B] dark:text-[#F4F1FA] text-xs sm:text-sm font-display font-bold rounded-2xl active:border-b-2 active:translate-y-[2px] cursor-pointer"
          >
            Sign In
          </button>
        </div>
      </div>
    );
  }

  const bookmarkedItems = allLessons.filter((l) =>
    progress.bookmarkedLessonIds.includes(l.id)
  );
  const totalAvailable = allLessons.length + allManners.length;
  const completionPercentage = Math.min(
    100,
    Math.round((progress.completedLessonIds.length / Math.max(1, totalAvailable)) * 100)
  );

  const badgeColors = {
    violet: 'bg-[#EDE9FE] text-[#6D28D9] dark:bg-[#2E1F5E] dark:text-[#C4B5FD]',
    amber: 'bg-[#FEF3C7] text-[#D97706] dark:bg-[#78350F]/45 dark:text-[#FCD34D]',
    emerald: 'bg-[#D1FAE5] text-[#059669] dark:bg-[#064E3B]/50 dark:text-[#6EE7B7]',
    sky: 'bg-[#E0F2FE] text-[#0284C7] dark:bg-[#0C4A6E]/50 dark:text-[#7DD3FC]',
    rose: 'bg-[#FFE4E6] text-[#E11D48] dark:bg-[#881337]/45 dark:text-[#FDA4AF]',
  };

  return (
    <div className="px-3.5 sm:px-6 py-4 sm:py-6 space-y-5 text-[#1E162B] dark:text-[#F4F1FA]">
      {/* Profile Hero Header */}
      <section className="bg-[#6D28D9] dark:bg-[#5B21B6] text-white rounded-3xl p-4 sm:p-6 border-b-4 border-[#4C1D95] dark:border-[#3B0764] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-2xl bg-white dark:bg-[#171324] text-[#6D28D9] dark:text-[#C4B5FD] font-display font-extrabold text-xl flex items-center justify-center shrink-0 border-b-3 border-purple-200 dark:border-[#2E2646]">
            {currentUser.displayName[0]?.toUpperCase() || 'L'}
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-purple-200">
              Level {stats.level} · {currentUser.learningLevel || 'Beginner'}
            </div>
            <h1 className="font-display font-extrabold text-lg sm:text-xl truncate">
              {currentUser.displayName}
            </h1>
            <div className="text-xs text-purple-100 truncate">{currentUser.email}</div>
          </div>
        </div>

        <CircularProgressRing
          percent={completionPercentage}
          size={58}
          strokeWidth={5.5}
          trackColor="rgba(255,255,255,0.22)"
          progressColor="#FCD34D"
        >
          <span className="font-mono font-bold text-xs text-white tabular-nums">
            {completionPercentage}%
          </span>
        </CircularProgressRing>
      </section>

      {/* Staff/Owner Admin Console Quick Trigger */}
      {isStaffOrOwner && (
        <Link
          href="/admin"
          onClick={() => soundFx.playClick()}
          className="w-full p-4 bg-[#1E162B] hover:bg-[#2F2243] dark:bg-[#1F1A30] dark:hover:bg-[#2B2342] dark:border dark:border-[#3D325B] text-white rounded-2xl border-b-4 border-black/50 active:border-b-0 active:translate-y-[3px] transition-all flex items-center justify-between gap-3 cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-purple-300 shrink-0" />
            <div className="text-left">
              <div className="font-display font-bold text-sm">School Admin Console</div>
              <div className="text-[11px] text-purple-200">
                Manage curriculum, approvals & Firestore
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-purple-200" />
        </Link>
      )}

      {/* 2x2 Key Metrics */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="bg-white dark:bg-[#171324] rounded-2xl border border-[#E4DFEF] dark:border-[#2E2646] p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-orange-600 dark:text-orange-400">
            <Flame className="w-4 h-4 fill-orange-500" />
            <span>Streak</span>
          </div>
          <div className="font-display font-extrabold text-xl text-[#1E162B] dark:text-[#F4F1FA] mt-1 tabular-nums">
            {stats.streakDays}d
          </div>
        </div>

        <div className="bg-white dark:bg-[#171324] rounded-2xl border border-[#E4DFEF] dark:border-[#2E2646] p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400">
            <Zap className="w-4 h-4 fill-amber-400" />
            <span>Total XP</span>
          </div>
          <div className="font-display font-extrabold text-xl text-[#1E162B] dark:text-[#F4F1FA] mt-1 tabular-nums">
            {stats.totalXp}
          </div>
        </div>

        <div className="bg-white dark:bg-[#171324] rounded-2xl border border-[#E4DFEF] dark:border-[#2E2646] p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#059669] dark:text-[#34D399]">
            <CheckCircle2 className="w-4 h-4" />
            <span>Completed</span>
          </div>
          <div className="font-display font-extrabold text-xl text-[#1E162B] dark:text-[#F4F1FA] mt-1 tabular-nums">
            {stats.totalCompleted}
          </div>
        </div>

        <div className="bg-white dark:bg-[#171324] rounded-2xl border border-[#E4DFEF] dark:border-[#2E2646] p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#6D28D9] dark:text-[#C4B5FD]">
            <Bookmark className="w-4 h-4" />
            <span>Saved</span>
          </div>
          <div className="font-display font-extrabold text-xl text-[#1E162B] dark:text-[#F4F1FA] mt-1 tabular-nums">
            {progress.bookmarkedLessonIds.length}
          </div>
        </div>
      </section>

      {/* Achievement Badges Grid */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="font-display font-bold text-sm sm:text-base text-[#1E162B] dark:text-[#F4F1FA]">
            Achievements
          </h2>
          <span className="text-xs font-bold text-[#6D28D9] dark:text-[#C4B5FD] tabular-nums">
            {stats.badges.filter((b) => b.unlocked).length}/{stats.badges.length}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {stats.badges.map((badge) => (
            <div
              key={badge.id}
              className={`rounded-2xl border p-3.5 space-y-2 transition-opacity ${
                badge.unlocked
                  ? 'bg-white dark:bg-[#171324] border-[#E4DFEF] dark:border-[#2E2646]'
                  : 'bg-[#F0EDF8]/70 dark:bg-[#171324]/55 border-[#E4DFEF] dark:border-[#2E2646] opacity-65'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  badge.unlocked
                    ? badgeColors[badge.accent]
                    : 'bg-white dark:bg-[#221C36] text-[#6B607C] dark:text-[#A79BBF]'
                }`}
              >
                {badge.unlocked ? <Trophy className="w-4.5 h-4.5" /> : <Lock className="w-4 h-4" />}
              </div>
              <div>
                <div className="font-display font-bold text-xs sm:text-sm text-[#1E162B] dark:text-[#F4F1FA]">
                  {badge.title}
                </div>
                <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] leading-snug mt-0.5">
                  {badge.description}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Saved Bookmarks */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="font-display font-bold text-sm sm:text-base text-[#1E162B] dark:text-[#F4F1FA]">
            Saved Lessons
          </h2>
          <button
            onClick={() => onNavigateTab('lessons')}
            className="text-xs font-bold text-[#6D28D9] dark:text-[#C4B5FD] hover:underline cursor-pointer"
          >
            Browse
          </button>
        </div>

        {bookmarkedItems.length > 0 ? (
          <div className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] divide-y divide-[#F0EDF8] dark:divide-[#26203B] overflow-hidden">
            {bookmarkedItems.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  soundFx.playClick();
                  onOpenLesson(item);
                }}
                className="w-full p-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9FD] dark:hover:bg-[#1F1A30] transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF]">
                    {item.level} · {item.durationMinutes}m
                  </div>
                  <div className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA] truncate">
                    {item.title}
                  </div>
                </div>
                <Play className="w-4 h-4 text-[#6D28D9] dark:text-[#C4B5FD] fill-current shrink-0" />
              </button>
            ))}
          </div>
        ) : (
          <div className="p-5 bg-white dark:bg-[#171324] rounded-3xl border border-dashed border-[#D8D0E8] dark:border-[#3D325B] text-center text-xs text-[#6B607C] dark:text-[#A79BBF]">
            No bookmarks saved yet. Tap &ldquo;Save&rdquo; on any video lesson to review it here.
          </div>
        )}
      </section>

      {/* Game High Scores */}
      <section className="space-y-2.5">
        <h2 className="font-display font-bold text-sm sm:text-base text-[#1E162B] dark:text-[#F4F1FA] px-0.5">
          Arcade Best Scores
        </h2>
        <div className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] divide-y divide-[#F0EDF8] dark:divide-[#26203B] overflow-hidden">
          {[
            { id: 'word_match', label: 'Word Match Challenge', score: progress.gameScores.word_match || 0 },
            { id: 'grammar_challenge', label: 'Grammar Champion', score: progress.gameScores.grammar_challenge || 0 },
            { id: 'spelling_challenge', label: 'Spelling Bee', score: progress.gameScores.spelling_challenge || 0 },
          ].map((g) => (
            <button
              key={g.id}
              onClick={() => {
                soundFx.playClick();
                onOpenGame(g.id);
              }}
              className="w-full p-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9FD] dark:hover:bg-[#1F1A30] transition-colors cursor-pointer"
            >
              <span className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA]">{g.label}</span>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6D28D9] dark:text-[#C4B5FD] tabular-nums">
                <span>{g.score} pts</span>
                <ChevronRight className="w-4 h-4 text-[#6B607C] dark:text-[#A79BBF]" />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Appearance / Theme Settings */}
      <section className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] p-4 space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#EDE9FE] dark:bg-[#2E1F5E] text-[#6D28D9] dark:text-[#C4B5FD] flex items-center justify-center shrink-0">
            <Palette className="w-4.5 h-4.5" />
          </div>
          <div>
            <h2 className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA]">
              Appearance
            </h2>
            <p className="text-[11px] text-[#6B607C] dark:text-[#A79BBF]">
              Choose Light, Dark, or follow your device setting
            </p>
          </div>
        </div>
        <ThemeToggle variant="segmented" />
      </section>

      {/* Sign Out */}
      <button
        onClick={() => logout()}
        className="w-full min-h-[46px] py-3 bg-white dark:bg-[#171324] hover:bg-rose-50 dark:hover:bg-[#881337]/30 text-[#E11D48] dark:text-[#FDA4AF] border-2 border-[#E4DFEF] dark:border-[#2E2646] rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
      >
        <LogOut className="w-4 h-4" />
        <span>Sign Out</span>
      </button>
    </div>
  );
}

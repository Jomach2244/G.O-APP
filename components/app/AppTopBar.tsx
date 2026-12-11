'use client';

import React from 'react';
import Link from 'next/link';
import {
  Search,
  Flame,
  Zap,
  Bell,
  Volume2,
  VolumeX,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '@/lib/authContext';
import { AppNavTab } from './AppSidebar';
import { AppMascot } from './AppMascot';
import ThemeToggle from './ThemeToggle';
import { computeLearningStats } from '@/lib/gamification';
import { soundFx } from '@/lib/soundEffects';

interface AppTopBarProps {
  currentTab: AppNavTab;
  onNavigate: (tab: AppNavTab) => void;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  onOpenAuth: (mode?: 'signin' | 'signup') => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

const SCREEN_TITLES: Record<AppNavTab, string> = {
  home: 'Home',
  curriculum: 'Classes',
  lessons: 'Videos',
  manners: 'Manners',
  games: 'Games Lab',
  mylearning: 'My Profile',
};

export default function AppTopBar({
  currentTab,
  onNavigate,
  onOpenSearch,
  onOpenNotifications,
  onOpenAuth,
  soundEnabled,
  onToggleSound,
}: AppTopBarProps) {
  const { currentUser, role, progress } = useAuth();
  const stats = computeLearningStats(progress);
  const isStaffOrOwner = ['content_manager', 'customer_support', 'payment_manager', 'owner'].includes(role);
  const screenTitle = SCREEN_TITLES[currentTab] || 'G-Speak';

  return (
    <header className="sticky top-0 z-30 bg-[#F6F4FB]/92 dark:bg-[#0D0B14]/90 backdrop-blur-md border-b border-[#E4DFEF] dark:border-[#2E2646] px-3 sm:px-5 h-13 flex items-center justify-between gap-2 select-none transition-colors">
      {/* Left: Brand icon (mobile) + Screen Title */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          onClick={() => {
            soundFx.playClick();
            onNavigate('home');
          }}
          className="md:hidden flex items-center justify-center shrink-0 active:scale-95 transition-transform cursor-pointer"
          aria-label="Go to Home"
        >
          <AppMascot mood="happy" size="xs" />
        </button>

        <h1 className="font-display font-bold text-base sm:text-lg text-[#1E162B] dark:text-[#F4F1FA] tracking-tight truncate">
          {screenTitle}
        </h1>
      </div>

      {/* Right: Live Streak, XP, Search, Theme, Sound, Notifications, Profile Avatar */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        {/* Streak & XP interactive triggers (tap opens Profile/Progress) */}
        <button
          onClick={() => {
            soundFx.playClick();
            onNavigate('mylearning');
          }}
          className="flex items-center gap-2 px-2.5 py-1.5 bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#2E2646] hover:border-[#C4B5FD] dark:hover:border-[#5B21B6] rounded-xl transition-all active:scale-95 cursor-pointer"
          title="View streak & XP progress"
        >
          <span className="flex items-center gap-1 text-xs font-bold text-orange-600 dark:text-orange-400 tabular-nums">
            <Flame className="w-3.5 h-3.5 fill-orange-500 text-orange-500" />
            <span>{stats.streakDays}</span>
          </span>
          <span className="w-px h-3.5 bg-[#E4DFEF] dark:bg-[#2E2646]" />
          <span className="flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-400 tabular-nums">
            <Zap className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
            <span>{stats.totalXp}</span>
          </span>
        </button>

        {/* Search Trigger */}
        <button
          onClick={() => {
            soundFx.playClick();
            onOpenSearch();
          }}
          className="w-9 h-9 flex items-center justify-center text-[#6B607C] dark:text-[#A79BBF] hover:text-[#6D28D9] dark:hover:text-[#C4B5FD] hover:bg-white dark:hover:bg-[#1F1A30] rounded-xl transition-colors cursor-pointer active:scale-95"
          title="Quick Search"
          aria-label="Search app"
        >
          <Search className="w-4 h-4" />
        </button>

        {/* Theme Switcher */}
        <ThemeToggle variant="icon" />

        {/* Sound Toggle */}
        <button
          onClick={onToggleSound}
          className="hidden sm:flex w-9 h-9 items-center justify-center text-[#6B607C] dark:text-[#A79BBF] hover:text-[#6D28D9] dark:hover:text-[#C4B5FD] hover:bg-white dark:hover:bg-[#1F1A30] rounded-xl transition-colors cursor-pointer active:scale-95"
          title={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
          aria-label="Toggle sound"
        >
          {soundEnabled ? (
            <Volume2 className="w-4 h-4 text-[#6D28D9] dark:text-[#A78BFA]" />
          ) : (
            <VolumeX className="w-4 h-4 text-slate-400 dark:text-[#6B607C]" />
          )}
        </button>

        {/* Notifications */}
        <button
          onClick={() => {
            soundFx.playClick();
            onOpenNotifications();
          }}
          className="relative w-9 h-9 flex items-center justify-center text-[#6B607C] dark:text-[#A79BBF] hover:text-[#6D28D9] dark:hover:text-[#C4B5FD] hover:bg-white dark:hover:bg-[#1F1A30] rounded-xl transition-colors cursor-pointer active:scale-95"
          title="Notifications"
          aria-label="Notifications"
        >
          <Bell className="w-4 h-4" />
          <span className="absolute top-2 right-2 w-1.5 h-1.5 bg-[#E11D48] rounded-full ring-2 ring-[#F6F4FB] dark:ring-[#0D0B14]" />
        </button>

        {/* Admin quick icon on mobile for staff/owner */}
        {isStaffOrOwner && (
          <Link
            href="/admin"
            onClick={() => soundFx.playClick()}
            className="md:hidden w-9 h-9 flex items-center justify-center rounded-xl transition-colors cursor-pointer active:scale-95 text-[#6D28D9] dark:text-[#C4B5FD] bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#2E2646] hover:border-[#C4B5FD] dark:hover:border-[#5B21B6]"
            title="Admin Console"
            aria-label="Open Admin Console"
          >
            <ShieldCheck className="w-4 h-4" />
          </Link>
        )}

        {/* Profile Avatar or Sign In */}
        {currentUser ? (
          <button
            onClick={() => {
              soundFx.playClick();
              onNavigate('mylearning');
            }}
            className={`w-9 h-9 rounded-xl flex items-center justify-center font-display font-bold text-xs shrink-0 transition-all active:scale-95 cursor-pointer border-b-2 ${
              currentTab === 'mylearning'
                ? 'bg-[#6D28D9] text-white border-[#4C1D95]'
                : 'bg-[#EDE9FE] dark:bg-[#2E1F5E] text-[#5B21B6] dark:text-[#C4B5FD] border-[#DDD6FE] dark:border-[#5B21B6] hover:bg-[#DDD6FE] dark:hover:bg-[#3A2775]'
            }`}
            title={`${currentUser.displayName} — Open Profile`}
          >
            {currentUser.displayName[0]?.toUpperCase() || 'L'}
          </button>
        ) : (
          <button
            onClick={() => {
              soundFx.playClick();
              onOpenAuth('signin');
            }}
            className="px-3 h-9 bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-bold rounded-xl border-b-3 border-[#4C1D95] active:border-b-0 active:translate-y-[2px] transition-all cursor-pointer whitespace-nowrap"
          >
            Sign In
          </button>
        )}
      </div>
    </header>
  );
}

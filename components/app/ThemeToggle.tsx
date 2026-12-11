'use client';

import React from 'react';
import { Sun, Moon, Monitor } from 'lucide-react';
import { useTheme } from '@/lib/themeContext';
import { ThemePreference } from '@/lib/types';
import { soundFx } from '@/lib/soundEffects';

interface ThemeToggleProps {
  variant?: 'icon' | 'sidebar' | 'segmented';
  className?: string;
}

export default function ThemeToggle({ variant = 'icon', className = '' }: ThemeToggleProps) {
  const { themeMode, resolvedTheme, setThemeMode, toggleTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  if (variant === 'icon') {
    return (
      <button
        type="button"
        onClick={() => {
          soundFx.playClick();
          toggleTheme();
        }}
        title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        className={`w-9 h-9 flex items-center justify-center rounded-xl text-[#6B607C] dark:text-[#A79BBF] hover:text-[#6D28D9] dark:hover:text-[#C4B5FD] hover:bg-[#F6F4FB] dark:hover:bg-[#221C36] transition-colors cursor-pointer ${className}`}
      >
        {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
      </button>
    );
  }

  if (variant === 'sidebar') {
    return (
      <button
        type="button"
        onClick={() => {
          soundFx.playClick();
          toggleTheme();
        }}
        title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        className={`w-full flex items-center justify-center lg:justify-between gap-2.5 px-2.5 lg:px-3.5 py-2.5 rounded-2xl text-xs font-semibold text-[#6B607C] dark:text-[#A79BBF] hover:bg-[#F6F4FB] dark:hover:bg-[#221C36] hover:text-[#1E162B] dark:hover:text-[#F4F1FA] transition-colors cursor-pointer ${className}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {isDark ? (
            <Sun className="w-4 h-4 text-amber-400 shrink-0" />
          ) : (
            <Moon className="w-4 h-4 text-[#6D28D9] shrink-0" />
          )}
          <span className="hidden lg:inline truncate">
            {isDark ? 'Light Mode' : 'Dark Mode'}
          </span>
        </div>
        <span className="hidden lg:inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-bold bg-[#F0EDF8] dark:bg-[#221C36] text-[#6B607C] dark:text-[#C4B5FD]">
          {isDark ? 'Dark' : 'Light'}
        </span>
      </button>
    );
  }

  const options: { id: ThemePreference; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'system', label: 'Auto', icon: Monitor },
  ];

  return (
    <div
      className={`grid grid-cols-3 gap-1.5 p-1 bg-[#F6F4FB] dark:bg-[#120F1D] border border-[#E4DFEF] dark:border-[#2E2646] rounded-2xl ${className}`}
      role="radiogroup"
      aria-label="Theme Preference"
    >
      {options.map((opt) => {
        const Icon = opt.icon;
        const active = themeMode === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => {
              soundFx.playClick();
              setThemeMode(opt.id);
            }}
            className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              active
                ? 'bg-white dark:bg-[#221C36] text-[#6D28D9] dark:text-[#C4B5FD] shadow-xs border border-[#E4DFEF] dark:border-[#3D325B]'
                : 'text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA] border border-transparent'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

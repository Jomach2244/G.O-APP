'use client';

import React from 'react';
import { motion } from 'motion/react';
import {
  Home,
  GraduationCap,
  PlayCircle,
  HeartHandshake,
  Gamepad2,
} from 'lucide-react';
import { AppNavTab } from './AppSidebar';
import { soundFx } from '@/lib/soundEffects';

interface AppMobileNavProps {
  currentTab: AppNavTab;
  onNavigate: (tab: AppNavTab) => void;
}

export default function AppMobileNav({ currentTab, onNavigate }: AppMobileNavProps) {
  const tabs = [
    {
      id: 'home' as AppNavTab,
      label: 'Home',
      icon: Home,
      activeColor: 'text-[#6D28D9] dark:text-[#C4B5FD]',
      indicatorBg: 'bg-[#EDE9FE] dark:bg-[#2E1F5E]',
    },
    {
      id: 'curriculum' as AppNavTab,
      label: 'Classes',
      icon: GraduationCap,
      activeColor: 'text-[#0284C7] dark:text-[#7DD3FC]',
      indicatorBg: 'bg-[#E0F2FE] dark:bg-[#0C4A6E]/60',
    },
    {
      id: 'lessons' as AppNavTab,
      label: 'Videos',
      icon: PlayCircle,
      activeColor: 'text-[#6D28D9] dark:text-[#C4B5FD]',
      indicatorBg: 'bg-[#EDE9FE] dark:bg-[#2E1F5E]',
    },
    {
      id: 'manners' as AppNavTab,
      label: 'Manners',
      icon: HeartHandshake,
      activeColor: 'text-[#E11D48] dark:text-[#FDA4AF]',
      indicatorBg: 'bg-[#FFE4E6] dark:bg-[#881337]/50',
    },
    {
      id: 'games' as AppNavTab,
      label: 'Games',
      icon: Gamepad2,
      activeColor: 'text-[#059669] dark:text-[#6EE7B7]',
      indicatorBg: 'bg-[#D1FAE5] dark:bg-[#064E3B]/55',
    },
  ];

  const handleSelect = (id: AppNavTab) => {
    soundFx.playClick();
    onNavigate(id);
  };

  return (
    <nav
      aria-label="Bottom App Navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/96 dark:bg-[#171324]/95 backdrop-blur-xl border-t border-[#E4DFEF] dark:border-[#2E2646] px-2 pt-1 shadow-[0_-4px_20px_rgba(30,22,43,0.06)] dark:shadow-[0_-6px_24px_rgba(0,0,0,0.45)] transition-colors"
      style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 6px), 8px)' }}
    >
      <div className="grid grid-cols-5 gap-1 max-w-md mx-auto items-center">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = currentTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => handleSelect(tab.id)}
              className="relative min-h-[48px] flex flex-col items-center justify-center py-1 px-1 rounded-2xl transition-transform cursor-pointer select-none active:scale-92"
            >
              <div className="relative flex items-center justify-center w-11 h-7 rounded-full">
                {isActive && (
                  <motion.div
                    layoutId="activeMobileNavPill"
                    className={`absolute inset-0 ${tab.indicatorBg} rounded-full`}
                    transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                  />
                )}
                <Icon
                  className={`relative z-10 w-5 h-5 transition-transform duration-150 ${
                    isActive
                      ? `${tab.activeColor} scale-105 stroke-[2.4]`
                      : 'text-[#6B607C] dark:text-[#A79BBF] stroke-[1.9]'
                  }`}
                />
              </div>
              <span
                className={`text-[10.5px] mt-0.5 tracking-tight leading-none font-semibold ${
                  isActive ? tab.activeColor : 'text-[#6B607C] dark:text-[#A79BBF]'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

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
    { id: 'home' as AppNavTab, label: 'Home', icon: Home, activeColor: 'text-[#6D28D9]', indicatorBg: 'bg-[#EDE9FE]' },
    { id: 'curriculum' as AppNavTab, label: 'Classes', icon: GraduationCap, activeColor: 'text-[#0284C7]', indicatorBg: 'bg-[#E0F2FE]' },
    { id: 'lessons' as AppNavTab, label: 'Videos', icon: PlayCircle, activeColor: 'text-[#6D28D9]', indicatorBg: 'bg-[#EDE9FE]' },
    { id: 'manners' as AppNavTab, label: 'Manners', icon: HeartHandshake, activeColor: 'text-[#E11D48]', indicatorBg: 'bg-[#FFE4E6]' },
    { id: 'games' as AppNavTab, label: 'Games', icon: Gamepad2, activeColor: 'text-[#059669]', indicatorBg: 'bg-[#D1FAE5]' },
  ];

  const handleSelect = (id: AppNavTab) => {
    soundFx.playClick();
    onNavigate(id);
  };

  return (
    <nav
      aria-label="Bottom App Navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/96 backdrop-blur-xl border-t border-[#E4DFEF] px-2 pt-1 shadow-[0_-4px_20px_rgba(30,22,43,0.06)]"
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
                    isActive ? `${tab.activeColor} scale-105 stroke-[2.4]` : 'text-[#6B607C] stroke-[1.9]'
                  }`}
                />
              </div>
              <span
                className={`text-[10.5px] mt-0.5 tracking-tight leading-none font-semibold ${
                  isActive ? tab.activeColor : 'text-[#6B607C]'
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

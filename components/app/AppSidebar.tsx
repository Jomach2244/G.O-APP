'use client';

import React from 'react';
import Link from 'next/link';
import {
  Home,
  GraduationCap,
  PlayCircle,
  HeartHandshake,
  Gamepad2,
  UserCircle2,
  ShieldCheck,
  Volume2,
  VolumeX,
  LogOut,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '@/lib/authContext';
import { soundFx } from '@/lib/soundEffects';
import { AppMascot } from './AppMascot';

export type AppNavTab = 'home' | 'curriculum' | 'lessons' | 'manners' | 'games' | 'mylearning';

interface AppSidebarProps {
  currentTab: AppNavTab;
  onNavigate: (tab: AppNavTab) => void;
  onOpenAuth: (mode?: 'signin' | 'signup') => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

export default function AppSidebar({
  currentTab,
  onNavigate,
  onOpenAuth,
  soundEnabled,
  onToggleSound,
}: AppSidebarProps) {
  const { currentUser, role, logout } = useAuth();
  const isStaffOrOwner = ['content_manager', 'customer_support', 'payment_manager', 'owner'].includes(role);

  const handleNav = (tab: AppNavTab) => {
    soundFx.playClick();
    onNavigate(tab);
  };

  const navItems: {
    id: AppNavTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    accentText: string;
    activeClass: string;
  }[] = [
    {
      id: 'home',
      label: 'Home',
      icon: Home,
      accentText: 'text-[#6D28D9]',
      activeClass: 'bg-[#EDE9FE] border-[#C4B5FD] text-[#5B21B6]',
    },
    {
      id: 'curriculum',
      label: 'Classes',
      icon: GraduationCap,
      accentText: 'text-[#0284C7]',
      activeClass: 'bg-[#E0F2FE] border-[#7DD3FC] text-[#0369A1]',
    },
    {
      id: 'lessons',
      label: 'Videos',
      icon: PlayCircle,
      accentText: 'text-[#6D28D9]',
      activeClass: 'bg-[#EDE9FE] border-[#C4B5FD] text-[#5B21B6]',
    },
    {
      id: 'manners',
      label: 'Manners',
      icon: HeartHandshake,
      accentText: 'text-[#E11D48]',
      activeClass: 'bg-[#FFE4E6] border-[#FDA4AF] text-[#BE123C]',
    },
    {
      id: 'games',
      label: 'Games Lab',
      icon: Gamepad2,
      accentText: 'text-[#059669]',
      activeClass: 'bg-[#D1FAE5] border-[#6EE7B7] text-[#047857]',
    },
    {
      id: 'mylearning',
      label: 'Profile',
      icon: UserCircle2,
      accentText: 'text-[#D97706]',
      activeClass: 'bg-[#FEF3C7] border-[#FCD34D] text-[#B45309]',
    },
  ];

  return (
    <aside className="hidden md:flex flex-col w-20 lg:w-60 bg-white border-r border-[#E4DFEF] h-screen sticky top-0 shrink-0 select-none z-30">
      {/* App Brand Header */}
      <div className="p-3 lg:px-5 lg:py-4 flex items-center justify-center lg:justify-between border-b border-[#F0EDF8]">
        <button
          onClick={() => handleNav('home')}
          className="flex items-center gap-2.5 cursor-pointer group text-left"
        >
          <AppMascot mood="happy" size="sm" />
          <div className="hidden lg:block min-w-0">
            <div className="font-display font-extrabold text-base tracking-tight text-[#6D28D9] leading-none">
              G-Speak
            </div>
            <div className="text-[11px] font-medium text-[#6B607C] mt-0.5 truncate">
              Sound & Manners
            </div>
          </div>
        </button>
      </div>

      {/* Primary Tactile App Navigation Rail */}
      <nav className="flex-1 px-2.5 lg:px-3.5 py-4 space-y-1.5 overflow-y-auto no-scrollbar">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleNav(item.id)}
              title={item.label}
              className={`w-full flex items-center justify-center lg:justify-start gap-3 px-2.5 lg:px-3.5 py-3 rounded-2xl border-2 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer active:scale-[0.98] ${
                isActive
                  ? item.activeClass
                  : 'border-transparent text-[#6B607C] hover:bg-[#F6F4FB] hover:text-[#1E162B]'
              }`}
            >
              <Icon className={`w-5 h-5 shrink-0 ${isActive ? '' : item.accentText}`} />
              <span className="hidden lg:inline truncate">{item.label}</span>
            </button>
          );
        })}

        {isStaffOrOwner && (
          <div className="pt-3 mt-3 border-t border-[#F0EDF8]">
            <Link
              href="/admin"
              onClick={() => soundFx.playClick()}
              title="Admin Console"
              className="w-full flex items-center justify-center lg:justify-start gap-3 px-2.5 lg:px-3.5 py-3 rounded-2xl border-2 border-transparent text-xs font-bold uppercase tracking-wider text-[#6B607C] hover:bg-[#F6F4FB] hover:text-[#1E162B] transition-all cursor-pointer active:scale-[0.98]"
            >
              <ShieldCheck className="w-5 h-5 shrink-0 text-[#6D28D9]" />
              <span className="hidden lg:inline truncate">Admin Console</span>
            </Link>
          </div>
        )}
      </nav>

      {/* Bottom Controls: Sound + Account */}
      <div className="p-2.5 lg:p-3.5 border-t border-[#F0EDF8] space-y-2">
        <button
          onClick={onToggleSound}
          className="w-full flex items-center justify-center lg:justify-start gap-3 px-2.5 lg:px-3 py-2 rounded-xl text-xs font-semibold text-[#6B607C] hover:bg-[#F6F4FB] hover:text-[#1E162B] transition-colors cursor-pointer"
          title={soundEnabled ? 'Mute sound' : 'Unmute sound'}
        >
          {soundEnabled ? (
            <Volume2 className="w-4 h-4 text-[#6D28D9] shrink-0" />
          ) : (
            <VolumeX className="w-4 h-4 text-slate-400 shrink-0" />
          )}
          <span className="hidden lg:inline">{soundEnabled ? 'Sound On' : 'Muted'}</span>
        </button>

        {currentUser ? (
          <div className="flex items-center justify-center lg:justify-between gap-2 p-1.5 rounded-2xl bg-[#F6F4FB] border border-[#E4DFEF]">
            <button
              onClick={() => handleNav('mylearning')}
              className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1 text-left"
              title={currentUser.displayName}
            >
              <div className="w-8 h-8 rounded-xl bg-[#6D28D9] text-white flex items-center justify-center font-display font-bold text-xs shrink-0">
                {currentUser.displayName[0]?.toUpperCase() || 'L'}
              </div>
              <div className="hidden lg:block min-w-0">
                <div className="text-xs font-bold text-[#1E162B] truncate">
                  {currentUser.displayName}
                </div>
                <div className="text-[10px] text-[#6B607C] truncate capitalize">
                  {currentUser.role.replace('_', ' ')}
                </div>
              </div>
            </button>

            <button
              onClick={() => logout()}
              className="hidden lg:flex p-1.5 text-[#6B607C] hover:text-[#E11D48] hover:bg-rose-50 rounded-lg transition-colors cursor-pointer shrink-0"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            onClick={() => {
              soundFx.playClick();
              onOpenAuth('signin');
            }}
            className="w-full py-2.5 px-2.5 bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-bold rounded-xl border-b-3 border-[#4C1D95] active:border-b-0 active:translate-y-[2px] flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <UserIcon className="w-4 h-4 shrink-0" />
            <span className="hidden lg:inline">Sign In</span>
          </button>
        )}
      </div>
    </aside>
  );
}

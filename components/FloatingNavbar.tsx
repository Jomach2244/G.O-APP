'use client';

import React, { useState } from 'react';
import {
  Home,
  BookOpen,
  Heart,
  Gamepad2,
  GraduationCap,
  Shield,
  User as UserIcon,
  LogOut,
  ChevronUp,
} from 'lucide-react';
import { useAuth } from '@/lib/authContext';
import { Role } from '@/lib/types';

interface FloatingNavbarProps {
  currentTab: string;
  onNavigate: (tab: string) => void;
  onOpenAuth: (mode?: 'signin' | 'signup') => void;
}

export default function FloatingNavbar({
  currentTab,
  onNavigate,
  onOpenAuth,
}: FloatingNavbarProps) {
  const { currentUser, role, logout } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);

  const isStaffOrOwner = ['content_manager', 'customer_support', 'payment_manager', 'owner'].includes(role);

  const navItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'lessons', label: 'Lessons', icon: BookOpen },
    { id: 'manners', label: 'Manners', icon: Heart },
    { id: 'games', label: 'Games', icon: Gamepad2 },
    { id: 'mylearning', label: 'My Learning', icon: GraduationCap },
  ];

  if (isStaffOrOwner) {
    navItems.push({ id: 'admin', label: 'Admin', icon: Shield });
  }

  return (
    <nav
      aria-label="Bottom Navigation"
      className="fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-[95vw] sm:max-w-max"
    >
      <div className="relative bg-white/95 backdrop-blur-lg border border-[#C4B5FD]/60 shadow-2xl rounded-2xl sm:rounded-full px-2 py-1.5 sm:px-3 sm:py-2 flex items-center gap-1 sm:gap-1.5 ring-1 ring-black/5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;

          return (
            <button
              key={item.id}
              onClick={() => {
                onNavigate(item.id);
                setProfileOpen(false);
              }}
              className={`flex items-center gap-1.5 px-3 py-2 sm:px-4 sm:py-2 rounded-xl sm:rounded-full text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-[#6D28D9] text-white shadow-sm'
                  : 'text-[#756B83] hover:text-[#211A2E] hover:bg-[#F5F0FF]'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-[#756B83]'}`} />
              <span className="hidden xs:inline sm:inline">{item.label}</span>
            </button>
          );
        })}

        {/* Divider */}
        <div className="w-[1px] h-6 bg-slate-200 mx-1 shrink-0" />

        {/* User Account / Profile Button in Floating Dock */}
        <div className="relative shrink-0">
          {currentUser ? (
            <button
              onClick={() => setProfileOpen(!profileOpen)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl sm:rounded-full text-xs font-semibold text-[#211A2E] hover:bg-[#F5F0FF] transition-colors"
              title={currentUser.displayName}
            >
              <div className="w-6 h-6 rounded-full bg-[#6D28D9] text-white flex items-center justify-center font-bold text-[10px]">
                {currentUser.displayName[0]?.toUpperCase() || 'U'}
              </div>
              <span className="hidden md:inline max-w-[90px] truncate">
                {currentUser.displayName.split(' ')[0]}
              </span>
              <ChevronUp className="w-3 h-3 text-[#756B83]" />
            </button>
          ) : (
            <button
              onClick={() => onOpenAuth('signin')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl sm:rounded-full text-xs font-semibold bg-[#F5F0FF] text-[#6D28D9] hover:bg-[#6D28D9] hover:text-white transition-colors"
            >
              <UserIcon className="w-4 h-4" />
              <span>Sign In</span>
            </button>
          )}

          {/* Profile Popover (Floats above bottom dock) */}
          {profileOpen && currentUser && (
            <div
              className="absolute bottom-full right-0 mb-3 w-56 bg-white border border-[#C4B5FD]/50 rounded-2xl shadow-2xl p-2 z-50 space-y-1"
              onMouseLeave={() => {
                setProfileOpen(false);
              }}
            >
              <div className="px-3 py-2 border-b border-slate-100">
                <div className="text-xs font-bold text-[#211A2E] truncate">{currentUser.displayName}</div>
                <div className="text-[11px] text-[#756B83] truncate">{currentUser.email}</div>
                <div className="text-[10px] font-semibold text-[#6D28D9] mt-0.5 capitalize">
                  {currentUser.role.replace('_', ' ')}
                </div>
              </div>

              <button
                onClick={() => {
                  onNavigate('mylearning');
                  setProfileOpen(false);
                }}
                className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-[#F5F0FF] hover:text-[#6D28D9] rounded-xl flex items-center gap-2"
              >
                <GraduationCap className="w-4 h-4" />
                <span>My Learning</span>
              </button>

              {isStaffOrOwner && (
                <button
                  onClick={() => {
                    onNavigate('admin');
                    setProfileOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-[#F5F0FF] hover:text-[#6D28D9] rounded-xl flex items-center gap-2"
                >
                  <Shield className="w-4 h-4 text-[#6D28D9]" />
                  <span>Admin Console</span>
                </button>
              )}
              {/* Sign Out */}
              <div className="pt-1 border-t border-slate-100">
                <button
                  onClick={() => {
                    logout();
                    setProfileOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-xl flex items-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}

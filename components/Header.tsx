'use client';

import React, { useState } from 'react';
import {
  Bell,
  User as UserIcon,
  ChevronDown,
  LogOut,
  Shield,
  GraduationCap,
  Volume2,
} from 'lucide-react';
import { useAuth } from '@/lib/authContext';

interface HeaderProps {
  currentTab: string;
  onNavigate: (tab: string) => void;
  onOpenAuth: (mode?: 'signin' | 'signup') => void;
  onOpenNotifications: () => void;
}

export default function Header({
  currentTab,
  onNavigate,
  onOpenAuth,
  onOpenNotifications,
}: HeaderProps) {
  const { currentUser, role, logout } = useAuth();
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);

  const isStaffOrOwner = ['content_manager', 'customer_support', 'payment_manager', 'owner'].includes(role);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#F5F0FF] shadow-2xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Brand Wordmark & Logo */}
        <div
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2.5 cursor-pointer shrink-0"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#6D28D9] to-[#4C1D95] text-white flex flex-col items-center justify-center shadow-xs">
            <span className="font-black text-sm tracking-tighter leading-none font-serif">GO</span>
            <div className="flex items-center gap-0.5 mt-0.5">
              <span className="w-1 h-1 bg-emerald-400 rounded-full" />
              <span className="w-1 h-1 bg-amber-300 rounded-full" />
              <span className="w-1 h-1 bg-purple-200 rounded-full" />
            </div>
          </div>
          <div>
            <div className="font-extrabold text-base md:text-lg tracking-tight text-[#211A2E] leading-tight">
              GO Speak <span className="text-[#6D28D9] font-semibold">and</span> Sound English
            </div>
            <div className="text-[10px] text-[#756B83] font-medium tracking-wide">
              LEARNING · MANNERS · GAMES
            </div>
          </div>
        </div>

        {/* Right Action Controls (No Search Bar, Clean Profile & Notifications) */}
        <div className="flex items-center gap-3">
          {/* Notification Bell with indicator */}
          <button
            onClick={onOpenNotifications}
            className="relative p-2 text-[#756B83] hover:text-[#6D28D9] hover:bg-[#FAF9FF] rounded-xl transition-colors"
            title="Notifications"
          >
            <Bell className="w-5 h-5" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[#6D28D9] rounded-full ring-2 ring-white" />
          </button>

          {/* User Profile or Sign In */}
          {currentUser ? (
            <div className="relative">
              <button
                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                className="flex items-center gap-2 p-1.5 pl-2.5 pr-2 rounded-xl bg-[#FAF9FF] border border-[#F5F0FF] hover:border-[#C4B5FD] transition-all"
              >
                <div className="w-7 h-7 rounded-lg bg-[#6D28D9] text-white flex items-center justify-center font-bold text-xs">
                  {currentUser.displayName[0]?.toUpperCase() || 'U'}
                </div>
                <div className="hidden sm:block text-left pr-1">
                  <div className="text-xs font-bold text-[#211A2E] leading-none truncate max-w-[110px]">
                    {currentUser.displayName}
                  </div>
                  <div className="text-[10px] text-[#756B83] capitalize">
                    {currentUser.role.replace('_', ' ')}
                  </div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-[#756B83]" />
              </button>

              {profileDropdownOpen && (
                <div
                  className="absolute right-0 top-full mt-2 w-52 bg-white border border-[#C4B5FD]/40 rounded-2xl shadow-xl z-50 p-1.5 space-y-1"
                  onMouseLeave={() => setProfileDropdownOpen(false)}
                >
                  <div className="px-3 py-2 border-b border-[#F5F0FF]">
                    <div className="text-xs font-bold text-[#211A2E]">{currentUser.displayName}</div>
                    <div className="text-[11px] text-[#756B83] truncate">{currentUser.email}</div>
                  </div>

                  <button
                    onClick={() => {
                      onNavigate('mylearning');
                      setProfileDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-[#F5F0FF] hover:text-[#6D28D9] rounded-xl flex items-center gap-2"
                  >
                    <GraduationCap className="w-4 h-4" />
                    <span>My Learning Dashboard</span>
                  </button>

                  {isStaffOrOwner && (
                    <button
                      onClick={() => {
                        onNavigate('admin');
                        setProfileDropdownOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-[#F5F0FF] hover:text-[#6D28D9] rounded-xl flex items-center gap-2"
                    >
                      <Shield className="w-4 h-4 text-[#6D28D9]" />
                      <span>Admin Console</span>
                    </button>
                  )}

                  <div className="border-t border-[#F5F0FF] pt-1 mt-1">
                    <button
                      onClick={() => {
                        logout();
                        setProfileDropdownOpen(false);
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
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => onOpenAuth('signin')}
                className="px-3 py-1.5 text-xs font-semibold text-[#6D28D9] hover:bg-[#FAF9FF] rounded-xl transition-colors"
              >
                Sign In
              </button>
              <button
                onClick={() => onOpenAuth('signup')}
                className="px-3.5 py-1.5 bg-[#6D28D9] hover:bg-[#4C1D95] text-white text-xs font-semibold rounded-xl shadow-2xs transition-colors"
              >
                Register
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

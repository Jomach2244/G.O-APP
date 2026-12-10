'use client';

import React from 'react';
import { UserPlus, ArrowRight, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '@/lib/authContext';

interface AccountInvitationSectionProps {
  onOpenAuth: (mode?: 'signin' | 'signup') => void;
}

export default function AccountInvitationSection({
  onOpenAuth,
}: AccountInvitationSectionProps) {
  const { currentUser } = useAuth();

  // If already logged in, do not render this section
  if (currentUser) return null;

  return (
    <section className="py-12 bg-gradient-to-b from-white to-[#FAF9FF] border-t border-[#F5F0FF]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-5">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#F5F0FF] rounded-full text-xs font-semibold text-[#6D28D9] border border-[#C4B5FD]/40">
          <Sparkles className="w-3.5 h-3.5" />
          <span>JOIN OUR GROWING LEARNER COMMUNITY</span>
        </div>

        <h2 className="text-2xl sm:text-3xl font-extrabold text-[#211A2E] tracking-tight">
          Ready to Start Your English Journey?
        </h2>

        <p className="text-sm text-[#756B83] max-w-lg mx-auto leading-relaxed">
          Create a free learner profile to save your favorite video lessons, track completed activities, and save game high scores across all your devices.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            onClick={() => onOpenAuth('signup')}
            className="px-6 py-3 bg-[#6D28D9] hover:bg-[#4C1D95] text-white text-sm font-semibold rounded-2xl shadow-sm transition-all transform active:scale-98 flex items-center gap-2"
          >
            <UserPlus className="w-4 h-4" />
            <span>Create Free Account</span>
          </button>

          <button
            onClick={() => onOpenAuth('signin')}
            className="px-5 py-3 bg-white border border-slate-300 hover:bg-slate-50 text-[#211A2E] text-sm font-semibold rounded-2xl transition-colors"
          >
            Sign In
          </button>
        </div>

        <div className="pt-2 flex items-center justify-center gap-2 text-xs text-[#756B83]">
          <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
          <span>No credit card required for free previews · Safe for children</span>
        </div>
      </div>
    </section>
  );
}

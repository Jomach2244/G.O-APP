'use client';

import React from 'react';
import Image from 'next/image';
import { ArrowRight, BookOpen, ShieldCheck, Sparkles, Volume2 } from 'lucide-react';

interface HeroSectionProps {
  onStartLearning: () => void;
  onExploreLessons: () => void;
}

export default function HeroSection({ onStartLearning, onExploreLessons }: HeroSectionProps) {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#FAF9FF] via-[#F5F0FF]/60 to-white pt-8 pb-14 sm:pt-12 sm:pb-20 border-b border-[#F5F0FF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {/* Prominent Company Brand & Logo Lockup on Main Page */}
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 mb-8 pb-6 border-b border-[#C4B5FD]/40 bg-white/60 backdrop-blur-xs p-4 sm:p-5 rounded-3xl shadow-xs">
          {/* Custom Brand Logo Mark */}
          <div className="relative group shrink-0">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#6D28D9] via-[#7C3AED] to-[#4C1D95] text-white flex flex-col items-center justify-center shadow-xl shadow-[#6D28D9]/25 border-2 border-white ring-4 ring-[#C4B5FD]/40">
              <div className="flex items-center gap-0.5 leading-none">
                <span className="font-black text-2xl sm:text-3xl tracking-tighter font-serif">GO</span>
              </div>
              <div className="flex items-center gap-1 mt-1">
                <span className="w-1.5 h-2 bg-emerald-400 rounded-full animate-pulse" />
                <span className="w-1.5 h-3.5 bg-amber-300 rounded-full" />
                <span className="w-1.5 h-2 bg-purple-200 rounded-full" />
              </div>
            </div>
            <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-white border-2 border-[#C4B5FD] text-[#6D28D9] flex items-center justify-center shadow-md">
              <Volume2 className="w-4 h-4" />
            </div>
          </div>

          {/* Company Name & Tagline */}
          <div className="text-center sm:text-left space-y-1.5 flex-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#6D28D9] uppercase tracking-wider bg-[#F5F0FF] px-3 py-0.5 rounded-full border border-[#C4B5FD]/50">
              <Sparkles className="w-3.5 h-3.5 text-[#8B5CF6]" />
              <span>Official Educational Platform</span>
            </div>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-black text-[#211A2E] tracking-tight">
              GO Speak and Sound English
            </h2>
            <p className="text-xs sm:text-sm font-medium text-[#756B83] max-w-2xl leading-relaxed">
              Premier English Language Education, Phonics & Good Manners for Children and Students
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Text Column (7 cols on desktop) */}
          <div className="lg:col-span-7 space-y-6">
            {/* Main Headline */}
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-[#211A2E] tracking-tight leading-[1.15] text-balance">
              Learn English. Build Confidence. Grow Every Day.
            </h1>

            {/* Subheading */}
            <p className="text-base sm:text-lg text-[#756B83] leading-relaxed max-w-xl">
              Explore fun lessons, learn good manners, and play your way to better English with step-by-step guidance designed for young learners and students.
            </p>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button
                onClick={onStartLearning}
                className="px-6 py-3.5 bg-[#6D28D9] hover:bg-[#4C1D95] text-white font-semibold text-sm rounded-2xl shadow-sm transition-all transform active:scale-98 flex items-center gap-2 group"
              >
                <span>Start Learning</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                onClick={onExploreLessons}
                className="px-5 py-3.5 bg-white border border-[#C4B5FD]/70 hover:border-[#6D28D9] text-[#211A2E] hover:text-[#6D28D9] font-semibold text-sm rounded-2xl transition-colors shadow-2xs flex items-center gap-2"
              >
                <BookOpen className="w-4 h-4 text-[#6D28D9]" />
                <span>Explore Lessons</span>
              </button>
            </div>

            {/* Trust Markers Bar (Zero-pill unboxed text with typographic separators) */}
            <div className="pt-4 border-t border-[#C4B5FD]/30 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#756B83]">
              <span className="font-semibold text-[#211A2E] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
                Child-Safe & Ad-Free
              </span>
              <span aria-hidden="true">·</span>
              <span>14+ Structured Lessons</span>
              <span aria-hidden="true">·</span>
              <span>11 Manners Scenarios</span>
              <span aria-hidden="true">·</span>
              <span>3 Playable Games</span>
            </div>
          </div>

          {/* Right Visual Column (5 cols on desktop) */}
          <div className="lg:col-span-5 relative">
            <div className="relative rounded-3xl overflow-hidden border border-[#C4B5FD]/50 shadow-md bg-white aspect-[16/10] sm:aspect-[16/9] lg:aspect-[4/3]">
              <Image
                src="/images/hero_learning_english.jpg"
                alt="Cheerful children happily learning English with GO Speak and Sound English"
                fill
                priority
                referrerPolicy="no-referrer"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent pointer-events-none" />
            </div>

            {/* Subtle decorative floating badge */}
            <div className="absolute -bottom-3 -left-3 sm:-bottom-4 sm:-left-4 bg-white/95 backdrop-blur-md border border-[#C4B5FD]/60 p-3 sm:p-3.5 rounded-2xl shadow-lg flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#F5F0FF] text-[#6D28D9] flex items-center justify-center font-bold text-sm">
                ABC
              </div>
              <div>
                <div className="text-xs font-bold text-[#211A2E]">Step-by-Step Method</div>
                <div className="text-[11px] text-[#756B83]">Phonics · Grammar · Courtesy</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

'use client';

import React from 'react';
import Image from 'next/image';
import { Gamepad2, Trophy, Sparkles, Play, ArrowRight } from 'lucide-react';
import { useAuth } from '@/lib/authContext';

interface PlayAndPracticeSectionProps {
  onOpenGame: (gameId: 'word_match' | 'grammar_challenge' | 'spelling_challenge') => void;
}

export default function PlayAndPracticeSection({
  onOpenGame,
}: PlayAndPracticeSectionProps) {
  const { progress } = useAuth();

  return (
    <section className="py-12 max-w-7xl mx-auto px-4 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <span className="text-xs font-bold text-[#6D28D9] uppercase tracking-wider">
            INTERACTIVE REINFORCEMENT
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#211A2E] mt-1 tracking-tight">
            Play & Practice
          </h2>
          <p className="text-xs sm:text-sm text-[#756B83] mt-1">
            Turn English practice into an exciting challenge with live feedback and scores.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Game 1: Word Match */}
        <div
          onClick={() => onOpenGame('word_match')}
          className="group bg-white rounded-3xl border border-slate-200 hover:border-[#6D28D9] p-6 flex flex-col justify-between shadow-xs hover:shadow-md transition-all cursor-pointer transform hover:-translate-y-1"
        >
          <div>
            <div className="w-12 h-12 rounded-2xl bg-[#F5F0FF] text-[#6D28D9] flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
              <Sparkles className="w-6 h-6" />
            </div>

            <div className="flex items-center gap-2 text-xs text-[#756B83] font-medium mb-1">
              <span>Beginner</span>
              <span aria-hidden="true">·</span>
              <span>5 Mins</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#16A34A] font-semibold">Free Play</span>
            </div>

            <h3 className="text-lg font-bold text-[#211A2E] group-hover:text-[#6D28D9] transition-colors">
              Word Match Challenge
            </h3>

            <p className="text-xs text-[#756B83] mt-1.5 leading-relaxed">
              Match words to their meanings and audio pronunciations across multiple rounds.
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-[#6D28D9]">
            <div className="flex items-center gap-1.5 text-slate-600">
              <Trophy className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span className="tabular-nums">Best: {progress.gameScores.word_match || 0} pts</span>
            </div>
            <div className="flex items-center gap-1">
              <span>Play Now</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        </div>

        {/* Game 2: Grammar Challenge */}
        <div
          onClick={() => onOpenGame('grammar_challenge')}
          className="group bg-white rounded-3xl border border-slate-200 hover:border-[#6D28D9] p-6 flex flex-col justify-between shadow-xs hover:shadow-md transition-all cursor-pointer transform hover:-translate-y-1"
        >
          <div>
            <div className="w-12 h-12 rounded-2xl bg-[#F5F0FF] text-[#6D28D9] flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
              <Trophy className="w-6 h-6 text-[#F59E0B]" />
            </div>

            <div className="flex items-center gap-2 text-xs text-[#756B83] font-medium mb-1">
              <span>Intermediate</span>
              <span aria-hidden="true">·</span>
              <span>8 Mins</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#16A34A] font-semibold">Free Play</span>
            </div>

            <h3 className="text-lg font-bold text-[#211A2E] group-hover:text-[#6D28D9] transition-colors">
              Grammar Champion
            </h3>

            <p className="text-xs text-[#756B83] mt-1.5 leading-relaxed">
              Multiple-choice quiz covering nouns, pronouns, verbs, tenses, and punctuation.
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-[#6D28D9]">
            <div className="flex items-center gap-1.5 text-slate-600">
              <Trophy className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span className="tabular-nums">Best: {progress.gameScores.grammar_challenge || 0} pts</span>
            </div>
            <div className="flex items-center gap-1">
              <span>Play Now</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        </div>

        {/* Game 3: Spelling Bee */}
        <div
          onClick={() => onOpenGame('spelling_challenge')}
          className="group bg-white rounded-3xl border border-slate-200 hover:border-[#6D28D9] p-6 flex flex-col justify-between shadow-xs hover:shadow-md transition-all cursor-pointer transform hover:-translate-y-1"
        >
          <div>
            <div className="w-12 h-12 rounded-2xl bg-[#F5F0FF] text-[#6D28D9] flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
              <Gamepad2 className="w-6 h-6" />
            </div>

            <div className="flex items-center gap-2 text-xs text-[#756B83] font-medium mb-1">
              <span>Intermediate</span>
              <span aria-hidden="true">·</span>
              <span>6 Mins</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#6D28D9] font-semibold">Interactive</span>
            </div>

            <h3 className="text-lg font-bold text-[#211A2E] group-hover:text-[#6D28D9] transition-colors">
              Spelling Bee Word Builder
            </h3>

            <p className="text-xs text-[#756B83] mt-1.5 leading-relaxed">
              Unscramble letter tiles and form correct English words using contextual clues.
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-[#6D28D9]">
            <div className="flex items-center gap-1.5 text-slate-600">
              <Trophy className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span className="tabular-nums">Best: {progress.gameScores.spelling_challenge || 0} pts</span>
            </div>
            <div className="flex items-center gap-1">
              <span>Play Now</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

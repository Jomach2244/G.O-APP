'use client';

import React, { useState } from 'react';
import { Gamepad2, Trophy, Sparkles, ArrowLeft, ChevronRight } from 'lucide-react';
import WordMatchGame from './games/WordMatchGame';
import GrammarChallengeGame from './games/GrammarChallengeGame';
import SpellingChallengeGame from './games/SpellingChallengeGame';
import { useAuth } from '@/lib/authContext';
import { soundFx } from '@/lib/soundEffects';
import { AppMascot } from './app/AppMascot';

export default function GamesLibraryView() {
  const { progress } = useAuth();
  const [activeGame, setActiveGame] = useState<
    null | 'word_match' | 'grammar_challenge' | 'spelling_challenge'
  >(null);

  if (activeGame) {
    return (
      <div className="px-3.5 sm:px-6 py-4 sm:py-6 space-y-3">
        <button
          onClick={() => {
            soundFx.playClick();
            setActiveGame(null);
          }}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6D28D9] dark:text-[#C4B5FD] hover:text-[#5B21B6] dark:hover:text-[#DDD6FE] min-h-[38px] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Games Lab</span>
        </button>

        {activeGame === 'word_match' && <WordMatchGame onExit={() => setActiveGame(null)} />}
        {activeGame === 'grammar_challenge' && (
          <GrammarChallengeGame onExit={() => setActiveGame(null)} />
        )}
        {activeGame === 'spelling_challenge' && (
          <SpellingChallengeGame onExit={() => setActiveGame(null)} />
        )}
      </div>
    );
  }

  const games = [
    {
      id: 'word_match' as const,
      title: 'Word Match',
      meta: 'Beginner · 5m · Vocabulary',
      description: 'Pair English words with their meanings and listen to British RP speech.',
      best: progress.gameScores.word_match || 0,
      icon: Sparkles,
      iconBg: 'bg-[#EDE9FE] dark:bg-[#2E1F5E]',
      iconText: 'text-[#6D28D9] dark:text-[#C4B5FD]',
      borderHover: 'hover:border-[#C4B5FD] dark:hover:border-[#8B5CF6]',
      btnBg: 'bg-[#6D28D9] hover:bg-[#5B21B6] border-[#4C1D95]',
    },
    {
      id: 'grammar_challenge' as const,
      title: 'Grammar Champion',
      meta: 'Intermediate · 8m · Quiz',
      description: 'Master nouns, pronouns, verbs, tenses, and punctuation in rapid rounds.',
      best: progress.gameScores.grammar_challenge || 0,
      icon: Trophy,
      iconBg: 'bg-[#FEF3C7] dark:bg-[#78350F]/45',
      iconText: 'text-[#D97706] dark:text-[#FCD34D]',
      borderHover: 'hover:border-[#FCD34D] dark:hover:border-[#F59E0B]',
      btnBg: 'bg-[#F59E0B] hover:bg-[#D97706] border-[#B45309]',
    },
    {
      id: 'spelling_challenge' as const,
      title: 'Spelling Bee',
      meta: 'Intermediate · 6m · Word Builder',
      description: 'Hear the clue and snap letter tiles together to spell key English words.',
      best: progress.gameScores.spelling_challenge || 0,
      icon: Gamepad2,
      iconBg: 'bg-[#D1FAE5] dark:bg-[#064E3B]/50',
      iconText: 'text-[#059669] dark:text-[#6EE7B7]',
      borderHover: 'hover:border-[#6EE7B7] dark:hover:border-[#10B981]',
      btnBg: 'bg-[#10B981] hover:bg-[#059669] border-[#047857]',
    },
  ];

  return (
    <div className="px-3.5 sm:px-6 py-4 sm:py-6 space-y-4 sm:space-y-5 text-[#1E162B] dark:text-[#F4F1FA]">
      {/* Pip Coach Banner */}
      <div className="flex items-center gap-2.5 sm:gap-3">
        <div className="shrink-0 scale-90 sm:scale-100 origin-left">
          <AppMascot mood="cheering" size="md" />
        </div>
        <div className="bg-white dark:bg-[#171324] rounded-2xl rounded-tl-sm border border-[#E4DFEF] dark:border-[#2E2646] px-3.5 sm:px-4 py-2 sm:py-2.5 flex-1 min-w-0">
          <div className="text-[10.5px] sm:text-[11px] font-bold uppercase tracking-wider text-[#059669] dark:text-[#34D399]">
            Practice Arena
          </div>
          <h2 className="font-display font-bold text-sm sm:text-base text-[#1E162B] dark:text-[#F4F1FA]">
            Train your ear and win bonus XP!
          </h2>
        </div>
      </div>

      {/* Tactile Arcade Game Units */}
      <div className="space-y-3">
        {games.map((game) => {
          const Icon = game.icon;
          return (
            <button
              key={game.id}
              onClick={() => {
                soundFx.playClick();
                setActiveGame(game.id);
              }}
              className={`w-full group bg-white dark:bg-[#171324] rounded-3xl border-2 border-[#E4DFEF] dark:border-[#2E2646] ${game.borderHover} border-b-4 p-4 sm:p-5 text-left active:border-b-2 active:translate-y-[2px] transition-all cursor-pointer space-y-3.5`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-12 h-12 rounded-2xl ${game.iconBg} ${game.iconText} flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[#6B607C] dark:text-[#A79BBF]">{game.meta}</div>
                    <h3 className="font-display font-extrabold text-base sm:text-lg text-[#1E162B] dark:text-[#F4F1FA]">
                      {game.title}
                    </h3>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[#6B607C] dark:text-[#A79BBF] group-hover:translate-x-0.5 transition-transform shrink-0 mt-1" />
              </div>

              <p className="text-xs sm:text-sm text-[#6B607C] dark:text-[#A79BBF] leading-relaxed">
                {game.description}
              </p>

              <div className="pt-3 border-t border-[#F0EDF8] dark:border-[#26203B] flex items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#1E162B] dark:text-[#F4F1FA] tabular-nums">
                  <Trophy className="w-4 h-4 text-[#F59E0B]" />
                  <span>Best: {game.best} pts</span>
                </div>
                <span
                  className={`px-4 min-h-[38px] text-white text-xs font-bold rounded-xl border-b-3 inline-flex items-center justify-center gap-1 ${game.btnBg}`}
                >
                  Play Now
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

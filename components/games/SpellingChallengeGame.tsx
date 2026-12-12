'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Trophy, RotateCcw, Volume2, HelpCircle, Delete, ArrowRight } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useAuth } from '@/lib/authContext';
import { soundFx } from '@/lib/soundEffects';
import { AppMascot } from '@/components/app/AppMascot';

interface SpellingWord {
  id: string;
  word: string;
  clue: string;
  category: string;
  phonetic: string;
}

const SPELLING_WORDS: SpellingWord[] = [
  {
    id: 'sp-1',
    word: 'POLITE',
    clue: 'Having or showing respectful, considerate good manners to everyone.',
    category: 'Manners & Character',
    phonetic: '/pəˈlaɪt/',
  },
  {
    id: 'sp-2',
    word: 'FRIEND',
    clue: 'A person you know, like, trust, and share happy memories with.',
    category: 'Relationships',
    phonetic: '/frend/',
  },
  {
    id: 'sp-3',
    word: 'LISTEN',
    clue: 'To pay close attention with your ears and heart when someone speaks.',
    category: 'Classroom Skills',
    phonetic: '/ˈlɪs.ən/',
  },
  {
    id: 'sp-4',
    word: 'HONEST',
    clue: 'Always telling the true story without hiding or making things up.',
    category: 'Virtues',
    phonetic: '/ˈɒn.ɪst/',
  },
  {
    id: 'sp-5',
    word: 'GENTLE',
    clue: 'Soft, mild, and careful with pets, small toys, and younger children.',
    category: 'Character',
    phonetic: '/ˈdʒen.təl/',
  },
];

function pseudoShuffle<T>(array: T[], seed: number = 42): T[] {
  const copy = [...array];
  let m = copy.length, t, i;
  let s = seed;
  while (m) {
    s = (s * 9301 + 49297) % 233280;
    i = Math.floor((s / 233280) * m--);
    t = copy[m];
    copy[m] = copy[i];
    copy[i] = t;
  }
  return copy;
}

function generatePool(targetWord: string, seed: number = 55) {
  const targetLetters = targetWord.split('');
  const distractors = ['E', 'A', 'S', 'T', 'R', 'O', 'N']
    .filter((l) => !targetLetters.includes(l))
    .slice(0, 2);

  const combined = [...targetLetters, ...distractors];
  const list = pseudoShuffle(combined, seed);
  return list.map((char, idx) => ({
    id: `char-${idx}-${char}`,
    char,
    used: false,
  }));
}

export default function SpellingChallengeGame({ onExit }: { onExit?: () => void }) {
  const { saveGameScore } = useAuth();
  const [wordIndex, setWordIndex] = useState(0);
  const [selectedLetters, setSelectedLetters] = useState<{ id: string; char: string; poolIndex: number }[]>([]);
  const [availablePool, setAvailablePool] = useState<{ id: string; char: string; used: boolean }[]>(() =>
    generatePool(SPELLING_WORDS[0].word, 55)
  );
  const [feedback, setFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [score, setScore] = useState(0);
  const [isGameOver, setIsGameOver] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const currentWord = SPELLING_WORDS[wordIndex];

  const handlePickLetter = (item: { id: string; char: string; used: boolean }, index: number) => {
    if (item.used || feedback === 'correct') return;
    soundFx.playClick();

    const nextSelected = [...selectedLetters, { id: item.id, char: item.char, poolIndex: index }];
    setSelectedLetters(nextSelected);

    setAvailablePool((prev) =>
      prev.map((l, i) => (i === index ? { ...l, used: true } : l))
    );

    if (nextSelected.length === currentWord.word.length) {
      const spelled = nextSelected.map((l) => l.char).join('');
      if (spelled === currentWord.word) {
        setFeedback('correct');
        setScore((s) => s + 20);
        soundFx.playSuccess();
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
      } else {
        setFeedback('wrong');
        setTimeout(() => setFeedback('idle'), 750);
      }
    }
  };

  const handleRemoveLetter = (index: number) => {
    if (feedback === 'correct') return;
    soundFx.playClick();
    const itemToRemove = selectedLetters[index];
    setSelectedLetters((prev) => prev.filter((_, i) => i !== index));
    setAvailablePool((prev) =>
      prev.map((l) => (l.id === itemToRemove.id ? { ...l, used: false } : l))
    );
    setFeedback('idle');
  };

  const handleBackspace = () => {
    if (selectedLetters.length === 0 || feedback === 'correct') return;
    handleRemoveLetter(selectedLetters.length - 1);
  };

  const handleNextWord = () => {
    soundFx.playClick();
    if (wordIndex + 1 < SPELLING_WORDS.length) {
      const nextIdx = wordIndex + 1;
      setWordIndex(nextIdx);
      setAvailablePool(generatePool(SPELLING_WORDS[nextIdx].word, (nextIdx + 1) * 73));
      setSelectedLetters([]);
      setFeedback('idle');
      setShowHint(false);
    } else {
      setIsGameOver(true);
      soundFx.playCelebration();
      saveGameScore('spelling_challenge', score);
      confetti({ particleCount: 95, spread: 85, origin: { y: 0.55 } });
    }
  };

  const speakClue = () => {
    soundFx.speak(currentWord.clue);
  };

  const restart = () => {
    soundFx.playClick();
    setWordIndex(0);
    setAvailablePool(generatePool(SPELLING_WORDS[0].word, 55));
    setSelectedLetters([]);
    setFeedback('idle');
    setShowHint(false);
    setScore(0);
    setIsGameOver(false);
  };

  const progressPercent = Math.round(
    ((wordIndex + (feedback === 'correct' ? 1 : 0)) / SPELLING_WORDS.length) * 100
  );

  return (
    <div className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] p-3.5 sm:p-6 space-y-5">
      {/* Header & Progress */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#059669] dark:text-[#6EE7B7]">
              Word {wordIndex + 1} of {SPELLING_WORDS.length}
            </div>
            <h2 className="font-display font-extrabold text-lg text-[#1E162B] dark:text-[#F4F1FA]">Spelling Bee</h2>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FFFBEB] dark:bg-[#78350F]/35 text-amber-800 dark:text-[#FCD34D] border border-transparent dark:border-[#B45309]/40 tabular-nums">
              <Trophy className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>{score} XP</span>
            </span>
            <button
              onClick={restart}
              className="w-9 h-9 flex items-center justify-center text-[#6B607C] dark:text-[#A79BBF] hover:text-[#6D28D9] dark:hover:text-[#C4B5FD] hover:bg-[#F6F4FB] dark:hover:bg-[#221C36] rounded-xl transition-colors cursor-pointer"
              title="Restart"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="w-full h-2.5 bg-[#F0EDF8] dark:bg-[#221C36] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#10B981] rounded-full transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {!isGameOver ? (
        <div className="space-y-5">
          {/* Clue Box */}
          <div className="p-4 bg-[#F6F4FB] dark:bg-[#221C36] rounded-2xl border border-transparent dark:border-[#2E2646] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#6D28D9] dark:text-[#C4B5FD] uppercase tracking-wider">
                {currentWord.category}
              </span>
              <button
                onClick={speakClue}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#6D28D9] dark:text-[#C4B5FD] hover:underline cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                <span>Listen</span>
              </button>
            </div>
            <p className="text-xs sm:text-sm font-semibold text-[#1E162B] dark:text-[#F4F1FA] leading-relaxed">
              &ldquo;{currentWord.clue}&rdquo;
            </p>
            {showHint && (
              <div className="pt-2 border-t border-[#E4DFEF] dark:border-[#2E2646] text-xs text-[#6B607C] dark:text-[#A79BBF] font-mono">
                {currentWord.phonetic} · Starts with &ldquo;{currentWord.word[0]}&rdquo;
              </div>
            )}
          </div>

          {/* Letter Slots */}
          <div className="flex justify-center items-center gap-1.5 sm:gap-2 flex-wrap">
            {Array.from({ length: currentWord.word.length }).map((_, idx) => {
              const filled = selectedLetters[idx];
              let slotClass =
                'border-[#E4DFEF] dark:border-[#2E2646] bg-white dark:bg-[#1F1A30] text-[#1E162B] dark:text-[#F4F1FA]';
              if (feedback === 'correct') {
                slotClass =
                  'border-[#10B981] bg-[#ECFDF5] dark:bg-[#064E3B]/45 text-[#047857] dark:text-[#6EE7B7]';
              } else if (feedback === 'wrong') {
                slotClass =
                  'border-rose-400 dark:border-[#E11D48] bg-rose-50 dark:bg-[#881337]/45 text-rose-900 dark:text-[#FDA4AF] animate-shake';
              } else if (filled) {
                slotClass =
                  'border-[#6D28D9] dark:border-[#8B5CF6] bg-[#EDE9FE] dark:bg-[#2E1F5E] text-[#4C1D95] dark:text-[#EDE9FE]';
              }

              return (
                <button
                  key={idx}
                  onClick={() => filled && handleRemoveLetter(idx)}
                  disabled={feedback === 'correct'}
                  className={`w-10 h-12 sm:w-12 sm:h-14 rounded-2xl border-2 border-b-4 flex items-center justify-center font-display font-extrabold text-lg uppercase transition-all cursor-pointer ${slotClass}`}
                >
                  {filled?.char || ''}
                </button>
              );
            })}
          </div>

          {/* Letter Tile Pool */}
          <div className="flex flex-wrap justify-center items-center gap-2 max-w-md mx-auto">
            {availablePool.map((item, idx) => (
              <button
                key={item.id}
                onClick={() => handlePickLetter(item, idx)}
                disabled={item.used || feedback === 'correct'}
                className={`w-10 h-11 sm:w-12 sm:h-12 rounded-2xl font-display font-extrabold text-base border-2 border-b-4 transition-all cursor-pointer ${
                  item.used
                    ? 'opacity-20 border-[#E4DFEF] dark:border-[#2E2646] bg-[#F6F4FB] dark:bg-[#120F1D] cursor-not-allowed text-[#6B607C] dark:text-[#A79BBF]'
                    : 'bg-white dark:bg-[#221C36] border-[#E4DFEF] dark:border-[#3D325B] border-b-[#D8D0E8] dark:border-b-[#120F1D] hover:border-[#6D28D9] dark:hover:border-[#8B5CF6] text-[#1E162B] dark:text-[#F4F1FA] active:border-b-2 active:translate-y-[2px]'
                }`}
              >
                {item.char}
              </button>
            ))}

            <button
              onClick={handleBackspace}
              disabled={selectedLetters.length === 0 || feedback === 'correct'}
              className="px-3 h-11 sm:h-12 rounded-2xl border-2 border-[#E4DFEF] dark:border-[#3D325B] border-b-4 bg-white dark:bg-[#221C36] hover:bg-[#F6F4FB] dark:hover:bg-[#2E2546] disabled:opacity-35 text-[#6B607C] dark:text-[#A79BBF] text-xs font-bold flex items-center gap-1 active:border-b-2 active:translate-y-[2px] cursor-pointer"
            >
              <Delete className="w-4 h-4" />
              <span>Undo</span>
            </button>
          </div>

          {/* Clue Toggle & Continue CTA */}
          <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#F0EDF8] dark:border-[#26203B] min-h-[48px]">
            <button
              onClick={() => setShowHint(!showHint)}
              className="min-h-[40px] px-2 text-xs font-bold text-[#6B607C] dark:text-[#A79BBF] hover:text-[#6D28D9] dark:hover:text-[#C4B5FD] inline-flex items-center gap-1 cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
              <span>{showHint ? 'Hide Hint' : 'Hint'}</span>
            </button>

            {feedback === 'correct' && (
              <button
                onClick={handleNextWord}
                className="px-5 min-h-[44px] bg-[#10B981] hover:bg-[#059669] text-white text-xs sm:text-sm font-display font-bold rounded-2xl border-b-4 border-[#047857] active:border-b-0 active:translate-y-[3px] transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <span>{wordIndex + 1 === SPELLING_WORDS.length ? 'Finish' : 'Continue (+20)'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center py-6 space-y-4"
        >
          <AppMascot mood="cheering" size="lg" className="mx-auto" />
          <div>
            <h3 className="font-display font-extrabold text-xl text-[#1E162B] dark:text-[#F4F1FA]">
              Spelling Master!
            </h3>
            <p className="text-xs sm:text-sm text-[#6B607C] dark:text-[#A79BBF] mt-1 tabular-nums">
              You spelled every word cleanly and scored {score} XP!
            </p>
          </div>

          <div className="flex flex-col sm:flex-row justify-center gap-2.5 pt-2 max-w-xs mx-auto sm:max-w-none">
            <button
              onClick={restart}
              className="w-full sm:w-auto px-5 min-h-[44px] bg-[#10B981] hover:bg-[#059669] text-white text-xs font-bold rounded-2xl border-b-4 border-[#047857] active:border-b-0 active:translate-y-[3px] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Spell Again</span>
            </button>
            {onExit && (
              <button
                onClick={onExit}
                className="w-full sm:w-auto px-5 min-h-[44px] bg-white dark:bg-[#221C36] border-2 border-[#E4DFEF] dark:border-[#3D325B] border-b-4 text-[#1E162B] dark:text-[#F4F1FA] text-xs font-bold rounded-2xl active:border-b-2 active:translate-y-[2px] cursor-pointer"
              >
                Done
              </button>
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
}

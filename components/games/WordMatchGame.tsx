'use client';

import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { RotateCcw, CheckCircle2, Trophy, Clock, Volume2 } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useAuth } from '@/lib/authContext';
import { soundFx } from '@/lib/soundEffects';
import { AppMascot } from '@/components/app/AppMascot';

interface Pair {
  id: string;
  word: string;
  meaning: string;
  phonetic: string;
}

const ROUNDS_DATA: Pair[][] = [
  [
    { id: 'p1', word: 'Courteous', meaning: 'Having polite, respectful manners', phonetic: '/ˈkɜː.ti.əs/' },
    { id: 'p2', word: 'Generous', meaning: 'Willing to share gladly with others', phonetic: '/ˈdʒen.ər.əs/' },
    { id: 'p3', word: 'Whisper', meaning: 'To speak in very quiet, soft tones', phonetic: '/ˈwɪs.pər/' },
    { id: 'p4', word: 'Punctual', meaning: 'Arriving on time for class or meetings', phonetic: '/ˈpʌŋk.tʃu.əl/' },
  ],
  [
    { id: 'p5', word: 'Applaud', meaning: 'To clap hands to show praise or joy', phonetic: '/əˈplɔːd/' },
    { id: 'p6', word: 'Grateful', meaning: 'Feeling thankful for kindness received', phonetic: '/ˈɡreɪt.fəl/' },
    { id: 'p7', word: 'Curious', meaning: 'Eager to discover and learn new things', phonetic: '/ˈkjʊə.ri.əs/' },
    { id: 'p8', word: 'Honest', meaning: 'Always telling the truth with integrity', phonetic: '/ˈɒn.ɪst/' },
  ],
];

interface Tile {
  key: string;
  pairId: string;
  type: 'word' | 'meaning';
  text: string;
  phonetic?: string;
}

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

function createRoundTiles(pairs: Pair[], roundIdx: number = 0): Tile[] {
  const rawTiles: Tile[] = [];
  pairs.forEach((item) => {
    rawTiles.push({
      key: `word-${item.id}`,
      pairId: item.id,
      type: 'word',
      text: item.word,
      phonetic: item.phonetic,
    });
    rawTiles.push({
      key: `meaning-${item.id}`,
      pairId: item.id,
      type: 'meaning',
      text: item.meaning,
    });
  });
  return pseudoShuffle(rawTiles, (roundIdx + 1) * 73);
}

export default function WordMatchGame({ onExit }: { onExit?: () => void }) {
  const { saveGameScore } = useAuth();
  const [currentRound, setCurrentRound] = useState(0);
  const [tiles, setTiles] = useState<Tile[]>(() => createRoundTiles(ROUNDS_DATA[0], 0));
  const [selectedTile, setSelectedTile] = useState<Tile | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [wrongPair, setWrongPair] = useState<string[]>([]);
  const [score, setScore] = useState(0);
  const [tries, setTries] = useState(0);
  const [isGameOver, setIsGameOver] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const activeRoundData = ROUNDS_DATA[currentRound % ROUNDS_DATA.length];

  useEffect(() => {
    if (isGameOver) return;
    const interval = setInterval(() => {
      setElapsed((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isGameOver]);

  const handleTileClick = (tile: Tile) => {
    if (matchedIds.includes(tile.pairId)) return;
    soundFx.playClick();

    if (selectedTile?.key === tile.key) {
      setSelectedTile(null);
      return;
    }

    if (!selectedTile) {
      setSelectedTile(tile);
      return;
    }

    setTries((t) => t + 1);

    if (selectedTile.pairId === tile.pairId && selectedTile.type !== tile.type) {
      const nextMatched = [...matchedIds, tile.pairId];
      setMatchedIds(nextMatched);
      setSelectedTile(null);
      setScore((s) => s + 25);
      soundFx.playSuccess();

      if (nextMatched.length === activeRoundData.length) {
        confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });

        if (currentRound + 1 < ROUNDS_DATA.length) {
          setTimeout(() => {
            const nextRound = currentRound + 1;
            setCurrentRound(nextRound);
            setTiles(createRoundTiles(ROUNDS_DATA[nextRound], nextRound));
            setSelectedTile(null);
            setMatchedIds([]);
            setWrongPair([]);
          }, 950);
        } else {
          setIsGameOver(true);
          soundFx.playCelebration();
          const finalScore = score + 25 + Math.max(0, 100 - tries * 5);
          saveGameScore('word_match', finalScore);
        }
      }
    } else {
      setWrongPair([selectedTile.key, tile.key]);
      setTimeout(() => {
        setWrongPair([]);
        setSelectedTile(null);
      }, 650);
    }
  };

  const restartGame = () => {
    soundFx.playClick();
    setCurrentRound(0);
    setTiles(createRoundTiles(ROUNDS_DATA[0]));
    setSelectedTile(null);
    setWrongPair([]);
    setScore(0);
    setTries(0);
    setIsGameOver(false);
    setMatchedIds([]);
    setElapsed(0);
  };

  const speakWord = (word: string, e: React.MouseEvent) => {
    e.stopPropagation();
    soundFx.speak(word);
  };

  const roundProgress = Math.round(
    ((currentRound * activeRoundData.length + matchedIds.length) /
      (ROUNDS_DATA.length * activeRoundData.length)) *
      100
  );

  return (
    <div className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] p-3.5 sm:p-6 space-y-4">
      {/* Top Progress & Stats Bar */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#6D28D9] dark:text-[#C4B5FD]">
              Round {currentRound + 1} of {ROUNDS_DATA.length}
            </div>
            <h2 className="font-display font-extrabold text-lg text-[#1E162B] dark:text-[#F4F1FA]">Word Match</h2>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FFFBEB] dark:bg-[#78350F]/35 text-amber-800 dark:text-[#FCD34D] border border-transparent dark:border-[#B45309]/40 tabular-nums">
              <Trophy className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>{score}</span>
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#F6F4FB] dark:bg-[#221C36] text-[#6B607C] dark:text-[#A79BBF] tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              <span>{elapsed}s</span>
            </span>
            <button
              onClick={restartGame}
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
            style={{ width: `${roundProgress}%` }}
          />
        </div>
      </div>

      {!isGameOver ? (
        <div className="space-y-3">
          <p className="text-xs text-[#6B607C] dark:text-[#A79BBF]">
            Tap a <strong className="text-[#1E162B] dark:text-[#F4F1FA]">Word</strong> and its matching{' '}
            <strong className="text-[#1E162B] dark:text-[#F4F1FA]">Meaning</strong>.
          </p>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            {tiles.map((tile) => {
              const isMatched = matchedIds.includes(tile.pairId);
              const isSelected = selectedTile?.key === tile.key;
              const isWrong = wrongPair.includes(tile.key);

              let cardStyles =
                'bg-white dark:bg-[#1F1A30] border-[#E4DFEF] dark:border-[#2E2646] border-b-[#D8D0E8] dark:border-b-[#120F1D] text-[#1E162B] dark:text-[#F4F1FA] hover:border-[#C4B5FD] dark:hover:border-[#5B21B6]';
              if (isSelected) {
                cardStyles =
                  'bg-[#EDE9FE] dark:bg-[#2E1F5E] border-[#6D28D9] dark:border-[#8B5CF6] border-b-[#4C1D95] text-[#4C1D95] dark:text-[#EDE9FE]';
              }
              if (isMatched) {
                cardStyles =
                  'bg-[#ECFDF5] dark:bg-[#064E3B]/45 border-[#6EE7B7] dark:border-[#059669]/60 border-b-[#10B981] text-[#047857] dark:text-[#6EE7B7] opacity-65';
              }
              if (isWrong) {
                cardStyles =
                  'bg-rose-50 dark:bg-[#881337]/45 border-rose-400 dark:border-[#E11D48] border-b-rose-500 text-rose-900 dark:text-[#FDA4AF] animate-shake';
              }

              return (
                <motion.div
                  key={tile.key}
                  role="button"
                  tabIndex={isMatched ? -1 : 0}
                  onClick={() => !isMatched && handleTileClick(tile)}
                  onKeyDown={(e) => {
                    if (!isMatched && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      handleTileClick(tile);
                    }
                  }}
                  className={`relative flex flex-col justify-between p-3 sm:p-4 rounded-2xl border-2 border-b-4 text-left min-h-[84px] sm:min-h-[98px] active:border-b-2 active:translate-y-[2px] transition-all cursor-pointer select-none ${cardStyles}`}
                >
                  <div className="flex items-center justify-between w-full mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#6B607C] dark:text-[#A79BBF]">
                      {tile.type === 'word' ? 'Word' : 'Meaning'}
                    </span>
                    {tile.type === 'word' && (
                      <button
                        type="button"
                        onClick={(e) => speakWord(tile.text, e)}
                        className="p-1 text-[#6D28D9] dark:text-[#C4B5FD] hover:bg-white dark:hover:bg-[#2E1F5E] rounded-lg transition-colors cursor-pointer"
                        title="Listen"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {isMatched && <CheckCircle2 className="w-4 h-4 text-[#10B981] dark:text-[#6EE7B7]" />}
                  </div>

                  <div className="font-display font-bold text-xs sm:text-sm leading-snug">
                    {tile.text}
                  </div>

                  {tile.phonetic && (
                    <div className="text-[10px] sm:text-xs text-[#6B607C] dark:text-[#A79BBF] font-mono mt-1">
                      {tile.phonetic}
                    </div>
                  )}
                </motion.div>
              );
            })}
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
              Magnificent Matching!
            </h3>
            <p className="text-xs sm:text-sm text-[#6B607C] dark:text-[#A79BBF] mt-1">
              You paired every word cleanly!
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 max-w-sm mx-auto">
            <div className="bg-[#F6F4FB] dark:bg-[#221C36] p-3 rounded-2xl border border-transparent dark:border-[#2E2646]">
              <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF]">Score</div>
              <div className="font-display font-extrabold text-base text-[#6D28D9] dark:text-[#C4B5FD] tabular-nums">
                {score}
              </div>
            </div>
            <div className="bg-[#F6F4FB] dark:bg-[#221C36] p-3 rounded-2xl border border-transparent dark:border-[#2E2646]">
              <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF]">Tries</div>
              <div className="font-display font-extrabold text-base text-[#1E162B] dark:text-[#F4F1FA] tabular-nums">
                {tries}
              </div>
            </div>
            <div className="bg-[#F6F4FB] dark:bg-[#221C36] p-3 rounded-2xl border border-transparent dark:border-[#2E2646]">
              <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF]">Time</div>
              <div className="font-display font-extrabold text-base text-[#1E162B] dark:text-[#F4F1FA] tabular-nums">
                {elapsed}s
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row justify-center gap-2.5 pt-2 max-w-xs mx-auto sm:max-w-none">
            <button
              onClick={restartGame}
              className="w-full sm:w-auto px-5 min-h-[44px] bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-bold rounded-2xl border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-[3px] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Play Again</span>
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

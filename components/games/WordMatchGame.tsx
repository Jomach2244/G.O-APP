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
    <div className="bg-white rounded-3xl border border-[#E4DFEF] p-4 sm:p-6 space-y-4">
      {/* Top Progress & Stats Bar */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#6D28D9]">
              Round {currentRound + 1} of {ROUNDS_DATA.length}
            </div>
            <h2 className="font-display font-extrabold text-lg text-[#1E162B]">Word Match</h2>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FFFBEB] text-amber-800 tabular-nums">
              <Trophy className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>{score}</span>
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#F6F4FB] text-[#6B607C] tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              <span>{elapsed}s</span>
            </span>
            <button
              onClick={restartGame}
              className="w-9 h-9 flex items-center justify-center text-[#6B607C] hover:text-[#6D28D9] hover:bg-[#F6F4FB] rounded-xl transition-colors cursor-pointer"
              title="Restart"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="w-full h-2.5 bg-[#F0EDF8] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#10B981] rounded-full transition-all duration-300"
            style={{ width: `${roundProgress}%` }}
          />
        </div>
      </div>

      {!isGameOver ? (
        <div className="space-y-3">
          <p className="text-xs text-[#6B607C]">
            Tap a <strong className="text-[#1E162B]">Word</strong> and its matching{' '}
            <strong className="text-[#1E162B]">Meaning</strong>.
          </p>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            {tiles.map((tile) => {
              const isMatched = matchedIds.includes(tile.pairId);
              const isSelected = selectedTile?.key === tile.key;
              const isWrong = wrongPair.includes(tile.key);

              let cardStyles =
                'bg-white border-[#E4DFEF] border-b-[#D8D0E8] text-[#1E162B] hover:border-[#C4B5FD]';
              if (isSelected) {
                cardStyles = 'bg-[#EDE9FE] border-[#6D28D9] border-b-[#4C1D95] text-[#4C1D95]';
              }
              if (isMatched) {
                cardStyles = 'bg-[#ECFDF5] border-[#6EE7B7] border-b-[#10B981] text-[#047857] opacity-65';
              }
              if (isWrong) {
                cardStyles = 'bg-rose-50 border-rose-400 border-b-rose-500 text-rose-900 animate-shake';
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
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#6B607C]">
                      {tile.type === 'word' ? 'Word' : 'Meaning'}
                    </span>
                    {tile.type === 'word' && (
                      <button
                        type="button"
                        onClick={(e) => speakWord(tile.text, e)}
                        className="p-1 text-[#6D28D9] hover:bg-white rounded-lg transition-colors cursor-pointer"
                        title="Listen"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {isMatched && <CheckCircle2 className="w-4 h-4 text-[#10B981]" />}
                  </div>

                  <div className="font-display font-bold text-xs sm:text-sm leading-snug">
                    {tile.text}
                  </div>

                  {tile.phonetic && (
                    <div className="text-[10px] sm:text-xs text-[#6B607C] font-mono mt-1">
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
            <h3 className="font-display font-extrabold text-xl text-[#1E162B]">
              Magnificent Matching!
            </h3>
            <p className="text-xs sm:text-sm text-[#6B607C] mt-1">
              You paired every word cleanly!
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 max-w-sm mx-auto">
            <div className="bg-[#F6F4FB] p-3 rounded-2xl">
              <div className="text-[11px] text-[#6B607C]">Score</div>
              <div className="font-display font-extrabold text-base text-[#6D28D9] tabular-nums">
                {score}
              </div>
            </div>
            <div className="bg-[#F6F4FB] p-3 rounded-2xl">
              <div className="text-[11px] text-[#6B607C]">Tries</div>
              <div className="font-display font-extrabold text-base text-[#1E162B] tabular-nums">
                {tries}
              </div>
            </div>
            <div className="bg-[#F6F4FB] p-3 rounded-2xl">
              <div className="text-[11px] text-[#6B607C]">Time</div>
              <div className="font-display font-extrabold text-base text-[#1E162B] tabular-nums">
                {elapsed}s
              </div>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-2.5 pt-2">
            <button
              onClick={restartGame}
              className="px-5 py-2.5 bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-bold rounded-2xl border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-[3px] flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Play Again</span>
            </button>
            {onExit && (
              <button
                onClick={onExit}
                className="px-5 py-2.5 bg-white border-2 border-[#E4DFEF] border-b-4 text-[#1E162B] text-xs font-bold rounded-2xl active:border-b-2 active:translate-y-[2px] cursor-pointer"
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

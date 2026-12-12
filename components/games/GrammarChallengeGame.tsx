'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, XCircle, Trophy, RotateCcw, ArrowRight, HelpCircle } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useAuth } from '@/lib/authContext';
import { soundFx } from '@/lib/soundEffects';
import { AppMascot } from '@/components/app/AppMascot';

interface Question {
  id: number;
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  topic: string;
}

const RAW_QUESTIONS: Question[] = [
  {
    id: 1,
    question: 'Which word in the sentence is a NOUN? "The cheerful boy read a book in the library."',
    options: ['cheerful', 'read', 'library', 'in'],
    correctAnswer: 'library',
    explanation: '"Library" is a place, which makes it a noun. "Cheerful" is an adjective, and "read" is a verb.',
    topic: 'Nouns',
  },
  {
    id: 2,
    question: 'Select the correct pronoun: "Maya and ____ are studying for our English test."',
    options: ['me', 'I', 'her', 'us'],
    correctAnswer: 'I',
    explanation: 'Use the subject pronoun "I" when you are part of the subject performing the action.',
    topic: 'Pronouns',
  },
  {
    id: 3,
    question: 'Choose the right verb: "Every morning, the sun ____ in the east."',
    options: ['rise', 'rises', 'rising', 'rose'],
    correctAnswer: 'rises',
    explanation: '"The sun" is singular, so the present-tense verb takes -s: "rises".',
    topic: 'Verbs & Tenses',
  },
  {
    id: 4,
    question: 'Which sentence has the correct punctuation?',
    options: [
      'Where is your blue backpack',
      'Where is your blue backpack.',
      'Where is your blue backpack?',
      'Where is your, blue backpack!',
    ],
    correctAnswer: 'Where is your blue backpack?',
    explanation: 'A sentence asking a question must end with a question mark.',
    topic: 'Punctuation',
  },
  {
    id: 5,
    question: 'Which article fits best? "She saw ____ enormous eagle gliding over the mountain."',
    options: ['a', 'an', 'thee', 'none'],
    correctAnswer: 'an',
    explanation: 'Use "an" before words beginning with a vowel sound such as "enormous".',
    topic: 'Articles',
  },
  {
    id: 6,
    question: 'What is the past tense of the irregular verb "TEACH"?',
    options: ['teached', 'taught', 'toot', 'teaching'],
    correctAnswer: 'taught',
    explanation: 'The simple past tense of "teach" is irregular: "taught".',
    topic: 'Verbs & Tenses',
  },
  {
    id: 7,
    question: 'Identify the ADJECTIVE: "Grandma brewed delicious, warm herbal tea."',
    options: ['Grandma', 'brewed', 'delicious', 'tea'],
    correctAnswer: 'delicious',
    explanation: '"Delicious" describes the quality of the tea, making it an adjective.',
    topic: 'Adjectives',
  },
  {
    id: 8,
    question: 'Choose the right preposition: "The friendly cat curled up ____ the warm fireplace."',
    options: ['beside', 'between', 'during', 'through'],
    correctAnswer: 'beside',
    explanation: '"Beside" means right next to the fireplace.',
    topic: 'Prepositions',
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

export default function GrammarChallengeGame({ onExit }: { onExit?: () => void }) {
  const { saveGameScore } = useAuth();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isAnswerSubmitted, setIsAnswerSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [isFinished, setIsFinished] = useState(false);

  const currentQuestion = RAW_QUESTIONS[currentIndex];
  const [shuffledOptions, setShuffledOptions] = useState<string[]>(() =>
    pseudoShuffle(RAW_QUESTIONS[0].options, 101)
  );

  const handleSelect = (option: string) => {
    if (isAnswerSubmitted) return;
    soundFx.playClick();
    setSelectedOption(option);
  };

  const handleSubmit = () => {
    if (!selectedOption || isAnswerSubmitted) return;
    const isCorrect = selectedOption === currentQuestion.correctAnswer;
    if (isCorrect) {
      setScore((s) => s + 15);
      soundFx.playSuccess();
    } else {
      soundFx.playClick();
    }
    setIsAnswerSubmitted(true);
  };

  const handleNext = () => {
    soundFx.playClick();
    if (currentIndex + 1 < RAW_QUESTIONS.length) {
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);
      setShuffledOptions(pseudoShuffle(RAW_QUESTIONS[nextIdx].options, (nextIdx + 1) * 37));
      setSelectedOption(null);
      setIsAnswerSubmitted(false);
    } else {
      setIsFinished(true);
      soundFx.playCelebration();
      saveGameScore('grammar_challenge', score);
      confetti({ particleCount: 90, spread: 80, origin: { y: 0.6 } });
    }
  };

  const restart = () => {
    soundFx.playClick();
    setCurrentIndex(0);
    setShuffledOptions(pseudoShuffle(RAW_QUESTIONS[0].options, 101));
    setSelectedOption(null);
    setIsAnswerSubmitted(false);
    setScore(0);
    setIsFinished(false);
  };

  const isCorrect = selectedOption === currentQuestion.correctAnswer;
  const progressPercent = Math.round(
    ((currentIndex + (isAnswerSubmitted ? 1 : 0)) / RAW_QUESTIONS.length) * 100
  );

  return (
    <div className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] p-3.5 sm:p-6 space-y-5">
      {/* Header & Progress */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#D97706] dark:text-[#FCD34D]">
              {currentQuestion.topic} · {currentIndex + 1}/{RAW_QUESTIONS.length}
            </div>
            <h2 className="font-display font-extrabold text-lg text-[#1E162B] dark:text-[#F4F1FA]">
              Grammar Champion
            </h2>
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
            className="h-full bg-[#F59E0B] rounded-full transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {!isFinished ? (
        <div className="space-y-5">
          <h3 className="font-display font-bold text-base sm:text-lg text-[#1E162B] dark:text-[#F4F1FA] leading-snug">
            {currentQuestion.question}
          </h3>

          {/* Tactile Choice Tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {shuffledOptions.map((option, idx) => {
              const isSelected = selectedOption === option;
              let btnClass =
                'bg-white dark:bg-[#1F1A30] border-[#E4DFEF] dark:border-[#2E2646] border-b-[#D8D0E8] dark:border-b-[#120F1D] text-[#1E162B] dark:text-[#F4F1FA] hover:border-[#C4B5FD] dark:hover:border-[#5B21B6]';

              if (isSelected && !isAnswerSubmitted) {
                btnClass =
                  'bg-[#EDE9FE] dark:bg-[#2E1F5E] border-[#6D28D9] dark:border-[#8B5CF6] border-b-[#4C1D95] text-[#4C1D95] dark:text-[#EDE9FE] font-bold';
              } else if (isAnswerSubmitted) {
                if (option === currentQuestion.correctAnswer) {
                  btnClass =
                    'bg-[#ECFDF5] dark:bg-[#064E3B]/45 border-[#10B981] border-b-[#059669] text-[#047857] dark:text-[#6EE7B7] font-bold';
                } else if (isSelected) {
                  btnClass =
                    'bg-rose-50 dark:bg-[#881337]/45 border-rose-400 dark:border-[#E11D48] border-b-rose-500 text-rose-900 dark:text-[#FDA4AF] font-semibold';
                } else {
                  btnClass =
                    'bg-[#F6F4FB] dark:bg-[#120F1D] border-[#E4DFEF] dark:border-[#2E2646] text-[#6B607C] dark:text-[#A79BBF] opacity-55';
                }
              }

              return (
                <button
                  key={idx}
                  onClick={() => handleSelect(option)}
                  disabled={isAnswerSubmitted}
                  className={`flex items-center justify-between p-3.5 rounded-2xl border-2 border-b-4 text-left active:border-b-2 active:translate-y-[2px] transition-all cursor-pointer min-h-[52px] ${btnClass}`}
                >
                  <span className="text-xs sm:text-sm font-semibold">{option}</span>
                  {isAnswerSubmitted && option === currentQuestion.correctAnswer && (
                    <CheckCircle2 className="w-5 h-5 text-[#10B981] dark:text-[#6EE7B7] shrink-0" />
                  )}
                  {isAnswerSubmitted && isSelected && option !== currentQuestion.correctAnswer && (
                    <XCircle className="w-5 h-5 text-rose-500 dark:text-[#FDA4AF] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Duolingo-style Bottom Feedback Sheet + Chunky CTA */}
          <AnimatePresence>
            {isAnswerSubmitted && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`p-4 rounded-2xl border-2 text-xs sm:text-sm ${
                  isCorrect
                    ? 'bg-[#ECFDF5] dark:bg-[#064E3B]/45 border-[#6EE7B7] dark:border-[#059669]/60 text-[#065F46] dark:text-[#6EE7B7]'
                    : 'bg-[#FFFBEB] dark:bg-[#78350F]/35 border-[#FCD34D] dark:border-[#B45309]/60 text-[#92400E] dark:text-[#FCD34D]'
                }`}
              >
                <div className="font-display font-bold flex items-center gap-1.5 mb-1">
                  {isCorrect ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-[#10B981] dark:text-[#6EE7B7]" />
                      <span>Awesome! +15 XP</span>
                    </>
                  ) : (
                    <>
                      <HelpCircle className="w-4 h-4 text-[#D97706] dark:text-[#FCD34D]" />
                      <span>Almost there! Here&apos;s why:</span>
                    </>
                  )}
                </div>
                <p className="leading-relaxed">{currentQuestion.explanation}</p>
              </motion.div>
            )}
          </AnimatePresence>

          <div>
            {!isAnswerSubmitted ? (
              <button
                onClick={handleSubmit}
                disabled={!selectedOption}
                className="w-full py-3.5 bg-[#6D28D9] hover:bg-[#5B21B6] disabled:bg-[#E4DFEF] dark:disabled:bg-[#221C36] disabled:text-[#6B607C] dark:disabled:text-[#A79BBF] disabled:border-[#D8D0E8] dark:disabled:border-[#2E2646] text-white text-sm font-display font-bold rounded-2xl border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-[3px] transition-all cursor-pointer disabled:cursor-not-allowed"
              >
                Check Answer
              </button>
            ) : (
              <button
                onClick={handleNext}
                className={`w-full py-3.5 text-white text-sm font-display font-bold rounded-2xl border-b-4 active:border-b-0 active:translate-y-[3px] transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  isCorrect
                    ? 'bg-[#10B981] hover:bg-[#059669] border-[#047857]'
                    : 'bg-[#F59E0B] hover:bg-[#D97706] border-[#B45309]'
                }`}
              >
                <span>{currentIndex + 1 === RAW_QUESTIONS.length ? 'Finish Quiz' : 'Continue'}</span>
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
              Quiz Completed!
            </h3>
            <p className="text-xs sm:text-sm text-[#6B607C] dark:text-[#A79BBF] mt-1 tabular-nums">
              You scored <strong className="text-[#1E162B] dark:text-[#F4F1FA]">{score}</strong> out of{' '}
              {RAW_QUESTIONS.length * 15} points (
              {Math.round((score / (RAW_QUESTIONS.length * 15)) * 100)}% accuracy).
            </p>
          </div>

          <div className="flex flex-col sm:flex-row justify-center gap-2.5 pt-2 max-w-xs mx-auto sm:max-w-none">
            <button
              onClick={restart}
              className="w-full sm:w-auto px-5 min-h-[44px] bg-[#F59E0B] hover:bg-[#D97706] text-white text-xs font-bold rounded-2xl border-b-4 border-[#B45309] active:border-b-0 active:translate-y-[3px] flex items-center justify-center gap-1.5 cursor-pointer"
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

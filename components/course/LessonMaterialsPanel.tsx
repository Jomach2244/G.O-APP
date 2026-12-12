'use client';

import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ListChecks,
  BookOpen,
  FileText,
  Sparkles,
  Volume2,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Award,
  Check,
} from 'lucide-react';
import {
  AssessmentQuestion,
  LegacyQuizQuestion,
  LessonNoteSection,
  VocabularyItem,
} from '@/lib/types';
import { soundFx } from '@/lib/soundEffects';

export interface LessonMaterialsPanelProps {
  lessonKey: string;
  objectives?: string[];
  vocabularyItems?: VocabularyItem[];
  keyVocabulary?: string[];
  structuredNotes?: LessonNoteSection[];
  notes?: string[];
  assessmentQuestions?: AssessmentQuestion[];
  quizQuestions?: LegacyQuizQuestion[];
  isLockedContent?: boolean;
  variant?: 'card' | 'embedded';
}

type MaterialTab = 'objectives' | 'vocabulary' | 'notes' | 'quiz';

function normalizeAnswerText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:'"()]+$/g, '')
    .replace(/\s+/g, ' ');
}

function isQuestionAnswerCorrect(question: AssessmentQuestion, userAnswer: string): boolean {
  if (question.type === 'multiple_choice') {
    const selectedIndex = Number(userAnswer);
    if (
      typeof question.correctIndex === 'number' &&
      !Number.isNaN(selectedIndex) &&
      selectedIndex === question.correctIndex
    ) {
      return true;
    }
    const chosenText =
      question.options && !Number.isNaN(selectedIndex) ? question.options[selectedIndex] : userAnswer;
    return (
      Boolean(chosenText) &&
      normalizeAnswerText(chosenText) === normalizeAnswerText(question.correctAnswer)
    );
  }

  if (question.type === 'true_false') {
    return normalizeAnswerText(userAnswer) === normalizeAnswerText(question.correctAnswer);
  }

  const normalizedUser = normalizeAnswerText(userAnswer);
  if (!normalizedUser) return false;
  const accepted = [question.correctAnswer, ...(question.acceptableAnswers || [])]
    .map(normalizeAnswerText)
    .filter(Boolean);
  return accepted.includes(normalizedUser);
}

interface LessonMaterialsInnerProps {
  objectives?: string[];
  vocabularyItems?: VocabularyItem[];
  keyVocabulary?: string[];
  structuredNotes?: LessonNoteSection[];
  notes?: string[];
  assessmentQuestions?: AssessmentQuestion[];
  quizQuestions?: LegacyQuizQuestion[];
  isLockedContent?: boolean;
  variant: 'card' | 'embedded';
}

function LessonMaterialsInner({
  objectives,
  vocabularyItems,
  keyVocabulary,
  structuredNotes,
  notes,
  assessmentQuestions,
  quizQuestions,
  isLockedContent = false,
  variant,
}: LessonMaterialsInnerProps) {
  const cleanObjectives = useMemo(
    () => (objectives || []).map((o) => o.trim()).filter(Boolean),
    [objectives]
  );
  const cleanVocabItems = useMemo(
    () => (vocabularyItems || []).filter((v) => v && v.word?.trim()),
    [vocabularyItems]
  );
  const cleanKeyVocab = useMemo(
    () => (keyVocabulary || []).map((w) => w.trim()).filter(Boolean),
    [keyVocabulary]
  );
  const cleanStructuredNotes = useMemo(
    () =>
      (structuredNotes || []).filter(
        (s) => s && s.heading?.trim() && Array.isArray(s.points) && s.points.length > 0
      ),
    [structuredNotes]
  );
  const cleanNotes = useMemo(
    () => (notes || []).map((n) => n.trim()).filter(Boolean),
    [notes]
  );

  const normalizedQuestions: AssessmentQuestion[] = useMemo(() => {
    if (assessmentQuestions && assessmentQuestions.length > 0) {
      return assessmentQuestions;
    }
    if (quizQuestions && quizQuestions.length > 0) {
      return quizQuestions.map((q, idx) => ({
        id: `legacy-q-${idx}`,
        type: 'multiple_choice',
        question: q.question,
        options: q.options,
        correctIndex: q.correctIndex,
        correctAnswer: q.options[q.correctIndex] || '',
        explanation: q.explanation,
      }));
    }
    return [];
  }, [assessmentQuestions, quizQuestions]);

  const hasVocabulary = !isLockedContent && (cleanVocabItems.length > 0 || cleanKeyVocab.length > 0);
  const hasNotes = !isLockedContent && (cleanStructuredNotes.length > 0 || cleanNotes.length > 0);
  const hasQuiz = !isLockedContent && normalizedQuestions.length > 0;

  const [activeTab, setActiveTab] = useState<MaterialTab>('objectives');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answersById, setAnswersById] = useState<Record<string, string>>({});
  const [checkedById, setCheckedById] = useState<Record<string, boolean>>({});
  const [shortInputsById, setShortInputsById] = useState<Record<string, string>>({});

  const safeActiveTab: MaterialTab =
    activeTab === 'vocabulary' && !hasVocabulary
      ? 'objectives'
      : activeTab === 'notes' && !hasNotes
        ? 'objectives'
        : activeTab === 'quiz' && !hasQuiz
          ? 'objectives'
          : activeTab;

  const currentQuestion = normalizedQuestions[questionIndex] || normalizedQuestions[0];

  const totalQuestions = normalizedQuestions.length;
  const checkedCount = normalizedQuestions.filter((q) => checkedById[q.id]).length;
  const correctCount = normalizedQuestions.filter(
    (q) => checkedById[q.id] && isQuestionAnswerCorrect(q, answersById[q.id] || '')
  ).length;
  const allCompleted = totalQuestions > 0 && checkedCount === totalQuestions;
  const scorePercent = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  const handleSubmitChoice = (question: AssessmentQuestion, answerValue: string) => {
    if (checkedById[question.id]) return;
    const nextAnswers = { ...answersById, [question.id]: answerValue };
    const nextChecked = { ...checkedById, [question.id]: true };
    setAnswersById(nextAnswers);
    setCheckedById(nextChecked);

    const correct = isQuestionAnswerCorrect(question, answerValue);
    const nextCheckedCount = normalizedQuestions.filter((q) => nextChecked[q.id]).length;
    const nextCorrectCount = normalizedQuestions.filter(
      (q) => nextChecked[q.id] && isQuestionAnswerCorrect(q, nextAnswers[q.id] || '')
    ).length;

    if (
      nextCheckedCount === normalizedQuestions.length &&
      normalizedQuestions.length > 0 &&
      nextCorrectCount / normalizedQuestions.length >= 0.7
    ) {
      soundFx.playCelebration();
    } else if (correct) {
      soundFx.playSuccess();
    } else {
      soundFx.playError();
    }
  };

  const handleSubmitShortAnswer = (question: AssessmentQuestion) => {
    const typed = (shortInputsById[question.id] || '').trim();
    if (!typed || checkedById[question.id]) return;
    handleSubmitChoice(question, typed);
  };

  const handleResetQuiz = () => {
    soundFx.playClick();
    setAnswersById({});
    setCheckedById({});
    setShortInputsById({});
    setQuestionIndex(0);
  };

  const wrapperClass =
    variant === 'card'
      ? 'bg-white dark:bg-[#171324] rounded-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] overflow-hidden'
      : 'space-y-3';

  const tabBarClass =
    variant === 'card'
      ? 'p-1.5 bg-[#FAF9FD] dark:bg-[#120F1D] border-b border-[#E4DFEF] dark:border-[#2E2646] flex gap-1 overflow-x-auto no-scrollbar'
      : 'flex items-center gap-1.5 border-b border-[#E4DFEF] dark:border-[#2E2646] overflow-x-auto no-scrollbar whitespace-nowrap';

  const getTabClass = (tab: MaterialTab) => {
    const isActive = safeActiveTab === tab;
    if (variant === 'card') {
      return `flex-1 min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 shrink-0 cursor-pointer ${
        isActive
          ? 'bg-white dark:bg-[#221C36] text-[#6D28D9] dark:text-[#C4B5FD] shadow-xs border border-[#E4DFEF] dark:border-[#3D325B]'
          : 'text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA]'
      }`;
    }
    return `pb-2.5 pt-1 px-2.5 min-h-[38px] text-xs font-bold border-b-2 transition-colors cursor-pointer shrink-0 inline-flex items-center gap-1.5 ${
      isActive
        ? 'border-[#6D28D9] dark:border-[#8B5CF6] text-[#6D28D9] dark:text-[#C4B5FD]'
        : 'border-transparent text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA]'
    }`;
  };

  const displayObjectives =
    cleanObjectives.length > 0
      ? cleanObjectives
      : [
          'Clear sound enunciation and articulation',
          'Using key lesson vocabulary accurately in context',
          'Building confidence in everyday English expression',
        ];

  return (
    <div className={wrapperClass}>
      <div className={tabBarClass}>
        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            setActiveTab('objectives');
          }}
          className={getTabClass('objectives')}
        >
          <ListChecks className="w-3.5 h-3.5 shrink-0" />
          <span>Objectives</span>
        </button>

        {hasVocabulary && (
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              setActiveTab('vocabulary');
            }}
            className={getTabClass('vocabulary')}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>Vocabulary</span>
            <span className="text-[10px] opacity-75">
              ({cleanVocabItems.length > 0 ? cleanVocabItems.length : cleanKeyVocab.length})
            </span>
          </button>
        )}

        {hasNotes && (
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              setActiveTab('notes');
            }}
            className={getTabClass('notes')}
          >
            <FileText className="w-3.5 h-3.5 shrink-0" />
            <span>Notes</span>
          </button>
        )}

        {hasQuiz && (
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              setActiveTab('quiz');
            }}
            className={getTabClass('quiz')}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>Assessment</span>
            <span className="text-[10px] opacity-75">({totalQuestions})</span>
          </button>
        )}
      </div>

      <div className={variant === 'card' ? 'p-4' : 'pt-1'}>
        <AnimatePresence mode="wait">
          {safeActiveTab === 'objectives' && (
            <motion.div
              key="objectives"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="space-y-2.5 text-xs"
            >
              <p className="font-semibold text-[#6B607C] dark:text-[#A79BBF]">
                By the end of this lesson, you will be able to:
              </p>
              <ul className="space-y-2">
                {displayObjectives.map((obj, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-[#1E162B] dark:text-[#F4F1FA] font-medium leading-relaxed"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                    <span>{obj}</span>
                  </li>
                ))}
              </ul>
            </motion.div>
          )}

          {safeActiveTab === 'vocabulary' && hasVocabulary && (
            <motion.div
              key="vocabulary"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="space-y-3"
            >
              {cleanVocabItems.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {cleanVocabItems.map((item, idx) => (
                    <div
                      key={`${item.word}-${idx}`}
                      className="p-3.5 rounded-2xl bg-[#FAF9FD] dark:bg-[#1F1A30] border border-[#E4DFEF] dark:border-[#342B4F] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-extrabold text-sm text-[#6D28D9] dark:text-[#C4B5FD]">
                          {item.word}
                        </span>
                        <button
                          type="button"
                          onClick={() => soundFx.speak(item.word)}
                          className="w-8 h-8 rounded-xl bg-[#EDE9FE] dark:bg-[#2E1F5E] hover:bg-[#DDD6FE] dark:hover:bg-[#3D2978] text-[#6D28D9] dark:text-[#C4B5FD] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                          title={`Pronounce ${item.word}`}
                          aria-label={`Pronounce ${item.word}`}
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs text-[#1E162B] dark:text-[#F4F1FA] leading-relaxed">
                        {item.definition}
                      </p>
                      {item.example && (
                        <button
                          type="button"
                          onClick={() => soundFx.speak(item.example)}
                          className="w-full text-left p-2 rounded-xl bg-white dark:bg-[#151122] border border-[#EDE9FE] dark:border-[#2E2646] text-[11px] text-[#6B607C] dark:text-[#A79BBF] hover:border-[#C4B5FD] dark:hover:border-[#6D28D9] transition-colors cursor-pointer"
                          title="Tap to hear example"
                        >
                          <span className="font-bold text-[#6D28D9] dark:text-[#C4B5FD]">
                            Example:{' '}
                          </span>
                          <span className="italic">{item.example}</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {cleanKeyVocab.map((word, idx) => (
                    <button
                      key={`${word}-${idx}`}
                      type="button"
                      onClick={() => soundFx.speak(word)}
                      className="px-3 py-1.5 rounded-xl bg-[#FAF5FF] dark:bg-[#2E1F5E] hover:bg-[#EDE9FE] dark:hover:bg-[#3D2978] text-[#6D28D9] dark:text-[#C4B5FD] font-bold border border-[#DDD6FE] dark:border-[#5B21B6] text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>{word}</span>
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {safeActiveTab === 'notes' && hasNotes && (
            <motion.div
              key="notes"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="space-y-3"
            >
              {cleanStructuredNotes.length > 0 ? (
                <div className="space-y-3">
                  {cleanStructuredNotes.map((section, idx) => (
                    <div
                      key={`${section.heading}-${idx}`}
                      className="p-3.5 sm:p-4 rounded-2xl bg-[#F6F4FB] dark:bg-[#1F1A30] border border-[#E4DFEF] dark:border-[#342B4F] space-y-2"
                    >
                      <div>
                        <h4 className="font-display font-extrabold text-sm text-[#1E162B] dark:text-[#F4F1FA]">
                          {section.heading}
                        </h4>
                        {section.subheading && (
                          <p className="text-[11px] font-semibold text-[#6D28D9] dark:text-[#C4B5FD] mt-0.5">
                            {section.subheading}
                          </p>
                        )}
                      </div>
                      <ul className="space-y-1.5">
                        {section.points.map((point, pIdx) => (
                          <li
                            key={pIdx}
                            className="flex items-start gap-2 text-xs text-[#1E162B] dark:text-[#F4F1FA] leading-relaxed"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-[#6D28D9] dark:bg-[#C4B5FD] shrink-0 mt-1.5" />
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-1.5 bg-[#F6F4FB] dark:bg-[#1F1A30] p-3.5 rounded-2xl">
                  {cleanNotes.map((note, idx) => (
                    <p
                      key={idx}
                      className="text-xs text-[#1E162B] dark:text-[#F4F1FA] font-medium leading-relaxed"
                    >
                      • {note}
                    </p>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {safeActiveTab === 'quiz' && hasQuiz && currentQuestion && (
            <motion.div
              key="quiz"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="space-y-4"
            >
              {/* Completion Banner */}
              {allCompleted && (
                <div
                  className={`p-3.5 rounded-2xl border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    scorePercent >= 70
                      ? 'bg-[#ECFDF5] dark:bg-[#064E3B]/45 border-[#10B981]/50 text-emerald-950 dark:text-emerald-100'
                      : 'bg-[#FAF5FF] dark:bg-[#2E1F5E]/50 border-[#C4B5FD] dark:border-[#6D28D9] text-[#1E162B] dark:text-[#F4F1FA]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        scorePercent >= 70
                          ? 'bg-[#10B981] text-white'
                          : 'bg-[#6D28D9] text-white'
                      }`}
                    >
                      <Award className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-display font-extrabold text-sm">
                        Quiz Complete: {correctCount} / {totalQuestions} ({scorePercent}%)
                      </div>
                      <p className="text-[11px] opacity-85">
                        {scorePercent >= 70
                          ? 'Great mastery of this lesson!'
                          : 'Review the explanations and try again to strengthen your score.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleResetQuiz}
                    className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#3D325B] text-xs font-bold text-[#6D28D9] dark:text-[#C4B5FD] inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#FAF9FD] dark:hover:bg-[#221C36] shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Retake Quiz</span>
                  </button>
                </div>
              )}

              {/* Question Progress Header */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#6D28D9] dark:text-[#C4B5FD]">
                  Question {questionIndex + 1} of {totalQuestions} ·{' '}
                  {currentQuestion.type === 'true_false'
                    ? 'True or False'
                    : currentQuestion.type === 'short_answer'
                      ? 'Short Answer'
                      : 'Multiple Choice'}
                </div>

                {totalQuestions > 1 && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {normalizedQuestions.map((q, idx) => {
                      const checked = checkedById[q.id];
                      const correct = checked && isQuestionAnswerCorrect(q, answersById[q.id] || '');
                      const active = idx === questionIndex;

                      let dotStyle =
                        'bg-[#F0EDF8] dark:bg-[#221C36] text-[#6B607C] dark:text-[#A79BBF] border-transparent';
                      if (checked) {
                        dotStyle = correct
                          ? 'bg-[#ECFDF5] dark:bg-[#064E3B]/60 text-[#059669] dark:text-[#6EE7B7] border-[#10B981]/50'
                          : 'bg-rose-50 dark:bg-[#881337]/50 text-rose-600 dark:text-rose-200 border-rose-400/50';
                      }
                      if (active) {
                        dotStyle += ' ring-2 ring-[#6D28D9] dark:ring-[#8B5CF6]';
                      }

                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => {
                            soundFx.playClick();
                            setQuestionIndex(idx);
                          }}
                          className={`w-7 h-7 rounded-lg border text-[11px] font-bold flex items-center justify-center cursor-pointer transition-all ${dotStyle}`}
                          aria-label={`Go to question ${idx + 1}`}
                        >
                          {checked ? (
                            correct ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5" />
                            )
                          ) : (
                            idx + 1
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Active Question Card */}
              {(() => {
                const isChecked = Boolean(checkedById[currentQuestion.id]);
                const savedAnswer = answersById[currentQuestion.id] || '';
                const isCorrect = isChecked && isQuestionAnswerCorrect(currentQuestion, savedAnswer);

                return (
                  <div className="space-y-3">
                    <div className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA] leading-snug">
                      {currentQuestion.question}
                    </div>

                    {currentQuestion.type === 'short_answer' ? (
                      <div className="space-y-2.5">
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={isChecked ? savedAnswer : shortInputsById[currentQuestion.id] || ''}
                            onChange={(e) =>
                              setShortInputsById((prev) => ({
                                ...prev,
                                [currentQuestion.id]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSubmitShortAnswer(currentQuestion);
                              }
                            }}
                            disabled={isChecked}
                            placeholder="Type your answer here..."
                            className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FAF9FD] dark:bg-[#1F1A30] border-2 border-[#E4DFEF] dark:border-[#3D325B] focus:border-[#6D28D9] dark:focus:border-[#8B5CF6] outline-none text-xs sm:text-sm font-medium text-[#1E162B] dark:text-[#F4F1FA] disabled:opacity-80"
                          />
                          {!isChecked && (
                            <button
                              type="button"
                              onClick={() => handleSubmitShortAnswer(currentQuestion)}
                              disabled={!(shortInputsById[currentQuestion.id] || '').trim()}
                              className="px-4 py-2.5 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] disabled:opacity-50 text-white text-xs font-extrabold border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-0.5 transition-all cursor-pointer shrink-0"
                            >
                              Check Answer
                            </button>
                          )}
                        </div>

                        {isChecked && (
                          <div
                            className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                              isCorrect
                                ? 'bg-[#ECFDF5] dark:bg-[#064E3B]/55 border-[#10B981] text-emerald-900 dark:text-emerald-200'
                                : 'bg-[#FFE4E6] dark:bg-[#881337]/50 border-[#E11D48] text-rose-900 dark:text-rose-200'
                            }`}
                          >
                            {isCorrect ? (
                              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                            ) : (
                              <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                            )}
                            <div>
                              <span className="font-bold">
                                {isCorrect ? 'Correct!' : 'Not quite.'}
                              </span>{' '}
                              {!isCorrect && (
                                <span>
                                  Expected answer: <strong>{currentQuestion.correctAnswer}</strong>
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : currentQuestion.type === 'true_false' ? (
                      <div className="grid grid-cols-2 gap-2.5">
                        {(currentQuestion.options && currentQuestion.options.length > 0
                          ? currentQuestion.options
                          : ['True', 'False']
                        ).map((opt) => {
                          const isSelected =
                            normalizeAnswerText(savedAnswer) === normalizeAnswerText(opt);
                          const isOptCorrect =
                            normalizeAnswerText(opt) ===
                            normalizeAnswerText(currentQuestion.correctAnswer);

                          let btnStyle =
                            'bg-white dark:bg-[#1F1A30] border-[#E4DFEF] dark:border-[#3D325B] text-[#1E162B] dark:text-[#F4F1FA] hover:border-[#6D28D9] dark:hover:border-[#8B5CF6]';
                          if (isChecked) {
                            if (isOptCorrect) {
                              btnStyle =
                                'bg-[#ECFDF5] dark:bg-[#064E3B]/55 border-[#10B981] text-emerald-900 dark:text-emerald-200 font-bold';
                            } else if (isSelected) {
                              btnStyle =
                                'bg-[#FFE4E6] dark:bg-[#881337]/50 border-[#E11D48] text-rose-900 dark:text-rose-200';
                            }
                          } else if (isSelected) {
                            btnStyle =
                              'border-[#6D28D9] bg-[#EDE9FE] dark:bg-[#2E1F5E] text-[#5B21B6] dark:text-[#C4B5FD]';
                          }

                          return (
                            <button
                              key={opt}
                              type="button"
                              disabled={isChecked}
                              onClick={() => handleSubmitChoice(currentQuestion, opt)}
                              className={`p-3 rounded-2xl border-2 border-b-4 text-xs sm:text-sm font-bold text-center transition-all cursor-pointer active:border-b-2 active:translate-y-[2px] ${btnStyle}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(currentQuestion.options || []).map((opt, idx) => {
                          const isSelected = savedAnswer === String(idx);
                          const isOptCorrect =
                            typeof currentQuestion.correctIndex === 'number'
                              ? idx === currentQuestion.correctIndex
                              : normalizeAnswerText(opt) ===
                                normalizeAnswerText(currentQuestion.correctAnswer);

                          let btnStyle =
                            'bg-white dark:bg-[#1F1A30] border-[#E4DFEF] dark:border-[#3D325B] text-[#1E162B] dark:text-[#F4F1FA] hover:border-[#6D28D9] dark:hover:border-[#8B5CF6]';

                          if (isChecked) {
                            if (isOptCorrect) {
                              btnStyle =
                                'bg-[#ECFDF5] dark:bg-[#064E3B]/55 border-[#10B981] text-emerald-900 dark:text-emerald-200 font-bold';
                            } else if (isSelected) {
                              btnStyle =
                                'bg-[#FFE4E6] dark:bg-[#881337]/50 border-[#E11D48] text-rose-900 dark:text-rose-200';
                            }
                          } else if (isSelected) {
                            btnStyle =
                              'border-[#6D28D9] bg-[#EDE9FE] dark:bg-[#2E1F5E] text-[#5B21B6] dark:text-[#C4B5FD]';
                          }

                          return (
                            <button
                              key={idx}
                              type="button"
                              disabled={isChecked}
                              onClick={() => handleSubmitChoice(currentQuestion, String(idx))}
                              className={`p-3 rounded-2xl border-2 border-b-4 text-xs font-semibold text-left transition-all cursor-pointer active:border-b-2 active:translate-y-[2px] ${btnStyle}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {isChecked && currentQuestion.explanation && (
                      <div className="p-3 rounded-2xl bg-[#F6F4FB] dark:bg-[#1F1A30] border border-[#E4DFEF] dark:border-[#2E2646] text-xs text-[#6B607C] dark:text-[#A79BBF] leading-relaxed">
                        <strong className="text-[#1E162B] dark:text-[#F4F1FA]">Explanation:</strong>{' '}
                        {currentQuestion.explanation}
                      </div>
                    )}

                    {/* Prev / Next Navigation */}
                    {totalQuestions > 1 && (
                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.playClick();
                            setQuestionIndex((prev) => Math.max(0, prev - 1));
                          }}
                          disabled={questionIndex === 0}
                          className="px-3 py-2 rounded-xl bg-[#F6F4FB] dark:bg-[#1F1A30] border border-[#E4DFEF] dark:border-[#342B4F] text-xs font-bold text-[#6D28D9] dark:text-[#C4B5FD] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                          <span>Previous</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            soundFx.playClick();
                            setQuestionIndex((prev) => Math.min(totalQuestions - 1, prev + 1));
                          }}
                          disabled={questionIndex >= totalQuestions - 1}
                          className="px-3 py-2 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>Next Question</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function LessonMaterialsPanel({
  lessonKey,
  objectives,
  vocabularyItems,
  keyVocabulary,
  structuredNotes,
  notes,
  assessmentQuestions,
  quizQuestions,
  isLockedContent = false,
  variant = 'embedded',
}: LessonMaterialsPanelProps) {
  return (
    <LessonMaterialsInner
      key={lessonKey}
      objectives={objectives}
      vocabularyItems={vocabularyItems}
      keyVocabulary={keyVocabulary}
      structuredNotes={structuredNotes}
      notes={notes}
      assessmentQuestions={assessmentQuestions}
      quizQuestions={quizQuestions}
      isLockedContent={isLockedContent}
      variant={variant}
    />
  );
}

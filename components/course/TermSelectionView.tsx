'use client';

import React, { useMemo } from 'react';
import { ArrowLeft, ChevronRight, CheckCircle2, Sun, Clock } from 'lucide-react';
import { SchoolClass, CourseTerm, TermId } from '@/lib/types';
import { COURSE_TERMS, getTermLessons } from '@/lib/courseData';
import { useAuth } from '@/lib/authContext';
import { soundFx } from '@/lib/soundEffects';

interface TermSelectionViewProps {
  selectedClass: SchoolClass;
  onBackToClasses: () => void;
  onSelectTerm: (term: CourseTerm) => void;
}

const TERM_ACCENTS: Record<number, { bg: string; text: string; border: string; bar: string }> = {
  1: { bg: 'bg-[#EDE9FE] dark:bg-[#2E1F5E]', text: 'text-[#6D28D9] dark:text-[#C4B5FD]', border: 'hover:border-[#C4B5FD] dark:hover:border-[#8B5CF6]', bar: 'bg-[#6D28D9]' },
  2: { bg: 'bg-[#E0F2FE] dark:bg-[#0C4A6E]/55', text: 'text-[#0284C7] dark:text-[#7DD3FC]', border: 'hover:border-[#7DD3FC] dark:hover:border-[#38BDF8]', bar: 'bg-[#0284C7]' },
  3: { bg: 'bg-[#D1FAE5] dark:bg-[#064E3B]/50', text: 'text-[#059669] dark:text-[#6EE7B7]', border: 'hover:border-[#6EE7B7] dark:hover:border-[#10B981]', bar: 'bg-[#10B981]' },
};

export default function TermSelectionView({
  selectedClass,
  onBackToClasses,
  onSelectTerm,
}: TermSelectionViewProps) {
  const { isCourseLessonCompleted } = useAuth();

  const termStatsMap = useMemo(() => {
    const map: Record<TermId, { total: number; completed: number; percent: number }> = {
      'first-term': { total: 0, completed: 0, percent: 0 },
      'second-term': { total: 0, completed: 0, percent: 0 },
      'third-term': { total: 0, completed: 0, percent: 0 },
    };

    COURSE_TERMS.forEach((term) => {
      const lessons = getTermLessons(selectedClass.id, term.id);
      const total = lessons.length;
      const completed = lessons.filter((l) => isCourseLessonCompleted(l.id)).length;
      const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
      map[term.id] = { total, completed, percent };
    });

    return map;
  }, [selectedClass.id, isCourseLessonCompleted]);

  return (
    <div className="space-y-4 text-[#1E162B] dark:text-[#F4F1FA]">
      {/* Back button + Class Header Banner */}
      <div className="space-y-2.5">
        <button
          onClick={() => {
            soundFx.playClick();
            onBackToClasses();
          }}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0284C7] dark:text-[#7DD3FC] hover:text-[#0369A1] dark:hover:text-[#BAE6FD] py-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>All 16 Classes</span>
        </button>

        <div className="bg-[#0284C7] dark:bg-[#0369A1] text-white rounded-3xl p-4 sm:p-5 border-b-4 border-[#0369A1] dark:border-[#0C4A6E] space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-sky-100">
            {selectedClass.stage} · {selectedClass.ageRange}
          </div>
          <h1 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight">
            {selectedClass.name}
          </h1>
          <p className="text-xs sm:text-sm text-sky-50/90 leading-snug">
            {selectedClass.description}
          </p>
        </div>
      </div>

      {/* Term Units */}
      <div className="space-y-2.5">
        <h2 className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA] px-0.5">
          Academic Terms
        </h2>

        <div className="space-y-3">
          {COURSE_TERMS.map((term) => {
            const stats = termStatsMap[term.id];
            const accent = TERM_ACCENTS[term.termNumber] || TERM_ACCENTS[1];

            return (
              <button
                key={term.id}
                onClick={() => {
                  soundFx.playClick();
                  onSelectTerm(term);
                }}
                className={`w-full group bg-white dark:bg-[#171324] rounded-3xl border-2 border-[#E4DFEF] dark:border-[#2E2646] ${accent.border} border-b-4 p-4 text-left active:border-b-2 active:translate-y-[2px] transition-all cursor-pointer space-y-3`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-12 h-12 rounded-2xl ${accent.bg} ${accent.text} font-display font-extrabold text-base flex items-center justify-center shrink-0`}
                    >
                      T{term.termNumber}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display font-bold text-base text-[#1E162B] dark:text-[#F4F1FA]">
                        {term.name}
                      </h3>
                      <p className="text-xs text-[#6B607C] dark:text-[#A79BBF] line-clamp-1">{term.description}</p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-[#6B607C] dark:text-[#A79BBF] group-hover:translate-x-0.5 transition-transform shrink-0" />
                </div>

                <div className="flex items-center justify-between gap-3 text-[11px] text-[#6B607C] dark:text-[#A79BBF] pt-2 border-t border-[#F0EDF8] dark:border-[#26203B]">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#6D28D9] dark:text-[#C4B5FD]" />
                      <span>10 Weeks</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                      <Sun className="w-3.5 h-3.5 text-amber-500" />
                      <span>W7 Break</span>
                    </span>
                  </div>

                  {stats.completed > 0 ? (
                    <span className="inline-flex items-center gap-1 font-bold text-[#059669] dark:text-[#34D399] tabular-nums">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {stats.completed}/{stats.total} ({stats.percent}%)
                      </span>
                    </span>
                  ) : (
                    <span className={`font-bold ${accent.text} tabular-nums`}>
                      {stats.total > 0 ? `${stats.total} Lessons` : '10 Weeks'}
                    </span>
                  )}
                </div>

                {stats.completed > 0 && (
                  <div className="w-full h-2 bg-[#F0EDF8] dark:bg-[#221C36] rounded-full overflow-hidden">
                    <div
                      className={`h-full ${accent.bar} rounded-full transition-all duration-300`}
                      style={{ width: `${stats.percent}%` }}
                    />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

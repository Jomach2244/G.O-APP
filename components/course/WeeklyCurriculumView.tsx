'use client';

import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  Sun,
  Play,
  BookOpen,
} from 'lucide-react';
import { SchoolClass, CourseTerm, CourseLesson } from '@/lib/types';
import { getWeeksForTerm, getLessonsForCourse } from '@/lib/courseData';
import { useAuth } from '@/lib/authContext';
import { soundFx } from '@/lib/soundEffects';

interface WeeklyCurriculumViewProps {
  selectedClass: SchoolClass;
  selectedTerm: CourseTerm;
  onBackToTerms: () => void;
  onSelectWeek: (weekNumber: number) => void;
}

const PATH_OFFSETS = [
  'ml-0 sm:ml-0',
  'ml-2.5 sm:ml-10',
  'ml-5 sm:ml-16',
  'ml-2.5 sm:ml-10',
  'ml-0 sm:ml-0',
  'ml-1 sm:-ml-4',
  'ml-0 sm:ml-0',
  'ml-1 sm:-ml-4',
  'ml-3 sm:ml-10',
  'ml-0 sm:ml-0',
];

export default function WeeklyCurriculumView({
  selectedClass,
  selectedTerm,
  onBackToTerms,
  onSelectWeek,
}: WeeklyCurriculumViewProps) {
  const { isCourseLessonCompleted } = useAuth();
  const weeks = useMemo(() => getWeeksForTerm(selectedTerm.termNumber), [selectedTerm.termNumber]);

  const weekDataMap = useMemo(() => {
    const map: Record<number, { lessons: CourseLesson[]; completedCount: number; isAllCompleted: boolean }> = {};
    weeks.forEach((w) => {
      const lessons = getLessonsForCourse(selectedClass.id, selectedTerm.id, w.weekNumber);
      const completedCount = lessons.filter((l) => isCourseLessonCompleted(l.id)).length;
      const isAllCompleted = lessons.length > 0 && completedCount === lessons.length;
      map[w.weekNumber] = { lessons, completedCount, isAllCompleted };
    });
    return map;
  }, [selectedClass.id, selectedTerm.id, weeks, isCourseLessonCompleted]);

  // Find the first teaching week with lessons that isn't completed yet to highlight as "Current"
  const activeWeekNumber = useMemo(() => {
    const next = weeks.find((w) => {
      if (w.isMidTermBreak) return false;
      const data = weekDataMap[w.weekNumber];
      return data && data.lessons.length > 0 && !data.isAllCompleted;
    });
    return next?.weekNumber ?? 1;
  }, [weeks, weekDataMap]);

  return (
    <div className="space-y-5 text-[#1E162B] dark:text-[#F4F1FA]">
      {/* Top Unit Header */}
      <div className="space-y-2.5">
        <button
          onClick={() => {
            soundFx.playClick();
            onBackToTerms();
          }}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6D28D9] dark:text-[#C4B5FD] hover:text-[#5B21B6] dark:hover:text-[#DDD6FE] py-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{selectedClass.name} Terms</span>
        </button>

        <div className="bg-[#6D28D9] dark:bg-[#5B21B6] text-white rounded-3xl p-4 sm:p-5 border-b-4 border-[#4C1D95] dark:border-[#3B0764] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-purple-200">
              {selectedClass.name} · {selectedTerm.name}
            </div>
            <h1 className="font-display font-extrabold text-lg sm:text-xl mt-0.5">
              10-Week Learning Path
            </h1>
            <p className="text-xs text-purple-100 mt-0.5">
              Tap any week node along the trail to start your video drill.
            </p>
          </div>
          <div className="px-3 py-1.5 bg-white/15 rounded-2xl text-xs font-bold tabular-nums shrink-0">
            10 Weeks
          </div>
        </div>
      </div>

      {/* Duolingo-Inspired Winding Learning Path */}
      <div className="relative py-4 px-1 sm:px-6">
        <div className="space-y-6 relative">
          {weeks.map((week, idx) => {
            const data = weekDataMap[week.weekNumber];
            const lessonCount = data?.lessons.length || 0;
            const completedCount = data?.completedCount || 0;
            const isAllComp = data?.isAllCompleted || false;
            const isCurrent = week.weekNumber === activeWeekNumber;
            const offsetClass = PATH_OFFSETS[idx % PATH_OFFSETS.length];
            const formattedWeek = week.weekNumber < 10 ? `0${week.weekNumber}` : String(week.weekNumber);

            // Week 7: Mid-Term Break Oasis Milestone
            if (week.isMidTermBreak) {
              return (
                <div key={week.weekNumber} className="relative py-2">
                  <button
                    onClick={() => {
                      soundFx.playClick();
                      onSelectWeek(week.weekNumber);
                    }}
                    className="w-full bg-[#FFFBEB] dark:bg-[#78350F]/35 hover:bg-[#FEF3C7]/70 dark:hover:bg-[#78350F]/50 rounded-3xl border-2 border-[#FCD34D] dark:border-[#B45309] border-b-4 p-4 flex items-center justify-between gap-3 text-left active:border-b-2 active:translate-y-[2px] transition-all cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-13 h-13 rounded-2xl bg-[#F59E0B] text-white border-b-4 border-[#D97706] flex items-center justify-center shrink-0">
                        <Sun className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10.5px] font-bold uppercase tracking-wider text-amber-700 dark:text-[#FCD34D]">
                          Week 07 · Rest Stop
                        </div>
                        <h3 className="font-display font-bold text-sm sm:text-base text-[#1E162B] dark:text-[#F4F1FA]">
                          Mid-Term Break & Games
                        </h3>
                        <p className="text-xs text-[#6B607C] dark:text-[#A79BBF] line-clamp-1">
                          No mandatory lessons — optional revision playroom
                        </p>
                      </div>
                    </div>
                    <span className="px-3 py-1.5 bg-[#F59E0B] text-white text-xs font-bold rounded-xl shrink-0">
                      Visit
                    </span>
                  </button>
                </div>
              );
            }

            // Standard Path Week Node
            let nodeBg = 'bg-white dark:bg-[#171324] border-[#D8D0E8] dark:border-[#3D325B] border-b-[#C4B5FD] dark:border-b-[#5B21B6] text-[#6D28D9] dark:text-[#C4B5FD]';
            if (isAllComp) {
              nodeBg = 'bg-[#10B981] border-[#059669] border-b-[#047857] text-white';
            } else if (isCurrent) {
              nodeBg = 'bg-[#6D28D9] border-[#5B21B6] border-b-[#4C1D95] text-white';
            } else if (lessonCount === 0) {
              nodeBg = 'bg-[#F0EDF8] dark:bg-[#1F1A30] border-[#E4DFEF] dark:border-[#2E2646] border-b-[#D8D0E8] dark:border-b-[#3D325B] text-[#6B607C] dark:text-[#A79BBF]';
            }

            return (
              <div
                key={week.weekNumber}
                className="relative flex items-center gap-3.5 sm:gap-5"
              >
                {/* Sinuous Node Column */}
                <div className={`relative shrink-0 transition-transform ${offsetClass}`}>
                  {isCurrent && (
                    <motion.div
                      animate={{ y: [0, -3, 0] }}
                      transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                      className="absolute -top-5.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 bg-[#1E162B] dark:bg-[#F4F1FA] text-white dark:text-[#1E162B] text-[10px] font-extrabold uppercase tracking-wider rounded-lg shadow-sm whitespace-nowrap z-10"
                    >
                      Start
                    </motion.div>
                  )}

                  <button
                    onClick={() => {
                      soundFx.playClick();
                      onSelectWeek(week.weekNumber);
                    }}
                    className={`w-15 h-15 sm:w-16 sm:h-16 rounded-full border-2 border-b-[5px] flex flex-col items-center justify-center active:border-b-2 active:translate-y-[3px] transition-all cursor-pointer shadow-xs ${nodeBg}`}
                    aria-label={`Open Week ${week.weekNumber}: ${week.title}`}
                  >
                    {isAllComp ? (
                      <Check className="w-6 h-6 stroke-[3]" />
                    ) : isCurrent ? (
                      <Play className="w-6 h-6 fill-white ml-0.5" />
                    ) : lessonCount > 0 ? (
                      <span className="font-display font-extrabold text-sm tabular-nums">
                        W{formattedWeek}
                      </span>
                    ) : (
                      <BookOpen className="w-5 h-5 opacity-60" />
                    )}
                  </button>
                </div>

                {/* Week Info Strip (Unboxed clean label — breaks card monotony) */}
                <button
                  onClick={() => {
                    soundFx.playClick();
                    onSelectWeek(week.weekNumber);
                  }}
                  className="flex-1 min-w-0 text-left py-2 px-3 rounded-2xl hover:bg-white dark:hover:bg-[#171324] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2 text-[11px] font-bold">
                    <span className={isAllComp ? 'text-[#059669] dark:text-[#34D399]' : 'text-[#6D28D9] dark:text-[#C4B5FD]'}>
                      Week {formattedWeek}
                    </span>
                    <span className="text-[#D8D0E8] dark:text-[#3D325B]">·</span>
                    <span className="text-[#6B607C] dark:text-[#A79BBF] tabular-nums">
                      {lessonCount > 0
                        ? isAllComp
                          ? 'Mastered'
                          : completedCount > 0
                          ? `${completedCount}/${lessonCount} Done`
                          : `${lessonCount} ${lessonCount === 1 ? 'Drill' : 'Drills'}`
                        : 'Scheduled'}
                    </span>
                  </div>
                  <div className="font-display font-bold text-sm sm:text-base text-[#1E162B] dark:text-[#F4F1FA] truncate">
                    {week.title}
                  </div>
                  <div className="text-xs text-[#6B607C] dark:text-[#A79BBF] line-clamp-1">{week.summary}</div>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

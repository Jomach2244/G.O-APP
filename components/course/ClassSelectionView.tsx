'use client';

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Baby,
  Sparkles,
  Smile,
  BookOpen,
  Compass,
  PenTool,
  BookMarked,
  Brain,
  Award,
  GraduationCap,
  Backpack,
  Mic,
  Medal,
  Glasses,
  Star,
  Trophy,
  ChevronRight,
  Play,
} from 'lucide-react';
import { SchoolClass, LastWatchedLesson } from '@/lib/types';
import { SCHOOL_CLASSES, getClassLessons } from '@/lib/courseData';
import { useAuth } from '@/lib/authContext';
import { soundFx } from '@/lib/soundEffects';
import { CircularProgressRing } from '@/components/app/AppMascot';

interface ClassSelectionViewProps {
  onSelectClass: (schoolClass: SchoolClass) => void;
  onResumeLesson?: (lastWatched: LastWatchedLesson) => void;
}

const CLASS_ICONS: Record<string, React.FC<{ className?: string }>> = {
  Baby: ({ className }) => <Baby className={className} />,
  Sparkles: ({ className }) => <Sparkles className={className} />,
  Smile: ({ className }) => <Smile className={className} />,
  BookOpen: ({ className }) => <BookOpen className={className} />,
  Compass: ({ className }) => <Compass className={className} />,
  PenTool: ({ className }) => <PenTool className={className} />,
  BookMarked: ({ className }) => <BookMarked className={className} />,
  Brain: ({ className }) => <Brain className={className} />,
  Award: ({ className }) => <Award className={className} />,
  GraduationCap: ({ className }) => <GraduationCap className={className} />,
  Backpack: ({ className }) => <Backpack className={className} />,
  Mic: ({ className }) => <Mic className={className} />,
  Medal: ({ className }) => <Medal className={className} />,
  Glasses: ({ className }) => <Glasses className={className} />,
  Star: ({ className }) => <Star className={className} />,
  Trophy: ({ className }) => <Trophy className={className} />,
};

interface StageTheme {
  iconBg: string;
  iconColor: string;
  ringColor: string;
  accentText: string;
  hoverBorder: string;
}

const STAGE_THEMES: Record<string, StageTheme> = {
  'Early Years': {
    iconBg: 'bg-[#EDE9FE] dark:bg-[#2E1F5E]',
    iconColor: 'text-[#6D28D9] dark:text-[#C4B5FD]',
    ringColor: '#6D28D9',
    accentText: 'text-[#6D28D9] dark:text-[#C4B5FD]',
    hoverBorder: 'hover:border-[#C4B5FD] dark:hover:border-[#8B5CF6]',
  },
  Primary: {
    iconBg: 'bg-[#E0F2FE] dark:bg-[#0C4A6E]/55',
    iconColor: 'text-[#0284C7] dark:text-[#7DD3FC]',
    ringColor: '#0284C7',
    accentText: 'text-[#0284C7] dark:text-[#7DD3FC]',
    hoverBorder: 'hover:border-[#7DD3FC] dark:hover:border-[#38BDF8]',
  },
  'Junior Secondary': {
    iconBg: 'bg-[#FEF3C7] dark:bg-[#78350F]/45',
    iconColor: 'text-[#D97706] dark:text-[#FCD34D]',
    ringColor: '#D97706',
    accentText: 'text-[#D97706] dark:text-[#FCD34D]',
    hoverBorder: 'hover:border-[#FCD34D] dark:hover:border-[#F59E0B]',
  },
  'Senior Secondary': {
    iconBg: 'bg-[#D1FAE5] dark:bg-[#064E3B]/50',
    iconColor: 'text-[#059669] dark:text-[#6EE7B7]',
    ringColor: '#059669',
    accentText: 'text-[#059669] dark:text-[#6EE7B7]',
    hoverBorder: 'hover:border-[#6EE7B7] dark:hover:border-[#10B981]',
  },
};

const DEFAULT_THEME: StageTheme = STAGE_THEMES['Early Years'];

export default function ClassSelectionView({
  onSelectClass,
  onResumeLesson,
}: ClassSelectionViewProps) {
  const { isCourseLessonCompleted, progress } = useAuth();
  const [filterStage, setFilterStage] = useState<'All' | 'Early Years' | 'Primary' | 'Secondary'>('All');

  const displayedClasses = useMemo(() => {
    if (filterStage === 'Early Years') {
      return SCHOOL_CLASSES.filter((c) => c.stage === 'Early Years');
    }
    if (filterStage === 'Primary') {
      return SCHOOL_CLASSES.filter((c) => c.stage === 'Primary');
    }
    if (filterStage === 'Secondary') {
      return SCHOOL_CLASSES.filter(
        (c) => c.stage === 'Junior Secondary' || c.stage === 'Senior Secondary'
      );
    }
    return SCHOOL_CLASSES;
  }, [filterStage]);

  const classProgressMap = useMemo(() => {
    const map: Record<string, { total: number; completed: number; percent: number }> = {};
    SCHOOL_CLASSES.forEach((cls) => {
      const lessons = getClassLessons(cls.id);
      const total = lessons.length;
      const completed = lessons.filter((l) => isCourseLessonCompleted(l.id)).length;
      const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
      map[cls.id] = { total, completed, percent };
    });
    return map;
  }, [isCourseLessonCompleted]);

  const lastWatched = progress?.lastWatchedLesson;

  return (
    <div className="space-y-4 text-[#1E162B] dark:text-[#F4F1FA]">
      {/* Segmented Stage Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-lg sm:text-xl text-[#1E162B] dark:text-[#F4F1FA]">
            Choose Your Grade
          </h2>
          <p className="text-xs text-[#6B607C] dark:text-[#A79BBF]">
            16 progressive levels · 3 terms each
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filter classes by stage"
          className="grid grid-cols-4 sm:inline-flex items-center gap-1 p-1 bg-white dark:bg-[#171324] rounded-2xl border border-[#E4DFEF] dark:border-[#2E2646] w-full sm:w-auto"
        >
          {(
            [
              { key: 'All', label: 'All (16)', shortLabel: 'All' },
              { key: 'Early Years', label: 'Early Years', shortLabel: 'Early' },
              { key: 'Primary', label: 'Primary', shortLabel: 'Primary' },
              { key: 'Secondary', label: 'Secondary', shortLabel: 'Secondary' },
            ] as const
          ).map((tab) => {
            const isActive = filterStage === tab.key;
            return (
              <button
                key={tab.key}
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  soundFx.playClick();
                  setFilterStage(tab.key);
                }}
                className={`relative px-1.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap min-h-[36px] text-center ${
                  isActive ? 'text-white' : 'text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA]'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="activeClassStageTab"
                    className="absolute inset-0 bg-[#0284C7] rounded-xl"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  />
                )}
                <span className="relative z-10 sm:hidden">{tab.shortLabel}</span>
                <span className="relative z-10 hidden sm:inline">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tactile Stage Tiles */}
      <AnimatePresence mode="popLayout">
        <motion.div
          key={`grid-${filterStage}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3"
        >
          {displayedClasses.map((schoolClass) => {
            const stats = classProgressMap[schoolClass.id] || { total: 0, completed: 0, percent: 0 };
            const IconComp = CLASS_ICONS[schoolClass.iconName] || BookOpen;
            const theme = STAGE_THEMES[schoolClass.stage] || DEFAULT_THEME;
            const isResumeTarget = lastWatched?.classId === schoolClass.id;

            return (
              <div
                key={schoolClass.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  soundFx.playClick();
                  onSelectClass(schoolClass);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    soundFx.playClick();
                    onSelectClass(schoolClass);
                  }
                }}
                className={`group bg-white dark:bg-[#171324] rounded-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] ${theme.hoverBorder} border-b-4 p-3.5 flex items-center justify-between gap-3 active:border-b-2 active:translate-y-[2px] transition-all cursor-pointer select-none`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-2xl ${theme.iconBg} ${theme.iconColor} flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform`}
                  >
                    <IconComp className="w-5 h-5" />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                      <span className={theme.accentText}>{schoolClass.stage}</span>
                      <span className="text-[#D8D0E8] dark:text-[#3D325B]">·</span>
                      <span className="text-[#6B607C] dark:text-[#A79BBF] tabular-nums">{schoolClass.ageRange}</span>
                    </div>
                    <h3 className="font-display font-bold text-sm sm:text-base text-[#1E162B] dark:text-[#F4F1FA] truncate">
                      {schoolClass.name}
                    </h3>
                    <p className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] truncate">
                      {schoolClass.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isResumeTarget && onResumeLesson && lastWatched ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        soundFx.playClick();
                        onResumeLesson(lastWatched);
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-[#6D28D9] text-white text-[11px] font-bold flex items-center gap-1 border-b-2 border-[#4C1D95] cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-white" />
                      <span>Resume</span>
                    </button>
                  ) : stats.completed > 0 ? (
                    <CircularProgressRing
                      percent={stats.percent}
                      size={40}
                      strokeWidth={4}
                      progressColor={theme.ringColor}
                    >
                      <span className="font-mono text-[10px] font-bold text-[#1E162B] dark:text-[#F4F1FA] tabular-nums">
                        {stats.percent}%
                      </span>
                    </CircularProgressRing>
                  ) : (
                    <ChevronRight className="w-5 h-5 text-[#6B607C] dark:text-[#A79BBF] group-hover:text-[#0284C7] dark:group-hover:text-[#7DD3FC] group-hover:translate-x-0.5 transition-all" />
                  )}
                </div>
              </div>
            );
          })}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

'use client';

import React, { useState, useMemo } from 'react';
import Image from 'next/image';
import { Play, Lock, CheckCircle2, RotateCcw, ChevronRight } from 'lucide-react';
import { ContentItem, LearningLevel } from '@/lib/types';
import { useAuth } from '@/lib/authContext';
import { soundFx } from '@/lib/soundEffects';
import { AppMascot } from './app/AppMascot';

interface LessonsLibraryViewProps {
  lessons: ContentItem[];
  onOpenLesson: (lesson: ContentItem) => void;
  onRequestAccess: (lesson: ContentItem) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
}

export default function LessonsLibraryView({
  lessons,
  onOpenLesson,
  onRequestAccess,
  searchQuery,
  onSearchChange,
}: LessonsLibraryViewProps) {
  const { progress, isAdmin, hasContentAccess } = useAuth();
  const [levelFilter, setLevelFilter] = useState<'All' | LearningLevel>('All');
  const [topicFilter, setTopicFilter] = useState<string>('All');
  const [accessFilter, setAccessFilter] = useState<'All' | 'Free' | 'Premium'>('All');
  const [sortBy, setSortBy] = useState<'recommended' | 'duration' | 'level'>('recommended');

  const topics = useMemo(() => {
    const set = new Set<string>();
    lessons.forEach((l) => set.add(l.topic));
    return ['All', ...Array.from(set)];
  }, [lessons]);

  const filteredLessons = useMemo(() => {
    return lessons
      .filter((l) => {
        const matchesSearch =
          l.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          l.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
          l.topic.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesLevel = levelFilter === 'All' || l.level === levelFilter;
        const matchesTopic = topicFilter === 'All' || l.topic === topicFilter;
        const matchesAccess =
          accessFilter === 'All' ||
          (accessFilter === 'Free' && !l.isPremium) ||
          (accessFilter === 'Premium' && l.isPremium);

        return matchesSearch && matchesLevel && matchesTopic && matchesAccess;
      })
      .sort((a, b) => {
        if (sortBy === 'duration') return (a.durationMinutes || 0) - (b.durationMinutes || 0);
        if (sortBy === 'level') {
          const rank = { Beginner: 1, Intermediate: 2, Advanced: 3 };
          return rank[a.level] - rank[b.level];
        }
        return 0;
      });
  }, [lessons, searchQuery, levelFilter, topicFilter, accessFilter, sortBy]);

  const resetFilters = () => {
    soundFx.playClick();
    setLevelFilter('All');
    setTopicFilter('All');
    setAccessFilter('All');
    onSearchChange('');
  };

  return (
    <div className="px-3.5 sm:px-6 py-4 sm:py-6 space-y-4 text-[#1E162B] dark:text-[#F4F1FA]">
      {/* Compact Header & Sort */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display font-bold text-lg sm:text-xl text-[#1E162B] dark:text-[#F4F1FA]">
            Video & Phonics
          </h2>
          <p className="text-xs text-[#6B607C] dark:text-[#A79BBF] tabular-nums">
            {filteredLessons.length} interactive drills
          </p>
        </div>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'recommended' | 'duration' | 'level')}
          className="px-3 py-1.5 text-xs font-bold bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#2E2646] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] focus:outline-none cursor-pointer"
        >
          <option value="recommended">Curriculum Order</option>
          <option value="duration">Shortest First</option>
          <option value="level">By Level</option>
        </select>
      </div>

      {/* Lightweight Scrollable Filter Strips */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
            <button
              key={lvl}
              onClick={() => {
                soundFx.playClick();
                setLevelFilter(lvl);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                levelFilter === lvl
                  ? 'bg-[#6D28D9] text-white border-b-2 border-[#4C1D95]'
                  : 'bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#2E2646] text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA]'
              }`}
            >
              {lvl}
            </button>
          ))}

          <span className="w-px h-5 bg-[#E4DFEF] dark:bg-[#2E2646] shrink-0 mx-0.5" />

          {(['All', 'Free', 'Premium'] as const).map((acc) => (
            <button
              key={acc}
              onClick={() => {
                soundFx.playClick();
                setAccessFilter(acc);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                accessFilter === acc
                  ? 'bg-[#1E162B] dark:bg-[#6D28D9] text-white'
                  : 'bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#2E2646] text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA]'
              }`}
            >
              {acc === 'Free' ? 'Free' : acc}
            </button>
          ))}

          {(levelFilter !== 'All' || accessFilter !== 'All' || topicFilter !== 'All' || searchQuery) && (
            <button
              onClick={resetFilters}
              className="px-2.5 py-1.5 text-xs font-bold text-[#E11D48] dark:text-[#FDA4AF] inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {topics.map((t) => (
            <button
              key={t}
              onClick={() => {
                soundFx.playClick();
                setTopicFilter(t);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 transition-colors cursor-pointer ${
                topicFilter === t
                  ? 'bg-[#EDE9FE] dark:bg-[#2E1F5E] text-[#5B21B6] dark:text-[#C4B5FD] font-bold'
                  : 'text-[#6B607C] dark:text-[#A79BBF] hover:bg-white dark:hover:bg-[#171324]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Grouped Native Media List (Mobile) + Clean Tiles (sm+) */}
      {filteredLessons.length > 0 ? (
        <>
          {/* Mobile Grouped List */}
          <div className="sm:hidden bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] divide-y divide-[#F0EDF8] dark:divide-[#26203B] overflow-hidden">
            {filteredLessons.map((lesson) => {
              const isDone = progress.completedLessonIds.includes(lesson.id);
              const canAccess = hasContentAccess(lesson.id, lesson.isPremium);
              return (
                <button
                  key={lesson.id}
                  onClick={() => {
                    soundFx.playClick();
                    if (!canAccess) onRequestAccess(lesson);
                    else onOpenLesson(lesson);
                  }}
                  className="w-full p-3 flex items-center gap-3 text-left hover:bg-[#FAF9FD] dark:hover:bg-[#1F1A30] active:bg-[#F0EDF8] dark:active:bg-[#221C36] transition-colors cursor-pointer"
                >
                  <div className="relative w-20 h-15 rounded-2xl overflow-hidden bg-[#EDE9FE] dark:bg-[#2E1F5E] shrink-0">
                    <Image
                      src="/images/category_video_lessons.jpg"
                      alt={lesson.title}
                      fill
                      referrerPolicy="no-referrer"
                      className="object-cover"
                    />
                    <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                      <div className="w-7 h-7 rounded-full bg-white/95 dark:bg-[#171324]/95 text-[#6D28D9] dark:text-[#C4B5FD] flex items-center justify-center shadow-xs">
                        {!canAccess ? (
                          <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] font-medium text-[#6B607C] dark:text-[#A79BBF] truncate">
                      {lesson.level} · {lesson.durationMinutes}m ·{' '}
                      <span
                        className={
                          lesson.isPremium
                            ? 'text-amber-600 dark:text-amber-400 font-bold'
                            : 'text-[#059669] dark:text-[#34D399] font-bold'
                        }
                      >
                        {lesson.isPremium ? (isAdmin ? 'PRO · Unlocked' : 'PRO') : 'Free'}
                      </span>
                    </div>
                    <h3 className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA] truncate mt-0.5">
                      {lesson.title}
                    </h3>
                    <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] truncate">{lesson.topic}</div>
                  </div>

                  {isDone ? (
                    <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-[#6B607C] dark:text-[#A79BBF] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Tablet/Desktop Clean 2-Col Grid */}
          <div className="hidden sm:grid sm:grid-cols-2 gap-3.5">
            {filteredLessons.map((lesson) => {
              const isDone = progress.completedLessonIds.includes(lesson.id);
              const canAccess = hasContentAccess(lesson.id, lesson.isPremium);
              return (
                <button
                  key={lesson.id}
                  onClick={() => {
                    soundFx.playClick();
                    if (!canAccess) onRequestAccess(lesson);
                    else onOpenLesson(lesson);
                  }}
                  className="group bg-white dark:bg-[#171324] rounded-3xl border-2 border-[#E4DFEF] dark:border-[#2E2646] hover:border-[#6D28D9] dark:hover:border-[#8B5CF6] border-b-4 overflow-hidden text-left active:border-b-2 active:translate-y-[2px] transition-all cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <div className="relative aspect-video w-full bg-[#EDE9FE] dark:bg-[#2E1F5E] overflow-hidden">
                      <Image
                        src="/images/category_video_lessons.jpg"
                        alt={lesson.title}
                        fill
                        referrerPolicy="no-referrer"
                        className="object-cover group-hover:scale-103 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                        <div className="w-11 h-11 rounded-full bg-white/95 dark:bg-[#171324]/95 text-[#6D28D9] dark:text-[#C4B5FD] flex items-center justify-center shadow-md group-hover:scale-110 transition-transform">
                          {!canAccess ? (
                            <Lock className="w-4.5 h-4.5 text-amber-600 dark:text-amber-400" />
                          ) : (
                            <Play className="w-5 h-5 fill-current ml-0.5" />
                          )}
                        </div>
                      </div>
                      {isDone && (
                        <div className="absolute top-2.5 left-2.5 px-2 py-0.5 bg-[#10B981] text-white rounded-lg text-[10px] font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Done</span>
                        </div>
                      )}
                    </div>

                    <div className="p-4 space-y-1">
                      <div className="text-[11px] font-semibold text-[#6B607C] dark:text-[#A79BBF] truncate">
                        {lesson.level} · {lesson.durationMinutes}m · {lesson.topic}
                      </div>
                      <h3 className="font-display font-bold text-base text-[#1E162B] dark:text-[#F4F1FA] group-hover:text-[#6D28D9] dark:group-hover:text-[#C4B5FD] line-clamp-1">
                        {lesson.title}
                      </h3>
                      <p className="text-xs text-[#6B607C] dark:text-[#A79BBF] line-clamp-2 leading-relaxed">
                        {lesson.description}
                      </p>
                    </div>
                  </div>

                  <div className="px-4 pb-4 flex items-center justify-between text-xs font-bold">
                    <span className={lesson.isPremium ? 'text-amber-600 dark:text-amber-400' : 'text-[#059669] dark:text-[#34D399]'}>
                      {lesson.isPremium ? (isAdmin ? 'Premium (Unlocked)' : 'Premium') : 'Free Preview'}
                    </span>
                    <span className="text-[#6D28D9] dark:text-[#C4B5FD] inline-flex items-center gap-1">
                      <span>{!canAccess ? 'Request Access' : 'Watch'}</span>
                      <ChevronRight className="w-4 h-4" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <div className="p-8 bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] text-center space-y-3">
          <AppMascot mood="thinking" size="md" className="mx-auto" />
          <h3 className="font-display font-bold text-base text-[#1E162B] dark:text-[#F4F1FA]">No matching lessons</h3>
          <p className="text-xs text-[#6B607C] dark:text-[#A79BBF] max-w-xs mx-auto">
            Try clearing a filter to see all phonics and speech drills.
          </p>
          <button
            onClick={resetFilters}
            className="px-5 py-2.5 bg-[#6D28D9] text-white text-xs font-bold rounded-2xl border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-[3px] cursor-pointer"
          >
            Show All Lessons
          </button>
        </div>
      )}
    </div>
  );
}

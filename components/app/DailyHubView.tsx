'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { motion } from 'motion/react';
import {
  Play,
  GraduationCap,
  PlayCircle,
  HeartHandshake,
  Gamepad2,
  Check,
  Volume2,
  ArrowRight,
  Lock,
  Flame,
  Zap,
} from 'lucide-react';
import { ContentItem, LastWatchedLesson } from '@/lib/types';
import { useAuth } from '@/lib/authContext';
import { soundFx } from '@/lib/soundEffects';
import { AppMascot, CircularProgressRing } from './AppMascot';
import { computeLearningStats } from '@/lib/gamification';

interface DailyHubViewProps {
  onNavigateTab: (tab: 'curriculum' | 'lessons' | 'manners' | 'games' | 'mylearning') => void;
  onOpenLesson: (lesson: ContentItem) => void;
  onOpenManners: (item: ContentItem) => void;
  onRequestAccess: (item: ContentItem) => void;
  onResumeCourseLesson?: (lastWatched: LastWatchedLesson) => void;
  lessons: ContentItem[];
  manners: ContentItem[];
}

export default function DailyHubView({
  onNavigateTab,
  onOpenLesson,
  onRequestAccess,
  onResumeCourseLesson,
  lessons,
  manners,
}: DailyHubViewProps) {
  const { currentUser, progress, hasContentAccess } = useAuth();
  const [missionsCompleted, setMissionsCompleted] = useState<{ [key: string]: boolean }>({
    m1: true,
    m2: false,
    m3: false,
  });
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  const stats = computeLearningStats(progress);
  const lastWatched = progress?.lastWatchedLesson;
  const activeLesson = lastWatched || lessons[0] || null;
  const studentFirstName = currentUser?.displayName ? currentUser.displayName.split(' ')[0] : 'Learner';

  const completedCount = Object.values(missionsCompleted).filter(Boolean).length;
  const dailyGoalPercent = Math.round((completedCount / 3) * 100);

  const toggleMission = (id: string, navigateTo?: 'lessons' | 'manners' | 'games') => {
    const willComplete = !missionsCompleted[id];
    if (willComplete) {
      soundFx.playSuccess();
    } else {
      soundFx.playClick();
    }
    setMissionsCompleted((prev) => ({ ...prev, [id]: !prev[id] }));
    if (willComplete && navigateTo) {
      setTimeout(() => onNavigateTab(navigateTo), 220);
    }
  };

  const handleSpeakWord = () => {
    setIsPlayingAudio(true);
    soundFx.speak('Courtesy. Polite and respectful behavior toward parents, teachers, and friends.');
    setTimeout(() => setIsPlayingAudio(false), 2400);
  };

  const mascotMood =
    isPlayingAudio ? 'listening' : completedCount === 3 ? 'cheering' : 'happy';

  const mascotPrompt =
    completedCount === 3
      ? `Amazing work, ${studentFirstName}! All daily quests done!`
      : `Ready for a quick 5-minute drill, ${studentFirstName}?`;

  return (
    <div className="px-3.5 sm:px-6 py-4 sm:py-6 space-y-4 sm:space-y-6 text-[#1E162B] dark:text-[#F4F1FA]">
      {/* 1. Mascot Greeting + Daily Goal Ring */}
      <section className="flex items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="shrink-0 scale-90 sm:scale-100 origin-left">
            <AppMascot mood={mascotMood} size="md" />
          </div>
          <div className="relative bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#2E2646] rounded-2xl rounded-tl-sm px-3 sm:px-3.5 py-2 sm:py-2.5 shadow-2xs min-w-0">
            <div className="text-[10.5px] sm:text-[11px] font-bold text-[#6D28D9] dark:text-[#C4B5FD] uppercase tracking-wider">
              Pip · Daily Coach
            </div>
            <p className="font-display font-bold text-[13px] sm:text-base text-[#1E162B] dark:text-[#F4F1FA] leading-snug">
              {mascotPrompt}
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            soundFx.playClick();
            onNavigateTab('mylearning');
          }}
          className="shrink-0 cursor-pointer active:scale-95 transition-transform"
          title="Daily Quest Progress"
        >
          <CircularProgressRing
            percent={dailyGoalPercent}
            size={54}
            strokeWidth={5.5}
            progressColor={completedCount === 3 ? '#10B981' : '#6D28D9'}
          >
            <span className="font-mono font-bold text-xs text-[#1E162B] dark:text-[#F4F1FA] tabular-nums">
              {completedCount}/3
            </span>
          </CircularProgressRing>
        </button>
      </section>

      {/* 2. Continue Learning Tactile Unit Strip */}
      {activeLesson && (
        <section className="bg-[#6D28D9] text-white rounded-3xl p-3.5 sm:p-5 border-b-4 border-[#4C1D95] flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-purple-200">
              <span>Up Next</span>
              <span>·</span>
              <span className="tabular-nums">
                {'progressPercent' in activeLesson
                  ? `${Math.round(activeLesson.progressPercent)}% Done`
                  : 'Ready'}
              </span>
            </div>
            <h2 className="font-display font-bold text-[15px] sm:text-lg leading-tight truncate">
              {'lessonTitle' in activeLesson ? activeLesson.lessonTitle : activeLesson.title}
            </h2>
            {'progressPercent' in activeLesson && (
              <div className="w-full max-w-[240px] h-2 bg-white/20 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-300 rounded-full transition-all duration-300"
                  style={{ width: `${Math.max(8, Math.round(activeLesson.progressPercent))}%` }}
                />
              </div>
            )}
          </div>

          <button
            onClick={() => {
              soundFx.playClick();
              if ('lessonTitle' in activeLesson && onResumeCourseLesson) {
                onResumeCourseLesson(activeLesson);
              } else if ('category' in activeLesson) {
                onOpenLesson(activeLesson);
              }
            }}
            className="px-3.5 sm:px-4 py-2.5 min-h-[44px] bg-white dark:bg-[#171324] hover:bg-purple-50 dark:hover:bg-[#221C36] text-[#5B21B6] dark:text-[#C4B5FD] font-display font-extrabold text-xs sm:text-sm rounded-2xl border-b-4 border-[#DDD6FE] dark:border-[#3D325B] active:border-b-0 active:translate-y-[3px] transition-all flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Resume</span>
          </button>
        </section>
      )}

      {/* 3. Quick Launch Modules (2x2 Tactile App Buttons) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h3 className="font-display font-bold text-sm sm:text-base text-[#1E162B] dark:text-[#F4F1FA]">
            Practice Modes
          </h3>
          <span className="text-[11px] font-semibold text-[#6B607C] dark:text-[#A79BBF] flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-orange-500 fill-orange-500" />
            <span className="tabular-nums">{stats.streakDays}-day streak</span>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          <button
            onClick={() => {
              soundFx.playClick();
              onNavigateTab('curriculum');
            }}
            className="group bg-white dark:bg-[#171324] hover:bg-[#F0F9FF] dark:hover:bg-[#1C2336] rounded-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] hover:border-[#7DD3FC] dark:hover:border-[#0284C7] border-b-4 p-3.5 text-left active:border-b-2 active:translate-y-[2px] transition-all cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-[#E0F2FE] dark:bg-[#0C4A6E]/55 text-[#0284C7] dark:text-[#7DD3FC] flex items-center justify-center mb-2.5">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA]">
              Classes
            </div>
            <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] mt-0.5">
              16 School Grades
            </div>
          </button>

          <button
            onClick={() => {
              soundFx.playClick();
              onNavigateTab('lessons');
            }}
            className="group bg-white dark:bg-[#171324] hover:bg-[#FAF5FF] dark:hover:bg-[#221A38] rounded-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] hover:border-[#C4B5FD] dark:hover:border-[#7C3AED] border-b-4 p-3.5 text-left active:border-b-2 active:translate-y-[2px] transition-all cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-[#EDE9FE] dark:bg-[#2E1F5E] text-[#6D28D9] dark:text-[#C4B5FD] flex items-center justify-center mb-2.5">
              <PlayCircle className="w-5 h-5" />
            </div>
            <div className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA]">
              Videos
            </div>
            <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] mt-0.5 tabular-nums">
              {lessons.length} Phonics Drills
            </div>
          </button>

          <button
            onClick={() => {
              soundFx.playClick();
              onNavigateTab('manners');
            }}
            className="group bg-white dark:bg-[#171324] hover:bg-[#FFF1F2] dark:hover:bg-[#2A1824] rounded-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] hover:border-[#FDA4AF] dark:hover:border-[#BE123C] border-b-4 p-3.5 text-left active:border-b-2 active:translate-y-[2px] transition-all cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-[#FFE4E6] dark:bg-[#881337]/50 text-[#E11D48] dark:text-[#FDA4AF] flex items-center justify-center mb-2.5">
              <HeartHandshake className="w-5 h-5" />
            </div>
            <div className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA]">
              Manners
            </div>
            <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] mt-0.5 tabular-nums">
              {manners.length} Life Guides
            </div>
          </button>

          <button
            onClick={() => {
              soundFx.playClick();
              onNavigateTab('games');
            }}
            className="group bg-white dark:bg-[#171324] hover:bg-[#ECFDF5] dark:hover:bg-[#122923] rounded-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] hover:border-[#6EE7B7] dark:hover:border-[#059669] border-b-4 p-3.5 text-left active:border-b-2 active:translate-y-[2px] transition-all cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-[#D1FAE5] dark:bg-[#064E3B]/55 text-[#059669] dark:text-[#6EE7B7] flex items-center justify-center mb-2.5">
              <Gamepad2 className="w-5 h-5" />
            </div>
            <div className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA]">
              Games
            </div>
            <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] mt-0.5">
              3 Fun Challenges
            </div>
          </button>
        </div>
      </section>

      {/* 4. Today's Quests */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h3 className="font-display font-bold text-sm sm:text-base text-[#1E162B] dark:text-[#F4F1FA]">
            Daily Quests
          </h3>
          <span className="text-xs font-bold text-[#6D28D9] dark:text-[#C4B5FD] tabular-nums">
            {completedCount} of 3 complete
          </span>
        </div>

        <div className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] divide-y divide-[#F0EDF8] dark:divide-[#26203B] overflow-hidden">
          {[
            {
              id: 'm1',
              title: 'Watch 1 Phonics Video Lesson',
              sub: 'Vowel sounds & articulation',
              xp: 25,
              target: undefined,
            },
            {
              id: 'm2',
              title: 'Explore 1 Good Manners Guide',
              sub: 'Respectful greetings & etiquette',
              xp: 20,
              target: 'manners' as const,
            },
            {
              id: 'm3',
              title: 'Score 80%+ in Games Lab',
              sub: 'Word Match or Spelling Bee',
              xp: 35,
              target: 'games' as const,
            },
          ].map((quest) => {
            const done = !!missionsCompleted[quest.id];
            return (
              <button
                key={quest.id}
                onClick={() => toggleMission(quest.id, quest.target)}
                className={`w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer min-h-[56px] ${
                  done
                    ? 'bg-[#ECFDF5]/45 dark:bg-[#064E3B]/25'
                    : 'hover:bg-[#FAF9FD] dark:hover:bg-[#1F1A30]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <motion.div
                    animate={done ? { scale: [1, 1.2, 1] } : { scale: 1 }}
                    transition={{ duration: 0.2 }}
                    className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 border-2 transition-colors ${
                      done
                        ? 'bg-[#10B981] border-[#059669] text-white'
                        : 'bg-[#F6F4FB] dark:bg-[#221C36] border-[#D8D0E8] dark:border-[#3D325B] text-transparent'
                    }`}
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                  </motion.div>
                  <div className="min-w-0">
                    <div
                      className={`text-xs sm:text-sm font-bold truncate ${
                        done
                          ? 'text-[#6B607C] dark:text-[#A79BBF] line-through'
                          : 'text-[#1E162B] dark:text-[#F4F1FA]'
                      }`}
                    >
                      {quest.title}
                    </div>
                    <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] truncate">
                      {quest.sub}
                    </div>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1 text-xs font-bold tabular-nums shrink-0 ${
                    done
                      ? 'text-[#059669] dark:text-[#6EE7B7]'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5 fill-current" />
                  <span>+{quest.xp}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 5. Interactive Word of the Day Deck */}
      <section className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#6D28D9] dark:text-[#C4B5FD]">
            Word Spotlight · British RP
          </span>
          <span className="font-mono text-xs text-[#6B607C] dark:text-[#A79BBF]">
            cour · te · sy
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <h4 className="font-display font-extrabold text-xl sm:text-2xl text-[#1E162B] dark:text-[#F4F1FA]">
                Courtesy
              </h4>
              <span className="font-mono text-xs font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">
                /ˈkɜː.tə.si/
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#6B607C] dark:text-[#A79BBF] leading-relaxed">
              Polite, respectful behavior toward parents, teachers, and friends.
            </p>
          </div>

          <button
            onClick={handleSpeakWord}
            disabled={isPlayingAudio}
            className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] bg-[#1E162B] dark:bg-[#2E1F5E] hover:bg-[#312447] dark:hover:bg-[#3A2775] text-white text-xs font-bold rounded-2xl border-b-4 border-black/50 dark:border-[#1B1040] active:border-b-0 active:translate-y-[3px] transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-70"
          >
            {isPlayingAudio ? (
              <span className="flex items-center gap-1 h-4">
                <span className="w-1 h-2 bg-amber-300 rounded-full animate-bounce" />
                <span className="w-1 h-4 bg-amber-300 rounded-full animate-bounce [animation-delay:120ms]" />
                <span className="w-1 h-2.5 bg-amber-300 rounded-full animate-bounce [animation-delay:240ms]" />
              </span>
            ) : (
              <Volume2 className="w-4 h-4 text-amber-300" />
            )}
            <span>{isPlayingAudio ? 'Speaking...' : 'Listen'}</span>
          </button>
        </div>
      </section>

      {/* 6. Recommended Next Up */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h3 className="font-display font-bold text-sm sm:text-base text-[#1E162B] dark:text-[#F4F1FA]">
            Recommended For You
          </h3>
          <button
            onClick={() => {
              soundFx.playClick();
              onNavigateTab('lessons');
            }}
            className="text-xs font-bold text-[#6D28D9] dark:text-[#C4B5FD] hover:underline flex items-center gap-1 cursor-pointer min-h-[32px]"
          >
            <span>See all</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="-mx-3.5 px-3.5 sm:mx-0 sm:px-0 flex sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-3 overflow-x-auto sm:overflow-visible snap-x snap-mandatory scroll-pl-3.5 no-scrollbar pb-1">
          {lessons.slice(0, 4).map((lesson) => {
            const canAccess = hasContentAccess(lesson.id, lesson.isPremium);
            return (
              <button
                key={lesson.id}
                onClick={() => {
                  soundFx.playClick();
                  if (!canAccess) {
                    onRequestAccess(lesson);
                  } else {
                    onOpenLesson(lesson);
                  }
                }}
                className="group w-[205px] sm:w-auto shrink-0 snap-start bg-white dark:bg-[#171324] rounded-2xl border border-[#E4DFEF] dark:border-[#2E2646] hover:border-[#6D28D9] dark:hover:border-[#8B5CF6] border-b-3 overflow-hidden text-left active:translate-y-[1px] transition-all cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="relative aspect-video w-full bg-[#EDE9FE] dark:bg-[#221C36] overflow-hidden">
                    <Image
                      src={lesson.thumbnail || '/images/category_video_lessons.jpg'}
                      alt={lesson.title}
                      fill
                      referrerPolicy="no-referrer"
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 bg-black/70 text-white rounded-md font-mono text-[10px] font-semibold">
                      {lesson.durationMinutes || 8}m
                    </div>
                    {!canAccess && (
                      <div className="absolute top-1.5 right-1.5 p-1 bg-amber-500 text-white rounded-lg">
                        <Lock className="w-3 h-3" />
                      </div>
                    )}
                  </div>

                  <div className="p-3 space-y-1">
                    <div className="text-[10.5px] font-semibold text-[#6B607C] dark:text-[#A79BBF] truncate">
                      {lesson.topic} · {lesson.level}
                    </div>
                    <h4 className="font-display font-bold text-xs sm:text-sm text-[#1E162B] dark:text-[#F4F1FA] group-hover:text-[#6D28D9] dark:group-hover:text-[#C4B5FD] line-clamp-1">
                      {lesson.title}
                    </h4>
                  </div>
                </div>

                <div className="px-3 pb-3 flex items-center justify-between text-xs font-bold text-[#6D28D9] dark:text-[#C4B5FD]">
                  <span>{!canAccess ? 'Unlock' : 'Play'}</span>
                  <Play className="w-3.5 h-3.5 fill-current" />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

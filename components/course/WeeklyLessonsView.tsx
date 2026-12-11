'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Image from 'next/image';
import {
  ArrowLeft,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Sun,
  Gamepad2,
  Volume2,
  VolumeX,
  Check,
  Lock,
} from 'lucide-react';
import { SchoolClass, CourseTerm, CourseLesson, ContentItem } from '@/lib/types';
import { getLessonsForCourse } from '@/lib/courseData';
import { useAuth } from '@/lib/authContext';
import { soundFx } from '@/lib/soundEffects';
import { AppMascot } from '@/components/app/AppMascot';
import { parseVideoSource } from '@/lib/videoUtils';
import LessonVideoPlayer from '@/components/LessonVideoPlayer';

interface WeeklyLessonsViewProps {
  selectedClass: SchoolClass;
  selectedTerm: CourseTerm;
  weekNumber: number;
  lessonsVersion?: number;
  onBackToCurriculum: () => void;
  onRequestAccess: (lesson: ContentItem) => void;
  onOpenGamesTab?: () => void;
  initialLessonId?: string | null;
}

export default function WeeklyLessonsView({
  selectedClass,
  selectedTerm,
  weekNumber,
  lessonsVersion = 0,
  onBackToCurriculum,
  onRequestAccess,
  onOpenGamesTab,
  initialLessonId,
}: WeeklyLessonsViewProps) {
  const {
    currentUser,
    isAdmin,
    hasContentAccess,
    verifyContentAccess,
    grantedContentAccess,
    isCourseLessonCompleted,
    getCourseLessonProgress,
    markCourseLessonProgress,
    markCourseLessonCompleted,
    addToast,
  } = useAuth();

  const isMidTermBreak = weekNumber === 7;
  const lessons = useMemo(
    () => getLessonsForCourse(selectedClass.id, selectedTerm.id, weekNumber),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedClass.id, selectedTerm.id, weekNumber, lessonsVersion]
  );

  const [activeLessonId, setActiveLessonId] = useState<string | null>(() => {
    if (initialLessonId && lessons.some((l) => l.id === initialLessonId)) {
      return initialLessonId;
    }
    return lessons.length > 0 ? lessons[0].id : null;
  });

  const activeLesson = useMemo(() => {
    if (activeLessonId) {
      const found = lessons.find((l) => l.id === activeLessonId);
      if (found) return found;
    }
    return lessons.length > 0 ? lessons[0] : null;
  }, [lessons, activeLessonId]);

  const [serverCourseResult, setServerCourseResult] = useState<{
    key: string;
    hasAccess: boolean;
  } | null>(null);

  const courseAccessKey = activeLesson
    ? `${activeLesson.id}|${currentUser?.id || 'anon'}|${grantedContentAccess
        .filter((g) => g.contentId === activeLesson.id)
        .map((g) => g.status)
        .join(',')}`
    : '';

  useEffect(() => {
    let mounted = true;
    if (!activeLesson?.isPremium || !activeLesson?.id) {
      return;
    }
    const reqKey = courseAccessKey;
    verifyContentAccess(activeLesson.id, activeLesson.isPremium)
      .then((res) => {
        if (mounted) {
          setServerCourseResult({ key: reqKey, hasAccess: res.hasAccess });
        }
      })
      .catch(() => {
        if (mounted) {
          setServerCourseResult({ key: reqKey, hasAccess: false });
        }
      });
    return () => {
      mounted = false;
    };
  }, [activeLesson?.id, activeLesson?.isPremium, courseAccessKey, verifyContentAccess]);

  const serverCourseAllowed = !activeLesson?.isPremium
    ? true
    : serverCourseResult?.key === courseAccessKey
      ? serverCourseResult.hasAccess
      : null;

  const videoSource = useMemo(
    () => parseVideoSource(activeLesson?.videoUrl),
    [activeLesson?.videoUrl]
  );
  const hasRealVideo = videoSource.type === 'youtube' || videoSource.type === 'direct';
  const clientLessonAccess = activeLesson ? hasContentAccess(activeLesson.id, activeLesson.isPremium) : false;
  const isLessonLocked = Boolean(
    activeLesson?.isPremium && (!clientLessonAccess || serverCourseAllowed !== true) && !isAdmin
  );

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [activeTab, setActiveTab] = useState<'objectives' | 'vocabulary' | 'notes' | 'quiz'>('objectives');
  const [quizSelection, setQuizSelection] = useState<number | null>(null);
  const [quizAnswered, setQuizAnswered] = useState(false);
  const lastProgressBucketRef = useRef<number>(-1);

  const [prevInitialLessonId, setPrevInitialLessonId] = useState(initialLessonId);
  if (initialLessonId !== prevInitialLessonId) {
    setPrevInitialLessonId(initialLessonId);
    if (initialLessonId) {
      const found = lessons.find((l) => l.id === initialLessonId);
      if (found) {
        setActiveLessonId(found.id);
        setCurrentTime(0);
        setIsPlaying(false);
      }
    }
  }

  const durationSec = activeLesson ? activeLesson.durationMinutes * 60 : 300;

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    if (isPlaying && activeLesson && !hasRealVideo) {
      interval = setInterval(() => {
        setCurrentTime((prev) => {
          const next = prev + 1;
          const percent = Math.min(100, Math.round((next / durationSec) * 100));

          if (next % 15 === 0) {
            markCourseLessonProgress(activeLesson, percent, percent >= 95);
          }

          if (next >= durationSec) {
            setIsPlaying(false);
            markCourseLessonProgress(activeLesson, 100, true);
            soundFx.playCelebration();
            addToast('success', 'Lesson Completed!', `You mastered ${activeLesson.title}!`);
            return durationSec;
          }
          return next;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isPlaying, activeLesson, hasRealVideo, durationSec, markCourseLessonProgress, addToast]);

  const activeIndex = activeLesson ? lessons.findIndex((l) => l.id === activeLesson.id) : -1;
  const prevLesson = activeIndex > 0 ? lessons[activeIndex - 1] : null;
  const nextLesson = activeIndex >= 0 && activeIndex < lessons.length - 1 ? lessons[activeIndex + 1] : null;

  const handleSelectLesson = (lesson: CourseLesson) => {
    soundFx.playClick();
    setActiveLessonId(lesson.id);
    setCurrentTime(0);
    setIsPlaying(false);
    setQuizSelection(null);
    setQuizAnswered(false);
    lastProgressBucketRef.current = -1;
    const existingProgress = getCourseLessonProgress(lesson.id);
    markCourseLessonProgress(lesson, existingProgress, isCourseLessonCompleted(lesson.id));
  };

  const handleTogglePlay = () => {
    if (!activeLesson) return;
    if (activeLesson.isPremium && !currentUser && !isAdmin) {
      addToast('warning', 'Student Account Required', 'Sign in to access this lesson.');
      return;
    }
    soundFx.playClick();
    setIsPlaying(!isPlaying);
  };

  const handleManualComplete = () => {
    if (!activeLesson) return;
    soundFx.playCelebration();
    markCourseLessonCompleted(activeLesson);
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="space-y-4 sm:space-y-6 text-[#1E162B] dark:text-[#F4F1FA]">
      {/* Compact Navigation Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={() => {
            soundFx.playClick();
            onBackToCurriculum();
          }}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6D28D9] dark:text-[#C4B5FD] hover:text-[#5B21B6] dark:hover:text-[#DDD6FE] py-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Path</span>
        </button>

        <div className="text-xs font-semibold text-[#6B607C] dark:text-[#A79BBF] truncate">
          {selectedClass.name} · {isMidTermBreak ? 'Week 7 Break' : `Week ${weekNumber}`}
        </div>
      </div>

      {/* SCENARIO 1: WEEK 7 MID-TERM BREAK */}
      {isMidTermBreak ? (
        <div className="bg-[#FFFBEB] dark:bg-[#78350F]/35 rounded-3xl border-2 border-[#FCD34D] dark:border-[#B45309] border-b-4 p-6 sm:p-10 text-center space-y-5">
          <div className="flex justify-center items-center gap-3">
            <AppMascot mood="cheering" size="md" />
            <div className="w-12 h-12 rounded-2xl bg-[#F59E0B] text-white flex items-center justify-center border-b-4 border-[#D97706]">
              <Sun className="w-6 h-6 animate-spin-slow" />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-[#FCD34D]">
              Week 7 · Mid-Term Recess
            </div>
            <h2 className="font-display font-extrabold text-xl sm:text-2xl text-[#1E162B] dark:text-[#F4F1FA]">
              Enjoy Your Mid-Term Break!
            </h2>
            <p className="text-xs sm:text-sm text-[#6B607C] dark:text-[#A79BBF] max-w-md mx-auto leading-relaxed">
              No mandatory lessons this week. Rest up or practice your vocabulary and spelling in the Games Lab!
            </p>
          </div>

          {onOpenGamesTab && (
            <button
              onClick={() => {
                soundFx.playClick();
                onOpenGamesTab();
              }}
              className="px-5 py-3 bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs sm:text-sm font-bold rounded-2xl border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-[3px] transition-all inline-flex items-center gap-2 cursor-pointer"
            >
              <Gamepad2 className="w-4 h-4" />
              <span>Play Educational Games</span>
            </button>
          )}
        </div>
      ) : lessons.length === 0 ? (
        /* SCENARIO 2: EMPTY WEEK */
        <div className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] p-6 sm:p-10 text-center space-y-4">
          <AppMascot mood="thinking" size="md" className="mx-auto" />
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-[#6D28D9] dark:text-[#C4B5FD] uppercase tracking-wider">
              Coming Soon
            </div>
            <h2 className="font-display font-extrabold text-lg sm:text-xl text-[#1E162B] dark:text-[#F4F1FA]">
              Week {weekNumber} Lessons In Preparation
            </h2>
            <p className="text-xs sm:text-sm text-[#6B607C] dark:text-[#A79BBF] max-w-sm mx-auto leading-relaxed">
              Our teachers are preparing the drills for {selectedClass.name}, {selectedTerm.name}, Week {weekNumber}.
            </p>
          </div>
          <button
            onClick={() => {
              soundFx.playClick();
              onBackToCurriculum();
            }}
            className="px-5 py-2.5 bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-bold rounded-2xl border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-[3px] transition-all inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Learning Path</span>
          </button>
        </div>
      ) : (
        /* SCENARIO 3: ACTIVE LESSON THEATRE */
        <div className="space-y-5">
          {activeLesson && (
            <div className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] overflow-hidden">
              {/* Video Player Stage */}
              {activeLesson.isPremium && serverCourseAllowed === null && !isAdmin ? (
                <div className="relative aspect-video w-full bg-[#1E162B] overflow-hidden flex items-center justify-center p-6 text-center text-white">
                  <div className="space-y-2.5">
                    <div className="w-10 h-10 rounded-full border-3 border-purple-300 border-t-transparent animate-spin mx-auto" />
                    <p className="text-xs font-semibold text-purple-200">
                      Verifying lesson access permission...
                    </p>
                  </div>
                </div>
              ) : isLessonLocked ? (
                <div className="relative aspect-video w-full bg-[#1E162B] overflow-hidden flex items-center justify-center p-6 text-center text-white">
                  <Image
                    src={activeLesson.thumbnail || '/images/category_video_lessons.jpg'}
                    alt={activeLesson.title}
                    fill
                    referrerPolicy="no-referrer"
                    className="object-cover opacity-25"
                  />
                  <div className="relative z-10 max-w-sm space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center mx-auto">
                      <Lock className="w-6 h-6 text-[#F59E0B]" />
                    </div>
                    <h4 className="font-display font-extrabold text-base sm:text-lg">
                      {currentUser ? 'Premium Curriculum Lesson' : 'Student Account Required'}
                    </h4>
                    <p className="text-xs text-white/80 leading-relaxed">
                      {currentUser
                        ? 'Your account does not currently have active permission for this premium lesson. Request Pay Later access below.'
                        : 'Sign in with your student account and request access to unlock this premium video lesson.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        onRequestAccess({
                          id: activeLesson.id,
                          title: activeLesson.title,
                          slug: activeLesson.slug,
                          description: activeLesson.description,
                          category: 'video_lesson',
                          thumbnail: activeLesson.thumbnail,
                          isPremium: activeLesson.isPremium,
                          level: 'Beginner',
                          durationMinutes: activeLesson.durationMinutes,
                          published: activeLesson.isPublished ?? true,
                          topic: activeLesson.topic,
                          createdAt: activeLesson.createdAt,
                          updatedAt: activeLesson.createdAt,
                          viewCount: 0,
                        });
                      }}
                      className="px-4 py-2.5 bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-extrabold rounded-xl border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-0.5 transition-all inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Request Access (Pay Later)</span>
                    </button>
                  </div>
                </div>
              ) : (
                <LessonVideoPlayer
                  videoUrl={activeLesson.videoUrl}
                  title={activeLesson.title}
                  thumbnail={activeLesson.thumbnail || '/images/category_video_lessons.jpg'}
                  isMuted={isMuted}
                  onProgressUpdate={(pct) => {
                    const bucket = Math.floor(pct / 15);
                    if (bucket > lastProgressBucketRef.current && pct < 100) {
                      lastProgressBucketRef.current = bucket;
                      markCourseLessonProgress(activeLesson, pct, pct >= 95);
                    }
                  }}
                  onEnded={() => {
                    markCourseLessonProgress(activeLesson, 100, true);
                    soundFx.playCelebration();
                    addToast('success', 'Lesson Completed!', `You mastered ${activeLesson.title}!`);
                  }}
                  fallbackOverlay={
                    <div className="relative aspect-video w-full bg-[#1E162B] overflow-hidden flex items-center justify-center">
                      <Image
                        src={activeLesson.thumbnail || '/images/category_video_lessons.jpg'}
                        alt={activeLesson.title}
                        fill
                        referrerPolicy="no-referrer"
                        className={`object-cover transition-opacity duration-300 ${
                          isPlaying ? 'opacity-25 blur-xs' : 'opacity-80'
                        }`}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/20" />

                      {isPlaying ? (
                        <div className="relative z-10 flex items-center gap-3 px-4 py-3 bg-black/65 rounded-2xl border border-white/15 backdrop-blur-md mx-3">
                          <div className="flex items-center gap-1 h-9">
                            <span className="w-1.5 h-4 bg-purple-300 rounded-full animate-bounce" />
                            <span className="w-1.5 h-8 bg-purple-400 rounded-full animate-bounce [animation-delay:140ms]" />
                            <span className="w-1.5 h-9 bg-[#8B5CF6] rounded-full animate-bounce [animation-delay:280ms]" />
                            <span className="w-1.5 h-6 bg-purple-300 rounded-full animate-bounce [animation-delay:420ms]" />
                          </div>
                          <div className="text-left text-white pl-2.5 border-l border-white/20">
                            <div className="text-[10px] font-bold text-purple-300 uppercase tracking-wider">
                              Speech Stream
                            </div>
                            <div className="font-display font-bold text-xs sm:text-sm line-clamp-1">
                              {activeLesson.title}
                            </div>
                            <div className="font-mono text-[11px] text-white/75 tabular-nums">
                              {formatTime(currentTime)} / {formatTime(durationSec)}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={handleTogglePlay}
                          className="relative z-10 w-15 h-15 sm:w-18 sm:h-18 rounded-full bg-[#6D28D9] hover:bg-[#5B21B6] text-white flex items-center justify-center border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-[3px] transition-all cursor-pointer shadow-xl"
                          aria-label="Play Lesson Video"
                        >
                          <Play className="w-6 h-6 sm:w-8 sm:h-8 fill-white ml-0.5" />
                        </button>
                      )}

                      {/* Scrubber & Controls */}
                      <div className="absolute bottom-0 inset-x-0 p-3 bg-gradient-to-t from-black via-black/80 to-transparent flex flex-col gap-2 z-20">
                        <div
                          onClick={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            const clickPos = (e.clientX - rect.left) / rect.width;
                            const newTime = Math.round(clickPos * durationSec);
                            setCurrentTime(newTime);
                            const pct = Math.min(100, Math.round((newTime / durationSec) * 100));
                            markCourseLessonProgress(activeLesson, pct, pct >= 95);
                          }}
                          className="w-full h-2 bg-white/25 rounded-full cursor-pointer overflow-hidden"
                        >
                          <div
                            className="h-full bg-[#8B5CF6] rounded-full transition-all duration-150"
                            style={{ width: `${Math.min(100, (currentTime / durationSec) * 100)}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between text-white text-xs">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={handleTogglePlay}
                              className="p-1.5 hover:bg-white/15 rounded-lg transition-colors cursor-pointer"
                            >
                              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                            </button>
                            <button
                              onClick={() => setCurrentTime(0)}
                              className="p-1.5 hover:bg-white/15 rounded-lg transition-colors cursor-pointer text-white/80"
                              title="Restart"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setIsMuted(!isMuted)}
                              className="p-1.5 hover:bg-white/15 rounded-lg transition-colors cursor-pointer text-white/80"
                            >
                              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                            </button>
                            <span className="font-mono text-[11px] tabular-nums text-white/90">
                              {formatTime(currentTime)} / {formatTime(durationSec)}
                            </span>
                          </div>

                          <span className="text-[11px] font-semibold text-purple-200 hidden sm:inline">
                            Lesson {activeLesson.lessonOrder}
                          </span>
                        </div>
                      </div>
                    </div>
                  }
                />
              )}

              {/* Lesson Info & Tactile Complete CTA */}
              <div className="p-4 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#F0EDF8] dark:border-[#26203B]">
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold text-[#6D28D9] dark:text-[#C4B5FD]">
                      Lesson {activeLesson.lessonOrder} of {lessons.length} · {activeLesson.topic} · {activeLesson.durationMinutes}m
                    </div>
                    <h2 className="font-display font-extrabold text-lg sm:text-xl text-[#1E162B] dark:text-[#F4F1FA]">
                      {activeLesson.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#6B607C] dark:text-[#A79BBF] leading-relaxed">
                      {activeLesson.description}
                    </p>
                  </div>

                  {isCourseLessonCompleted(activeLesson.id) ? (
                    <div className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#ECFDF5] dark:bg-[#064E3B]/50 text-[#059669] dark:text-[#6EE7B7] border-2 border-emerald-200 dark:border-emerald-700/60 rounded-2xl text-xs font-bold shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Completed</span>
                    </div>
                  ) : (
                    <button
                      onClick={handleManualComplete}
                      className="px-4 py-2.5 min-h-[44px] bg-[#10B981] hover:bg-[#059669] text-white rounded-2xl text-xs font-bold border-b-4 border-[#047857] active:border-b-0 active:translate-y-[3px] transition-all flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <Check className="w-4 h-4 stroke-[3]" />
                      <span>Complete Lesson (+25 XP)</span>
                    </button>
                  )}
                </div>

                {/* Prev / Next Strip */}
                <div className="flex items-center justify-between gap-2 p-1.5 bg-[#F6F4FB] dark:bg-[#120F1D] rounded-2xl text-xs">
                  {prevLesson ? (
                    <button
                      onClick={() => handleSelectLesson(prevLesson)}
                      className="inline-flex items-center gap-1 font-bold text-[#6D28D9] dark:text-[#C4B5FD] px-2.5 py-2 rounded-xl hover:bg-white dark:hover:bg-[#1F1A30] transition-colors cursor-pointer min-w-0"
                    >
                      <ChevronLeft className="w-4 h-4 shrink-0" />
                      <span className="truncate">Prev: {prevLesson.title}</span>
                    </button>
                  ) : (
                    <span className="text-[#6B607C] dark:text-[#A79BBF] px-2.5 py-2 text-[11px]">First lesson</span>
                  )}

                  {nextLesson ? (
                    <button
                      onClick={() => handleSelectLesson(nextLesson)}
                      className="inline-flex items-center gap-1 font-bold text-[#6D28D9] dark:text-[#C4B5FD] px-2.5 py-2 rounded-xl hover:bg-white dark:hover:bg-[#1F1A30] transition-colors cursor-pointer min-w-0"
                    >
                      <span className="truncate">Next: {nextLesson.title}</span>
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    </button>
                  ) : (
                    <span className="text-[#6B607C] dark:text-[#A79BBF] px-2.5 py-2 text-[11px]">Last lesson</span>
                  )}
                </div>

                {/* Content Tabs */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 border-b border-[#E4DFEF] dark:border-[#2E2646] overflow-x-auto no-scrollbar whitespace-nowrap">
                    <button
                      onClick={() => setActiveTab('objectives')}
                      className={`pb-2.5 px-2 text-xs font-bold border-b-2 transition-colors cursor-pointer shrink-0 ${
                        activeTab === 'objectives'
                          ? 'border-[#6D28D9] dark:border-[#8B5CF6] text-[#6D28D9] dark:text-[#C4B5FD]'
                          : 'border-transparent text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA]'
                      }`}
                    >
                      Objectives
                    </button>

                    {activeLesson.keyVocabulary && activeLesson.keyVocabulary.length > 0 && (
                      <button
                        onClick={() => setActiveTab('vocabulary')}
                        className={`pb-2.5 px-2 text-xs font-bold border-b-2 transition-colors cursor-pointer shrink-0 ${
                          activeTab === 'vocabulary'
                            ? 'border-[#6D28D9] dark:border-[#8B5CF6] text-[#6D28D9] dark:text-[#C4B5FD]'
                            : 'border-transparent text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA]'
                        }`}
                      >
                        Vocabulary
                      </button>
                    )}

                    {activeLesson.notes && activeLesson.notes.length > 0 && (
                      <button
                        onClick={() => setActiveTab('notes')}
                        className={`pb-2.5 px-2 text-xs font-bold border-b-2 transition-colors cursor-pointer shrink-0 ${
                          activeTab === 'notes'
                            ? 'border-[#6D28D9] dark:border-[#8B5CF6] text-[#6D28D9] dark:text-[#C4B5FD]'
                            : 'border-transparent text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA]'
                        }`}
                      >
                        Notes
                      </button>
                    )}

                    {activeLesson.quizQuestions && activeLesson.quizQuestions.length > 0 && (
                      <button
                        onClick={() => setActiveTab('quiz')}
                        className={`pb-2.5 px-2 text-xs font-bold border-b-2 transition-colors cursor-pointer shrink-0 ${
                          activeTab === 'quiz'
                            ? 'border-[#6D28D9] dark:border-[#8B5CF6] text-[#6D28D9] dark:text-[#C4B5FD]'
                            : 'border-transparent text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA]'
                        }`}
                      >
                        Quick Check
                      </button>
                    )}
                  </div>

                  <div className="min-h-[80px] text-xs">
                    {activeTab === 'objectives' && (
                      <ul className="space-y-2">
                        {(activeLesson.objectives || [
                          'Clear sound enunciation and lip positioning',
                          'Blending sounds into recognizable English words',
                          'Polite conversational tone and rhythm',
                        ]).map((obj, i) => (
                          <li key={i} className="flex items-start gap-2 text-[#1E162B] dark:text-[#F4F1FA]">
                            <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                            <span>{obj}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {activeTab === 'vocabulary' && (
                      <div className="flex flex-wrap gap-2">
                        {activeLesson.keyVocabulary?.map((word, i) => (
                          <button
                            key={i}
                            onClick={() => soundFx.speak(word)}
                            className="px-3 py-1.5 rounded-xl bg-[#FAF5FF] dark:bg-[#2E1F5E] hover:bg-[#EDE9FE] dark:hover:bg-[#3D2978] text-[#6D28D9] dark:text-[#C4B5FD] font-bold border border-[#DDD6FE] dark:border-[#5B21B6] text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>{word}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {activeTab === 'notes' && (
                      <div className="space-y-1.5 bg-[#F6F4FB] dark:bg-[#1F1A30] p-3.5 rounded-2xl">
                        {activeLesson.notes?.map((n, i) => (
                          <p key={i} className="text-[#1E162B] dark:text-[#F4F1FA] leading-relaxed">
                            • {n}
                          </p>
                        ))}
                      </div>
                    )}

                    {activeTab === 'quiz' && activeLesson.quizQuestions && (
                      <div className="space-y-3">
                        <div className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA]">
                          {activeLesson.quizQuestions[0].question}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {activeLesson.quizQuestions[0].options.map((opt, idx) => {
                            const isSelected = quizSelection === idx;
                            const isCorrect = idx === activeLesson.quizQuestions![0].correctIndex;
                            let style = 'bg-white dark:bg-[#1F1A30] border-[#E4DFEF] dark:border-[#3D325B] text-[#1E162B] dark:text-[#F4F1FA] hover:border-[#6D28D9] dark:hover:border-[#8B5CF6]';

                            if (quizAnswered) {
                              if (isCorrect) style = 'bg-[#ECFDF5] dark:bg-[#064E3B]/55 border-[#10B981] text-emerald-900 dark:text-emerald-200 font-bold';
                              else if (isSelected) style = 'bg-rose-50 dark:bg-[#881337]/50 border-rose-400 text-rose-900 dark:text-rose-200';
                            } else if (isSelected) {
                              style = 'border-[#6D28D9] bg-[#EDE9FE] dark:bg-[#2E1F5E] text-[#5B21B6] dark:text-[#C4B5FD]';
                            }

                            return (
                              <button
                                key={idx}
                                onClick={() => {
                                  if (!quizAnswered) {
                                    setQuizSelection(idx);
                                    setQuizAnswered(true);
                                    if (isCorrect) soundFx.playSuccess();
                                    else soundFx.playClick();
                                  }
                                }}
                                className={`p-3 rounded-2xl border-2 border-b-4 text-left transition-all cursor-pointer active:border-b-2 active:translate-y-[2px] ${style}`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                        {quizAnswered && (
                          <div className="p-3 rounded-2xl bg-[#F6F4FB] dark:bg-[#1F1A30] text-xs text-[#1E162B] dark:text-[#F4F1FA]">
                            <strong>Explanation:</strong> {activeLesson.quizQuestions[0].explanation}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Grouped Playlist of Week Lessons */}
          <div className="space-y-2.5">
            <h3 className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA] px-0.5">
              Week {weekNumber} Drills ({lessons.length})
            </h3>

            <div className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] divide-y divide-[#F0EDF8] dark:divide-[#26203B] overflow-hidden">
              {lessons.map((lesson) => {
                const isSelected = activeLesson?.id === lesson.id;
                const isComp = isCourseLessonCompleted(lesson.id);
                const progressPct = getCourseLessonProgress(lesson.id);

                return (
                  <button
                    key={lesson.id}
                    onClick={() => handleSelectLesson(lesson)}
                    className={`w-full p-3.5 sm:p-4 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#FAF5FF] dark:bg-[#2E1F5E]/45'
                        : 'hover:bg-[#FAF9FD] dark:hover:bg-[#1F1A30]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-2xl flex items-center justify-center font-display font-bold text-xs shrink-0 ${
                          isComp
                            ? 'bg-[#10B981] text-white'
                            : isSelected
                            ? 'bg-[#6D28D9] text-white'
                            : 'bg-[#F0EDF8] dark:bg-[#221C36] text-[#6D28D9] dark:text-[#C4B5FD]'
                        }`}
                      >
                        {isComp ? <Check className="w-4 h-4 stroke-[3]" /> : `0${lesson.lessonOrder}`}
                      </div>

                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-[#6B607C] dark:text-[#A79BBF] truncate">
                          {lesson.topic} · {lesson.durationMinutes}m
                          {progressPct > 0 && !isComp ? ` · ${progressPct}%` : ''}
                        </div>
                        <div className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA] truncate">
                          {lesson.title}
                        </div>
                      </div>
                    </div>

                    <div
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 ${
                        isSelected
                          ? 'bg-[#6D28D9] text-white'
                          : 'bg-[#F0EDF8] dark:bg-[#221C36] text-[#6D28D9] dark:text-[#C4B5FD]'
                      }`}
                    >
                      {isSelected && isPlaying ? 'Playing' : 'Watch'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

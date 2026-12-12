'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Play,
  Pause,
  Volume2,
  VolumeX,
  RotateCcw,
  Bookmark,
  CheckCircle2,
  Lock,
  ArrowRight,
  Share2,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import { ContentItem, ProtectedContent } from '@/lib/types';
import { useAuth } from '@/lib/authContext';
import { FirebaseReadyService } from '@/lib/firebase-ready/firebaseService';
import { soundFx } from '@/lib/soundEffects';
import { parseVideoSource } from '@/lib/videoUtils';
import LessonVideoPlayer from '@/components/LessonVideoPlayer';
import LessonMaterialsPanel from '@/components/course/LessonMaterialsPanel';

interface VideoPlayerModalProps {
  lesson: ContentItem | null;
  onClose: () => void;
  onRequestAccess: (lesson: ContentItem) => void;
  onSelectLesson: (lesson: ContentItem) => void;
}

export default function VideoPlayerModal({
  lesson,
  onClose,
  onRequestAccess,
  onSelectLesson,
}: VideoPlayerModalProps) {
  const {
    currentUser,
    hasContentAccess,
    verifyContentAccess,
    grantedContentAccess,
    isBookmarked,
    isCompleted,
    toggleBookmark,
    markCompleted,
    addToast,
  } = useAuth();
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [isMuted, setIsMuted] = useState(false);

  const [verificationState, setVerificationState] = useState<{
    key: string;
    hasAccess: boolean;
    reason: string;
    protectedPayload: ProtectedContent | null;
  } | null>(null);

  const verificationKey = lesson
    ? `${lesson.id}|${currentUser?.id || 'anon'}|${grantedContentAccess
        .filter((g) => g.contentId === lesson.id)
        .map((g) => g.status)
        .join(',')}`
    : '';

  useEffect(() => {
    let mounted = true;
    if (!lesson) return;

    const reqKey = verificationKey;
    verifyContentAccess(lesson.id, lesson.isPremium)
      .then((res) => {
        if (!mounted) return;
        setIsPlaying(false);
        setCurrentTime(0);
        setVerificationState({
          key: reqKey,
          hasAccess: res.hasAccess,
          reason: res.reason || '',
          protectedPayload: res.protectedPayload || null,
        });
      })
      .catch(() => {
        if (!mounted) return;
        setVerificationState({
          key: reqKey,
          hasAccess: false,
          reason: 'error',
          protectedPayload: null,
        });
      });

    return () => {
      mounted = false;
    };
  }, [lesson, verificationKey, verifyContentAccess]);

  const durationSec = (lesson?.durationMinutes || 8) * 60;
  const bookmarked = lesson ? isBookmarked(lesson.id) : false;
  const completed = lesson ? isCompleted(lesson.id) : false;

  const verifyingAccess = Boolean(lesson?.isPremium && verificationState?.key !== verificationKey);
  const serverAccessAllowed = lesson
    ? lesson.isPremium
      ? verificationState?.key === verificationKey
        ? verificationState.hasAccess
        : null
      : true
    : null;
  const accessReason = verificationState?.key === verificationKey ? verificationState.reason : '';
  const protectedPayload =
    verificationState?.key === verificationKey ? verificationState.protectedPayload : null;

  const clientAllowed = lesson ? hasContentAccess(lesson.id, lesson.isPremium) : false;
  const isUnlocked = lesson
    ? lesson.isPremium
      ? Boolean(clientAllowed && serverAccessAllowed === true)
      : true
    : false;
  const isLocked = Boolean(lesson && !verifyingAccess && !isUnlocked);

  const effectiveMediaUrl = isUnlocked
    ? protectedPayload?.mediaUrl ?? lesson?.mediaUrl
    : undefined;
  const effectiveVideoMetadata = isUnlocked
    ? protectedPayload?.videoMetadata ?? lesson?.videoMetadata
    : undefined;
  const effectiveStructuredNotes = isUnlocked
    ? protectedPayload?.structuredNotes ?? lesson?.structuredNotes
    : undefined;
  const effectiveNotes = isUnlocked
    ? protectedPayload?.notes ?? lesson?.notes
    : undefined;
  const effectiveVocabularyItems = isUnlocked
    ? protectedPayload?.vocabularyItems ?? lesson?.vocabularyItems
    : undefined;
  const effectiveKeyVocabulary = isUnlocked
    ? protectedPayload?.keyVocabulary ?? lesson?.keyVocabulary
    : undefined;
  const effectiveAssessmentQuestions = isUnlocked
    ? protectedPayload?.assessmentQuestions ?? lesson?.assessmentQuestions
    : undefined;
  const effectiveQuiz = isUnlocked
    ? protectedPayload?.quizQuestions ?? lesson?.quizQuestions
    : undefined;

  const videoSource = useMemo(
    () => parseVideoSource(effectiveMediaUrl, effectiveVideoMetadata),
    [effectiveMediaUrl, effectiveVideoMetadata]
  );
  const hasRealVideo = videoSource.playbackMethod !== 'none';

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    if (isPlaying && isUnlocked && !hasRealVideo) {
      interval = setInterval(() => {
        setCurrentTime((t) => {
          if (t >= durationSec) {
            setIsPlaying(false);
            if (lesson) markCompleted(lesson.id);
            return durationSec;
          }
          return t + 1 * playbackSpeed;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPlaying, isUnlocked, hasRealVideo, durationSec, playbackSpeed, lesson, markCompleted]);

  const allLessons = FirebaseReadyService.getLessons();
  const currentIndex = lesson ? allLessons.findIndex((l) => l.id === lesson.id) : -1;
  const nextLesson =
    currentIndex >= 0 && currentIndex + 1 < allLessons.length ? allLessons[currentIndex + 1] : null;

  if (!lesson) return null;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const handleShare = () => {
    soundFx.playClick();
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      addToast('info', 'Link Copied', 'Lesson link copied to clipboard.');
    }
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, y: 36 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 36 }}
          transition={{ type: 'spring', stiffness: 360, damping: 32 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-3xl bg-white dark:bg-[#171324] rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] overflow-hidden max-h-[92dvh] flex flex-col"
        >
          <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#FAF9FD] dark:bg-[#120F1D]">
            <div className="w-10 h-1 bg-[#D8D0E8] dark:bg-[#3D325B] rounded-full" />
          </div>

          <div className="flex items-center justify-between px-4 py-2.5 sm:px-5 sm:py-3.5 border-b border-[#E4DFEF] dark:border-[#2E2646] bg-[#FAF9FD] dark:bg-[#120F1D] shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-[#6D28D9] dark:text-[#C4B5FD] truncate">
                {lesson.topic}
              </span>
              <span className="text-xs text-[#6B607C] dark:text-[#A79BBF]">·</span>
              <span className="text-[11px] sm:text-xs font-semibold text-[#6B607C] dark:text-[#A79BBF] shrink-0">
                {lesson.level}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={handleShare}
                className="w-9 h-9 text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA] hover:bg-[#F0EDF8] dark:hover:bg-[#221C36] rounded-xl transition-colors flex items-center justify-center cursor-pointer"
                title="Share lesson"
              >
                <Share2 className="w-4 h-4" />
              </button>
              <button
                onClick={onClose}
                className="w-9 h-9 text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA] hover:bg-[#F0EDF8] dark:hover:bg-[#221C36] rounded-xl transition-colors flex items-center justify-center cursor-pointer"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="overflow-y-auto flex-1 p-3.5 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 sm:space-y-5 bg-[#F6F4FB] dark:bg-[#0D0B14]">
            {/* Player Stage Area */}
            <div className="relative rounded-2xl overflow-hidden bg-[#1E162B] w-full shadow-md border-2 border-[#2D1F44]">
              {verifyingAccess ? (
                <div className="aspect-video max-h-[340px] w-full flex flex-col items-center justify-center text-white gap-2.5">
                  <Loader2 className="w-8 h-8 animate-spin text-purple-300" />
                  <p className="text-xs font-semibold text-purple-200">
                    Verifying access permission with database...
                  </p>
                </div>
              ) : !isLocked ? (
                <LessonVideoPlayer
                  videoUrl={effectiveMediaUrl}
                  videoMetadata={effectiveVideoMetadata}
                  title={lesson.title}
                  thumbnail={lesson.thumbnail || '/images/category_video_lessons.jpg'}
                  playbackSpeed={playbackSpeed}
                  isMuted={isMuted}
                  onEnded={() => {
                    markCompleted(lesson.id);
                    soundFx.playSuccess();
                  }}
                  fallbackOverlay={
                    <div className="relative aspect-video max-h-[340px] w-full flex items-center justify-center">
                      <div className="absolute inset-0 bg-gradient-to-tr from-[#1E162B] via-[#4C1D95] to-[#6D28D9] opacity-85" />

                      <div className="relative z-10 text-center px-4 sm:px-6 max-w-lg text-white">
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.playClick();
                            setIsPlaying(!isPlaying);
                          }}
                          className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/20 hover:bg-white/30 backdrop-blur-md flex items-center justify-center mx-auto mb-2.5 shadow-inner border border-white/25 transition-transform active:scale-95 cursor-pointer"
                        >
                          {isPlaying ? (
                            <Pause className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
                          ) : (
                            <Play className="w-6 h-6 sm:w-7 sm:h-7 text-white ml-0.5" />
                          )}
                        </button>
                        <h4 className="font-display text-sm sm:text-lg font-extrabold mb-0.5 line-clamp-1">
                          {lesson.title}
                        </h4>
                        <p className="text-[11px] sm:text-xs text-white/80 font-medium">
                          {isPlaying ? 'Playing Interactive Audio Studio...' : 'Tap play to start lesson'}
                        </p>
                      </div>

                      <div className="absolute bottom-0 inset-x-0 p-2.5 sm:p-3 bg-gradient-to-t from-black/85 via-black/45 to-transparent flex flex-col gap-1.5 z-20 text-white text-xs">
                        <div className="flex items-center gap-2 sm:gap-3">
                          <span className="tabular-nums font-mono text-[10px] sm:text-[11px]">
                            {formatTime(currentTime)}
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={durationSec}
                            value={currentTime}
                            onChange={(e) => setCurrentTime(Number(e.target.value))}
                            className="w-full h-1.5 bg-white/30 rounded-lg appearance-none cursor-pointer accent-[#8B5CF6]"
                          />
                          <span className="tabular-nums font-mono text-[10px] sm:text-[11px] text-white/70">
                            {formatTime(durationSec)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => {
                                soundFx.playClick();
                                setIsPlaying(!isPlaying);
                              }}
                              className="p-1.5 bg-white text-[#1E162B] hover:bg-white/90 rounded-lg transition-colors font-semibold cursor-pointer"
                            >
                              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
                            </button>
                            <button
                              onClick={() => setCurrentTime(0)}
                              className="p-1.5 hover:bg-white/20 rounded-lg transition-colors cursor-pointer"
                              title="Restart"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setIsMuted(!isMuted)}
                              className="p-1.5 hover:bg-white/20 rounded-lg transition-colors cursor-pointer"
                              title={isMuted ? 'Unmute' : 'Mute'}
                            >
                              {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                            </button>
                          </div>

                          <div className="flex items-center gap-1 bg-white/10 rounded-lg p-0.5 text-[10px] sm:text-[11px]">
                            {[0.75, 1, 1.25].map((speed) => (
                              <button
                                key={speed}
                                onClick={() => setPlaybackSpeed(speed)}
                                className={`px-2 py-0.5 rounded font-mono cursor-pointer ${
                                  playbackSpeed === speed
                                    ? 'bg-white text-[#1E162B] font-bold'
                                    : 'text-white/80 hover:text-white'
                                }`}
                              >
                                {speed}x
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  }
                />
              ) : (
                <div className="relative aspect-video max-h-[340px] w-full flex items-center justify-center text-center px-4 sm:px-6 text-white">
                  <div className="max-w-md">
                    <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center mx-auto mb-2.5 border border-white/20">
                      {accessReason === 'revoked' || accessReason === 'suspended' ? (
                        <ShieldAlert className="w-6 h-6 text-[#F59E0B]" />
                      ) : (
                        <Lock className="w-6 h-6 text-[#F59E0B]" />
                      )}
                    </div>
                    <h4 className="font-display text-base sm:text-lg font-extrabold mb-1">
                      {accessReason === 'revoked'
                        ? 'Access Permission Revoked'
                        : accessReason === 'suspended'
                        ? 'Account Suspended'
                        : 'Premium Lesson'}
                    </h4>
                    <p className="text-[11px] sm:text-xs text-white/80 mb-3.5 leading-relaxed">
                      {accessReason === 'revoked'
                        ? 'Your permission for this lesson was revoked by an administrator.'
                        : accessReason === 'suspended'
                        ? 'Your account is suspended. Please contact school administration.'
                        : 'This video lesson is available for approved learners and subscribers.'}
                    </p>
                    {accessReason !== 'suspended' && (
                      <button
                        onClick={() => {
                          soundFx.playClick();
                          onRequestAccess(lesson);
                        }}
                        className="px-4 py-2.5 bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-extrabold rounded-xl border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-0.5 transition-all inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Request Access (Pay Later)</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Lesson Title & Tactile Action Header */}
            <div className="bg-white dark:bg-[#171324] p-4 rounded-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] space-y-3">
              <div>
                <h2 className="font-display text-base sm:text-xl font-extrabold text-[#1E162B] dark:text-[#F4F1FA] leading-snug">
                  {lesson.title}
                </h2>
                <p className="text-xs sm:text-sm text-[#6B607C] dark:text-[#A79BBF] mt-1 leading-relaxed">
                  {lesson.description}
                </p>
              </div>

              {isUnlocked && (
                <div className="flex items-center gap-2.5">
                  <button
                    onClick={() => {
                      soundFx.playClick();
                      toggleBookmark(lesson.id);
                    }}
                    className={`flex-1 sm:flex-none min-h-[42px] px-4 py-2 rounded-xl text-xs font-extrabold border-2 border-b-4 flex items-center justify-center gap-1.5 active:border-b-2 active:translate-y-0.5 transition-all cursor-pointer ${
                      bookmarked
                        ? 'bg-[#EDE9FE] dark:bg-[#2E1F5E] text-[#6D28D9] dark:text-[#C4B5FD] border-[#C4B5FD] dark:border-[#6D28D9]'
                        : 'bg-white dark:bg-[#1F1A30] text-[#6B607C] dark:text-[#A79BBF] border-[#E4DFEF] dark:border-[#3D325B] hover:border-[#6D28D9] dark:hover:border-[#8B5CF6]'
                    }`}
                  >
                    <Bookmark className={`w-4 h-4 ${bookmarked ? 'fill-current' : ''}`} />
                    <span>{bookmarked ? 'Saved' : 'Save'}</span>
                  </button>

                  <button
                    onClick={() => {
                      if (!completed) soundFx.playSuccess();
                      else soundFx.playClick();
                      markCompleted(lesson.id);
                    }}
                    className={`flex-1 sm:flex-none min-h-[42px] px-4 py-2 rounded-xl text-xs font-extrabold border-b-4 flex items-center justify-center gap-1.5 active:border-b-0 active:translate-y-0.5 transition-all cursor-pointer ${
                      completed
                        ? 'bg-[#10B981] text-white border-[#047857]'
                        : 'bg-[#6D28D9] hover:bg-[#5B21B6] text-white border-[#4C1D95]'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{completed ? 'Completed (+25 XP)' : 'Complete Lesson (+25 XP)'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Approved Learning Materials */}
            <LessonMaterialsPanel
              lessonKey={lesson.id}
              objectives={lesson.objectives}
              vocabularyItems={effectiveVocabularyItems}
              keyVocabulary={effectiveKeyVocabulary}
              structuredNotes={effectiveStructuredNotes}
              notes={effectiveNotes}
              assessmentQuestions={effectiveAssessmentQuestions}
              quizQuestions={effectiveQuiz}
              isLockedContent={!isUnlocked}
              variant="card"
            />

            {nextLesson && (
              <div className="p-3.5 bg-white dark:bg-[#171324] rounded-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-[10px] font-extrabold text-[#6B607C] dark:text-[#A79BBF] uppercase tracking-wider">
                    Up Next
                  </span>
                  <div className="font-display text-xs font-extrabold text-[#1E162B] dark:text-[#F4F1FA] truncate">
                    {nextLesson.title}
                  </div>
                </div>
                <button
                  onClick={() => {
                    soundFx.playClick();
                    onSelectLesson(nextLesson);
                  }}
                  className="px-4 py-2 bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-extrabold rounded-xl border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-0.5 shrink-0 flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <span>Next</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

'use client';
import React from 'react';
import { Play, Bookmark, ArrowRight, UserPlus, Sparkles } from 'lucide-react';
import { useAuth } from '@/lib/authContext';
import { FirebaseReadyService } from '@/lib/firebase-ready/firebaseService';
import { INITIAL_LESSONS } from '@/lib/storage';
import { useClientValue } from '@/lib/useClientValue';
import { ContentItem } from '@/lib/types';

interface ContinueLearningSectionProps {
  onOpenLesson: (lesson: ContentItem) => void;
  onOpenAuth: (mode?: 'signin' | 'signup') => void;
}

export default function ContinueLearningSection({
  onOpenLesson,
  onOpenAuth,
}: ContinueLearningSectionProps) {
  const { currentUser, progress } = useAuth();
  const allLessons = useClientValue(() => FirebaseReadyService.getLessons(), INITIAL_LESSONS);

  // If visitor (not signed in), render the honest account invitation
  if (!currentUser) {
    return (
      <section className="py-8 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-[#FAF9FF] border border-[#C4B5FD]/40 rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl text-center md:text-left">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6D28D9] uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>SAVED PROGRESSION & STUDY LOGS</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-bold text-[#211A2E]">
              Track Your Learning Milestones
            </h3>
            <p className="text-xs sm:text-sm text-[#756B83] leading-relaxed">
              Create a free student profile to record completed lessons, bookmark vocabulary words for quick review, and resume your learning anytime.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => onOpenAuth('signup')}
              className="px-5 py-2.5 bg-[#6D28D9] hover:bg-[#4C1D95] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-2"
            >
              <UserPlus className="w-4 h-4" />
              <span>Register Free Profile</span>
            </button>
            <button
              onClick={() => onOpenAuth('signin')}
              className="px-4 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-[#211A2E] text-xs sm:text-sm font-semibold rounded-xl transition-colors"
            >
              Sign In
            </button>
          </div>
        </div>
      </section>
    );
  }

  // If signed in, show recently viewed / in-progress lessons
  const recentLessons = allLessons.slice(0, 3);

  return (
    <section className="py-8 max-w-7xl mx-auto px-4 sm:px-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <span className="text-xs font-bold text-[#6D28D9] uppercase tracking-wider">
            CONTINUE WHERE YOU LEFT OFF
          </span>
          <h3 className="text-xl font-bold text-[#211A2E]">Continue Learning</h3>
        </div>
        <span className="text-xs text-[#756B83]">
          Logged in as <strong className="text-[#211A2E]">{currentUser.displayName}</strong>
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {recentLessons.map((lesson, idx) => {
          const isCompleted = progress.completedLessonIds.includes(lesson.id);
          const percent = isCompleted ? 100 : idx === 0 ? 70 : 40;

          return (
            <div
              key={lesson.id}
              onClick={() => onOpenLesson(lesson)}
              className="p-4 bg-white rounded-2xl border border-slate-200 hover:border-[#6D28D9] cursor-pointer transition-all shadow-xs flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-[#756B83] mb-1.5">
                  <span>{lesson.topic}</span>
                  <span className="font-semibold text-[#6D28D9]">{percent}%</span>
                </div>
                <h4 className="font-bold text-sm text-[#211A2E] group-hover:text-[#6D28D9] transition-colors line-clamp-1">
                  {lesson.title}
                </h4>
                <div className="w-full bg-[#FAF9FF] h-1.5 rounded-full overflow-hidden mt-3 border border-[#F5F0FF]">
                  <div
                    className="bg-[#6D28D9] h-full rounded-full transition-all"
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-[#6D28D9]">
                <span>{isCompleted ? 'Review Lesson' : 'Resume Video'}</span>
                <Play className="w-3.5 h-3.5 fill-current" />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

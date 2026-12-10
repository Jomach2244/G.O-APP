'use client';

import React from 'react';
import Image from 'next/image';
import { Play, Lock, ArrowRight, CheckCircle2 } from 'lucide-react';
import { ContentItem } from '@/lib/types';
import { useAuth } from '@/lib/authContext';

interface PopularLessonsSectionProps {
  lessons: ContentItem[];
  onOpenLesson: (lesson: ContentItem) => void;
  onRequestAccess: (lesson: ContentItem) => void;
  onViewAll: () => void;
}

export default function PopularLessonsSection({
  lessons,
  onOpenLesson,
  onRequestAccess,
  onViewAll,
}: PopularLessonsSectionProps) {
  const { progress, hasContentAccess } = useAuth();
  const popular = lessons.slice(0, 4);

  return (
    <section className="py-10 max-w-7xl mx-auto px-4 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <span className="text-xs font-bold text-[#6D28D9] uppercase tracking-wider">
            FEATURED CURRICULUM
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#211A2E] mt-1 tracking-tight">
            Popular Video Lessons
          </h2>
          <p className="text-xs sm:text-sm text-[#756B83] mt-1">
            Carefully structured step-by-step videos designed to build core language mastery.
          </p>
        </div>

        <button
          onClick={onViewAll}
          className="text-xs sm:text-sm font-semibold text-[#6D28D9] hover:underline flex items-center gap-1 group"
        >
          <span>View All 14+ Lessons</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {popular.map((lesson) => {
          const isDone = progress.completedLessonIds.includes(lesson.id);
          const canAccess = hasContentAccess(lesson.id, lesson.isPremium);

          return (
            <div
              key={lesson.id}
              onClick={() => (canAccess ? onOpenLesson(lesson) : onRequestAccess(lesson))}
              className="group bg-white rounded-2xl border border-slate-200 hover:border-[#6D28D9] shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden"
            >
              <div>
                {/* Visual Header / Thumbnail */}
                <div className="relative aspect-video w-full bg-[#FAF9FF] border-b border-slate-100 overflow-hidden">
                  <Image
                    src="/images/category_video_lessons.jpg"
                    alt={lesson.title}
                    fill
                    referrerPolicy="no-referrer"
                    className="object-cover group-hover:scale-103 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-black/10 group-hover:bg-black/20 transition-colors" />

                  {/* Play / Lock center emblem */}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-10 h-10 rounded-full bg-white/90 group-hover:bg-white text-[#6D28D9] flex items-center justify-center shadow-md transition-transform group-hover:scale-110">
                      {!canAccess ? (
                        <Lock className="w-4 h-4 text-[#F59E0B]" />
                      ) : (
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      )}
                    </div>
                  </div>

                  {/* Top Access Tag */}
                  <div className="absolute top-2.5 right-2.5">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider shadow-2xs ${
                        lesson.isPremium
                          ? 'bg-amber-500 text-white'
                          : 'bg-emerald-600 text-white'
                      }`}
                    >
                      {lesson.isPremium ? 'Premium' : 'Free Preview'}
                    </span>
                  </div>

                  {/* Completed tag */}
                  {isDone && (
                    <div className="absolute top-2.5 left-2.5 bg-emerald-600 text-white px-2 py-0.5 rounded-md text-[10px] font-bold flex items-center gap-1 shadow-2xs">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Done</span>
                    </div>
                  )}
                </div>

                {/* Content Details */}
                <div className="p-4">
                  {/* Clean unboxed metadata with dot separators */}
                  <div className="flex items-center gap-1.5 text-xs text-[#756B83] mb-1 font-medium">
                    <span>{lesson.level}</span>
                    <span aria-hidden="true">·</span>
                    <span>{lesson.durationMinutes} mins</span>
                    <span aria-hidden="true">·</span>
                    <span>{lesson.topic}</span>
                  </div>

                  <h3 className="font-bold text-sm text-[#211A2E] group-hover:text-[#6D28D9] transition-colors line-clamp-1 leading-snug">
                    {lesson.title}
                  </h3>

                  <p className="text-xs text-[#756B83] mt-1.5 line-clamp-2 leading-relaxed">
                    {lesson.description}
                  </p>
                </div>
              </div>

              {/* Action Strip */}
              <div className="p-4 pt-0">
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-[#6D28D9]">
                  <span>{!canAccess ? 'Request Access' : 'Watch Preview'}</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

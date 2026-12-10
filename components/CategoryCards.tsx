'use client';
import React from 'react';
import Image from 'next/image';
import { ArrowRight, BookOpen, Heart, Gamepad2 } from 'lucide-react';
import { FirebaseReadyService } from '@/lib/firebase-ready/firebaseService';
import { INITIAL_LESSONS, INITIAL_MANNERS, INITIAL_GAMES } from '@/lib/storage';
import { useClientValue } from '@/lib/useClientValue';

interface CategoryCardsProps {
  onSelectCategory: (category: 'lessons' | 'manners' | 'games') => void;
}

export default function CategoryCards({ onSelectCategory }: CategoryCardsProps) {
  const lessonsCount = useClientValue(() => FirebaseReadyService.getLessons().length, INITIAL_LESSONS.length);
  const mannersCount = useClientValue(() => FirebaseReadyService.getManners().length, INITIAL_MANNERS.length);
  const gamesCount = useClientValue(() => FirebaseReadyService.getGames().length, INITIAL_GAMES.length);

  return (
    <section id="learning-categories" className="pt-6 sm:pt-10 pb-12 sm:pb-16 max-w-7xl mx-auto px-4 sm:px-6">
      {/* Brand & Learning Path Header */}
      <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-10">
        <div className="inline-flex items-center gap-2 mb-3.5 px-3 py-1 bg-white rounded-full border border-[#C4B5FD]/50 shadow-2xs">
          <div className="w-5 h-5 rounded-md bg-gradient-to-br from-[#6D28D9] to-[#4C1D95] text-white flex items-center justify-center font-bold text-[9px] tracking-tight">
            GO
          </div>
          <span className="text-xs font-bold text-[#6D28D9] tracking-tight">
            GO Speak and Sound English
          </span>
          <span className="text-[10px] text-[#756B83] font-medium hidden sm:inline">
            · Official Learning Platform
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#211A2E] tracking-tight">
          Choose Your Learning Path
        </h1>
        <p className="text-sm sm:text-base text-[#756B83] mt-2 leading-relaxed">
          Master English sounds and grammar, nurture lifelong courtesy, and reinforce your knowledge through playful challenges.
        </p>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
        {/* Card A: Video Lessons */}
        <div
          onClick={() => onSelectCategory('lessons')}
          className="group relative bg-[#FAF9FF] rounded-3xl border border-[#C4B5FD]/50 p-6 flex flex-col justify-between hover:shadow-lg hover:border-[#6D28D9] transition-all duration-200 cursor-pointer transform hover:-translate-y-1"
        >
          <div>
            {/* Card Thumbnail */}
            <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-white mb-5 border border-[#C4B5FD]/30 shadow-2xs">
              <Image
                src="/images/category_video_lessons.jpg"
                alt="English Video Lessons Tablet Illustration"
                fill
                referrerPolicy="no-referrer"
                className="object-cover group-hover:scale-103 transition-transform duration-300"
              />
            </div>

            {/* Unboxed metadata */}
            <div className="flex items-center gap-2 text-xs text-[#6D28D9] font-semibold mb-1.5">
              <BookOpen className="w-4 h-4" />
              <span>{lessonsCount} Comprehensive Lessons</span>
            </div>

            {/* Title & Description */}
            <h3 className="text-xl font-bold text-[#211A2E] group-hover:text-[#6D28D9] transition-colors">
              Video Lessons
            </h3>
            <p className="text-sm text-[#756B83] mt-1.5 leading-relaxed">
              Improve your English one lesson at a time. Phonics, sight words, sentence structure, and clear pronunciation.
            </p>
          </div>

          {/* Action button */}
          <div className="mt-6 pt-4 border-t border-[#C4B5FD]/30 flex items-center justify-between text-sm font-semibold text-[#6D28D9]">
            <span>Explore Lessons</span>
            <div className="w-8 h-8 rounded-full bg-white group-hover:bg-[#6D28D9] text-[#6D28D9] group-hover:text-white flex items-center justify-center transition-colors shadow-2xs">
              <ArrowRight className="w-4 h-4" />
            </div>
          </div>
        </div>

        {/* Card B: Good Manners */}
        <div
          onClick={() => onSelectCategory('manners')}
          className="group relative bg-[#FAF9FF] rounded-3xl border border-[#C4B5FD]/50 p-6 flex flex-col justify-between hover:shadow-lg hover:border-[#6D28D9] transition-all duration-200 cursor-pointer transform hover:-translate-y-1"
        >
          <div>
            {/* Card Thumbnail */}
            <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-white mb-5 border border-[#C4B5FD]/30 shadow-2xs">
              <Image
                src="/images/category_good_manners.jpg"
                alt="Children practicing good manners and sharing politely"
                fill
                referrerPolicy="no-referrer"
                className="object-cover group-hover:scale-103 transition-transform duration-300"
              />
            </div>

            {/* Unboxed metadata */}
            <div className="flex items-center gap-2 text-xs text-[#6D28D9] font-semibold mb-1.5">
              <Heart className="w-4 h-4 text-[#8B5CF6]" />
              <span>{mannersCount} Kindness Topics</span>
            </div>

            {/* Title & Description */}
            <h3 className="text-xl font-bold text-[#211A2E] group-hover:text-[#6D28D9] transition-colors">
              Good Manners
            </h3>
            <p className="text-sm text-[#756B83] mt-1.5 leading-relaxed">
              Learn respect, kindness, confidence, and good behavior. Everyday lessons for school, home, and community.
            </p>
          </div>

          {/* Action button */}
          <div className="mt-6 pt-4 border-t border-[#C4B5FD]/30 flex items-center justify-between text-sm font-semibold text-[#6D28D9]">
            <span>Explore Good Manners</span>
            <div className="w-8 h-8 rounded-full bg-white group-hover:bg-[#6D28D9] text-[#6D28D9] group-hover:text-white flex items-center justify-center transition-colors shadow-2xs">
              <ArrowRight className="w-4 h-4" />
            </div>
          </div>
        </div>

        {/* Card C: Learning Games */}
        <div
          onClick={() => onSelectCategory('games')}
          className="group relative bg-[#FAF9FF] rounded-3xl border border-[#C4B5FD]/50 p-6 flex flex-col justify-between hover:shadow-lg hover:border-[#6D28D9] transition-all duration-200 cursor-pointer transform hover:-translate-y-1"
        >
          <div>
            {/* Card Thumbnail */}
            <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-white mb-5 border border-[#C4B5FD]/30 shadow-2xs">
              <Image
                src="/images/category_learning_games.jpg"
                alt="Educational Learning Games and Puzzles"
                fill
                referrerPolicy="no-referrer"
                className="object-cover group-hover:scale-103 transition-transform duration-300"
              />
            </div>

            {/* Unboxed metadata */}
            <div className="flex items-center gap-2 text-xs text-[#6D28D9] font-semibold mb-1.5">
              <Gamepad2 className="w-4 h-4 text-[#6D28D9]" />
              <span>{gamesCount} Playable Challenges</span>
            </div>

            {/* Title & Description */}
            <h3 className="text-xl font-bold text-[#211A2E] group-hover:text-[#6D28D9] transition-colors">
              Learning Games
            </h3>
            <p className="text-sm text-[#756B83] mt-1.5 leading-relaxed">
              Practice English through fun challenges and activities. Word matching, grammar mastery, and spelling bees.
            </p>
          </div>

          {/* Action button */}
          <div className="mt-6 pt-4 border-t border-[#C4B5FD]/30 flex items-center justify-between text-sm font-semibold text-[#6D28D9]">
            <span>Play Games</span>
            <div className="w-8 h-8 rounded-full bg-white group-hover:bg-[#6D28D9] text-[#6D28D9] group-hover:text-white flex items-center justify-center transition-colors shadow-2xs">
              <ArrowRight className="w-4 h-4" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

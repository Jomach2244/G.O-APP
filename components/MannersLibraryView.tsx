'use client';

import React, { useState, useMemo } from 'react';
import Image from 'next/image';
import { Heart, Lock, CheckCircle2, RotateCcw, ChevronRight } from 'lucide-react';
import { ContentItem } from '@/lib/types';
import { useAuth } from '@/lib/authContext';
import { soundFx } from '@/lib/soundEffects';
import { AppMascot } from './app/AppMascot';

interface MannersLibraryViewProps {
  manners: ContentItem[];
  onOpenManners: (item: ContentItem) => void;
  onRequestAccess: (item: ContentItem) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
}

export default function MannersLibraryView({
  manners,
  onOpenManners,
  onRequestAccess,
  searchQuery,
  onSearchChange,
}: MannersLibraryViewProps) {
  const { progress, isAdmin, hasContentAccess } = useAuth();
  const [topicFilter, setTopicFilter] = useState<string>('All');
  const [accessFilter, setAccessFilter] = useState<'All' | 'Free' | 'Premium'>('All');

  const topics = useMemo(() => {
    const set = new Set<string>();
    manners.forEach((m) => set.add(m.topic));
    return ['All', ...Array.from(set)];
  }, [manners]);

  const filteredManners = useMemo(() => {
    return manners.filter((m) => {
      const matchesSearch =
        m.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.topic.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesTopic = topicFilter === 'All' || m.topic === topicFilter;
      const matchesAccess =
        accessFilter === 'All' ||
        (accessFilter === 'Free' && !m.isPremium) ||
        (accessFilter === 'Premium' && m.isPremium);

      return matchesSearch && matchesTopic && matchesAccess;
    });
  }, [manners, searchQuery, topicFilter, accessFilter]);

  const resetFilters = () => {
    soundFx.playClick();
    setTopicFilter('All');
    setAccessFilter('All');
    onSearchChange('');
  };

  return (
    <div className="px-3.5 sm:px-6 py-4 sm:py-6 space-y-4 text-[#1E162B] dark:text-[#F4F1FA]">
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display font-bold text-lg sm:text-xl text-[#1E162B] dark:text-[#F4F1FA]">
            Good Manners
          </h2>
          <p className="text-xs text-[#6B607C] dark:text-[#A79BBF] tabular-nums">
            {filteredManners.length} character & etiquette guides
          </p>
        </div>

        <div className="flex items-center gap-1 bg-white dark:bg-[#171324] p-1 rounded-xl border border-[#E4DFEF] dark:border-[#2E2646]">
          {(['All', 'Free', 'Premium'] as const).map((acc) => (
            <button
              key={acc}
              onClick={() => {
                soundFx.playClick();
                setAccessFilter(acc);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                accessFilter === acc
                  ? 'bg-[#E11D48] text-white'
                  : 'text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA]'
              }`}
            >
              {acc}
            </button>
          ))}
        </div>
      </div>

      {/* Horizontal Topic Scroller */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {topics.map((t) => (
          <button
            key={t}
            onClick={() => {
              soundFx.playClick();
              setTopicFilter(t);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-colors cursor-pointer ${
              topicFilter === t
                ? 'bg-[#FFE4E6] dark:bg-[#881337]/50 text-[#BE123C] dark:text-[#FDA4AF]'
                : 'bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#2E2646] text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA]'
            }`}
          >
            {t}
          </button>
        ))}

        {(topicFilter !== 'All' || accessFilter !== 'All' || searchQuery) && (
          <button
            onClick={resetFilters}
            className="px-2.5 py-1.5 text-xs font-bold text-[#E11D48] dark:text-[#FDA4AF] inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* List / Grid */}
      {filteredManners.length > 0 ? (
        <>
          {/* Mobile Grouped Sheet */}
          <div className="sm:hidden bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] divide-y divide-[#F0EDF8] dark:divide-[#26203B] overflow-hidden">
            {filteredManners.map((item) => {
              const isDone = progress.completedLessonIds.includes(item.id);
              const canAccess = hasContentAccess(item.id, item.isPremium);
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    soundFx.playClick();
                    if (!canAccess) onRequestAccess(item);
                    else onOpenManners(item);
                  }}
                  className="w-full p-3 flex items-center gap-3 text-left hover:bg-[#FFF1F2]/40 dark:hover:bg-[#1F1A30] transition-colors cursor-pointer"
                >
                  <div className="relative w-20 h-15 rounded-2xl overflow-hidden bg-[#FFE4E6] dark:bg-[#881337]/40 shrink-0">
                    <Image
                      src="/images/category_good_manners.jpg"
                      alt={item.title}
                      fill
                      referrerPolicy="no-referrer"
                      className="object-cover"
                    />
                    <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                      <div className="w-7 h-7 rounded-full bg-white/95 dark:bg-[#171324]/95 flex items-center justify-center shadow-xs">
                        {!canAccess ? (
                          <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        ) : (
                          <Heart className="w-3.5 h-3.5 text-[#E11D48] dark:text-[#FDA4AF] fill-[#E11D48]/20" />
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] font-medium text-[#6B607C] dark:text-[#A79BBF] truncate">
                      {item.topic} · {item.durationMinutes}m ·{' '}
                      <span
                        className={
                          item.isPremium
                            ? 'text-amber-600 dark:text-amber-400 font-bold'
                            : 'text-[#059669] dark:text-[#34D399] font-bold'
                        }
                      >
                        {item.isPremium ? (isAdmin ? 'PRO · Unlocked' : 'PRO') : 'Free'}
                      </span>
                    </div>
                    <h3 className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA] truncate mt-0.5">
                      {item.title}
                    </h3>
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

          {/* Desktop / Tablet Grid */}
          <div className="hidden sm:grid sm:grid-cols-2 gap-3.5">
            {filteredManners.map((item) => {
              const isDone = progress.completedLessonIds.includes(item.id);
              const canAccess = hasContentAccess(item.id, item.isPremium);
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    soundFx.playClick();
                    if (!canAccess) onRequestAccess(item);
                    else onOpenManners(item);
                  }}
                  className="group bg-white dark:bg-[#171324] rounded-3xl border-2 border-[#E4DFEF] dark:border-[#2E2646] hover:border-[#FDA4AF] dark:hover:border-[#FB7185] border-b-4 overflow-hidden text-left active:border-b-2 active:translate-y-[2px] transition-all cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <div className="relative aspect-video w-full bg-[#FFE4E6] dark:bg-[#881337]/40 overflow-hidden">
                      <Image
                        src="/images/category_good_manners.jpg"
                        alt={item.title}
                        fill
                        referrerPolicy="no-referrer"
                        className="object-cover group-hover:scale-103 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                        <div className="w-11 h-11 rounded-full bg-white/95 dark:bg-[#171324]/95 flex items-center justify-center shadow-md group-hover:scale-110 transition-transform">
                          {!canAccess ? (
                            <Lock className="w-4.5 h-4.5 text-amber-600 dark:text-amber-400" />
                          ) : (
                            <Heart className="w-5 h-5 text-[#E11D48] dark:text-[#FDA4AF] fill-[#E11D48]/20" />
                          )}
                        </div>
                      </div>
                      {isDone && (
                        <div className="absolute top-2.5 left-2.5 px-2 py-0.5 bg-[#10B981] text-white rounded-lg text-[10px] font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Learned</span>
                        </div>
                      )}
                    </div>

                    <div className="p-4 space-y-1">
                      <div className="text-[11px] font-semibold text-[#6B607C] dark:text-[#A79BBF] truncate">
                        {item.topic} · {item.durationMinutes}m
                      </div>
                      <h3 className="font-display font-bold text-base text-[#1E162B] dark:text-[#F4F1FA] group-hover:text-[#E11D48] dark:group-hover:text-[#FDA4AF] line-clamp-1">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[#6B607C] dark:text-[#A79BBF] line-clamp-2 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  <div className="px-4 pb-4 flex items-center justify-between text-xs font-bold">
                    <span className={item.isPremium ? 'text-amber-600 dark:text-amber-400' : 'text-[#059669] dark:text-[#34D399]'}>
                      {item.isPremium ? (isAdmin ? 'Premium (Unlocked)' : 'Premium') : 'Free Preview'}
                    </span>
                    <span className="text-[#E11D48] dark:text-[#FDA4AF] inline-flex items-center gap-1">
                      <span>{!canAccess ? 'Request Access' : 'Explore'}</span>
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
          <h3 className="font-display font-bold text-base text-[#1E162B] dark:text-[#F4F1FA]">No matching guides</h3>
          <p className="text-xs text-[#6B607C] dark:text-[#A79BBF] max-w-xs mx-auto">
            Try resetting your filters to explore all character and etiquette topics.
          </p>
          <button
            onClick={resetFilters}
            className="px-5 py-2.5 bg-[#E11D48] text-white text-xs font-bold rounded-2xl border-b-4 border-[#BE123C] active:border-b-0 active:translate-y-[3px] cursor-pointer"
          >
            Show All Good Manners
          </button>
        </div>
      )}
    </div>
  );
}

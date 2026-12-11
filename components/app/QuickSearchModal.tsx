'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  X,
  GraduationCap,
  Film,
  Heart,
  Gamepad2,
  Lock,
  ArrowRight,
} from 'lucide-react';
import { SCHOOL_CLASSES } from '@/lib/courseData';
import { FirebaseReadyService } from '@/lib/firebase-ready/firebaseService';
import { ContentItem, SchoolClass } from '@/lib/types';
import { soundFx } from '@/lib/soundEffects';
import { AppMascot } from '@/components/app/AppMascot';
import { useAuth } from '@/lib/authContext';
import { useClientValue } from '@/lib/useClientValue';

interface QuickSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectClass: (schoolClass: SchoolClass) => void;
  onSelectLesson: (item: ContentItem) => void;
  onSelectManners: (item: ContentItem) => void;
  onSelectGamesTab: () => void;
}

export default function QuickSearchModal({
  isOpen,
  onClose,
  onSelectClass,
  onSelectLesson,
  onSelectManners,
  onSelectGamesTab,
}: QuickSearchModalProps) {
  const { hasContentAccess } = useAuth();
  const [query, setQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'curriculum' | 'lessons' | 'manners' | 'games'>('all');
  const inputRef = useRef<HTMLInputElement>(null);

  const lessons = useClientValue(() => FirebaseReadyService.getLessons(), []);
  const manners = useClientValue(() => FirebaseReadyService.getManners(), []);
  const games = useClientValue(() => FirebaseReadyService.getGames(), []);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const matchedClasses = useMemo(() => {
    if (filterType !== 'all' && filterType !== 'curriculum') return [];
    if (!query.trim()) return SCHOOL_CLASSES.slice(0, 4);
    const q = query.toLowerCase();
    return SCHOOL_CLASSES.filter(
      (c) => c.name.toLowerCase().includes(q) || c.stage.toLowerCase().includes(q) || c.description.toLowerCase().includes(q)
    );
  }, [query, filterType]);

  const matchedLessons = useMemo(() => {
    if (filterType !== 'all' && filterType !== 'lessons') return [];
    if (!query.trim()) return lessons.slice(0, 4);
    const q = query.toLowerCase();
    return lessons.filter(
      (l) => l.title.toLowerCase().includes(q) || l.topic.toLowerCase().includes(q) || l.description.toLowerCase().includes(q)
    );
  }, [query, filterType, lessons]);

  const matchedManners = useMemo(() => {
    if (filterType !== 'all' && filterType !== 'manners') return [];
    if (!query.trim()) return manners.slice(0, 3);
    const q = query.toLowerCase();
    return manners.filter(
      (m) => m.title.toLowerCase().includes(q) || m.topic.toLowerCase().includes(q) || m.description.toLowerCase().includes(q)
    );
  }, [query, filterType, manners]);

  const matchedGames = useMemo(() => {
    if (filterType !== 'all' && filterType !== 'games') return [];
    if (!query.trim()) return games;
    const q = query.toLowerCase();
    return games.filter(
      (g) => g.title.toLowerCase().includes(q) || g.topic.toLowerCase().includes(q) || g.description.toLowerCase().includes(q)
    );
  }, [query, filterType, games]);

  const totalResults = matchedClasses.length + matchedLessons.length + matchedManners.length + matchedGames.length;

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-start justify-center sm:pt-16 p-0 sm:px-4 bg-black/60 dark:bg-black/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-[#171324] rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] overflow-hidden flex flex-col max-h-[88dvh] sm:max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile Handle */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#FAF9FD] dark:bg-[#120F1D]">
          <div className="w-10 h-1 bg-[#D8D0E8] dark:bg-[#3D325B] rounded-full" />
        </div>

        {/* Search Input Bar */}
        <div className="px-4 py-3 border-b border-[#E4DFEF] dark:border-[#2E2646] flex items-center gap-3 bg-[#FAF9FD] dark:bg-[#120F1D]">
          <Search className="w-5 h-5 text-[#6D28D9] dark:text-[#C4B5FD] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find school classes, phonics, manners, games..."
            className="flex-1 bg-transparent text-sm font-medium text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#6B607C] dark:placeholder:text-[#A79BBF]/70 focus:outline-none"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="w-8 h-8 text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA] rounded-xl flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={onClose}
            className="text-xs font-extrabold px-3 py-1.5 text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA] bg-white dark:bg-[#221C36] border-2 border-[#E4DFEF] dark:border-[#3D325B] rounded-xl cursor-pointer"
          >
            Close
          </button>
        </div>

        {/* Filter Chips */}
        <div className="px-4 py-2.5 border-b border-[#E4DFEF] dark:border-[#2E2646] bg-white dark:bg-[#171324] flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs">
          {([
            { id: 'all', label: 'All' },
            { id: 'curriculum', label: 'Classes' },
            { id: 'lessons', label: 'Videos' },
            { id: 'manners', label: 'Manners' },
            { id: 'games', label: 'Games' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                soundFx.playClick();
                setFilterType(tab.id);
              }}
              className={`min-h-[34px] px-3.5 py-1 rounded-xl font-extrabold transition-all cursor-pointer shrink-0 ${
                filterType === tab.id
                  ? 'bg-[#6D28D9] text-white border-b-2 border-[#4C1D95]'
                  : 'bg-[#F6F4FB] dark:bg-[#221C36] text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Results Stream */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5 bg-[#F6F4FB] dark:bg-[#0D0B14]">
          {totalResults === 0 ? (
            <div className="py-10 text-center flex flex-col items-center">
              <AppMascot mood="thinking" size="md" />
              <p className="font-display text-sm font-extrabold text-[#1E162B] dark:text-[#F4F1FA] mt-3">
                Nothing matched &quot;{query}&quot;
              </p>
              <p className="text-xs text-[#6B607C] dark:text-[#A79BBF] mt-1">
                Try &quot;Primary 2&quot;, &quot;Phonics&quot;, &quot;Polite&quot;, or &quot;Spelling&quot;.
              </p>
            </div>
          ) : (
            <>
              {/* School Classes Results */}
              {matchedClasses.length > 0 && (
                <div>
                  <div className="text-[11px] font-extrabold text-[#6B607C] dark:text-[#A79BBF] uppercase tracking-wider mb-2 px-1 flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#7DD3FC]" />
                    <span>School Classes</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {matchedClasses.map((cls) => (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          onSelectClass(cls);
                          onClose();
                        }}
                        className="p-3 bg-white dark:bg-[#171324] rounded-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] border-b-4 hover:border-[#0284C7] dark:hover:border-[#0284C7] transition-all cursor-pointer group flex items-center justify-between text-left"
                      >
                        <div className="min-w-0 pr-2">
                          <div className="font-display text-xs font-extrabold text-[#1E162B] dark:text-[#F4F1FA] group-hover:text-[#0284C7] dark:group-hover:text-[#7DD3FC] truncate">
                            {cls.name}
                          </div>
                          <div className="text-[11px] font-medium text-[#6B607C] dark:text-[#A79BBF] truncate">
                            {cls.stage} · {cls.ageRange}
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B607C] dark:text-[#A79BBF] group-hover:text-[#0284C7] dark:group-hover:text-[#7DD3FC] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Video Lessons Results */}
              {matchedLessons.length > 0 && (
                <div>
                  <div className="text-[11px] font-extrabold text-[#6B607C] dark:text-[#A79BBF] uppercase tracking-wider mb-2 px-1 flex items-center gap-1.5">
                    <Film className="w-3.5 h-3.5 text-[#6D28D9] dark:text-[#C4B5FD]" />
                    <span>Video Lessons</span>
                  </div>
                  <div className="bg-white dark:bg-[#171324] rounded-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] divide-y divide-[#E4DFEF] dark:divide-[#26203B] overflow-hidden">
                    {matchedLessons.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          onSelectLesson(item);
                          onClose();
                        }}
                        className="w-full p-3 hover:bg-[#FAF9FD] dark:hover:bg-[#1F1A30] transition-colors cursor-pointer group flex items-center justify-between text-left"
                      >
                        <div className="min-w-0 pr-3">
                          <div className="font-display text-xs font-extrabold text-[#1E162B] dark:text-[#F4F1FA] group-hover:text-[#6D28D9] dark:group-hover:text-[#C4B5FD] truncate">
                            {item.title}
                          </div>
                          <div className="text-[11px] font-medium text-[#6B607C] dark:text-[#A79BBF] truncate">
                            {item.topic} · {item.level} · {item.durationMinutes} min
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {!hasContentAccess(item.id, item.isPremium) && (
                            <Lock className="w-3.5 h-3.5 text-[#F59E0B]" />
                          )}
                          <span className="text-[11px] font-extrabold text-[#6D28D9] dark:text-[#C4B5FD]">
                            Open
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Good Manners Results */}
              {matchedManners.length > 0 && (
                <div>
                  <div className="text-[11px] font-extrabold text-[#6B607C] dark:text-[#A79BBF] uppercase tracking-wider mb-2 px-1 flex items-center gap-1.5">
                    <Heart className="w-3.5 h-3.5 text-[#E11D48] dark:text-[#FDA4AF]" />
                    <span>Good Manners</span>
                  </div>
                  <div className="bg-white dark:bg-[#171324] rounded-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] divide-y divide-[#E4DFEF] dark:divide-[#26203B] overflow-hidden">
                    {matchedManners.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          onSelectManners(item);
                          onClose();
                        }}
                        className="w-full p-3 hover:bg-[#FFF5F7] dark:hover:bg-[#2A1824] transition-colors cursor-pointer group flex items-center justify-between text-left"
                      >
                        <div className="min-w-0 pr-3">
                          <div className="font-display text-xs font-extrabold text-[#1E162B] dark:text-[#F4F1FA] group-hover:text-[#E11D48] dark:group-hover:text-[#FDA4AF] truncate">
                            {item.title}
                          </div>
                          <div className="text-[11px] font-medium text-[#6B607C] dark:text-[#A79BBF] truncate">
                            {item.topic} · {item.level}
                          </div>
                        </div>
                        <span className="text-[11px] font-extrabold text-[#E11D48] dark:text-[#FDA4AF] shrink-0">
                          Open
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Games Results */}
              {matchedGames.length > 0 && (
                <div>
                  <div className="text-[11px] font-extrabold text-[#6B607C] dark:text-[#A79BBF] uppercase tracking-wider mb-2 px-1 flex items-center gap-1.5">
                    <Gamepad2 className="w-3.5 h-3.5 text-[#10B981] dark:text-[#6EE7B7]" />
                    <span>Practice Games</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {matchedGames.map((game) => (
                      <button
                        key={game.id}
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          onSelectGamesTab();
                          onClose();
                        }}
                        className="p-3 bg-white dark:bg-[#171324] rounded-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] border-b-4 hover:border-[#10B981] dark:hover:border-[#059669] transition-all cursor-pointer group flex items-center justify-between text-left"
                      >
                        <div className="min-w-0 pr-2">
                          <div className="font-display text-xs font-extrabold text-[#1E162B] dark:text-[#F4F1FA] group-hover:text-[#047857] dark:group-hover:text-[#6EE7B7] truncate">
                            {game.title}
                          </div>
                          <div className="text-[11px] font-medium text-[#6B607C] dark:text-[#A79BBF] truncate">
                            {game.topic}
                          </div>
                        </div>
                        <span className="text-[11px] font-extrabold text-[#047857] dark:text-[#6EE7B7] shrink-0">
                          Play
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

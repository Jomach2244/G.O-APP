'use client';

import React from 'react';
import { ChevronRight, GraduationCap } from 'lucide-react';
import { SchoolClass, CourseTerm } from '@/lib/types';

interface BreadcrumbNavProps {
  selectedClass: SchoolClass | null;
  selectedTerm: CourseTerm | null;
  selectedWeek: number | null;
  activeLessonTitle?: string | null;
  onNavigateToClasses: () => void;
  onNavigateToTerms: () => void;
  onNavigateToWeeks: () => void;
  onNavigateToLessons: () => void;
}

export default function BreadcrumbNav({
  selectedClass,
  selectedTerm,
  selectedWeek,
  activeLessonTitle,
  onNavigateToClasses,
  onNavigateToTerms,
  onNavigateToWeeks,
  onNavigateToLessons,
}: BreadcrumbNavProps) {
  if (!selectedClass) {
    return null;
  }

  return (
    <nav
      aria-label="Course Step Trail"
      className="flex items-center gap-1 text-xs text-[#6B607C] bg-white px-2.5 py-1.5 rounded-2xl border border-[#E4DFEF] overflow-x-auto no-scrollbar whitespace-nowrap"
    >
      <button
        onClick={onNavigateToClasses}
        className="inline-flex items-center gap-1 font-semibold hover:text-[#6D28D9] rounded-xl px-2 py-1 text-[#6B607C] hover:bg-[#F6F4FB] cursor-pointer shrink-0 transition-colors"
      >
        <GraduationCap className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
        <span>Classes</span>
      </button>

      {selectedClass && (
        <>
          <ChevronRight className="w-3.5 h-3.5 text-[#D8D0E8] shrink-0" />
          <button
            onClick={onNavigateToTerms}
            className={`inline-flex items-center font-semibold rounded-xl px-2 py-1 cursor-pointer shrink-0 transition-colors ${
              selectedClass && !selectedTerm
                ? 'text-[#0284C7] bg-[#E0F2FE] font-bold'
                : 'text-[#6B607C] hover:bg-[#F6F4FB] hover:text-[#1E162B]'
            }`}
          >
            {selectedClass.name}
          </button>
        </>
      )}

      {selectedClass && selectedTerm && (
        <>
          <ChevronRight className="w-3.5 h-3.5 text-[#D8D0E8] shrink-0" />
          <button
            onClick={onNavigateToWeeks}
            className={`inline-flex items-center font-semibold rounded-xl px-2 py-1 cursor-pointer shrink-0 transition-colors ${
              selectedTerm && selectedWeek === null
                ? 'text-[#0284C7] bg-[#E0F2FE] font-bold'
                : 'text-[#6B607C] hover:bg-[#F6F4FB] hover:text-[#1E162B]'
            }`}
          >
            {selectedTerm.name}
          </button>
        </>
      )}

      {selectedClass && selectedTerm && selectedWeek !== null && (
        <>
          <ChevronRight className="w-3.5 h-3.5 text-[#D8D0E8] shrink-0" />
          <button
            onClick={onNavigateToLessons}
            className={`inline-flex items-center font-semibold rounded-xl px-2 py-1 cursor-pointer shrink-0 transition-colors ${
              selectedWeek !== null && !activeLessonTitle
                ? 'text-[#6D28D9] bg-[#EDE9FE] font-bold'
                : 'text-[#6B607C] hover:bg-[#F6F4FB] hover:text-[#1E162B]'
            }`}
          >
            {selectedWeek === 7 ? 'Mid-Term Break' : `Week ${selectedWeek}`}
          </button>
        </>
      )}
    </nav>
  );
}

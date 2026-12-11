'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import BreadcrumbNav from './BreadcrumbNav';
import ClassSelectionView from './ClassSelectionView';
import TermSelectionView from './TermSelectionView';
import WeeklyCurriculumView from './WeeklyCurriculumView';
import WeeklyLessonsView from './WeeklyLessonsView';
import { SchoolClass, CourseTerm, LastWatchedLesson, ContentItem } from '@/lib/types';
import { SCHOOL_CLASSES, COURSE_TERMS, setCourseLessonsStore } from '@/lib/courseData';
import { FirestoreService } from '@/lib/firestoreService';
import { FirebaseReadyService } from '@/lib/firebase-ready/firebaseService';
import { useAuth } from '@/lib/authContext';

interface CoursePlatformViewProps {
  onRequestAccess: (item: ContentItem) => void;
  onOpenGamesTab?: () => void;
  selectedClassFromParent?: SchoolClass | null;
  resumeLessonFromParent?: LastWatchedLesson | null;
}

export default function CoursePlatformView({
  onRequestAccess,
  onOpenGamesTab,
  selectedClassFromParent,
  resumeLessonFromParent,
}: CoursePlatformViewProps) {
  const [currentView, setCurrentView] = useState<'classes' | 'terms' | 'weeks' | 'lessons'>(() => {
    if (resumeLessonFromParent) return 'lessons';
    if (selectedClassFromParent) return 'terms';
    return 'classes';
  });
  const [selectedClass, setSelectedClass] = useState<SchoolClass | null>(() => {
    if (resumeLessonFromParent) {
      return SCHOOL_CLASSES.find((c) => c.id === resumeLessonFromParent.classId) || SCHOOL_CLASSES[0];
    }
    return selectedClassFromParent || null;
  });
  const [selectedTerm, setSelectedTerm] = useState<CourseTerm | null>(() => {
    if (resumeLessonFromParent) {
      return COURSE_TERMS.find((t) => t.id === resumeLessonFromParent.termId) || COURSE_TERMS[0];
    }
    return null;
  });
  const [selectedWeek, setSelectedWeek] = useState<number | null>(() => {
    return resumeLessonFromParent ? resumeLessonFromParent.weekNumber : null;
  });
  const [initialLessonId, setInitialLessonId] = useState<string | null>(() => {
    return resumeLessonFromParent ? resumeLessonFromParent.lessonId : null;
  });

  const { currentUser } = useAuth();
  const isAuthenticatedActive = Boolean(currentUser?.id && currentUser.status === 'active');
  const [lessonsVersion, setLessonsVersion] = useState(0);

  useEffect(() => {
    if (!isAuthenticatedActive) return;
    let isMounted = true;
    const syncLessons = async () => {
      await Promise.resolve();
      if (!isMounted) return;

      const localLessons = FirebaseReadyService.getCourseLessons();
      if (localLessons && localLessons.length > 0) {
        setCourseLessonsStore(localLessons);
        setLessonsVersion((v) => v + 1);
      }

      const lessons = await FirestoreService.getCourseLessons();
      if (isMounted && lessons && lessons.length > 0) {
        setCourseLessonsStore(lessons);
        FirebaseReadyService.saveCourseLessons(lessons);
        setLessonsVersion((v) => v + 1);
      }
    };

    void syncLessons();

    const handleStorageUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<{ key?: string }>)?.detail;
      if (!detail?.key || detail.key === 'course_lessons' || detail.key === 'all') {
        const latest = FirebaseReadyService.getCourseLessons();
        if (latest) {
          setCourseLessonsStore(latest);
          setLessonsVersion((v) => v + 1);
        }
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('gspeak_storage_update', handleStorageUpdate);
    }

    return () => {
      isMounted = false;
      if (typeof window !== 'undefined') {
        window.removeEventListener('gspeak_storage_update', handleStorageUpdate);
      }
    };
  }, [isAuthenticatedActive]);

  const handleSelectClass = (cls: SchoolClass) => {
    setSelectedClass(cls);
    setSelectedTerm(null);
    setSelectedWeek(null);
    setInitialLessonId(null);
    setCurrentView('terms');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectTerm = (term: CourseTerm) => {
    setSelectedTerm(term);
    setSelectedWeek(null);
    setInitialLessonId(null);
    setCurrentView('weeks');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectWeek = (weekNum: number) => {
    setSelectedWeek(weekNum);
    setInitialLessonId(null);
    setCurrentView('lessons');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResumeLesson = (lastWatched: LastWatchedLesson) => {
    const cls = SCHOOL_CLASSES.find((c) => c.id === lastWatched.classId) || SCHOOL_CLASSES[0];
    const term = COURSE_TERMS.find((t) => t.id === lastWatched.termId) || COURSE_TERMS[0];
    setSelectedClass(cls);
    setSelectedTerm(term);
    setSelectedWeek(lastWatched.weekNumber);
    setInitialLessonId(lastWatched.lessonId);
    setCurrentView('lessons');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateToClasses = () => {
    setSelectedClass(null);
    setSelectedTerm(null);
    setSelectedWeek(null);
    setInitialLessonId(null);
    setCurrentView('classes');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateToTerms = () => {
    if (!selectedClass) return;
    setSelectedTerm(null);
    setSelectedWeek(null);
    setInitialLessonId(null);
    setCurrentView('terms');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateToWeeks = () => {
    if (!selectedClass || !selectedTerm) return;
    setSelectedWeek(null);
    setInitialLessonId(null);
    setCurrentView('weeks');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateToLessons = () => {
    if (!selectedClass || !selectedTerm || selectedWeek === null) return;
    setCurrentView('lessons');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="px-3.5 sm:px-6 py-3 sm:py-5 space-y-4 text-[#1E162B] dark:text-[#F4F1FA]">
      <BreadcrumbNav
        selectedClass={selectedClass}
        selectedTerm={selectedTerm}
        selectedWeek={selectedWeek}
        onNavigateToClasses={handleNavigateToClasses}
        onNavigateToTerms={handleNavigateToTerms}
        onNavigateToWeeks={handleNavigateToWeeks}
        onNavigateToLessons={handleNavigateToLessons}
      />

      <AnimatePresence mode="wait">
        <motion.div
          key={currentView}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.15 }}
        >
          {currentView === 'classes' && (
            <ClassSelectionView
              onSelectClass={handleSelectClass}
              onResumeLesson={handleResumeLesson}
            />
          )}

          {currentView === 'terms' && selectedClass && (
            <TermSelectionView
              selectedClass={selectedClass}
              onBackToClasses={handleNavigateToClasses}
              onSelectTerm={handleSelectTerm}
            />
          )}

          {currentView === 'weeks' && selectedClass && selectedTerm && (
            <WeeklyCurriculumView
              key={`weeks-${lessonsVersion}`}
              selectedClass={selectedClass}
              selectedTerm={selectedTerm}
              onBackToTerms={handleNavigateToTerms}
              onSelectWeek={handleSelectWeek}
            />
          )}

          {currentView === 'lessons' && selectedClass && selectedTerm && selectedWeek !== null && (
            <WeeklyLessonsView
              selectedClass={selectedClass}
              selectedTerm={selectedTerm}
              weekNumber={selectedWeek}
              lessonsVersion={lessonsVersion}
              onBackToCurriculum={handleNavigateToWeeks}
              onRequestAccess={onRequestAccess}
              onOpenGamesTab={onOpenGamesTab}
              initialLessonId={initialLessonId}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

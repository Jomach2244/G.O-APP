'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Film,
  Plus,
  CheckCircle2,
  Trash2,
  Edit2,
  Clock,
  X,
  AlertCircle,
  Youtube,
  Video,
  Globe,
  Download,
  Lock,
  Unlock,
} from 'lucide-react';
import { auth } from '@/lib/firebase';
import {
  AssessmentQuestion,
  CourseLesson,
  DetectedVideoMetadata,
  LegacyQuizQuestion,
  LessonAiMetadata,
  LessonNoteSection,
  SchoolClassId,
  TermId,
  User,
  VocabularyItem,
} from '@/lib/types';
import {
  SCHOOL_CLASSES,
  COURSE_TERMS,
  addCourseLessonToStore,
  removeCourseLessonFromStore,
  recordDeletedCourseLessonId,
  getDeletedCourseLessonIds,
} from '@/lib/courseData';
import { FirebaseReadyService } from '@/lib/firebase-ready/firebaseService';
import {
  FirestoreService,
  extractFriendlyFirestoreError,
  sanitizeSafeUrl,
} from '@/lib/firestoreService';
import {
  isConfiguredNextImageUrl,
  isPlayableVideoSource,
  parseVideoSource,
  toStoredVideoMetadata,
  VideoInspectionResponse,
} from '@/lib/videoUtils';
import AiLessonGeneratorPanel, { ApprovedMaterialsPatch } from './AiLessonGeneratorPanel';
import VideoUrlInputSection from './VideoUrlInputSection';

interface CourseLessonsAdminTabProps {
  currentUser: User | null;
  addToast: (type: 'success' | 'warning' | 'error' | 'info', title: string, message?: string) => void;
  lessonsFromParent?: CourseLesson[];
}

export default function CourseLessonsAdminTab({
  currentUser,
  addToast,
  lessonsFromParent,
}: CourseLessonsAdminTabProps) {
  const [internalLessons, setInternalLessons] = useState<CourseLesson[]>(() =>
    FirebaseReadyService.getCourseLessons()
  );

  // Use parent real-time stream if passed; otherwise maintain own real-time listener with cleanup
  useEffect(() => {
    if (lessonsFromParent) return;
    let isMounted = true;
    const unsub = FirestoreService.subscribeToPublicCatalog(
      true,
      () => {},
      (liveLessons) => {
        if (isMounted) {
          FirebaseReadyService.saveCourseLessons(liveLessons);
          setInternalLessons(liveLessons);
        }
      },
      (err) => {
        console.warn('Course lessons listener error:', err.message);
      }
    );
    return () => {
      isMounted = false;
      unsub();
    };
  }, [lessonsFromParent]);

  const lessons = lessonsFromParent ?? internalLessons;

  // Filters
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedTerm, setSelectedTerm] = useState<string>('all');
  const [selectedWeek, setSelectedWeek] = useState<string>('all');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLesson, setEditingLesson] = useState<CourseLesson | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [togglingLessonId, setTogglingLessonId] = useState<string | null>(null);

  // In-App Delete Confirmation Modal State
  const [deletingLesson, setDeletingLesson] = useState<CourseLesson | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [selectedVideoFile, setSelectedVideoFile] = useState<File | null>(null);
  const [videoMetadata, setVideoMetadata] = useState<DetectedVideoMetadata | undefined>(undefined);
  const [aiMetadata, setAiMetadata] = useState<LessonAiMetadata | undefined>(undefined);
  const [approvedVocabularyItems, setApprovedVocabularyItems] = useState<VocabularyItem[] | undefined>(undefined);
  const [approvedStructuredNotes, setApprovedStructuredNotes] = useState<LessonNoteSection[] | undefined>(undefined);
  const [approvedNotes, setApprovedNotes] = useState<string[] | undefined>(undefined);
  const [approvedAssessmentQuestions, setApprovedAssessmentQuestions] = useState<AssessmentQuestion[] | undefined>(undefined);
  const [approvedQuizQuestions, setApprovedQuizQuestions] = useState<LegacyQuizQuestion[] | undefined>(undefined);

  // Form Fields
  const [formData, setFormData] = useState({
    id: '',
    classId: 'reception-1' as SchoolClassId,
    termId: 'first-term' as TermId,
    weekNumber: 1,
    lessonOrder: 1,
    title: '',
    topic: '',
    description: '',
    videoUrl: '',
    thumbnail: '/images/category_video_lessons.jpg',
    durationMinutes: 10,
    isPremium: false,
    objectivesText: '',
    keyVocabularyText: '',
  });

  const targetAudienceLabel = useMemo(() => {
    const cls = SCHOOL_CLASSES.find((c) => c.id === formData.classId);
    return cls ? `${cls.name} (${cls.stage}, Ages ${cls.ageRange})` : 'Primary English Learner';
  }, [formData.classId]);

  const filteredLessons = useMemo(() => {
    return lessons.filter((l) => {
      if (selectedClass !== 'all' && l.classId !== selectedClass) return false;
      if (selectedTerm !== 'all' && l.termId !== selectedTerm) return false;
      if (selectedWeek !== 'all' && l.weekNumber !== Number(selectedWeek)) return false;
      return true;
    });
  }, [lessons, selectedClass, selectedTerm, selectedWeek]);

  const handleOpenCreateModal = () => {
    const nextId = `les-${Date.now().toString().slice(-6)}`;
    setFormData({
      id: nextId,
      classId: (selectedClass !== 'all' ? selectedClass : 'reception-1') as SchoolClassId,
      termId: (selectedTerm !== 'all' ? selectedTerm : 'first-term') as TermId,
      weekNumber: selectedWeek !== 'all' ? Number(selectedWeek) : 1,
      lessonOrder: 1,
      title: '',
      topic: 'Phonics & Speech',
      description: '',
      videoUrl: '',
      thumbnail: '/images/category_video_lessons.jpg',
      durationMinutes: 10,
      isPremium: false,
      objectivesText: 'Understand the sound\nPractice vocal articulation\nApply in everyday words',
      keyVocabularyText: 'Sound, Phonics, Articulation',
    });
    setSelectedVideoFile(null);
    setVideoMetadata(undefined);
    setAiMetadata(undefined);
    setApprovedVocabularyItems(undefined);
    setApprovedStructuredNotes(undefined);
    setApprovedNotes(undefined);
    setApprovedAssessmentQuestions(undefined);
    setApprovedQuizQuestions(undefined);
    setEditingLesson(null);
    setSaveError('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (lesson: CourseLesson) => {
    setEditingLesson(lesson);
    setSaveError('');
    setFormData({
      id: lesson.id,
      classId: lesson.classId,
      termId: lesson.termId,
      weekNumber: lesson.weekNumber,
      lessonOrder: lesson.lessonOrder,
      title: lesson.title,
      topic: lesson.topic,
      description: lesson.description,
      videoUrl: lesson.videoUrl || '',
      thumbnail: lesson.thumbnail || '/images/category_video_lessons.jpg',
      durationMinutes: lesson.durationMinutes,
      isPremium: lesson.isPremium,
      objectivesText: lesson.objectives?.join('\n') || '',
      keyVocabularyText: lesson.keyVocabulary?.join(', ') || '',
    });
    setSelectedVideoFile(null);
    setVideoMetadata(lesson.videoMetadata);
    setAiMetadata(lesson.aiMetadata);
    setApprovedVocabularyItems(lesson.vocabularyItems);
    setApprovedStructuredNotes(lesson.structuredNotes);
    setApprovedNotes(lesson.notes);
    setApprovedAssessmentQuestions(lesson.assessmentQuestions);
    setApprovedQuizQuestions(lesson.quizQuestions);
    setIsModalOpen(true);
  };

  const handleApplyApprovedMaterials = (patch: ApprovedMaterialsPatch) => {
    setFormData((prev) => ({
      ...prev,
      objectivesText: patch.objectives ? patch.objectives.join('\n') : prev.objectivesText,
      keyVocabularyText: patch.keyVocabulary ? patch.keyVocabulary.join(', ') : prev.keyVocabularyText,
    }));
    if (patch.vocabularyItems) setApprovedVocabularyItems(patch.vocabularyItems);
    if (patch.structuredNotes) setApprovedStructuredNotes(patch.structuredNotes);
    if (patch.notes) setApprovedNotes(patch.notes);
    if (patch.assessmentQuestions) setApprovedAssessmentQuestions(patch.assessmentQuestions);
    if (patch.quizQuestions) setApprovedQuizQuestions(patch.quizQuestions);
  };

  const refreshLessonsFromServer = async () => {
    try {
      const fresh = await FirestoreService.getCourseLessons();
      FirebaseReadyService.saveCourseLessons(fresh);
      if (!lessonsFromParent) {
        setInternalLessons(fresh);
      }
    } catch {
      // Preserve last known consistent store if refresh also fails
    }
  };

  const applySavedLessonLocally = (saved: CourseLesson) => {
    const current = FirebaseReadyService.getCourseLessons();
    const idx = current.findIndex((l) => l.id === saved.id);
    const next = idx >= 0 ? current.map((l) => (l.id === saved.id ? saved : l)) : [saved, ...current];
    FirebaseReadyService.saveCourseLessons(next);
    addCourseLessonToStore(saved);
    if (!lessonsFromParent) {
      setInternalLessons((prev) => {
        const exists = prev.some((l) => l.id === saved.id);
        return exists ? prev.map((l) => (l.id === saved.id ? saved : l)) : [saved, ...prev];
      });
    }
  };

  const applyDeletedLessonLocally = (lessonId: string) => {
    recordDeletedCourseLessonId(lessonId);
    const deleted = getDeletedCourseLessonIds();
    const next = FirebaseReadyService.getCourseLessons().filter(
      (l) => l.id !== lessonId && !deleted.has(l.id)
    );
    FirebaseReadyService.saveCourseLessons(next);
    removeCourseLessonFromStore(lessonId);
    if (!lessonsFromParent) {
      setInternalLessons((prev) => prev.filter((l) => l.id !== lessonId));
    }
  };

  const handleTogglePremium = async (lesson: CourseLesson) => {
    if (togglingLessonId) return;
    if (!currentUser) {
      addToast('error', 'Authentication Required', 'Please sign in as an authorized administrator.');
      return;
    }

    setTogglingLessonId(lesson.id);
    try {
      const updated = await FirestoreService.saveCourseLessonTx(
        { ...lesson, isPremium: !lesson.isPremium },
        currentUser,
        lesson.updatedAt
      );
      applySavedLessonLocally(updated);
      addToast(
        'success',
        updated.isPremium ? 'Marked Premium' : 'Marked Free',
        `"${updated.title}" access tier updated in Firestore.`
      );
    } catch (err) {
      await refreshLessonsFromServer();
      addToast('error', 'Update Failed', extractFriendlyFirestoreError(err));
    } finally {
      setTogglingLessonId(null);
    }
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setSaveError('');

    if (!currentUser) {
      setSaveError('You must be signed in as an authorized administrator to save lessons.');
      return;
    }

    if (!formData.title.trim()) {
      setSaveError('Please enter a title for the video lesson.');
      return;
    }

    setIsSaving(true);
    try {
      const rawVideoInput = formData.videoUrl.trim();
      let effectiveMeta = videoMetadata;
      let parsed = parseVideoSource(rawVideoInput, effectiveMeta);

      // If the URL needs server inspection (e.g., extensionless CDN link) and hasn't been inspected yet, probe it before saving
      if (rawVideoInput && parsed.playbackMethod === 'invalid' && parsed.needsServerInspection && auth.currentUser) {
        try {
          const idToken = await auth.currentUser.getIdToken();
          const res = await fetch('/api/video/inspect', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({ url: rawVideoInput }),
          });
          const inspected = (await res.json()) as VideoInspectionResponse;
          effectiveMeta = toStoredVideoMetadata(parsed, inspected);
          setVideoMetadata(effectiveMeta);
          parsed = parseVideoSource(rawVideoInput, effectiveMeta);
        } catch {
          // Fall through to validation error below
        }
      }

      if (rawVideoInput && (parsed.playbackMethod === 'invalid' || effectiveMeta?.accessible === false)) {
        const msg =
          effectiveMeta?.statusMessage ||
          parsed.errorMessage ||
          'This video URL is invalid, private, or cannot be played.';
        setSaveError(msg);
        addToast('error', 'Invalid Video Link', msg);
        return;
      }

      const validatedVideoUrl = rawVideoInput
        ? sanitizeSafeUrl(parsed.normalizedUrl || parsed.originalUrl || rawVideoInput)
        : '';

      const baseStoredMeta = rawVideoInput ? toStoredVideoMetadata(parsed) : undefined;
      const resolvedVideoMetadata: DetectedVideoMetadata | undefined = baseStoredMeta
        ? effectiveMeta && effectiveMeta.normalizedUrl === baseStoredMeta.normalizedUrl
          ? { ...baseStoredMeta, ...effectiveMeta }
          : baseStoredMeta
        : undefined;

      const candidateParsedThumb =
        resolvedVideoMetadata?.thumbnailUrl || parsed.thumbnailUrl;
      const safeParsedThumb = isConfiguredNextImageUrl(candidateParsedThumb)
        ? candidateParsedThumb
        : undefined;

      const resolvedThumbnail =
        formData.thumbnail.trim() && formData.thumbnail !== '/images/category_video_lessons.jpg'
          ? sanitizeSafeUrl(formData.thumbnail)
          : safeParsedThumb || '/images/category_video_lessons.jpg';

      const objectives = formData.objectivesText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      const keyVocabulary = formData.keyVocabularyText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const targetLesson: CourseLesson = {
        ...(editingLesson || {}),
        id: formData.id || `les-${Date.now().toString().slice(-6)}`,
        classId: formData.classId,
        termId: formData.termId,
        weekNumber: Number(formData.weekNumber),
        lessonOrder: Number(formData.lessonOrder),
        lessonNumber: Number(formData.lessonOrder),
        title: formData.title.trim(),
        slug: formData.title
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, ''),
        topic: formData.topic.trim() || 'General English',
        description:
          formData.description.trim() || 'Weekly school curriculum English video lesson.',
        thumbnail: resolvedThumbnail,
        videoUrl: validatedVideoUrl,
        videoMetadata: resolvedVideoMetadata,
        durationMinutes: Math.max(1, Number(formData.durationMinutes) || 10),
        durationSeconds: Math.max(60, (Number(formData.durationMinutes) || 10) * 60),
        isPremium: formData.isPremium,
        isPublished: true,
        objectives: objectives.length > 0 ? objectives : ['Master oral clarity and pronunciation.'],
        keyVocabulary,
        vocabularyItems: approvedVocabularyItems,
        structuredNotes: approvedStructuredNotes,
        notes: approvedNotes,
        assessmentQuestions: approvedAssessmentQuestions,
        quizQuestions: approvedQuizQuestions,
        aiMetadata,
        createdAt: editingLesson?.createdAt || new Date().toISOString(),
        updatedAt: editingLesson?.updatedAt,
      };

      const saved = await FirestoreService.saveCourseLessonTx(
        targetLesson,
        currentUser,
        editingLesson?.updatedAt
      );

      applySavedLessonLocally(saved);
      setIsModalOpen(false);
      setEditingLesson(null);

      addToast(
        'success',
        editingLesson ? 'Lesson Updated' : 'Lesson Published',
        `Saved for ${SCHOOL_CLASSES.find((c) => c.id === saved.classId)?.name} · Week ${saved.weekNumber}`
      );
    } catch (err) {
      await refreshLessonsFromServer();
      const friendly = extractFriendlyFirestoreError(err, 'Could not save lesson to Firestore.');
      setSaveError(friendly);
      addToast('error', 'Save Failed', friendly);
    } finally {
      setIsSaving(false);
    }
  };

  const confirmDeleteLesson = async () => {
    if (!deletingLesson || isDeleting) return;
    if (!currentUser) {
      addToast(
        'error',
        'Authentication Required',
        'You must be signed in as an authorized administrator to delete lessons.'
      );
      return;
    }

    const lessonToDelete = deletingLesson;
    setIsDeleting(true);

    try {
      await FirestoreService.deleteCourseLessonTx(lessonToDelete.id, currentUser);
      applyDeletedLessonLocally(lessonToDelete.id);
      setDeletingLesson(null);
      addToast(
        'success',
        'Lesson Deleted',
        `Removed "${lessonToDelete.title}" from Cloud Firestore.`
      );
    } catch (err) {
      await refreshLessonsFromServer();
      const friendly = extractFriendlyFirestoreError(err, 'Could not delete lesson from Firestore.');
      addToast('error', 'Delete Failed', friendly);
    } finally {
      setIsDeleting(false);
    }
  };

  const playableVideoCount = useMemo(
    () =>
      lessons.filter((l) => isPlayableVideoSource(parseVideoSource(l.videoUrl, l.videoMetadata)))
        .length,
    [lessons]
  );

  return (
    <div className="space-y-5 text-[#1E162B] dark:text-[#F4F1FA]">
      {/* App-Style Header Surface */}
      <div className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#6D28D9] dark:text-[#C4B5FD]">
              16 Classes · 3 Terms · 10 Weeks
            </div>
            <h2 className="font-display font-extrabold text-xl sm:text-2xl text-[#1E162B] dark:text-[#F4F1FA] mt-0.5">
              Curriculum Lesson Manager
            </h2>
            <p className="text-xs text-[#6B607C] dark:text-[#A79BBF] mt-0.5 max-w-xl leading-relaxed">
              Add YouTube, Vimeo, Google Drive, Dropbox, Loom, direct MP4/WebM streams, and weekly drills across Reception 1 to Year 12.
            </p>
          </div>

          <button
            onClick={handleOpenCreateModal}
            className="px-4 py-2.5 min-h-[44px] bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-bold rounded-2xl border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-[3px] transition-all inline-flex items-center justify-center gap-2 shrink-0 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Weekly Lesson</span>
          </button>
        </div>

        {/* Clean 4-column Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-[#F0EDF8] dark:border-[#26203B]">
          <div className="p-3 rounded-2xl bg-[#F6F4FB] dark:bg-[#221C36]">
            <div className="text-[11px] font-semibold text-[#6B607C] dark:text-[#A79BBF]">School Classes</div>
            <div className="font-display font-extrabold text-lg text-[#1E162B] dark:text-[#F4F1FA] font-mono tabular-nums mt-0.5">
              16
            </div>
          </div>
          <div className="p-3 rounded-2xl bg-[#F6F4FB] dark:bg-[#221C36]">
            <div className="text-[11px] font-semibold text-[#6B607C] dark:text-[#A79BBF]">Total Lessons</div>
            <div className="font-display font-extrabold text-lg text-[#6D28D9] dark:text-[#C4B5FD] font-mono tabular-nums mt-0.5">
              {lessons.length}
            </div>
          </div>
          <div className="p-3 rounded-2xl bg-[#F6F4FB] dark:bg-[#221C36]">
            <div className="text-[11px] font-semibold text-[#6B607C] dark:text-[#A79BBF]">Playable Videos</div>
            <div className="font-display font-extrabold text-lg text-[#E11D48] dark:text-[#FDA4AF] font-mono tabular-nums mt-0.5">
              {playableVideoCount}
            </div>
          </div>
          <div className="p-3 rounded-2xl bg-[#F6F4FB] dark:bg-[#221C36]">
            <div className="text-[11px] font-semibold text-[#6B607C] dark:text-[#A79BBF]">Weekly Slot</div>
            <div className="font-display font-extrabold text-lg text-[#059669] dark:text-[#6EE7B7] font-mono tabular-nums mt-0.5">
              W1–W10
            </div>
          </div>
        </div>
      </div>

      {/* Curriculum Filters */}
      <div className="bg-white dark:bg-[#171324] rounded-2xl border border-[#E4DFEF] dark:border-[#2E2646] p-3.5 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="w-full min-h-[40px] px-3 py-2 bg-[#F6F4FB] dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl font-semibold text-[#1E162B] dark:text-[#F4F1FA] focus:outline-none focus:border-[#6D28D9] dark:focus:border-[#A78BFA]"
          >
            <option value="all">All 16 Classes</option>
            {SCHOOL_CLASSES.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.order}. {cls.name} ({cls.stage})
              </option>
            ))}
          </select>

          <select
            value={selectedTerm}
            onChange={(e) => setSelectedTerm(e.target.value)}
            className="w-full min-h-[40px] px-3 py-2 bg-[#F6F4FB] dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl font-semibold text-[#1E162B] dark:text-[#F4F1FA] focus:outline-none focus:border-[#6D28D9] dark:focus:border-[#A78BFA]"
          >
            <option value="all">All Terms</option>
            {COURSE_TERMS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            value={selectedWeek}
            onChange={(e) => setSelectedWeek(e.target.value)}
            className="w-full min-h-[40px] px-3 py-2 bg-[#F6F4FB] dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl font-semibold text-[#1E162B] dark:text-[#F4F1FA] focus:outline-none focus:border-[#6D28D9] dark:focus:border-[#A78BFA]"
          >
            <option value="all">All Weeks</option>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((w) => (
              <option key={w} value={w}>
                Week {w} {w === 7 ? '(Break)' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Lessons List */}
      <div className="bg-white dark:bg-[#171324] rounded-3xl border border-[#E4DFEF] dark:border-[#2E2646] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#F0EDF8] dark:border-[#26203B] flex items-center justify-between text-xs">
          <span className="font-bold text-[#1E162B] dark:text-[#F4F1FA] font-mono tabular-nums">
            {filteredLessons.length} / {lessons.length} Lessons
          </span>
          <span className="text-[#6B607C] dark:text-[#A79BBF] truncate">
            {selectedClass !== 'all' ? `${SCHOOL_CLASSES.find((c) => c.id === selectedClass)?.name}` : 'All Classes'}
            {selectedTerm !== 'all' ? ` · ${COURSE_TERMS.find((t) => t.id === selectedTerm)?.name}` : ''}
            {selectedWeek !== 'all' ? ` · Week ${selectedWeek}` : ''}
          </span>
        </div>

        {filteredLessons.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <Film className="w-10 h-10 text-[#C4B5FD] dark:text-[#6D28D9] mx-auto" />
            <h4 className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA]">
              No lessons in this curriculum slot
            </h4>
            <p className="text-xs text-[#6B607C] dark:text-[#A79BBF] max-w-sm mx-auto">
              Add a new lesson with a YouTube link or video stream for this class, term, and week.
            </p>
            <button
              onClick={handleOpenCreateModal}
              className="px-4 py-2.5 bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-bold rounded-xl border-b-3 border-[#4C1D95] cursor-pointer"
            >
              Add Lesson for This Slot
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#F0EDF8] dark:divide-[#26203B] text-xs">
            {filteredLessons.map((les) => {
              const cls = SCHOOL_CLASSES.find((c) => c.id === les.classId);
              const term = COURSE_TERMS.find((t) => t.id === les.termId);
              const vidSrc = parseVideoSource(les.videoUrl, les.videoMetadata);
              const isBusy = togglingLessonId === les.id;

              return (
                <div
                  key={les.id}
                  className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 hover:bg-[#FAF9FD] dark:hover:bg-[#1F1A30] transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-2xl bg-[#EDE9FE] dark:bg-[#2E1F5E] text-[#6D28D9] dark:text-[#C4B5FD] flex items-center justify-center font-display font-extrabold text-xs shrink-0 font-mono tabular-nums">
                      W{les.weekNumber}
                    </div>

                    <div className="min-w-0 space-y-0.5 flex-1">
                      <div className="text-[11px] font-semibold text-[#6B607C] dark:text-[#A79BBF] truncate">
                        {cls?.name || les.classId} · {term?.name || les.termId} ·{' '}
                        <span className={les.isPremium ? 'text-amber-700 dark:text-[#FCD34D] font-bold' : 'text-[#059669] dark:text-[#6EE7B7] font-bold'}>
                          {les.isPremium ? 'Premium' : 'Free'}
                        </span>
                      </div>

                      <div className="font-display font-bold text-sm text-[#1E162B] dark:text-[#F4F1FA] truncate">
                        {les.title}
                      </div>

                      <div className="flex items-center gap-2 text-[11px] text-[#6B607C] dark:text-[#A79BBF] flex-wrap">
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Clock className="w-3 h-3" />
                          {les.durationMinutes}m
                        </span>
                        <span>·</span>
                        <span className="truncate">{les.topic}</span>
                        <span>·</span>
                        {vidSrc.provider === 'youtube' ? (
                          <span className="inline-flex items-center gap-1 font-bold text-[#E11D48] dark:text-[#FDA4AF]">
                            <Youtube className="w-3.5 h-3.5" />
                            <span>YouTube</span>
                          </span>
                        ) : vidSrc.playbackMethod === 'direct_video' ? (
                          <span className="inline-flex items-center gap-1 font-bold text-[#0284C7] dark:text-[#7DD3FC]">
                            <Video className="w-3.5 h-3.5" />
                            <span>{vidSrc.providerLabel}</span>
                          </span>
                        ) : vidSrc.playbackMethod === 'embed_iframe' ? (
                          <span className="inline-flex items-center gap-1 font-bold text-[#6D28D9] dark:text-[#C4B5FD]">
                            <Globe className="w-3.5 h-3.5" />
                            <span>{vidSrc.providerLabel}</span>
                          </span>
                        ) : vidSrc.playbackMethod === 'download_only' ? (
                          <span className="inline-flex items-center gap-1 font-bold text-amber-700 dark:text-[#FCD34D]">
                            <Download className="w-3.5 h-3.5" />
                            <span>{vidSrc.providerLabel}</span>
                          </span>
                        ) : vidSrc.playbackMethod === 'invalid' ? (
                          <span className="inline-flex items-center gap-1 font-bold text-rose-600 dark:text-rose-300">
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>Invalid Link</span>
                          </span>
                        ) : (
                          <span className="text-[#6B607C] dark:text-[#A79BBF]">Audio / Slides</span>
                        )}
                        {les.aiMetadata?.status && les.aiMetadata.status !== 'idle' && (
                          <>
                            <span>·</span>
                            <span
                              className={`font-bold ${
                                les.aiMetadata.status === 'approved'
                                  ? 'text-[#059669] dark:text-[#6EE7B7]'
                                  : les.aiMetadata.status === 'failed'
                                  ? 'text-[#E11D48] dark:text-[#FDA4AF]'
                                  : 'text-[#6D28D9] dark:text-[#C4B5FD]'
                              }`}
                            >
                              AI {les.aiMetadata.status === 'approved' ? 'Ready' : les.aiMetadata.status}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0 pl-13 sm:pl-0">
                    <button
                      onClick={() => handleTogglePremium(les)}
                      disabled={isBusy}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer disabled:opacity-50 ${
                        les.isPremium
                          ? 'bg-[#FEF3C7] dark:bg-[#78350F]/45 text-[#B45309] dark:text-[#FCD34D]'
                          : 'bg-[#D1FAE5] dark:bg-[#064E3B]/45 text-[#047857] dark:text-[#6EE7B7]'
                      }`}
                      title="Toggle Free / Premium access"
                    >
                      {les.isPremium ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                      <span>{isBusy ? 'Saving...' : les.isPremium ? 'Premium' : 'Free'}</span>
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleOpenEditModal(les)}
                        className="w-9 h-9 text-[#6B607C] dark:text-[#A79BBF] hover:text-[#6D28D9] dark:hover:text-[#C4B5FD] hover:bg-[#EDE9FE] dark:hover:bg-[#2E1F5E] rounded-xl transition-colors flex items-center justify-center cursor-pointer"
                        title="Edit Lesson"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setDeletingLesson(les)}
                        className="w-9 h-9 text-[#6B607C] dark:text-[#A79BBF] hover:text-[#E11D48] dark:hover:text-[#FDA4AF] hover:bg-rose-50 dark:hover:bg-[#881337]/40 rounded-xl transition-colors flex items-center justify-center cursor-pointer"
                        title="Delete Lesson"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Upload / Edit Lesson Bottom-Sheet Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 dark:bg-black/75 backdrop-blur-xs"
          onClick={() => !isSaving && setIsModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-2xl bg-white dark:bg-[#171324] rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] overflow-hidden max-h-[92dvh] flex flex-col"
          >
            <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#FAF9FD] dark:bg-[#120F1D]">
              <div className="w-10 h-1 bg-[#D8D0E8] dark:bg-[#3D325B] rounded-full" />
            </div>

            {/* Modal Header */}
            <div className="px-5 py-3.5 border-b border-[#E4DFEF] dark:border-[#2E2646] bg-[#FAF9FD] dark:bg-[#120F1D] flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-display font-extrabold text-[#1E162B] dark:text-[#F4F1FA] text-base">
                  {editingLesson ? 'Edit Course Lesson' : 'Upload Course Lesson'}
                </h3>
                <p className="text-[11px] text-[#6B607C] dark:text-[#A79BBF]">
                  Supports YouTube, Vimeo, Google Drive, Dropbox, Loom, direct MP4/WebM &amp; embeds
                </p>
              </div>
              <button
                onClick={() => !isSaving && setIsModalOpen(false)}
                className="w-9 h-9 text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA] hover:bg-[#F0EDF8] dark:hover:bg-[#221C36] rounded-xl flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body Form */}
            <form onSubmit={handleSaveLesson} className="p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 overflow-y-auto flex-1 text-xs">
              {saveError && (
                <div className="p-3 bg-[#FFE4E6] dark:bg-[#881337]/40 border-2 border-rose-200 dark:border-[#BE123C]/60 text-rose-900 dark:text-[#FDA4AF] rounded-2xl flex items-start gap-2 font-semibold">
                  <AlertCircle className="w-4 h-4 text-[#E11D48] dark:text-[#FDA4AF] shrink-0 mt-0.5" />
                  <span>{saveError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Target Class</label>
                  <select
                    value={formData.classId}
                    onChange={(e) => setFormData({ ...formData, classId: e.target.value as SchoolClassId })}
                    className="w-full px-3 py-2.5 bg-[#F6F4FB] dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] focus:outline-none focus:border-[#6D28D9] dark:focus:border-[#A78BFA]"
                    required
                  >
                    {SCHOOL_CLASSES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.order}. {c.name} ({c.stage})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Academic Term</label>
                  <select
                    value={formData.termId}
                    onChange={(e) => setFormData({ ...formData, termId: e.target.value as TermId })}
                    className="w-full px-3 py-2.5 bg-[#F6F4FB] dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] focus:outline-none focus:border-[#6D28D9] dark:focus:border-[#A78BFA]"
                    required
                  >
                    {COURSE_TERMS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Week (1 – 10)</label>
                  <select
                    value={formData.weekNumber}
                    onChange={(e) => setFormData({ ...formData, weekNumber: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 bg-[#F6F4FB] dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] focus:outline-none focus:border-[#6D28D9] dark:focus:border-[#A78BFA]"
                    required
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((w) => (
                      <option key={w} value={w}>
                        Week {w} {w === 7 ? '— Mid-Term Break' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Lesson Order in Week</label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={formData.lessonOrder}
                    onChange={(e) => setFormData({ ...formData, lessonOrder: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] font-mono focus:outline-none focus:border-[#6D28D9] dark:focus:border-[#A78BFA]"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Lesson Title</label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="e.g. Master the Long 'a' Vowel Sound"
                    className="w-full px-3 py-2.5 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#6B607C] dark:placeholder:text-[#A79BBF] focus:outline-none focus:border-[#6D28D9] dark:focus:border-[#A78BFA]"
                    required
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Topic</label>
                  <input
                    type="text"
                    value={formData.topic}
                    onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
                    placeholder="e.g. Phonics & Speech"
                    className="w-full px-3 py-2.5 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#6B607C] dark:placeholder:text-[#A79BBF] focus:outline-none focus:border-[#6D28D9] dark:focus:border-[#A78BFA]"
                  />
                </div>
              </div>

              {/* Multi-Provider Video URL + Duration + Verification Preview */}
              <div className="space-y-3">
                <VideoUrlInputSection
                  value={formData.videoUrl}
                  onChange={(nextUrl) => setFormData((prev) => ({ ...prev, videoUrl: nextUrl }))}
                  videoMetadata={videoMetadata}
                  onChangeVideoMetadata={setVideoMetadata}
                  titleForPreview={formData.title}
                  currentThumbnail={formData.thumbnail}
                  onSuggestThumbnail={(thumbUrl) =>
                    setFormData((prev) => ({ ...prev, thumbnail: thumbUrl }))
                  }
                  onSuggestDuration={(mins) =>
                    setFormData((prev) => ({ ...prev, durationMinutes: mins }))
                  }
                  addToast={addToast}
                />

                <div className="max-w-[200px]">
                  <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">
                    Duration (Mins)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="180"
                    value={formData.durationMinutes}
                    onChange={(e) => setFormData({ ...formData, durationMinutes: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] font-mono focus:outline-none focus:border-[#6D28D9] dark:focus:border-[#A78BFA]"
                    required
                  />
                </div>

                <AiLessonGeneratorPanel
                  lessonId={formData.id || 'draft-lesson'}
                  lessonTitle={formData.title}
                  topic={formData.topic}
                  targetAudienceLevel={targetAudienceLabel}
                  videoUrl={formData.videoUrl}
                  onChangeVideoUrl={(nextUrl) => {
                    setFormData((prev) => ({ ...prev, videoUrl: nextUrl }));
                    setVideoMetadata(undefined);
                  }}
                  selectedFile={selectedVideoFile}
                  onSelectFile={setSelectedVideoFile}
                  aiMetadata={aiMetadata}
                  onChangeAiMetadata={setAiMetadata}
                  onApplyApprovedSections={handleApplyApprovedMaterials}
                  currentUser={currentUser}
                  addToast={addToast}
                />
              </div>

              <div>
                <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">Description</label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Describe the sounds and skills taught in this lesson..."
                  className="w-full px-3 py-2.5 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#6B607C] dark:placeholder:text-[#A79BBF] focus:outline-none focus:border-[#6D28D9] dark:focus:border-[#A78BFA]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">
                  Learning Objectives (One per line)
                </label>
                <textarea
                  rows={3}
                  value={formData.objectivesText}
                  onChange={(e) => setFormData({ ...formData, objectivesText: e.target.value })}
                  className="w-full px-3 py-2.5 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] font-mono text-[11px] focus:outline-none focus:border-[#6D28D9] dark:focus:border-[#A78BFA]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#1E162B] dark:text-[#F4F1FA] mb-1">
                  Key Vocabulary (Comma-separated)
                </label>
                <input
                  type="text"
                  value={formData.keyVocabularyText}
                  onChange={(e) => setFormData({ ...formData, keyVocabularyText: e.target.value })}
                  placeholder="Bake, Cake, Lake, Rain"
                  className="w-full px-3 py-2.5 bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] rounded-xl text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#6B607C] dark:placeholder:text-[#A79BBF] focus:outline-none focus:border-[#6D28D9] dark:focus:border-[#A78BFA]"
                />
              </div>

              <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isPremium}
                  onChange={(e) => setFormData({ ...formData, isPremium: e.target.checked })}
                  className="rounded border-[#E4DFEF] dark:border-[#3D325B] text-[#6D28D9] focus:ring-[#6D28D9]"
                />
                <span className="font-semibold text-[#1E162B] dark:text-[#F4F1FA]">
                  Require Approved Access / Subscription (Premium lesson)
                </span>
              </label>

              <div className="pt-4 border-t border-[#F0EDF8] dark:border-[#26203B] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsModalOpen(false)}
                  className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 bg-[#F6F4FB] dark:bg-[#221C36] hover:bg-[#EDE9FE] dark:hover:bg-[#2E1F5E] text-[#1E162B] dark:text-[#F4F1FA] font-bold rounded-xl cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-[#6D28D9] hover:bg-[#5B21B6] disabled:opacity-60 text-white font-bold rounded-xl border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-[2px] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isSaving ? 'Saving to Firestore...' : editingLesson ? 'Save Changes' : 'Publish Lesson'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingLesson && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 dark:bg-black/75 backdrop-blur-xs"
          onClick={() => !isDeleting && setDeletingLesson(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md bg-white dark:bg-[#171324] rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4"
          >
            <div className="sm:hidden -mt-2 mb-1 flex justify-center">
              <div className="w-10 h-1 bg-[#D8D0E8] dark:bg-[#3D325B] rounded-full" />
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-[#881337]/40 text-[#E11D48] dark:text-[#FDA4AF] flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="space-y-1 min-w-0 flex-1">
                <h3 className="font-display font-bold text-[#1E162B] dark:text-[#F4F1FA] text-base">
                  Delete Course Lesson?
                </h3>
                <p className="text-xs text-[#6B607C] dark:text-[#A79BBF] leading-relaxed">
                  Permanently remove <strong className="text-[#1E162B] dark:text-[#F4F1FA]">&ldquo;{deletingLesson.title}&rdquo;</strong> from Week {deletingLesson.weekNumber}?
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeletingLesson(null)}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 text-xs font-bold text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA] bg-[#F6F4FB] dark:bg-[#221C36] rounded-xl cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmDeleteLesson}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 bg-[#E11D48] hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl border-b-4 border-rose-900 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeleting ? 'Deleting...' : 'Delete Lesson'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

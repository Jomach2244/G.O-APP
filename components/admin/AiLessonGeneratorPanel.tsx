'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Upload,
  Loader2,
  CheckCircle2,
  RefreshCw,
  AlertTriangle,
  AlertCircle,
  ListChecks,
  BookOpen,
  FileText,
  HelpCircle,
  Plus,
  Trash2,
  Check,
  Film,
} from 'lucide-react';
import { auth } from '@/lib/firebase';
import {
  AssessmentQuestion,
  AssessmentQuestionType,
  LegacyQuizQuestion,
  LessonAiDraftPayload,
  LessonAiMetadata,
  LessonAiSectionApprovals,
  LessonNoteSection,
  User,
  VocabularyItem,
} from '@/lib/types';
import { computeVideoVersionHash } from '@/lib/videoVersion';
import {
  isSupportedUploadMediaFile,
  MAX_VIDEO_UPLOAD_BYTES,
  uploadLessonVideoToStorage,
} from '@/lib/videoUpload';

type ReviewSection = 'objectives' | 'vocabulary' | 'notes' | 'quiz';

export interface ApprovedMaterialsPatch {
  objectives?: string[];
  vocabularyItems?: VocabularyItem[];
  keyVocabulary?: string[];
  structuredNotes?: LessonNoteSection[];
  notes?: string[];
  assessmentQuestions?: AssessmentQuestion[];
  quizQuestions?: LegacyQuizQuestion[];
}

interface AiLessonGeneratorPanelProps {
  lessonId: string;
  lessonTitle: string;
  topic: string;
  targetAudienceLevel: string;
  videoUrl: string;
  onChangeVideoUrl: (nextUrl: string) => void;
  selectedFile: File | null;
  onSelectFile: (file: File | null) => void;
  aiMetadata?: LessonAiMetadata;
  onChangeAiMetadata: (nextMeta: LessonAiMetadata) => void;
  onApplyApprovedSections: (patch: ApprovedMaterialsPatch) => void;
  currentUser: User | null;
  addToast: (type: 'success' | 'warning' | 'error' | 'info', title: string, message?: string) => void;
}

const DEFAULT_APPROVALS: LessonAiSectionApprovals = {
  objectives: false,
  vocabulary: false,
  notes: false,
  quiz: false,
};

export function toLegacyQuizQuestions(questions: AssessmentQuestion[]): LegacyQuizQuestion[] {
  return questions
    .filter((q) => q.type !== 'short_answer' && q.options && q.options.length >= 2)
    .map((q) => ({
      question: q.question,
      options: q.options!,
      correctIndex: typeof q.correctIndex === 'number' ? q.correctIndex : 0,
      explanation: q.explanation,
    }));
}

export function flattenStructuredNotes(sections: LessonNoteSection[]): string[] {
  const flat: string[] = [];
  for (const sec of sections) {
    const prefix = sec.subheading ? `${sec.heading} — ${sec.subheading}` : sec.heading;
    for (const pt of sec.points) {
      flat.push(`${prefix}: ${pt}`);
    }
  }
  return flat;
}

export default function AiLessonGeneratorPanel({
  lessonId,
  lessonTitle,
  topic,
  targetAudienceLevel,
  videoUrl,
  onChangeVideoUrl,
  selectedFile,
  onSelectFile,
  aiMetadata,
  onChangeAiMetadata,
  onApplyApprovedSections,
  currentUser,
  addToast,
}: AiLessonGeneratorPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [storageNote, setStorageNote] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [regeneratingSection, setRegeneratingSection] = useState<ReviewSection | null>(null);
  const [sectionHint, setSectionHint] = useState('');
  const [activeTab, setActiveTab] = useState<ReviewSection>('objectives');

  const fileSignature = selectedFile
    ? `${selectedFile.name}:${selectedFile.size}:${selectedFile.lastModified}`
    : undefined;

  const currentVersionHash = useMemo(
    () =>
      computeVideoVersionHash({
        videoUrl,
        targetAudienceLevel,
        fileSignature,
      }),
    [videoUrl, targetAudienceLevel, fileSignature]
  );

  const hasDraft = Boolean(aiMetadata?.draft);
  const isOutdated = Boolean(
    aiMetadata &&
      aiMetadata.videoVersionHash &&
      aiMetadata.status !== 'idle' &&
      aiMetadata.status !== 'failed' &&
      aiMetadata.videoVersionHash !== currentVersionHash
  );

  const effectiveStatus = isOutdated ? 'outdated' : aiMetadata?.status || 'idle';
  const draft = aiMetadata?.draft;
  const approvals = aiMetadata?.sectionApprovals || DEFAULT_APPROVALS;
  const allSectionsApproved = Boolean(
    hasDraft && approvals.objectives && approvals.vocabulary && approvals.notes && approvals.quiz
  );

  const buildApprovedPatchFromDraft = (
    sourceDraft: LessonAiDraftPayload,
    nextApprovals: LessonAiSectionApprovals
  ): ApprovedMaterialsPatch => {
    const patch: ApprovedMaterialsPatch = {};
    if (nextApprovals.objectives) {
      patch.objectives = sourceDraft.objectives;
    }
    if (nextApprovals.vocabulary) {
      patch.vocabularyItems = sourceDraft.vocabularyItems;
      patch.keyVocabulary = sourceDraft.vocabularyItems.map((v) => v.word);
    }
    if (nextApprovals.notes) {
      patch.structuredNotes = sourceDraft.structuredNotes;
      patch.notes = flattenStructuredNotes(sourceDraft.structuredNotes);
    }
    if (nextApprovals.quiz) {
      patch.assessmentQuestions = sourceDraft.assessmentQuestions;
      patch.quizQuestions = toLegacyQuizQuestions(sourceDraft.assessmentQuestions);
    }
    return patch;
  };

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!isSupportedUploadMediaFile(file)) {
      addToast('error', 'Unsupported File', 'Please select an MP4, WebM, MOV, MP3, or WAV file.');
      return;
    }
    if (file.size > MAX_VIDEO_UPLOAD_BYTES) {
      addToast('error', 'File Too Large', 'Please choose a video file under 95 MB.');
      return;
    }

    onSelectFile(file);
    setStorageNote('');
    setUploadProgress(1);

    try {
      const uploaded = await uploadLessonVideoToStorage(lessonId, file, (pct) => {
        setUploadProgress(pct);
      });
      onChangeVideoUrl(uploaded.downloadUrl);
      setUploadProgress(null);
      setStorageNote(`Uploaded "${file.name}" to Firebase Storage and ready for AI analysis.`);
      addToast('success', 'Video Uploaded', 'Stored video file and linked URL. Run AI analysis when ready.');
    } catch {
      // Storage bucket rules/CORS may not be enabled yet; retain File locally for direct FormData AI analysis
      setUploadProgress(null);
      setStorageNote(
        `Staged "${file.name}" locally (${(file.size / (1024 * 1024)).toFixed(1)} MB) for direct AI analysis.`
      );
      addToast(
        'info',
        'Local Video Staged for AI',
        'Direct AI analysis is ready using your selected file. You can also paste an external MP4/YouTube URL for playback.'
      );
    }
  };

  const handleAnalyzeVideo = async (forceReanalyze = false) => {
    if (isAnalyzing) return;

    if (!videoUrl.trim() && !selectedFile) {
      addToast('warning', 'Video Source Needed', 'Paste a YouTube/video URL or upload a video file first.');
      return;
    }

    if (
      !forceReanalyze &&
      aiMetadata &&
      aiMetadata.draft &&
      aiMetadata.videoVersionHash === currentVersionHash &&
      aiMetadata.status !== 'failed'
    ) {
      addToast(
        'info',
        'Materials Already Match This Video',
        'No changes detected in video or level. Click Re-analyze Video if you want a fresh draft.'
      );
      return;
    }

    const fbUser = auth.currentUser;
    if (!fbUser || !currentUser) {
      addToast('error', 'Authentication Required', 'Sign in as an active administrator to run AI analysis.');
      return;
    }

    setIsAnalyzing(true);
    onChangeAiMetadata({
      ...(aiMetadata || {
        videoVersionHash: currentVersionHash,
        targetAudienceLevel,
        sectionApprovals: DEFAULT_APPROVALS,
      }),
      status: 'analyzing',
      videoVersionHash: currentVersionHash,
      targetAudienceLevel,
      errorMessage: undefined,
    });

    try {
      const idToken = await fbUser.getIdToken();
      let res: Response;

      if (selectedFile) {
        const fd = new FormData();
        fd.append('file', selectedFile);
        fd.append('targetAudienceLevel', targetAudienceLevel);
        fd.append('lessonTitle', lessonTitle);
        fd.append('topic', topic);
        if (videoUrl.trim()) fd.append('videoUrl', videoUrl.trim());

        res = await fetch('/api/ai/analyze-lesson', {
          method: 'POST',
          headers: { Authorization: `Bearer ${idToken}` },
          body: fd,
        });
      } else {
        res = await fetch('/api/ai/analyze-lesson', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            videoUrl: videoUrl.trim(),
            targetAudienceLevel,
            lessonTitle,
            topic,
          }),
        });
      }

      const data = (await res.json()) as {
        success?: boolean;
        error?: string;
        message?: string;
        sourceType?: 'youtube' | 'direct' | 'upload';
        videoVersionHash?: string;
        detectedTopic?: string;
        analysisContext?: string;
        draft?: LessonAiDraftPayload;
      };

      if (!res.ok || !data.success || !data.draft) {
        const errMsg = data.message || 'AI video analysis failed.';
        onChangeAiMetadata({
          status: 'failed',
          videoVersionHash: currentVersionHash,
          sourceUrl: videoUrl.trim() || undefined,
          targetAudienceLevel,
          errorMessage: errMsg,
          sectionApprovals: DEFAULT_APPROVALS,
          draft: aiMetadata?.draft,
        });
        addToast('error', 'Video Analysis Blocked', errMsg);
        return;
      }

      const nextMeta: LessonAiMetadata = {
        status: 'draft',
        videoVersionHash: data.videoVersionHash || currentVersionHash,
        sourceUrl: videoUrl.trim() || undefined,
        sourceType: data.sourceType || (selectedFile ? 'upload' : 'youtube'),
        targetAudienceLevel,
        analysisContext: data.analysisContext,
        detectedTopic: data.detectedTopic,
        generatedAt: new Date().toISOString(),
        errorMessage: undefined,
        sectionApprovals: { ...DEFAULT_APPROVALS },
        draft: data.draft,
      };

      onChangeAiMetadata(nextMeta);
      addToast(
        'success',
        'AI Draft Ready for Review',
        `Generated objectives, ${data.draft.vocabularyItems.length} words, structured notes, and ${data.draft.assessmentQuestions.length} quiz questions. Review and approve before publishing.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error calling AI analyzer.';
      onChangeAiMetadata({
        ...(aiMetadata || {
          videoVersionHash: currentVersionHash,
          targetAudienceLevel,
          sectionApprovals: DEFAULT_APPROVALS,
        }),
        status: 'failed',
        errorMessage: msg,
      });
      addToast('error', 'Analysis Error', msg);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleRegenerateSection = async (section: ReviewSection) => {
    if (regeneratingSection || !aiMetadata?.analysisContext || !draft) return;
    const fbUser = auth.currentUser;
    if (!fbUser) {
      addToast('error', 'Sign In Required', 'Please sign in again.');
      return;
    }

    setRegeneratingSection(section);
    try {
      const idToken = await fbUser.getIdToken();
      const res = await fetch('/api/ai/regenerate-section', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          section,
          analysisContext: aiMetadata.analysisContext,
          targetAudienceLevel,
          lessonTitle,
          topic: aiMetadata.detectedTopic || topic,
          adminHint: sectionHint.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        message?: string;
        objectives?: string[];
        vocabularyItems?: VocabularyItem[];
        structuredNotes?: LessonNoteSection[];
        assessmentQuestions?: AssessmentQuestion[];
      };

      if (!res.ok || !data.success) {
        addToast('error', 'Regeneration Failed', data.message || 'Could not regenerate this section.');
        return;
      }

      const nextDraft: LessonAiDraftPayload = {
        ...draft,
        ...(data.objectives ? { objectives: data.objectives } : {}),
        ...(data.vocabularyItems ? { vocabularyItems: data.vocabularyItems } : {}),
        ...(data.structuredNotes ? { structuredNotes: data.structuredNotes } : {}),
        ...(data.assessmentQuestions ? { assessmentQuestions: data.assessmentQuestions } : {}),
      };

      const nextApprovals: LessonAiSectionApprovals = {
        ...approvals,
        [section]: false,
      };

      onChangeAiMetadata({
        ...aiMetadata,
        status: 'draft',
        sectionApprovals: nextApprovals,
        draft: nextDraft,
      });
      setSectionHint('');
      addToast('info', 'Section Regenerated', 'Review the updated draft and click Approve when ready.');
    } catch (err) {
      addToast('error', 'Regeneration Error', err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setRegeneratingSection(null);
    }
  };

  const updateDraft = (updater: (d: LessonAiDraftPayload) => LessonAiDraftPayload, markDirtySection?: ReviewSection) => {
    if (!aiMetadata || !draft) return;
    const nextDraft = updater(draft);
    const nextApprovals = markDirtySection
      ? { ...approvals, [markDirtySection]: false }
      : approvals;

    const allOk =
      nextApprovals.objectives &&
      nextApprovals.vocabulary &&
      nextApprovals.notes &&
      nextApprovals.quiz;

    onChangeAiMetadata({
      ...aiMetadata,
      status: allOk ? 'approved' : 'draft',
      sectionApprovals: nextApprovals,
      draft: nextDraft,
    });

    if (markDirtySection && approvals[markDirtySection]) {
      // Section approval was reset until admin confirms edited draft
      return;
    }
  };

  const handleApproveSection = (section: ReviewSection) => {
    if (!aiMetadata || !draft) return;
    if (section === 'quiz' && draft.assessmentQuestions.length < 5) {
      addToast('warning', 'At Least 5 Questions Required', 'Add or regenerate so there are at least 5 assessment questions before approving.');
      return;
    }

    const nextApprovals: LessonAiSectionApprovals = {
      ...approvals,
      [section]: true,
    };
    const allOk =
      nextApprovals.objectives &&
      nextApprovals.vocabulary &&
      nextApprovals.notes &&
      nextApprovals.quiz;

    const nextMeta: LessonAiMetadata = {
      ...aiMetadata,
      status: allOk ? 'approved' : 'draft',
      approvedAt: allOk ? new Date().toISOString() : aiMetadata.approvedAt,
      approvedBy: allOk ? currentUser?.displayName || currentUser?.email : aiMetadata.approvedBy,
      sectionApprovals: nextApprovals,
    };
    onChangeAiMetadata(nextMeta);
    onApplyApprovedSections(buildApprovedPatchFromDraft(draft, nextApprovals));
    addToast('success', 'Section Approved & Applied', 'This section is now staged in the student-facing lesson fields.');
  };

  const handleApproveAll = () => {
    if (!aiMetadata || !draft) return;
    if (draft.assessmentQuestions.length < 5) {
      addToast('warning', 'Minimum 5 Questions', 'Ensure at least 5 assessment questions exist before approving all.');
      return;
    }

    const nextApprovals: LessonAiSectionApprovals = {
      objectives: true,
      vocabulary: true,
      notes: true,
      quiz: true,
    };

    const nextMeta: LessonAiMetadata = {
      ...aiMetadata,
      status: 'approved',
      videoVersionHash: currentVersionHash,
      approvedAt: new Date().toISOString(),
      approvedBy: currentUser?.displayName || currentUser?.email || 'Administrator',
      sectionApprovals: nextApprovals,
    };

    onChangeAiMetadata(nextMeta);
    onApplyApprovedSections(buildApprovedPatchFromDraft(draft, nextApprovals));
    addToast(
      'success',
      'All AI Materials Approved',
      'Learning objectives, vocabulary, structured notes, and assessment quiz are applied. Click Save to publish.'
    );
  };

  return (
    <div className="rounded-2xl border-2 border-[#DDD6FE] dark:border-[#4C1D95] bg-[#FAF5FF]/70 dark:bg-[#1B1430] p-3.5 sm:p-4 space-y-3.5">
      {/* Header + Status Indicator */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#6D28D9] text-white flex items-center justify-center shrink-0 shadow-xs">
            <Sparkles className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="font-display font-extrabold text-xs sm:text-sm text-[#1E162B] dark:text-[#F4F1FA]">
                AI Video Lesson Content Studio
              </h4>
              <span
                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wide ${
                  effectiveStatus === 'approved'
                    ? 'bg-[#D1FAE5] dark:bg-[#064E3B]/60 text-[#047857] dark:text-[#6EE7B7]'
                    : effectiveStatus === 'draft'
                    ? 'bg-[#EDE9FE] dark:bg-[#2E1F5E] text-[#5B21B6] dark:text-[#C4B5FD]'
                    : effectiveStatus === 'outdated'
                    ? 'bg-[#FEF3C7] dark:bg-[#78350F]/60 text-[#B45309] dark:text-[#FCD34D]'
                    : effectiveStatus === 'failed'
                    ? 'bg-[#FFE4E6] dark:bg-[#881337]/60 text-[#BE123C] dark:text-[#FDA4AF]'
                    : effectiveStatus === 'analyzing'
                    ? 'bg-[#E0F2FE] dark:bg-[#0C4A6E]/60 text-[#0369A1] dark:text-[#7DD3FC]'
                    : 'bg-white dark:bg-[#221C36] text-[#6B607C] dark:text-[#A79BBF] border border-[#E4DFEF] dark:border-[#3D325B]'
                }`}
              >
                {effectiveStatus === 'approved'
                  ? 'Approved'
                  : effectiveStatus === 'draft'
                  ? 'Draft Ready for Review'
                  : effectiveStatus === 'outdated'
                  ? 'Video Changed — Outdated'
                  : effectiveStatus === 'failed'
                  ? 'Analysis Failed'
                  : effectiveStatus === 'analyzing'
                  ? 'Analyzing Video...'
                  : 'Ready to Analyze'}
              </span>
            </div>
            <p className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] mt-0.5">
              Target level: <strong className="text-[#1E162B] dark:text-[#F4F1FA]">{targetAudienceLevel}</strong> · Drafts remain hidden from students until approved.
            </p>
          </div>
        </div>

        {/* Upload Video File & Run AI Buttons */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime,video/x-m4v,audio/*"
            onChange={handleFilePicked}
            className="hidden"
          />
          <button
            type="button"
            disabled={isAnalyzing || uploadProgress !== null}
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-2 min-h-[38px] bg-white dark:bg-[#221C36] hover:bg-[#EDE9FE] dark:hover:bg-[#2E1F5E] text-[#1E162B] dark:text-[#F4F1FA] border border-[#DDD6FE] dark:border-[#3D325B] rounded-xl text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5 text-[#6D28D9] dark:text-[#C4B5FD]" />
            <span>{uploadProgress !== null ? `Uploading ${uploadProgress}%` : selectedFile ? 'Change File' : 'Upload Video'}</span>
          </button>

          <button
            type="button"
            disabled={isAnalyzing || uploadProgress !== null || (!videoUrl.trim() && !selectedFile)}
            onClick={() => handleAnalyzeVideo(hasDraft)}
            className="px-3.5 py-2 min-h-[38px] bg-[#6D28D9] hover:bg-[#5B21B6] disabled:opacity-50 text-white rounded-xl text-[11px] font-bold border-b-2 border-[#4C1D95] inline-flex items-center gap-1.5 cursor-pointer"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Analyzing Video...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>{hasDraft ? 'Re-analyze Video' : 'Analyze Video & Generate'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Upload / Staged File Info */}
      {(selectedFile || storageNote || uploadProgress !== null) && (
        <div className="px-3 py-2 rounded-xl bg-white/80 dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] text-[11px] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 text-[#1E162B] dark:text-[#F4F1FA]">
            <Film className="w-3.5 h-3.5 text-[#6D28D9] dark:text-[#C4B5FD] shrink-0" />
            <span className="truncate">{storageNote || `Attached file: ${selectedFile?.name}`}</span>
          </div>
          {selectedFile && uploadProgress === null && (
            <button
              type="button"
              onClick={() => {
                onSelectFile(null);
                setStorageNote('');
              }}
              className="text-[11px] font-bold text-[#6B607C] hover:text-[#E11D48] shrink-0 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      )}

      {/* Honest Error Card */}
      {aiMetadata?.status === 'failed' && aiMetadata.errorMessage && (
        <div className="p-3 rounded-xl bg-[#FFE4E6] dark:bg-[#881337]/40 border border-rose-200 dark:border-[#BE123C]/60 text-rose-900 dark:text-[#FDA4AF] text-[11px] flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-[#E11D48] dark:text-[#FDA4AF] shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Video could not be analyzed automatically</div>
              <p className="mt-0.5 leading-relaxed">{aiMetadata.errorMessage}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleAnalyzeVideo(true)}
            className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#221C36] text-[#BE123C] dark:text-[#FDA4AF] font-bold shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Outdated Warning */}
      {isOutdated && hasDraft && (
        <div className="p-3 rounded-xl bg-[#FEF3C7] dark:bg-[#78350F]/45 border border-amber-300 dark:border-amber-700/60 text-amber-900 dark:text-[#FDE68A] text-[11px] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>The video source or class level changed after these materials were generated. Re-analyze to sync with the new video.</span>
          </div>
          <button
            type="button"
            onClick={() => handleAnalyzeVideo(true)}
            className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-bold shrink-0 cursor-pointer"
          >
            Re-analyze
          </button>
        </div>
      )}

      {/* Review & Edit Studio when draft exists */}
      {draft && (
        <div className="bg-white dark:bg-[#141021] rounded-2xl border border-[#E4DFEF] dark:border-[#2E2646] overflow-hidden">
          {/* Sub-header with Detected Topic & Approve All */}
          <div className="px-3.5 py-2.5 bg-[#FAF9FD] dark:bg-[#1A152B] border-b border-[#E4DFEF] dark:border-[#2E2646] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] truncate">
              Detected topic:{' '}
              <strong className="text-[#1E162B] dark:text-[#F4F1FA]">
                {aiMetadata?.detectedTopic || 'Video Content'}
              </strong>
            </div>

            <button
              type="button"
              onClick={handleApproveAll}
              disabled={allSectionsApproved}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 ${
                allSectionsApproved
                  ? 'bg-[#D1FAE5] dark:bg-[#064E3B]/60 text-[#047857] dark:text-[#6EE7B7] cursor-default'
                  : 'bg-[#10B981] hover:bg-[#059669] text-white'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{allSectionsApproved ? 'All Sections Approved' : 'Approve All & Apply to Lesson'}</span>
            </button>
          </div>

          {/* Section Tabs */}
          <div className="px-2 pt-2 bg-[#FAF9FD] dark:bg-[#1A152B] border-b border-[#E4DFEF] dark:border-[#2E2646] flex items-center gap-1 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'objectives', label: 'Objectives', count: draft.objectives.length, icon: ListChecks },
                { id: 'vocabulary', label: 'Vocabulary', count: draft.vocabularyItems.length, icon: BookOpen },
                { id: 'notes', label: 'Notes', count: draft.structuredNotes.length, icon: FileText },
                { id: 'quiz', label: 'Quiz', count: draft.assessmentQuestions.length, icon: HelpCircle },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isApproved = approvals[tab.id];
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-2 rounded-t-xl text-[11px] font-bold inline-flex items-center gap-1.5 border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-white dark:bg-[#141021] border-[#6D28D9] text-[#6D28D9] dark:text-[#C4B5FD]'
                      : 'border-transparent text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  <span className="font-mono text-[10px] opacity-80">({tab.count})</span>
                  {isApproved && <Check className="w-3 h-3 text-[#10B981]" />}
                </button>
              );
            })}
          </div>

          {/* Active Section Toolbar (Hint + Regenerate + Approve Section) */}
          <div className="p-3 border-b border-[#F0EDF8] dark:border-[#26203B] bg-[#F9F8FD] dark:bg-[#171226] flex flex-col sm:flex-row sm:items-center gap-2">
            <input
              type="text"
              value={sectionHint}
              onChange={(e) => setSectionHint(e.target.value)}
              placeholder={`Optional guidance to regenerate ${activeTab}...`}
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] text-[11px] text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#8E82A6]"
            />
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={Boolean(regeneratingSection) || !aiMetadata?.analysisContext}
                onClick={() => handleRegenerateSection(activeTab)}
                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#221C36] hover:bg-[#EDE9FE] dark:hover:bg-[#2E1F5E] border border-[#E4DFEF] dark:border-[#3D325B] text-[11px] font-bold text-[#6D28D9] dark:text-[#C4B5FD] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                {regeneratingSection === activeTab ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <RefreshCw className="w-3 h-3" />
                )}
                <span>Regenerate</span>
              </button>

              <button
                type="button"
                onClick={() => handleApproveSection(activeTab)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                  approvals[activeTab]
                    ? 'bg-[#D1FAE5] dark:bg-[#064E3B]/60 text-[#047857] dark:text-[#6EE7B7]'
                    : 'bg-[#6D28D9] hover:bg-[#5B21B6] text-white'
                }`}
              >
                <CheckCircle2 className="w-3 h-3" />
                <span>{approvals[activeTab] ? 'Approved' : 'Approve Section'}</span>
              </button>
            </div>
          </div>

          {/* Section Editor Content */}
          <div className="p-3.5 space-y-2.5 max-h-[340px] overflow-y-auto text-xs">
            {activeTab === 'objectives' && (
              <div className="space-y-2">
                {draft.objectives.map((obj, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-[#6B607C] w-5 shrink-0">{idx + 1}.</span>
                    <input
                      type="text"
                      value={obj}
                      onChange={(e) => {
                        const val = e.target.value;
                        updateDraft(
                          (d) => ({
                            ...d,
                            objectives: d.objectives.map((o, i) => (i === idx ? val : o)),
                          }),
                          'objectives'
                        );
                      }}
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#F6F4FB] dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] text-[#1E162B] dark:text-[#F4F1FA]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft(
                          (d) => ({ ...d, objectives: d.objectives.filter((_, i) => i !== idx) }),
                          'objectives'
                        )
                      }
                      className="p-1.5 text-[#6B607C] hover:text-[#E11D48] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    updateDraft(
                      (d) => ({ ...d, objectives: [...d.objectives, 'New learning objective'] }),
                      'objectives'
                    )
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-[#F6F4FB] dark:bg-[#221C36] text-[#6D28D9] dark:text-[#C4B5FD] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Objective</span>
                </button>
              </div>
            )}

            {activeTab === 'vocabulary' && (
              <div className="space-y-2.5">
                {draft.vocabularyItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl bg-[#F6F4FB] dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] space-y-1.5"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={item.word}
                        placeholder="Word"
                        onChange={(e) => {
                          const val = e.target.value;
                          updateDraft(
                            (d) => ({
                              ...d,
                              vocabularyItems: d.vocabularyItems.map((v, i) =>
                                i === idx ? { ...v, word: val } : v
                              ),
                            }),
                            'vocabulary'
                          );
                        }}
                        className="w-36 font-bold px-2 py-1 rounded-lg bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#3D325B]"
                      />
                      <input
                        type="text"
                        value={item.definition}
                        placeholder="Simple age-appropriate definition"
                        onChange={(e) => {
                          const val = e.target.value;
                          updateDraft(
                            (d) => ({
                              ...d,
                              vocabularyItems: d.vocabularyItems.map((v, i) =>
                                i === idx ? { ...v, definition: val } : v
                              ),
                            }),
                            'vocabulary'
                          );
                        }}
                        className="flex-1 px-2 py-1 rounded-lg bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#3D325B]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft(
                            (d) => ({
                              ...d,
                              vocabularyItems: d.vocabularyItems.filter((_, i) => i !== idx),
                            }),
                            'vocabulary'
                          )
                        }
                        className="p-1 text-[#6B607C] hover:text-[#E11D48] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={item.example}
                      placeholder="Example sentence"
                      onChange={(e) => {
                        const val = e.target.value;
                        updateDraft(
                          (d) => ({
                            ...d,
                            vocabularyItems: d.vocabularyItems.map((v, i) =>
                              i === idx ? { ...v, example: val } : v
                            ),
                          }),
                          'vocabulary'
                        );
                      }}
                      className="w-full px-2 py-1 rounded-lg bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#3D325B] text-[11px]"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    updateDraft(
                      (d) => ({
                        ...d,
                        vocabularyItems: [
                          ...d.vocabularyItems,
                          { word: 'New word', definition: 'Definition', example: 'Example sentence.' },
                        ],
                      }),
                      'vocabulary'
                    )
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-[#F6F4FB] dark:bg-[#221C36] text-[#6D28D9] dark:text-[#C4B5FD] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Word</span>
                </button>
              </div>
            )}

            {activeTab === 'notes' && (
              <div className="space-y-3">
                {draft.structuredNotes.map((sec, sIdx) => (
                  <div
                    key={sIdx}
                    className="p-2.5 rounded-xl bg-[#F6F4FB] dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={sec.heading}
                        placeholder="Section heading"
                        onChange={(e) => {
                          const val = e.target.value;
                          updateDraft(
                            (d) => ({
                              ...d,
                              structuredNotes: d.structuredNotes.map((s, i) =>
                                i === sIdx ? { ...s, heading: val } : s
                              ),
                            }),
                            'notes'
                          );
                        }}
                        className="flex-1 font-bold px-2 py-1 rounded-lg bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#3D325B]"
                      />
                      <input
                        type="text"
                        value={sec.subheading || ''}
                        placeholder="Subheading (optional)"
                        onChange={(e) => {
                          const val = e.target.value;
                          updateDraft(
                            (d) => ({
                              ...d,
                              structuredNotes: d.structuredNotes.map((s, i) =>
                                i === sIdx ? { ...s, subheading: val || undefined } : s
                              ),
                            }),
                            'notes'
                          );
                        }}
                        className="flex-1 px-2 py-1 rounded-lg bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#3D325B]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft(
                            (d) => ({
                              ...d,
                              structuredNotes: d.structuredNotes.filter((_, i) => i !== sIdx),
                            }),
                            'notes'
                          )
                        }
                        className="p-1 text-[#6B607C] hover:text-[#E11D48] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <textarea
                      rows={Math.max(2, sec.points.length)}
                      value={sec.points.join('\n')}
                      onChange={(e) => {
                        const pts = e.target.value.split('\n');
                        updateDraft(
                          (d) => ({
                            ...d,
                            structuredNotes: d.structuredNotes.map((s, i) =>
                              i === sIdx ? { ...s, points: pts } : s
                            ),
                          }),
                          'notes'
                        );
                      }}
                      placeholder="One study point per line..."
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#3D325B] text-[11px]"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    updateDraft(
                      (d) => ({
                        ...d,
                        structuredNotes: [
                          ...d.structuredNotes,
                          { heading: 'Key Concept', points: ['Summary bullet point'] },
                        ],
                      }),
                      'notes'
                    )
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-[#F6F4FB] dark:bg-[#221C36] text-[#6D28D9] dark:text-[#C4B5FD] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Note Section</span>
                </button>
              </div>
            )}

            {activeTab === 'quiz' && (
              <div className="space-y-3">
                <div className="text-[11px] text-[#6B607C] dark:text-[#A79BBF] flex items-center justify-between">
                  <span>
                    {draft.assessmentQuestions.length} assessment questions (minimum 5 required before approval)
                  </span>
                </div>

                {draft.assessmentQuestions.map((q, qIdx) => (
                  <div
                    key={q.id}
                    className="p-2.5 rounded-xl bg-[#F6F4FB] dark:bg-[#221C36] border border-[#E4DFEF] dark:border-[#3D325B] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-[#6D28D9] dark:text-[#C4B5FD]">
                        Q{qIdx + 1}
                      </span>
                      <select
                        value={q.type}
                        onChange={(e) => {
                          const nextType = e.target.value as AssessmentQuestionType;
                          updateDraft(
                            (d) => ({
                              ...d,
                              assessmentQuestions: d.assessmentQuestions.map((item, i) => {
                                if (i !== qIdx) return item;
                                if (nextType === 'true_false') {
                                  return {
                                    ...item,
                                    type: 'true_false',
                                    options: ['True', 'False'],
                                    correctIndex: 0,
                                    correctAnswer: 'True',
                                  };
                                }
                                if (nextType === 'short_answer') {
                                  return {
                                    ...item,
                                    type: 'short_answer',
                                    options: undefined,
                                    correctIndex: undefined,
                                  };
                                }
                                return {
                                  ...item,
                                  type: 'multiple_choice',
                                  options: item.options && item.options.length >= 2 ? item.options : ['Option A', 'Option B', 'Option C', 'Option D'],
                                  correctIndex: 0,
                                  correctAnswer: item.options?.[0] || 'Option A',
                                };
                              }),
                            }),
                            'quiz'
                          );
                        }}
                        className="px-2 py-1 rounded-lg bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#3D325B] text-[11px] font-semibold"
                      >
                        <option value="multiple_choice">Multiple Choice</option>
                        <option value="true_false">True / False</option>
                        <option value="short_answer">Short Answer</option>
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          updateDraft(
                            (d) => ({
                              ...d,
                              assessmentQuestions: d.assessmentQuestions.filter((_, i) => i !== qIdx),
                            }),
                            'quiz'
                          )
                        }
                        className="p-1 text-[#6B607C] hover:text-[#E11D48] cursor-pointer ml-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <input
                      type="text"
                      value={q.question}
                      onChange={(e) => {
                        const val = e.target.value;
                        updateDraft(
                          (d) => ({
                            ...d,
                            assessmentQuestions: d.assessmentQuestions.map((item, i) =>
                              i === qIdx ? { ...item, question: val } : item
                            ),
                          }),
                          'quiz'
                        );
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#3D325B] font-semibold"
                    />

                    {q.type !== 'short_answer' && q.options ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {q.options.map((opt, optIdx) => (
                          <div key={optIdx} className="flex items-center gap-1.5">
                            <input
                              type="radio"
                              name={`correct-${q.id}`}
                              checked={q.correctIndex === optIdx}
                              onChange={() =>
                                updateDraft(
                                  (d) => ({
                                    ...d,
                                    assessmentQuestions: d.assessmentQuestions.map((item, i) =>
                                      i === qIdx
                                        ? {
                                            ...item,
                                            correctIndex: optIdx,
                                            correctAnswer: item.options?.[optIdx] || opt,
                                          }
                                        : item
                                    ),
                                  }),
                                  'quiz'
                                )
                              }
                            />
                            <input
                              type="text"
                              value={opt}
                              disabled={q.type === 'true_false'}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateDraft(
                                  (d) => ({
                                    ...d,
                                    assessmentQuestions: d.assessmentQuestions.map((item, i) => {
                                      if (i !== qIdx || !item.options) return item;
                                      const nextOpts = item.options.map((o, oi) => (oi === optIdx ? val : o));
                                      return {
                                        ...item,
                                        options: nextOpts,
                                        correctAnswer:
                                          item.correctIndex === optIdx ? val : item.correctAnswer,
                                      };
                                    }),
                                  }),
                                  'quiz'
                                );
                              }}
                              className="flex-1 px-2 py-1 rounded-lg bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#3D325B] text-[11px]"
                            />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <input
                        type="text"
                        value={q.correctAnswer}
                        placeholder="Canonical short answer"
                        onChange={(e) => {
                          const val = e.target.value;
                          updateDraft(
                            (d) => ({
                              ...d,
                              assessmentQuestions: d.assessmentQuestions.map((item, i) =>
                                i === qIdx ? { ...item, correctAnswer: val } : item
                              ),
                            }),
                            'quiz'
                          );
                        }}
                        className="w-full px-2.5 py-1 rounded-lg bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#3D325B] text-[11px]"
                      />
                    )}

                    <input
                      type="text"
                      value={q.explanation}
                      placeholder="Explanation shown after student answers"
                      onChange={(e) => {
                        const val = e.target.value;
                        updateDraft(
                          (d) => ({
                            ...d,
                            assessmentQuestions: d.assessmentQuestions.map((item, i) =>
                              i === qIdx ? { ...item, explanation: val } : item
                            ),
                          }),
                          'quiz'
                        );
                      }}
                      className="w-full px-2.5 py-1 rounded-lg bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#3D325B] text-[11px] text-[#6B607C] dark:text-[#A79BBF]"
                    />
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() =>
                    updateDraft(
                      (d) => ({
                        ...d,
                        assessmentQuestions: [
                          ...d.assessmentQuestions,
                          {
                            id: `q-custom-${Date.now()}`,
                            type: 'multiple_choice',
                            question: 'New comprehension question',
                            options: ['Option A', 'Option B', 'Option C', 'Option D'],
                            correctIndex: 0,
                            correctAnswer: 'Option A',
                            explanation: 'Explanation for the correct answer.',
                          },
                        ],
                      }),
                      'quiz'
                    )
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-[#F6F4FB] dark:bg-[#221C36] text-[#6D28D9] dark:text-[#C4B5FD] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Question</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

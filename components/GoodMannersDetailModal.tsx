'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Heart,
  CheckCircle2,
  XCircle,
  Lock,
  Bookmark,
  Sparkles,
  ArrowRight,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import { ContentItem, ProtectedContent } from '@/lib/types';
import { useAuth } from '@/lib/authContext';
import { FirebaseReadyService } from '@/lib/firebase-ready/firebaseService';
import { soundFx } from '@/lib/soundEffects';

interface GoodMannersDetailModalProps {
  item: ContentItem | null;
  onClose: () => void;
  onRequestAccess: (item: ContentItem) => void;
  onSelectItem: (item: ContentItem) => void;
}

export default function GoodMannersDetailModal({
  item,
  onClose,
  onRequestAccess,
  onSelectItem,
}: GoodMannersDetailModalProps) {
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
  const [reflectionAnswer, setReflectionAnswer] = useState('');
  const [reflectionSaved, setReflectionSaved] = useState(false);

  const [verificationState, setVerificationState] = useState<{
    key: string;
    hasAccess: boolean;
    reason: string;
    protectedPayload: ProtectedContent | null;
  } | null>(null);

  const verificationKey = item
    ? `${item.id}|${currentUser?.id || 'anon'}|${grantedContentAccess
        .filter((g) => g.contentId === item.id)
        .map((g) => g.status)
        .join(',')}`
    : '';

  useEffect(() => {
    let mounted = true;
    if (!item) return;

    const reqKey = verificationKey;
    verifyContentAccess(item.id, item.isPremium)
      .then((res) => {
        if (!mounted) return;
        setReflectionAnswer('');
        setReflectionSaved(false);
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
  }, [item, verificationKey, verifyContentAccess]);

  if (!item) return null;

  const bookmarked = isBookmarked(item.id);
  const completed = isCompleted(item.id);

  const verifyingAccess = Boolean(item.isPremium && verificationState?.key !== verificationKey);
  const serverAccessAllowed = item.isPremium
    ? verificationState?.key === verificationKey
      ? verificationState.hasAccess
      : null
    : true;
  const accessReason = verificationState?.key === verificationKey ? verificationState.reason : '';
  const protectedPayload =
    verificationState?.key === verificationKey ? verificationState.protectedPayload : null;

  // Authoritative gate: both client listener state and server verification must allow access
  const clientAllowed = hasContentAccess(item.id, item.isPremium);
  const isUnlocked = item.isPremium
    ? Boolean(clientAllowed && serverAccessAllowed === true)
    : true;
  const isLocked = !verifyingAccess && !isUnlocked;

  const practicalExamples =
    isUnlocked ? protectedPayload?.practicalExamples ?? item.practicalExamples : undefined;
  const reflectionQuestions =
    isUnlocked ? protectedPayload?.reflectionQuestions ?? item.reflectionQuestions : undefined;

  const allManners = FirebaseReadyService.getManners();
  const related = allManners.filter((m) => m.id !== item.id && m.topic === item.topic).slice(0, 2);

  const handleSaveReflection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reflectionAnswer.trim() || !isUnlocked) return;
    soundFx.playSuccess();
    setReflectionSaved(true);
    markCompleted(item.id);
    addToast('success', 'Reflection Saved!', 'Practice makes kindness second nature.');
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
          className="relative w-full max-w-2xl bg-white dark:bg-[#171324] rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] overflow-hidden max-h-[92dvh] flex flex-col"
        >
          <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#FAF9FD] dark:bg-[#120F1D]">
            <div className="w-10 h-1 bg-[#D8D0E8] dark:bg-[#3D325B] rounded-full" />
          </div>

          <div className="flex items-center justify-between px-4 py-2.5 sm:px-5 sm:py-3.5 border-b border-[#E4DFEF] dark:border-[#2E2646] bg-[#FAF9FD] dark:bg-[#120F1D] shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-[#E11D48] dark:text-[#FDA4AF] truncate">
                {item.topic}
              </span>
              <span className="text-xs text-[#6B607C] dark:text-[#A79BBF]">·</span>
              <span className="text-[11px] sm:text-xs font-semibold text-[#6B607C] dark:text-[#A79BBF] shrink-0">
                {item.durationMinutes} min
              </span>
            </div>
            <button
              onClick={onClose}
              className="w-9 h-9 text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA] hover:bg-[#F0EDF8] dark:hover:bg-[#221C36] rounded-xl transition-colors flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="overflow-y-auto flex-1 p-3.5 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 bg-[#F6F4FB] dark:bg-[#0D0B14]">
            {/* Visual Stage */}
            <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-[#BE123C] to-[#E11D48] p-5 sm:p-7 text-white shadow-sm flex flex-col items-center justify-center text-center border-b-4 border-[#9F1239]">
              {verifyingAccess ? (
                <div className="py-4 flex flex-col items-center gap-2.5">
                  <Loader2 className="w-8 h-8 animate-spin text-white" />
                  <p className="text-xs font-semibold text-white/90">
                    Verifying access permission with database...
                  </p>
                </div>
              ) : !isLocked ? (
                <>
                  <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center mb-2.5">
                    <Heart className="w-6 h-6 text-white fill-white/30" />
                  </div>
                  <h3 className="font-display text-base sm:text-xl font-extrabold max-w-lg mb-1">
                    {item.title}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-white/90 max-w-md font-medium">
                    &quot;Small acts of kindness make a big difference.&quot;
                  </p>
                </>
              ) : (
                <>
                  <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center mb-2.5 border border-white/20">
                    {accessReason === 'revoked' || accessReason === 'suspended' ? (
                      <ShieldAlert className="w-6 h-6 text-[#FDE68A]" />
                    ) : (
                      <Lock className="w-6 h-6 text-[#FDE68A]" />
                    )}
                  </div>
                  <h3 className="font-display text-base sm:text-xl font-extrabold mb-1">
                    {accessReason === 'revoked'
                      ? 'Access Permission Revoked'
                      : accessReason === 'suspended'
                      ? 'Account Suspended'
                      : 'Premium Manners Topic'}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-white/85 max-w-sm mb-3.5">
                    {accessReason === 'revoked'
                      ? 'An administrator has revoked access to this premium guide. You may submit a new Pay Later request.'
                      : accessReason === 'suspended'
                      ? 'Your account is currently suspended. Contact school administration.'
                      : 'This presentation is reserved for approved learners and subscribers. Request Pay Later access below.'}
                  </p>
                  {accessReason !== 'suspended' && (
                    <button
                      onClick={() => {
                        soundFx.playClick();
                        onRequestAccess(item);
                      }}
                      className="px-4 py-2.5 bg-white text-[#BE123C] text-xs font-extrabold rounded-xl border-b-4 border-rose-200 active:border-b-0 active:translate-y-0.5 transition-all inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Request Access (Pay Later)</span>
                    </button>
                  )}
                </>
              )}
            </div>

            {/* Title & Tactile Actions */}
            <div className="bg-white dark:bg-[#171324] p-4 rounded-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] space-y-3">
              <div>
                <h2 className="font-display text-base sm:text-lg font-extrabold text-[#1E162B] dark:text-[#F4F1FA] leading-snug">
                  {item.title}
                </h2>
                <p className="text-xs sm:text-sm text-[#6B607C] dark:text-[#A79BBF] mt-1 leading-relaxed">
                  {item.description}
                </p>
              </div>

              {isUnlocked && (
                <div className="flex items-center gap-2.5">
                  <button
                    onClick={() => {
                      soundFx.playClick();
                      toggleBookmark(item.id);
                    }}
                    className={`flex-1 sm:flex-none min-h-[42px] px-4 py-2 rounded-xl text-xs font-extrabold border-2 border-b-4 flex items-center justify-center gap-1.5 active:border-b-2 active:translate-y-0.5 transition-all cursor-pointer ${
                      bookmarked
                        ? 'bg-[#FFE4E6] dark:bg-[#881337]/50 text-[#E11D48] dark:text-[#FDA4AF] border-[#FDA4AF] dark:border-[#FB7185]'
                        : 'bg-white dark:bg-[#1F1A30] text-[#6B607C] dark:text-[#A79BBF] border-[#E4DFEF] dark:border-[#3D325B] hover:border-[#E11D48] dark:hover:border-[#FB7185]'
                    }`}
                  >
                    <Bookmark className={`w-4 h-4 ${bookmarked ? 'fill-current' : ''}`} />
                    <span>{bookmarked ? 'Saved' : 'Save'}</span>
                  </button>

                  <button
                    onClick={() => {
                      if (!completed) soundFx.playSuccess();
                      else soundFx.playClick();
                      markCompleted(item.id);
                    }}
                    className={`flex-1 sm:flex-none min-h-[42px] px-4 py-2 rounded-xl text-xs font-extrabold border-b-4 flex items-center justify-center gap-1.5 active:border-b-0 active:translate-y-0.5 transition-all cursor-pointer ${
                      completed
                        ? 'bg-[#10B981] text-white border-[#047857]'
                        : 'bg-[#E11D48] hover:bg-[#BE123C] text-white border-[#9F1239]'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{completed ? 'Learned (+25 XP)' : 'Mark Learned (+25 XP)'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Key Understanding Preview */}
            <div className="bg-white dark:bg-[#171324] p-4 rounded-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646]">
              <h4 className="font-display text-xs font-extrabold uppercase tracking-wider text-[#E11D48] dark:text-[#FDA4AF] mb-2.5">
                Key Understanding
              </h4>
              <div className="space-y-2">
                {(item.objectives || [
                  'Understand how empathy makes others feel valued',
                  'Respond with polite, calm speech in challenging moments',
                ]).map((obj, i) => (
                  <div key={i} className="flex items-start gap-2.5 text-xs font-medium text-[#1E162B] dark:text-[#F4F1FA]">
                    <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                    <span>{obj}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Protected Practical Scenarios & Reflection (ONLY shown when verified unlocked!) */}
            {isUnlocked ? (
              <>
                {practicalExamples && practicalExamples.length > 0 && (
                  <div className="space-y-2.5">
                    <h4 className="font-display text-xs font-extrabold uppercase tracking-wider text-[#6B607C] dark:text-[#A79BBF] px-1">
                      Everyday Practice Scenarios
                    </h4>
                    {practicalExamples.map((ex, idx) => (
                      <div key={idx} className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        <div className="p-3.5 bg-[#ECFDF5] dark:bg-[#064E3B]/40 border-2 border-emerald-200 dark:border-emerald-700/60 rounded-2xl">
                          <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-800 dark:text-[#6EE7B7] mb-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
                            <span>POLITE BEHAVIOR</span>
                          </div>
                          <p className="text-xs text-emerald-950 dark:text-emerald-100 font-medium leading-relaxed">{ex.good}</p>
                        </div>

                        <div className="p-3.5 bg-[#FFE4E6] dark:bg-[#881337]/40 border-2 border-rose-200 dark:border-rose-700/60 rounded-2xl">
                          <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-rose-800 dark:text-[#FDA4AF] mb-1">
                            <XCircle className="w-3.5 h-3.5 text-[#E11D48] dark:text-[#FB7185]" />
                            <span>WHAT TO AVOID</span>
                          </div>
                          <p className="text-xs text-rose-950 dark:text-rose-100 font-medium leading-relaxed">{ex.avoid}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="p-4 bg-white dark:bg-[#171324] rounded-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646]">
                  <div className="flex items-center gap-1.5 font-display text-xs font-extrabold text-[#6D28D9] dark:text-[#C4B5FD] mb-1.5">
                    <Sparkles className="w-4 h-4" />
                    <span>Personal Reflection</span>
                  </div>
                  <p className="text-xs text-[#1E162B] dark:text-[#F4F1FA] font-semibold leading-relaxed mb-3">
                    {reflectionQuestions?.[0] ||
                      'How did showing good manners help you make a friend or make your home happier recently?'}
                  </p>

                  {!reflectionSaved ? (
                    <form onSubmit={handleSaveReflection} className="space-y-2.5">
                      <textarea
                        rows={2}
                        value={reflectionAnswer}
                        onChange={(e) => setReflectionAnswer(e.target.value)}
                        placeholder="Write your short reflection here..."
                        className="w-full text-base sm:text-xs p-3 bg-[#F6F4FB] dark:bg-[#221C36] border-2 border-[#E4DFEF] dark:border-[#3D325B] rounded-xl focus:outline-none focus:border-[#6D28D9] dark:focus:border-[#8B5CF6] text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#6B607C] dark:placeholder:text-[#8E82A8]"
                      />
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={!reflectionAnswer.trim()}
                          className="px-4 py-2 bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-extrabold rounded-xl border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-0.5 disabled:opacity-40 transition-all cursor-pointer"
                        >
                          Save Reflection
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="p-3 bg-[#ECFDF5] dark:bg-[#064E3B]/45 border-2 border-emerald-200 dark:border-emerald-700/60 rounded-xl text-xs font-semibold text-emerald-800 dark:text-[#6EE7B7] flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                      <span>Reflection recorded in your learning log!</span>
                    </div>
                  )}
                </div>
              </>
            ) : !verifyingAccess ? (
              <div className="p-4 bg-white dark:bg-[#171324] rounded-2xl border-2 border-dashed border-[#FDA4AF] dark:border-[#BE123C]/70 text-center space-y-2">
                <Lock className="w-5 h-5 text-[#E11D48] dark:text-[#FDA4AF] mx-auto" />
                <div className="text-xs font-bold text-[#1E162B] dark:text-[#F4F1FA]">
                  Practice Scenarios & Personal Reflection Locked
                </div>
                <p className="text-[11px] text-[#6B607C] dark:text-[#A79BBF]">
                  Unlock this Good Manners module via administrator approval to access scenarios and exercises.
                </p>
              </div>
            ) : null}

            {/* Related Topics */}
            {related.length > 0 && (
              <div>
                <h4 className="font-display text-xs font-extrabold uppercase tracking-wider text-[#6B607C] dark:text-[#A79BBF] px-1 mb-2">
                  Related Manners
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {related.map((rel) => (
                    <button
                      key={rel.id}
                      onClick={() => {
                        soundFx.playClick();
                        onSelectItem(rel);
                      }}
                      className="p-3 bg-white dark:bg-[#171324] border-2 border-[#E4DFEF] dark:border-[#2E2646] border-b-4 hover:border-[#E11D48] dark:hover:border-[#FB7185] rounded-2xl text-left transition-all flex items-center justify-between group cursor-pointer"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="font-display text-xs font-extrabold text-[#1E162B] dark:text-[#F4F1FA] truncate group-hover:text-[#E11D48] dark:group-hover:text-[#FDA4AF]">
                          {rel.title}
                        </div>
                        <div className="text-[11px] font-medium text-[#6B607C] dark:text-[#A79BBF]">{rel.durationMinutes} mins</div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#6B607C] dark:text-[#A79BBF] group-hover:text-[#E11D48] dark:group-hover:text-[#FDA4AF] shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

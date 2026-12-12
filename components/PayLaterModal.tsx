'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Lock, Send, CheckCircle2, AlertCircle, Info } from 'lucide-react';
import { ContentItem } from '@/lib/types';
import { useAuth } from '@/lib/authContext';
import { FirebaseReadyService } from '@/lib/firebase-ready/firebaseService';
import { extractFriendlyFirestoreError } from '@/lib/firestoreService';
import { soundFx } from '@/lib/soundEffects';

interface PayLaterModalProps {
  isOpen: boolean;
  onClose: () => void;
  contentItem: ContentItem | null;
  onOpenAuth?: () => void;
}

export default function PayLaterModal({
  isOpen,
  onClose,
  contentItem,
  onOpenAuth,
}: PayLaterModalProps) {
  const { currentUser, appSettings, addToast } = useAuth();
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [requestId, setRequestId] = useState('');
  const [submitError, setSubmitError] = useState('');

  if (!isOpen || !contentItem) return null;

  const payLaterEnabled = appSettings?.allowPayLaterRequests !== false;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (!payLaterEnabled) {
      setSubmitError('Pay Later requests are currently paused by school administration.');
      return;
    }

    if (!currentUser) {
      addToast('warning', 'Sign In Required', 'Please sign in or create an account before requesting access.');
      if (onOpenAuth) onOpenAuth();
      return;
    }

    if (!message.trim()) {
      setSubmitError('Please provide a short note or payment reference.');
      return;
    }

    setIsSubmitting(true);
    try {
      const newReq = await FirebaseReadyService.submitAccessRequest(
        currentUser,
        contentItem,
        message.trim()
      );
      setRequestId(newReq.id);
      setIsSubmitted(true);
      soundFx.playSuccess();
      addToast('success', 'Request Submitted', 'Your request has been saved for administrative review.');
    } catch (err) {
      const friendly = extractFriendlyFirestoreError(err, 'Could not submit access request.');
      setSubmitError(friendly);
      soundFx.playError();
      addToast('error', 'Request Failed', friendly);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetAndClose = () => {
    setIsSubmitted(false);
    setMessage('');
    setSubmitError('');
    onClose();
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-xs"
        onClick={handleResetAndClose}
      >
        <motion.div
          initial={{ opacity: 0, y: 36 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 36 }}
          transition={{ type: 'spring', stiffness: 360, damping: 32 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-lg bg-white dark:bg-[#171324] rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] overflow-hidden max-h-[92dvh] flex flex-col"
        >
          <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#FAF9FD] dark:bg-[#120F1D]">
            <div className="w-10 h-1 bg-[#D8D0E8] dark:bg-[#3D325B] rounded-full" />
          </div>

          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E4DFEF] dark:border-[#2E2646] bg-[#FAF9FD] dark:bg-[#120F1D]">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#EDE9FE] dark:bg-[#2E1F5E] text-[#6D28D9] dark:text-[#C4B5FD] flex items-center justify-center">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-display font-extrabold text-[#1E162B] dark:text-[#F4F1FA] text-base leading-tight">
                  Request Content Access
                </h3>
                <span className="text-xs font-medium text-[#6B607C] dark:text-[#A79BBF]">
                  Pay Later Application
                </span>
              </div>
            </div>
            <button
              onClick={handleResetAndClose}
              className="w-9 h-9 text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA] hover:bg-[#F0EDF8] dark:hover:bg-[#221C36] rounded-xl transition-colors flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto">
            {!isSubmitted ? (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="p-3.5 bg-[#F6F4FB] dark:bg-[#1F1A30] rounded-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646]">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#6D28D9] dark:text-[#C4B5FD]">
                    {contentItem.category.replace('_', ' ')}
                  </div>
                  <div className="font-display font-extrabold text-sm text-[#1E162B] dark:text-[#F4F1FA] truncate mt-0.5">
                    {contentItem.title}
                  </div>
                  <div className="text-xs font-medium text-[#6B607C] dark:text-[#A79BBF] mt-1 flex items-center gap-2">
                    <span>{contentItem.level}</span>
                    <span>·</span>
                    <span className="text-[#E11D48] dark:text-[#FDA4AF] font-bold">Premium Access</span>
                  </div>
                </div>

                {!payLaterEnabled ? (
                  <div className="p-4 bg-[#FFE4E6] dark:bg-[#881337]/40 rounded-2xl border-2 border-rose-200 dark:border-rose-800/60 text-rose-900 dark:text-rose-200 text-xs space-y-1.5">
                    <div className="font-display font-extrabold text-sm flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>Requests Currently Paused</span>
                    </div>
                    <p>
                      Pay Later applications are temporarily disabled. Please contact{' '}
                      <strong>{appSettings.supportEmail}</strong> for enrollment assistance.
                    </p>
                  </div>
                ) : !currentUser ? (
                  <div className="p-4 bg-[#FFFBEB] dark:bg-[#78350F]/35 rounded-2xl border-2 border-amber-200 dark:border-amber-700/60 text-amber-900 dark:text-amber-200 text-xs space-y-2.5">
                    <div className="flex items-center gap-1.5 font-display font-extrabold text-sm">
                      <AlertCircle className="w-4 h-4 text-[#F59E0B] shrink-0" />
                      <span>Account Required</span>
                    </div>
                    <p className="font-medium leading-relaxed">
                      Please sign in or create a student account so staff can link your access grant.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        if (onOpenAuth) onOpenAuth();
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-extrabold rounded-xl border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-0.5 transition-all cursor-pointer"
                    >
                      Sign In or Register
                    </button>
                  </div>
                ) : (
                  <>
                    {submitError && (
                      <div className="p-3 bg-[#FFE4E6] dark:bg-[#881337]/40 border-2 border-rose-200 dark:border-rose-800/60 text-rose-900 dark:text-rose-200 text-xs font-semibold rounded-2xl flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#E11D48] dark:text-[#FB7185]" />
                        <span>{submitError}</span>
                      </div>
                    )}

                    <div className="text-xs text-[#6B607C] dark:text-[#A79BBF] bg-[#F6F4FB] dark:bg-[#1F1A30] p-3 rounded-2xl border border-[#E4DFEF] dark:border-[#2E2646] flex items-center justify-between gap-2">
                      <div className="truncate">
                        <span className="font-extrabold text-[#1E162B] dark:text-[#F4F1FA]">{currentUser.displayName}</span> · {currentUser.email}
                      </div>
                      <span className="text-[10px] font-extrabold uppercase text-[#6D28D9] dark:text-[#C4B5FD] shrink-0">
                        Verified
                      </span>
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold text-[#1E162B] dark:text-[#F4F1FA] mb-1.5">
                        Reason or Payment Reference
                      </label>
                      <textarea
                        rows={3}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="e.g., Preparing for mid-term exams, or offline transfer ref..."
                        className="w-full px-3.5 py-2.5 text-base sm:text-sm font-medium bg-[#F6F4FB] dark:bg-[#221C36] border-2 border-[#E4DFEF] dark:border-[#3D325B] rounded-2xl text-[#1E162B] dark:text-[#F4F1FA] focus:outline-none focus:bg-white dark:focus:bg-[#1A152B] focus:border-[#6D28D9] dark:focus:border-[#8B5CF6] placeholder:text-[#6B607C] dark:placeholder:text-[#8E82A8]"
                        required
                      />
                    </div>

                    <div className="flex items-start gap-2 p-3 bg-[#F6F4FB] dark:bg-[#1F1A30] rounded-2xl border border-[#E4DFEF] dark:border-[#2E2646] text-xs font-medium text-[#6B607C] dark:text-[#A79BBF]">
                      <Info className="w-4 h-4 text-[#6D28D9] dark:text-[#C4B5FD] shrink-0 mt-0.5" />
                      <p>
                        Submitting logs an access request in the staff review queue. Content unlocks immediately once approved.
                      </p>
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={handleResetAndClose}
                        className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 border-2 border-[#E4DFEF] dark:border-[#2E2646] border-b-4 text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA] text-xs font-extrabold rounded-xl active:border-b-2 active:translate-y-0.5 transition-all cursor-pointer disabled:opacity-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-extrabold rounded-xl border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-0.5 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                      >
                        {isSubmitting ? (
                          <span>Submitting to Firestore...</span>
                        ) : (
                          <>
                            <Send className="w-3.5 h-3.5" />
                            <span>Submit Request</span>
                          </>
                        )}
                      </button>
                    </div>
                  </>
                )}
              </form>
            ) : (
              <div className="text-center py-4">
                <div className="w-12 h-12 bg-[#ECFDF5] dark:bg-[#064E3B]/50 text-[#10B981] dark:text-[#6EE7B7] rounded-2xl flex items-center justify-center mx-auto mb-3 border-2 border-emerald-200 dark:border-emerald-700/60">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="font-display text-lg font-extrabold text-[#1E162B] dark:text-[#F4F1FA]">
                  Application Submitted
                </h4>
                <p className="text-xs font-medium text-[#6B607C] dark:text-[#A79BBF] max-w-sm mx-auto mt-1 leading-relaxed">
                  Request for <strong className="text-[#1E162B] dark:text-[#F4F1FA]">&quot;{contentItem.title}&quot;</strong> saved as{' '}
                  <span className="font-mono font-bold text-[#6D28D9] dark:text-[#C4B5FD]">{requestId}</span>.
                </p>

                <div className="my-5 p-3.5 bg-[#F6F4FB] dark:bg-[#1F1A30] rounded-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] text-left text-xs text-[#6B607C] dark:text-[#A79BBF] space-y-1.5">
                  <div className="flex justify-between">
                    <span>Status:</span>
                    <span className="font-extrabold text-[#F59E0B]">Pending Staff Review</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Requested by:</span>
                    <span className="font-bold text-[#1E162B] dark:text-[#F4F1FA]">{currentUser?.displayName}</span>
                  </div>
                </div>

                <button
                  onClick={handleResetAndClose}
                  className="w-full min-h-[46px] px-5 py-2.5 bg-[#6D28D9] hover:bg-[#5B21B6] text-white font-display text-sm font-extrabold rounded-2xl border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-0.5 transition-all cursor-pointer"
                >
                  Back to Lessons
                </button>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

'use client';

import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Bell, Sparkles, BookOpen } from 'lucide-react';
import { useAuth } from '@/lib/authContext';
import { FirebaseReadyService } from '@/lib/firebase-ready/firebaseService';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenLesson?: (id: string) => void;
}

export default function NotificationDrawer({
  isOpen,
  onClose,
  onOpenLesson,
}: NotificationDrawerProps) {
  const { currentUser, userAccessRequests } = useAuth();

  if (!isOpen) return null;

  const myRequests = currentUser ? userAccessRequests : [];

  const recentLessons = FirebaseReadyService.getLessons().slice(0, 3);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 overflow-hidden">
        <div
          onClick={onClose}
          className="absolute inset-0 bg-black/45 backdrop-blur-xs transition-opacity"
        />

        <div className="fixed inset-y-0 right-0 max-w-full flex pl-4 sm:pl-8">
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 260 }}
            className="w-screen max-w-sm bg-[#F6F4FB] dark:bg-[#0D0B14] shadow-2xl flex flex-col border-l-2 border-[#E4DFEF] dark:border-[#2E2646]"
          >
            {/* Header */}
            <div className="px-4 py-3.5 border-b border-[#E4DFEF] dark:border-[#2E2646] bg-white dark:bg-[#171324] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#EDE9FE] dark:bg-[#2E1F5E] text-[#6D28D9] dark:text-[#C4B5FD] flex items-center justify-center">
                  <Bell className="w-4 h-4" />
                </div>
                <h3 className="font-display font-extrabold text-[#1E162B] dark:text-[#F4F1FA] text-sm">
                  Notifications
                </h3>
              </div>
              <button
                onClick={onClose}
                className="w-9 h-9 text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA] hover:bg-[#F6F4FB] dark:hover:bg-[#221C36] rounded-xl transition-colors flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4">
              {myRequests.length > 0 && (
                <div>
                  <div className="text-[11px] font-extrabold text-[#6B607C] dark:text-[#A79BBF] uppercase tracking-wider mb-2 px-1">
                    Access Requests
                  </div>
                  <div className="bg-white dark:bg-[#171324] rounded-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] divide-y divide-[#E4DFEF] dark:divide-[#26203B] overflow-hidden">
                    {myRequests.map((req) => (
                      <div key={req.id} className="p-3 text-xs space-y-1">
                        <div className="flex justify-between items-start gap-2">
                          <span className="font-bold text-[#1E162B] dark:text-[#F4F1FA] line-clamp-1">
                            {req.contentTitle}
                          </span>
                          <span
                            className={`text-[10px] font-extrabold uppercase shrink-0 ${
                              req.status === 'approved'
                                ? 'text-[#10B981]'
                                : req.status === 'declined'
                                ? 'text-[#E11D48] dark:text-[#FDA4AF]'
                                : 'text-[#F59E0B]'
                            }`}
                          >
                            {req.status}
                          </span>
                        </div>
                        <p className="text-[11px] font-medium text-[#6B607C] dark:text-[#A79BBF]">
                          {req.reviewNotes || 'Pending staff review.'}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Featured Lessons */}
              <div>
                <div className="text-[11px] font-extrabold text-[#6B607C] dark:text-[#A79BBF] uppercase tracking-wider mb-2 px-1">
                  Featured Lessons
                </div>
                <div className="bg-white dark:bg-[#171324] rounded-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] divide-y divide-[#E4DFEF] dark:divide-[#26203B] overflow-hidden">
                  {recentLessons.map((les) => (
                    <button
                      key={les.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        if (onOpenLesson) onOpenLesson(les.id);
                      }}
                      className="w-full p-3.5 min-h-[56px] hover:bg-[#FAF9FD] dark:hover:bg-[#1F1A30] text-xs cursor-pointer transition-colors flex items-start gap-2.5 text-left"
                    >
                      <BookOpen className="w-4 h-4 text-[#6D28D9] dark:text-[#C4B5FD] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="font-display font-extrabold text-[#1E162B] dark:text-[#F4F1FA] truncate">
                          {les.title}
                        </div>
                        <div className="text-[11px] font-medium text-[#6B607C] dark:text-[#A79BBF] mt-0.5">
                          {les.level} · {les.durationMinutes} min · {les.isPremium ? 'Premium' : 'Free'}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Courtesy Tip */}
              <div className="p-4 bg-[#EDE9FE] dark:bg-[#2E1F5E]/70 rounded-2xl border-2 border-[#C4B5FD]/70 dark:border-[#5B21B6] text-xs">
                <div className="flex items-center gap-1.5 font-display font-extrabold text-[#6D28D9] dark:text-[#C4B5FD] mb-1">
                  <Sparkles className="w-4 h-4" />
                  <span>Daily Courtesy Tip</span>
                </div>
                <p className="text-xs font-medium text-[#1E162B] dark:text-[#F4F1FA] leading-relaxed">
                  &quot;Saying &apos;Please&apos; turns a command into a courteous request, and &apos;Thank you&apos; shows genuine gratitude.&quot;
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </AnimatePresence>
  );
}

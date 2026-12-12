'use client';

import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';
import { useAuth } from '@/lib/authContext';

export default function ToastContainer() {
  const { toasts, removeToast } = useAuth();

  return (
    <div
      className="fixed bottom-22 md:bottom-5 left-3 right-3 sm:left-auto sm:right-5 z-[60] flex flex-col gap-2 sm:max-w-sm sm:w-full pointer-events-none"
      style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <AnimatePresence>
        {toasts.map((toast) => {
          let icon = <Info className="w-4 h-4 text-[#6D28D9] dark:text-[#C4B5FD]" />;
          let border = 'border-[#E4DFEF] border-b-[#D8D0E8] bg-white dark:border-[#2E2646] dark:border-b-[#3D325B] dark:bg-[#171324]';
          let badgeBg = 'bg-[#EDE9FE] dark:bg-[#2E1F5E]';

          if (toast.type === 'success') {
            icon = <CheckCircle2 className="w-4 h-4 text-[#10B981] dark:text-[#34D399]" />;
            border = 'border-emerald-200 border-b-emerald-300 bg-white dark:border-emerald-800/60 dark:border-b-emerald-700/70 dark:bg-[#171324]';
            badgeBg = 'bg-[#ECFDF5] dark:bg-[#064E3B]/50';
          } else if (toast.type === 'warning') {
            icon = <AlertTriangle className="w-4 h-4 text-[#F59E0B] dark:text-[#FBBF24]" />;
            border = 'border-amber-200 border-b-amber-300 bg-white dark:border-amber-800/60 dark:border-b-amber-700/70 dark:bg-[#171324]';
            badgeBg = 'bg-[#FFFBEB] dark:bg-[#78350F]/45';
          } else if (toast.type === 'error') {
            icon = <AlertCircle className="w-4 h-4 text-[#E11D48] dark:text-[#FB7185]" />;
            border = 'border-rose-200 border-b-rose-300 bg-white dark:border-rose-800/60 dark:border-b-rose-700/70 dark:bg-[#171324]';
            badgeBg = 'bg-[#FFE4E6] dark:bg-[#881337]/45';
          }

          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96, transition: { duration: 0.15 } }}
              className={`pointer-events-auto p-3 rounded-2xl border-2 border-b-4 shadow-lg flex items-center gap-3 ${border}`}
            >
              <div className={`w-8 h-8 rounded-xl ${badgeBg} flex items-center justify-center shrink-0`}>
                {icon}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-display text-xs font-extrabold text-[#1E162B] dark:text-[#F4F1FA] leading-tight">
                  {toast.title}
                </div>
                {toast.message && (
                  <div className="text-[11px] font-medium text-[#6B607C] dark:text-[#A79BBF] mt-0.5 leading-snug">
                    {toast.message}
                  </div>
                )}
              </div>
              <button
                onClick={() => removeToast(toast.id)}
                aria-label="Dismiss notification"
                className="w-8 h-8 rounded-xl text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA] hover:bg-[#F6F4FB] dark:hover:bg-[#221C36] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

import React from 'react';
import Link from 'next/link';
import { BookOpen } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#F6F4FB] dark:bg-[#0D0B14] flex items-center justify-center p-6 text-center transition-colors">
      <div className="max-w-md w-full bg-white dark:bg-[#171324] rounded-3xl p-8 border border-[#E4DFEF] dark:border-[#2E2646] shadow-xl space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-[#EDE9FE] dark:bg-[#2E1F5E] text-[#6D28D9] dark:text-[#C4B5FD] flex items-center justify-center mx-auto border border-[#C4B5FD]/40 dark:border-[#5B21B6]">
          <BookOpen className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-[#1E162B] dark:text-[#F4F1FA]">Page Not Found</h2>
        <p className="text-xs text-[#6B607C] dark:text-[#A79BBF] leading-relaxed">
          The curriculum or learning resource you are looking for does not exist or has been moved.
        </p>
        <Link
          href="/"
          className="inline-block px-6 py-2.5 bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-semibold rounded-xl transition-all shadow-md"
        >
          Return to Learning Hub
        </Link>
      </div>
    </div>
  );
}

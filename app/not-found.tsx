import React from 'react';
import Link from 'next/link';
import { BookOpen } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#FAF9FF] flex items-center justify-center p-6 text-center">
      <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-[#C4B5FD]/40 shadow-xl space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-[#F5F0FF] text-[#6D28D9] flex items-center justify-center mx-auto border border-[#C4B5FD]/40">
          <BookOpen className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-[#211A2E]">Page Not Found</h2>
        <p className="text-xs text-[#756B83] leading-relaxed">
          The curriculum or learning resource you are looking for does not exist or has been moved.
        </p>
        <Link
          href="/"
          className="inline-block px-6 py-2.5 bg-[#6D28D9] hover:bg-[#4C1D95] text-white text-xs font-semibold rounded-xl transition-all shadow-md"
        >
          Return to Learning Hub
        </Link>
      </div>
    </div>
  );
}

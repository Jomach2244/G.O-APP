'use client';

import React from 'react';
import { Heart, ShieldCheck } from 'lucide-react';

interface FooterProps {
  onNavigate: (tab: string) => void;
}

export default function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="bg-white border-t border-[#F5F0FF] py-12 text-xs text-[#756B83]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-8 border-b border-slate-100">
          {/* Brand */}
          <div className="space-y-3 md:col-span-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#6D28D9] text-white flex items-center justify-center font-bold text-xs">
                GO
              </div>
              <span className="font-bold text-base text-[#211A2E]">
                GO Speak and Sound English Limited
              </span>
            </div>
            <p className="max-w-md leading-relaxed text-[#756B83]">
              Premier educational web platform helping children and English learners improve language mastery through engaging video lessons, good manners guidance, and interactive games.
            </p>
            <div className="flex items-center gap-1.5 text-emerald-700 font-semibold pt-1">
              <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
              <span>Dedicated Child-Safe Environment · No Third-Party Ads</span>
            </div>
          </div>

          {/* Quick Nav */}
          <div>
            <div className="font-bold text-[#211A2E] text-xs uppercase tracking-wider mb-3">
              Learning Pillars
            </div>
            <ul className="space-y-2">
              <li>
                <button
                  onClick={() => onNavigate('lessons')}
                  className="hover:text-[#6D28D9] transition-colors"
                >
                  Video Lessons Library
                </button>
              </li>
              <li>
                <button
                  onClick={() => onNavigate('manners')}
                  className="hover:text-[#6D28D9] transition-colors"
                >
                  Good Manners Learning Center
                </button>
              </li>
              <li>
                <button
                  onClick={() => onNavigate('games')}
                  className="hover:text-[#6D28D9] transition-colors"
                >
                  Interactive Educational Games
                </button>
              </li>
              <li>
                <button
                  onClick={() => onNavigate('mylearning')}
                  className="hover:text-[#6D28D9] transition-colors"
                >
                  Student Dashboard
                </button>
              </li>
            </ul>
          </div>

          {/* Education Principles */}
          <div>
            <div className="font-bold text-[#211A2E] text-xs uppercase tracking-wider mb-3">
              Core Principles
            </div>
            <ul className="space-y-2">
              <li>Step-by-Step Phonics</li>
              <li>Grammar Without Confusion</li>
              <li>Lifelong Courtesy & Respect</li>
              <li>Honesty & Kindness First</li>
            </ul>
          </div>
        </div>

        {/* Bottom copyright */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px]">
          <div suppressHydrationWarning>
            © {new Date().getFullYear()} GO Speak and Sound English Limited. All rights reserved.
          </div>
          <div className="flex items-center gap-1 text-[#756B83]">
            <span>Nurturing confident speakers & courteous leaders</span>
            <Heart className="w-3.5 h-3.5 text-[#DC2626] fill-current inline-block ml-1" />
          </div>
        </div>
      </div>
    </footer>
  );
}

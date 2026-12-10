'use client';

import React from 'react';
import Image from 'next/image';
import { Heart, Sparkles, CheckCircle2, ArrowRight } from 'lucide-react';
import { ContentItem } from '@/lib/types';

interface MannersSpotlightSectionProps {
  onOpenManners: (item: ContentItem) => void;
  onExploreManners: () => void;
  spotlightItem: ContentItem | null;
}

export default function MannersSpotlightSection({
  onOpenManners,
  onExploreManners,
  spotlightItem,
}: MannersSpotlightSectionProps) {
  if (!spotlightItem) return null;

  return (
    <section className="py-12 bg-[#FAF9FF] border-y border-[#F5F0FF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-white rounded-3xl border border-[#C4B5FD]/40 p-6 sm:p-8 lg:p-10 shadow-xs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Visual */}
            <div className="lg:col-span-5 relative">
              <div className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-[#C4B5FD]/40 shadow-xs">
                <Image
                  src="/images/category_good_manners.jpg"
                  alt="Spotlight on Good Manners and Sharing"
                  fill
                  referrerPolicy="no-referrer"
                  className="object-cover"
                />
              </div>
            </div>

            {/* Details */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold text-[#6D28D9] uppercase tracking-wider">
                <Sparkles className="w-4 h-4 text-[#8B5CF6]" />
                <span>GOOD MANNERS SPOTLIGHT</span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-bold text-[#211A2E] leading-tight">
                {spotlightItem.title}
              </h2>

              <p className="text-sm text-[#756B83] leading-relaxed">
                {spotlightItem.description}
              </p>

              {/* Sample Good vs Avoid highlight */}
              {spotlightItem.practicalExamples && spotlightItem.practicalExamples[0] && (
                <div className="p-3.5 bg-[#FAF9FF] rounded-xl border border-[#F5F0FF] space-y-1.5 text-xs">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-[#211A2E]">Courteous Way:</strong>{' '}
                      <span className="text-[#756B83]">{spotlightItem.practicalExamples[0].good}</span>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  onClick={() => onOpenManners(spotlightItem)}
                  className="px-5 py-3 bg-[#6D28D9] hover:bg-[#4C1D95] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-2"
                >
                  <Heart className="w-4 h-4" />
                  <span>Explore This Topic</span>
                </button>

                <button
                  onClick={onExploreManners}
                  className="px-4 py-3 bg-white border border-slate-300 hover:bg-slate-50 text-[#211A2E] text-xs sm:text-sm font-semibold rounded-xl transition-colors flex items-center gap-1.5"
                >
                  <span>All 11 Manners Guides</span>
                  <ArrowRight className="w-4 h-4 text-[#756B83]" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

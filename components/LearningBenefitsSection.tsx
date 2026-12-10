'use client';

import React from 'react';
import { BookOpen, CheckCircle, Sparkles, Heart } from 'lucide-react';

export default function LearningBenefitsSection() {
  const benefits = [
    {
      title: 'Build Vocabulary',
      desc: 'Master hundreds of everyday words, sight words, and adjectives through visual storytelling and audio repetition.',
      icon: <BookOpen className="w-5 h-5 text-[#6D28D9]" />,
    },
    {
      title: 'Improve Grammar',
      desc: 'Understand sentence structure, tenses, and parts of speech without tedious memorization or confusing jargon.',
      icon: <CheckCircle className="w-5 h-5 text-[#16A34A]" />,
    },
    {
      title: 'Speak Confidently',
      desc: 'Practice proper mouth shapes, phonetic blends, and conversational courtesies with zero anxiety or fear of error.',
      icon: <Sparkles className="w-5 h-5 text-[#8B5CF6]" />,
    },
    {
      title: 'Develop Good Habits',
      desc: 'Internalize kindness, sharing, respect for parents and teachers, and dining table courtesy from an early age.',
      icon: <Heart className="w-5 h-5 text-[#DC2626]" />,
    },
  ];

  return (
    <section className="py-12 bg-white border-t border-[#F5F0FF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-xl mx-auto mb-10">
          <span className="text-xs font-bold text-[#6D28D9] uppercase tracking-wider">
            WHOLE-CHILD EDUCATIONAL IMPACT
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#211A2E] mt-1 tracking-tight">
            Why Learners Thrive with G-Speak
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {benefits.map((b, idx) => (
            <div
              key={idx}
              className="p-5 bg-[#FAF9FF] rounded-2xl border border-[#F5F0FF] shadow-2xs space-y-3"
            >
              <div className="w-10 h-10 rounded-xl bg-white shadow-2xs flex items-center justify-center border border-[#C4B5FD]/40">
                {b.icon}
              </div>
              <h3 className="font-bold text-base text-[#211A2E]">{b.title}</h3>
              <p className="text-xs text-[#756B83] leading-relaxed">{b.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

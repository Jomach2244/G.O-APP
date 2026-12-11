'use client';

import React from 'react';
import { motion } from 'motion/react';

export type MascotMood = 'happy' | 'cheering' | 'listening' | 'thinking';

interface AppMascotProps {
  mood?: MascotMood;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-8 h-8',
  sm: 'w-11 h-11',
  md: 'w-16 h-16',
  lg: 'w-22 h-22',
};

/**
 * Pip — G-Speak and Sound English's original expressive speech-finch mascot.
 * Hand-crafted inline SVG with animated mood expressions.
 */
export function AppMascot({
  mood = 'happy',
  size = 'md',
  className = '',
}: AppMascotProps) {
  const isCheering = mood === 'cheering';
  const isListening = mood === 'listening';
  const isThinking = mood === 'thinking';

  return (
    <motion.div
      animate={
        isCheering
          ? { y: [0, -5, 0], rotate: [0, -3, 3, 0] }
          : isListening
          ? { scale: [1, 1.04, 1] }
          : { y: [0, -2, 0] }
      }
      transition={{
        duration: isCheering ? 0.9 : 2.8,
        repeat: Infinity,
        ease: 'easeInOut',
      }}
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${SIZE_MAP[size]} ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-xs"
      >
        {/* Soft background medallion */}
        <circle cx="50" cy="52" r="44" className="fill-[#EDE9FE] dark:fill-[#261F3B]" />
        <circle cx="50" cy="52" r="39" className="fill-[#DDD6FE] dark:fill-[#31284D] opacity-45" />

        {/* Crest feathers */}
        <path
          d="M46 16C43 9 50 5 54 11C57 6 63 10 59 17"
          fill="#6D28D9"
        />

        {/* Body */}
        <ellipse cx="50" cy="57" rx="30" ry="31" fill="#6D28D9" />

        {/* Warm cream-lavender belly */}
        <ellipse cx="50" cy="66" rx="20" ry="18" fill="#FAF5FF" />

        {/* Left wing */}
        <motion.path
          d={
            isCheering
              ? 'M22 52C11 40 12 28 22 33C27 36 28 48 25 56Z'
              : 'M21 55C14 58 14 70 23 73C27 74 28 64 25 56Z'
          }
          fill="#5B21B6"
        />

        {/* Right wing */}
        <motion.path
          d={
            isCheering
              ? 'M78 52C89 40 88 28 78 33C73 36 72 48 75 56Z'
              : 'M79 55C86 58 86 70 77 73C73 74 72 64 75 56Z'
          }
          fill="#5B21B6"
        />

        {/* Rosy cheeks */}
        <circle cx="31" cy="53" r="4.5" fill="#FB7185" opacity="0.55" />
        <circle cx="69" cy="53" r="4.5" fill="#FB7185" opacity="0.55" />

        {/* Eyes */}
        <circle cx="38" cy="44" r="6.5" fill="#FFFFFF" />
        <circle cx="62" cy="44" r="6.5" fill="#FFFFFF" />

        {isCheering ? (
          <>
            {/* Happy curved eyes */}
            <path
              d="M34 45C35.5 41.5 40.5 41.5 42 45"
              stroke="#1E162B"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M58 45C59.5 41.5 64.5 41.5 66 45"
              stroke="#1E162B"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            <circle
              cx={isThinking ? 39.5 : 38.5}
              cy={isThinking ? 42.5 : 44}
              r="3.4"
              fill="#1E162B"
            />
            <circle
              cx={isThinking ? 63.5 : 61.5}
              cy={isThinking ? 42.5 : 44}
              r="3.4"
              fill="#1E162B"
            />
            <circle cx="39.8" cy="42.5" r="1.2" fill="#FFFFFF" />
            <circle cx="62.8" cy="42.5" r="1.2" fill="#FFFFFF" />
          </>
        )}

        {/* Warm Marigold Beak */}
        <path
          d="M44 49.5C44 47.5 56 47.5 56 49.5L51.5 57.5C50.8 58.8 49.2 58.8 48.5 57.5L44 49.5Z"
          fill="#F59E0B"
        />
        <path
          d="M46 50H54"
          stroke="#D97706"
          strokeWidth="1.2"
          strokeLinecap="round"
        />

        {/* Listening sound wave arcs */}
        {isListening && (
          <>
            <path
              d="M84 36C88 41 88 49 84 54"
              stroke="#6D28D9"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M89 31C95 39 95 51 89 59"
              stroke="#8B5CF6"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.7"
            />
          </>
        )}

        {/* Feet */}
        <path
          d="M41 87V92M37 92H44M59 87V92M56 92H63"
          stroke="#F59E0B"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
    </motion.div>
  );
}

interface CircularProgressRingProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
  trackColor?: string;
  progressColor?: string;
  children?: React.ReactNode;
}

export function CircularProgressRing({
  percent,
  size = 56,
  strokeWidth = 6,
  trackColor,
  progressColor = '#10B981',
  children,
}: CircularProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, percent));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          className={!trackColor ? 'stroke-[#EDE9FE] dark:stroke-[#2E2646]' : undefined}
          strokeWidth={strokeWidth}
          fill="transparent"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={progressColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          fill="transparent"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}

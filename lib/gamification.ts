import { UserProgress } from './types';

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  accent: 'violet' | 'amber' | 'emerald' | 'sky' | 'rose';
}

export function computeLearningStats(progress: UserProgress) {
  const completedGeneral = progress?.completedLessonIds?.length || 0;
  const courseMap = progress?.courseLessonProgress || {};
  const completedCourse = Object.values(courseMap).filter((p) => p.completed).length;
  const totalCompleted = completedGeneral + completedCourse;

  const gameTotal =
    (progress?.gameScores?.word_match || 0) +
    (progress?.gameScores?.grammar_challenge || 0) +
    (progress?.gameScores?.spelling_challenge || 0);

  const totalXp = totalCompleted * 25 + Math.round(gameTotal / 4) + 50;
  const level = Math.max(1, Math.floor(totalXp / 150) + 1);
  const xpIntoLevel = totalXp % 150;
  const levelProgressPercent = Math.round((xpIntoLevel / 150) * 100);

  const streakDays = totalCompleted > 0 ? Math.min(30, totalCompleted + 2) : 1;

  const badges: AchievementBadge[] = [
    {
      id: 'first-step',
      title: 'First Sound',
      description: 'Complete your first English lesson',
      unlocked: totalCompleted >= 1,
      accent: 'violet',
    },
    {
      id: 'word-wizard',
      title: 'Word Wizard',
      description: 'Score 50+ in Word Match',
      unlocked: (progress?.gameScores?.word_match || 0) >= 50,
      accent: 'sky',
    },
    {
      id: 'grammar-champ',
      title: 'Grammar Star',
      description: 'Score 60+ in Grammar Champion',
      unlocked: (progress?.gameScores?.grammar_challenge || 0) >= 60,
      accent: 'amber',
    },
    {
      id: 'spelling-bee',
      title: 'Spelling Ace',
      description: 'Score 40+ in Spelling Bee',
      unlocked: (progress?.gameScores?.spelling_challenge || 0) >= 40,
      accent: 'emerald',
    },
    {
      id: 'bookworm',
      title: 'Curated Saver',
      description: 'Bookmark 2 or more lessons',
      unlocked: (progress?.bookmarkedLessonIds?.length || 0) >= 2,
      accent: 'rose',
    },
    {
      id: 'scholar',
      title: 'Steady Scholar',
      description: 'Complete 5+ lessons & modules',
      unlocked: totalCompleted >= 5,
      accent: 'violet',
    },
  ];

  return {
    totalCompleted,
    totalXp,
    level,
    xpIntoLevel,
    levelProgressPercent,
    streakDays,
    gameTotal,
    badges,
  };
}

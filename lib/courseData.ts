import { SchoolClass, CourseTerm, CourseWeek, CourseLesson, SchoolClassId, TermId } from './types';

/**
 * 16 School Classes in strict order as requested:
 * 1. Reception 1
 * 2. Reception 2
 * 3. Nursery 1
 * 4. Nursery 2
 * 5. Year 1
 * 6. Year 2
 * 7. Year 3
 * 8. Year 4
 * 9. Year 5
 * 10. Year 6
 * 11. Year 7
 * 12. Year 8
 * 13. Year 9
 * 14. Year 10
 * 15. Year 11
 * 16. Year 12
 */
export const SCHOOL_CLASSES: SchoolClass[] = [
  {
    id: 'reception-1',
    name: 'Reception 1',
    stage: 'Early Years',
    ageRange: 'Ages 3 – 4',
    description: 'Foundational sound identification, nursery rhymes, listening skills, and vocal exploration.',
    badgeLabel: 'Foundations',
    themeGradient: 'from-purple-500 to-indigo-600',
    iconName: 'Baby',
    order: 1,
  },
  {
    id: 'reception-2',
    name: 'Reception 2',
    stage: 'Early Years',
    ageRange: 'Ages 4 – 5',
    description: 'Introductory letter sound blending, environmental listening, and rhythmic word games.',
    badgeLabel: 'Pre-Phonics',
    themeGradient: 'from-violet-500 to-purple-600',
    iconName: 'Sparkles',
    order: 2,
  },
  {
    id: 'nursery-1',
    name: 'Nursery 1',
    stage: 'Early Years',
    ageRange: 'Ages 4 – 5',
    description: 'Phonemic awareness, picture word associations, and vocal sound imitation.',
    badgeLabel: 'Early Phonics',
    themeGradient: 'from-fuchsia-500 to-purple-600',
    iconName: 'Smile',
    order: 3,
  },
  {
    id: 'nursery-2',
    name: 'Nursery 2',
    stage: 'Early Years',
    ageRange: 'Ages 5 – 6',
    description: 'Single-letter phonic values, sound pairing, and spoken etiquette phrases.',
    badgeLabel: 'Phonics Launch',
    themeGradient: 'from-purple-600 to-pink-600',
    iconName: 'BookOpen',
    order: 4,
  },
  {
    id: 'year-1',
    name: 'Year 1',
    stage: 'Primary',
    ageRange: 'Ages 5 – 6',
    description: 'Short vowels, CVC word decoding, high-frequency sight words, and simple sentence articulation.',
    badgeLabel: 'Key Stage 1',
    themeGradient: 'from-indigo-600 to-purple-600',
    iconName: 'Compass',
    order: 5,
  },
  {
    id: 'year-2',
    name: 'Year 2',
    stage: 'Primary',
    ageRange: 'Ages 6 – 7',
    description: 'Consonant blends, digraphs (sh, ch, th), long vowel magic-e patterns, and expressive storytelling.',
    badgeLabel: 'Key Stage 1',
    themeGradient: 'from-purple-600 to-violet-700',
    iconName: 'PenTool',
    order: 6,
  },
  {
    id: 'year-3',
    name: 'Year 3',
    stage: 'Primary',
    ageRange: 'Ages 7 – 8',
    description: 'Vowel diphthongs, syllable stress, expanding descriptive vocabulary, and polite spoken dialogue.',
    badgeLabel: 'Key Stage 2',
    themeGradient: 'from-violet-600 to-indigo-700',
    iconName: 'BookMarked',
    order: 7,
  },
  {
    id: 'year-4',
    name: 'Year 4',
    stage: 'Primary',
    ageRange: 'Ages 8 – 9',
    description: 'Complex consonant clusters, silent letters, sentence rhythm, and conversational confidence.',
    badgeLabel: 'Key Stage 2',
    themeGradient: 'from-purple-700 to-purple-900',
    iconName: 'Brain',
    order: 8,
  },
  {
    id: 'year-5',
    name: 'Year 5',
    stage: 'Primary',
    ageRange: 'Ages 9 – 10',
    description: 'Word etymology, Greek and Latin roots, formal versus informal tone, and elocution mastery.',
    badgeLabel: 'Key Stage 2',
    themeGradient: 'from-indigo-700 to-violet-800',
    iconName: 'Award',
    order: 9,
  },
  {
    id: 'year-6',
    name: 'Year 6',
    stage: 'Primary',
    ageRange: 'Ages 10 – 11',
    description: 'Advanced pronunciation, public presentation, intonation nuances, and transition readiness.',
    badgeLabel: 'Primary Exit',
    themeGradient: 'from-violet-700 to-fuchsia-800',
    iconName: 'GraduationCap',
    order: 10,
  },
  {
    id: 'year-7',
    name: 'Year 7',
    stage: 'Junior Secondary',
    ageRange: 'Ages 11 – 12',
    description: 'Standard English speech, phonetic transcription basics (IPA), and rhetoric fundamentals.',
    badgeLabel: 'Key Stage 3',
    themeGradient: 'from-purple-800 to-indigo-900',
    iconName: 'Backpack',
    order: 11,
  },
  {
    id: 'year-8',
    name: 'Year 8',
    stage: 'Junior Secondary',
    ageRange: 'Ages 12 – 13',
    description: 'Voice modulation, debate articulation, persuasive diction, and conversational diplomacy.',
    badgeLabel: 'Key Stage 3',
    themeGradient: 'from-indigo-800 to-purple-900',
    iconName: 'Mic',
    order: 12,
  },
  {
    id: 'year-9',
    name: 'Year 9',
    stage: 'Junior Secondary',
    ageRange: 'Ages 13 – 14',
    description: 'Critical oratory, spoken prose analysis, accent refinement, and checkpoint oral examinations.',
    badgeLabel: 'Junior Exit',
    themeGradient: 'from-violet-800 to-purple-950',
    iconName: 'Medal',
    order: 13,
  },
  {
    id: 'year-10',
    name: 'Year 10',
    stage: 'Senior Secondary',
    ageRange: 'Ages 14 – 15',
    description: 'Senior English phonology, academic register, sophisticated discourse, and interview diction.',
    badgeLabel: 'Senior 1',
    themeGradient: 'from-purple-900 to-slate-900',
    iconName: 'Glasses',
    order: 14,
  },
  {
    id: 'year-11',
    name: 'Year 11',
    stage: 'Senior Secondary',
    ageRange: 'Ages 15 – 16',
    description: 'Advanced oral English, international accent neutrality, and presentation leadership.',
    badgeLabel: 'Senior 2',
    themeGradient: 'from-indigo-900 to-purple-950',
    iconName: 'Star',
    order: 15,
  },
  {
    id: 'year-12',
    name: 'Year 12',
    stage: 'Senior Secondary',
    ageRange: 'Ages 16 – 18',
    description: 'Mastery of English spoken eloquence, global professional oratory, and university oral readiness.',
    badgeLabel: 'Final Exit',
    themeGradient: 'from-purple-950 to-indigo-950',
    iconName: 'Trophy',
    order: 16,
  },
];

/**
 * 3 Terms per class
 */
export const COURSE_TERMS: CourseTerm[] = [
  {
    id: 'first-term',
    name: 'First Term',
    termNumber: 1,
    description: 'Core foundation, sound introduction, phonemic awareness, and baseline speaking skills.',
    themeColor: '#6D28D9',
  },
  {
    id: 'second-term',
    name: 'Second Term',
    termNumber: 2,
    description: 'Sound consolidation, compound words, expressive reading, and conversational etiquette.',
    themeColor: '#4C1D95',
  },
  {
    id: 'third-term',
    name: 'Third Term',
    termNumber: 3,
    description: 'Fluency mastery, public speaking, end-of-year review, and performance showcases.',
    themeColor: '#8B5CF6',
  },
];

/**
 * 10 Weeks per term, with Week 7 as MID-TERM BREAK
 */
export function getWeeksForTerm(termNumber: number = 1): CourseWeek[] {
  return [
    {
      weekNumber: 1,
      title: 'Week 1: Term Welcome & Sound Orientation',
      isMidTermBreak: false,
      summary: 'Diagnostic sound check, vocal warm-ups, and introduction to the term syllabus.',
    },
    {
      weekNumber: 2,
      title: 'Week 2: Core Sound Identification',
      isMidTermBreak: false,
      summary: 'Focusing on targeted vowel sounds and primary consonant enunciation.',
    },
    {
      weekNumber: 3,
      title: 'Week 3: Blending & Word Building',
      isMidTermBreak: false,
      summary: 'Combining primary phonemes into rhythmic words and high-frequency phrases.',
    },
    {
      weekNumber: 4,
      title: 'Week 4: Listening Accuracy & Mimicry',
      isMidTermBreak: false,
      summary: 'Distinguishing subtle phonetic contrasts through interactive audio exercises.',
    },
    {
      weekNumber: 5,
      title: 'Week 5: Rhythm, Syllables & Accentuation',
      isMidTermBreak: false,
      summary: 'Exploring natural cadence, word stress, and clapping out spoken beats.',
    },
    {
      weekNumber: 6,
      title: 'Week 6: Pre-Break Checkpoint & Dialogue Practice',
      isMidTermBreak: false,
      summary: 'Applying the first half of the term concepts in short conversation drills.',
    },
    {
      weekNumber: 7,
      title: 'Week 7: Mid-Term Break',
      isMidTermBreak: true,
      summary: 'Official Mid-Term Break! Rest, recharge, or participate in optional fun revision activities.',
      optionalActivity: {
        title: 'Optional Break Phonics Drill & Word Quest',
        description: 'No mandatory video lessons this week. Enjoy a relaxing recess or play optional phonics mini-games.',
        type: 'revision',
      },
    },
    {
      weekNumber: 8,
      title: 'Week 8: Advanced Sound Patterns & Digraphs',
      isMidTermBreak: false,
      summary: 'Returning refreshed to tackle compound letter combinations and long vowel sounds.',
    },
    {
      weekNumber: 9,
      title: 'Week 9: Expressive Reading & Polite Dialogue',
      isMidTermBreak: false,
      summary: 'Integrating polite manners into spoken sentences with confident clarity.',
    },
    {
      weekNumber: 10,
      title: 'Week 10: Term Review & Mastery Showcase',
      isMidTermBreak: false,
      summary: 'Comprehensive review of all 10 weeks, speech recitals, and milestone celebration.',
    },
  ];
}

/**
 * Authentic, linked course lessons with exact classId, termId, and weekNumber.
 * Week 7 has NO mandatory lessons. Empty weeks across classes/terms show honest empty states.
 */
export const INITIAL_COURSE_LESSONS: CourseLesson[] = [
  // --- RECEPTION 1: FIRST TERM ---
  {
    id: 'rec1-t1-w1-l1',
    classId: 'reception-1',
    termId: 'first-term',
    weekNumber: 1,
    lessonOrder: 1,
    title: 'The Hello Sound & Mouth Warm-Up',
    slug: 'hello-sound-mouth-warmup',
    description: 'Playful mouth opening exercises and singing the joyful English greeting song.',
    thumbnail: '/images/category_video_lessons.jpg',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    durationMinutes: 4,
    durationSeconds: 240,
    isPremium: false,
    topic: 'Vocal Exploration',
    objectives: [
      'Warm up the mouth, lips, and tongue muscles',
      'Say "Hello" and "Good Morning" with open, happy vowels',
      'Follow along with teacher rhythm claps',
    ],
    notes: [
      'Encourage children to smile wide when saying /h/ and /e/.',
      'Mirror practice helps little learners see their lip shapes.',
    ],
    keyVocabulary: ['Hello', 'Morning', 'Smile', 'Sing'],
    quizQuestions: [
      {
        question: 'What do we say when meeting our teacher in the morning?',
        options: ['Good Morning!', 'Good Night!', 'Goodbye!'],
        correctIndex: 0,
        explanation: 'We greet politely with "Good Morning" when we arrive!',
      },
    ],
    createdAt: '2026-09-01T08:00:00Z',
  },
  {
    id: 'rec1-t1-w1-l2',
    classId: 'reception-1',
    termId: 'first-term',
    weekNumber: 1,
    lessonOrder: 2,
    title: 'Animal Sounds: Listen & Repeat',
    slug: 'animal-sounds-listen-repeat',
    description: 'Explore the sounds of friendly animals: buzzing bees, hissing snakes, and ticking clocks.',
    thumbnail: '/images/category_learning_games.jpg',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
    durationMinutes: 5,
    durationSeconds: 300,
    isPremium: false,
    topic: 'Sound Imitation',
    objectives: [
      'Isolate the /s/ sound like a snake',
      'Make the buzzing /z/ vibration',
      'Practice soft and loud vocal volume',
    ],
    notes: [
      'The /s/ sound is quiet and continuous.',
      'Place gentle fingers on throat to feel the buzz of /z/.',
    ],
    keyVocabulary: ['Snake /s/', 'Bee /z/', 'Soft', 'Loud'],
    quizQuestions: [
      {
        question: 'Which creature makes the soft /s-s-s/ sound?',
        options: ['The snake', 'The lion', 'The elephant'],
        correctIndex: 0,
        explanation: 'Snakes make the soft /s-s-s/ sound!',
      },
    ],
    createdAt: '2026-09-02T08:00:00Z',
  },
  {
    id: 'rec1-t1-w2-l1',
    classId: 'reception-1',
    termId: 'first-term',
    weekNumber: 2,
    lessonOrder: 1,
    title: 'The /a/ Sound: Ants on the Apple',
    slug: 'the-a-sound-ants-apple',
    description: 'Learn the short /æ/ sound with colorful animations and interactive finger actions.',
    thumbnail: '/images/category_video_lessons.jpg',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    durationMinutes: 6,
    durationSeconds: 360,
    isPremium: false,
    topic: 'Short Vowels',
    objectives: [
      'Articulate the short /æ/ vowel sound clearly',
      'Spot words that begin with /a/ like apple, ant, and axe',
      'Trace the letter "a" in the air with index finger',
    ],
    notes: [
      'Keep chin lowered slightly and open mouth midway for short /æ/.',
    ],
    keyVocabulary: ['Apple', 'Ant', 'Arrow', 'Alligator'],
    createdAt: '2026-09-08T08:00:00Z',
  },
  {
    id: 'rec1-t1-w3-l1',
    classId: 'reception-1',
    termId: 'first-term',
    weekNumber: 3,
    lessonOrder: 1,
    title: 'The /t/ & /p/ Sounds: Ticking Clocks & Popcorn',
    slug: 'the-t-p-sounds-ticking-popcorn',
    description: 'Crisp consonant release: the tapping /t/ sound and the soft airy /p/ pop.',
    thumbnail: '/images/category_good_manners.jpg',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
    durationMinutes: 5,
    durationSeconds: 300,
    isPremium: false,
    topic: 'Crisp Consonants',
    objectives: [
      'Produce the /t/ sound with tongue tip on upper gum',
      'Gently pop lips together for /p/',
      'Blend /a/ and /t/ to make "at"',
    ],
    notes: ['Never add an "uh" sound at the end; keep /t/ pure and short!'],
    keyVocabulary: ['Tap', 'Top', 'Pan', 'Pop', 'At'],
    createdAt: '2026-09-15T08:00:00Z',
  },

  // --- RECEPTION 2: FIRST TERM ---
  {
    id: 'rec2-t1-w1-l1',
    classId: 'reception-2',
    termId: 'first-term',
    weekNumber: 1,
    lessonOrder: 1,
    title: 'Blending Two Sounds: At, An, Am',
    slug: 'blending-two-sounds-at-an-am',
    description: 'Smooth sound sliding from vowel /a/ into consonant endings.',
    thumbnail: '/images/category_video_lessons.jpg',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
    durationMinutes: 6,
    durationSeconds: 360,
    isPremium: false,
    topic: 'Sound Blending',
    objectives: [
      'Slide continuously from /a/ to /t/ without pauses',
      'Read and pronounce the words "at", "an", and "am"',
      'Use the words in spoken nursery rhymes',
    ],
    notes: ['Continuous phonation prevents disjointed reading.'],
    keyVocabulary: ['At', 'An', 'Am', 'Cat', 'Man'],
    createdAt: '2026-09-01T09:00:00Z',
  },

  // --- NURSERY 1: FIRST TERM ---
  {
    id: 'nur1-t1-w1-l1',
    classId: 'nursery-1',
    termId: 'first-term',
    weekNumber: 1,
    lessonOrder: 1,
    title: 'Rhyme Time: Cat on the Mat',
    slug: 'rhyme-time-cat-on-mat',
    description: 'Discovering word families and rhyming sounds with delightful illustrated animals.',
    thumbnail: '/images/category_learning_games.jpg',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyBlazes.mp4',
    durationMinutes: 5,
    durationSeconds: 300,
    isPremium: false,
    topic: 'Rhyme & Rhythm',
    objectives: [
      'Hear ending rhymes in simple stories',
      'Identify that "cat", "hat", and "mat" share the same ending sound',
    ],
    notes: ['Rhyming trains phonological sensitivity essential for reading fluency.'],
    keyVocabulary: ['Cat', 'Hat', 'Mat', 'Bat'],
    createdAt: '2026-09-02T09:00:00Z',
  },

  // --- YEAR 1: FIRST TERM ---
  {
    id: 'yr1-t1-w1-l1',
    classId: 'year-1',
    termId: 'first-term',
    weekNumber: 1,
    lessonOrder: 1,
    title: 'Short Vowels Mastery: a, e, i, o, u',
    slug: 'short-vowels-mastery',
    description: 'Clear differentiation of the five short English vowel sounds in everyday speech.',
    thumbnail: '/images/category_video_lessons.jpg',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    durationMinutes: 7,
    durationSeconds: 420,
    isPremium: false,
    topic: 'Vowel Discrimination',
    objectives: [
      'Distinguish between /e/ (bed) and /i/ (bid) mouth positions',
      'Pronounce 15 high-frequency CVC words accurately',
      'Speak short sentences with steady breath support',
    ],
    notes: [
      'Vowels are the heart of every syllable in English.',
      'Always pronounce clearly without dropping ending consonants.',
    ],
    keyVocabulary: ['Bed', 'Bad', 'Bid', 'Bod', 'Bud'],
    quizQuestions: [
      {
        question: 'Which word has the short /e/ sound?',
        options: ['Pen', 'Pin', 'Pan'],
        correctIndex: 0,
        explanation: 'Pen has the short /e/ sound!',
      },
    ],
    createdAt: '2026-09-03T09:00:00Z',
  },
  {
    id: 'yr1-t1-w1-l2',
    classId: 'year-1',
    termId: 'first-term',
    weekNumber: 1,
    lessonOrder: 2,
    title: 'Sight Words & Sentence Cadence: The, Is, My',
    slug: 'sight-words-sentence-cadence',
    description: 'Combining core phonics with common sight words for fluent, melodic speaking.',
    thumbnail: '/images/category_good_manners.jpg',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
    durationMinutes: 8,
    durationSeconds: 480,
    isPremium: false,
    topic: 'Sight Words & Fluency',
    objectives: [
      'Instantly recognize "the", "is", and "my" by sight and sound',
      'Read: "The cat is on my lap" with natural pausing',
    ],
    notes: ['Remind children that "the" uses the gentle voiced /ð/ sound.'],
    keyVocabulary: ['The', 'Is', 'My', 'On', 'In'],
    createdAt: '2026-09-04T09:00:00Z',
  },
  {
    id: 'yr1-t1-w2-l1',
    classId: 'year-1',
    termId: 'first-term',
    weekNumber: 2,
    lessonOrder: 1,
    title: 'Magic Silent "e": Cap to Cape',
    slug: 'magic-silent-e-cap-to-cape',
    description: 'How silent e transforms short vowels into long, open sounds.',
    thumbnail: '/images/category_video_lessons.jpg',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    durationMinutes: 8,
    durationSeconds: 480,
    isPremium: true,
    topic: 'Long Vowels',
    objectives: [
      'Demonstrate how silent e at the end makes the vowel say its own letter name',
      'Contrast: cap/cape, tap/tape, mat/mate',
    ],
    notes: ['The final e does not make any sound of its own; it empowers the vowel.'],
    keyVocabulary: ['Cap', 'Cape', 'Tap', 'Tape', 'Hat', 'Hate'],
    createdAt: '2026-09-10T09:00:00Z',
  },

  // --- YEAR 2: FIRST TERM ---
  {
    id: 'yr2-t1-w1-l1',
    classId: 'year-2',
    termId: 'first-term',
    weekNumber: 1,
    lessonOrder: 1,
    title: 'Consonant Digraphs: The "sh" and "ch" Sounds',
    slug: 'consonant-digraphs-sh-ch',
    description: 'Mastering the quiet whisper of "sh" and the crisp, lively train chug of "ch".',
    thumbnail: '/images/category_video_lessons.jpg',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
    durationMinutes: 9,
    durationSeconds: 540,
    isPremium: false,
    topic: 'Digraphs',
    objectives: [
      'Position lips smoothly for the "sh" sound without voicing',
      'Articulate "ch" cleanly with sudden release',
      'Read words: ship, chip, shoe, chew',
    ],
    notes: ['Do not confuse "ch" with "sh"; "ch" begins with a stop like /t/.'],
    keyVocabulary: ['Ship', 'Chip', 'Shoe', 'Chew', 'Shop', 'Chop'],
    createdAt: '2026-09-03T10:00:00Z',
  },

  // --- YEAR 3: FIRST TERM ---
  {
    id: 'yr3-t1-w1-l1',
    classId: 'year-3',
    termId: 'first-term',
    weekNumber: 1,
    lessonOrder: 1,
    title: 'The Voiced & Unvoiced "th": Think vs This',
    slug: 'voiced-unvoiced-th-think-this',
    description: 'Perfecting the dental fricative sound by placing the tongue tip between the teeth.',
    thumbnail: '/images/category_video_lessons.jpg',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
    durationMinutes: 10,
    durationSeconds: 600,
    isPremium: false,
    topic: 'Dental Fricatives',
    objectives: [
      'Feel the difference between soft /θ/ (think, thank) and buzzing /ð/ (this, that)',
      'Avoid substituting /t/ or /d/ for "th"',
      'Practice courtesy sentences: "Thank you very much"',
    ],
    notes: ['Keep the tongue gently visible between teeth when articulating.'],
    keyVocabulary: ['Think', 'Thank', 'This', 'That', 'Father', 'Together'],
    createdAt: '2026-09-05T10:00:00Z',
  },

  // --- YEAR 6: FIRST TERM ---
  {
    id: 'yr6-t1-w1-l1',
    classId: 'year-6',
    termId: 'first-term',
    weekNumber: 1,
    lessonOrder: 1,
    title: 'Syllabic Stress & Vocal Pitch in Public Speaking',
    slug: 'syllabic-stress-vocal-pitch',
    description: 'Learn where to place emphasis in multi-syllabic words for authoritative clarity.',
    thumbnail: '/images/category_video_lessons.jpg',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyBlazes.mp4',
    durationMinutes: 11,
    durationSeconds: 660,
    isPremium: false,
    topic: 'Elocution & Stress',
    objectives: [
      'Locate primary and secondary stress in words like "pho-TO-gra-phy" vs "PHO-to-graph"',
      'Modulate pitch to keep audiences engaged during presentations',
    ],
    notes: ['In English, stressed syllables are louder, longer, and higher in pitch.'],
    keyVocabulary: ['Photograph', 'Photography', 'Photographic', 'Intonation', 'Cadence'],
    createdAt: '2026-09-06T10:00:00Z',
  },

  // --- YEAR 7: FIRST TERM ---
  {
    id: 'yr7-t1-w1-l1',
    classId: 'year-7',
    termId: 'first-term',
    weekNumber: 1,
    lessonOrder: 1,
    title: 'Introduction to the International Phonetic Alphabet (IPA)',
    slug: 'intro-to-ipa-phonetics',
    description: 'Decoding English pronunciation symbols for independent dictionary mastery.',
    thumbnail: '/images/category_video_lessons.jpg',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    durationMinutes: 12,
    durationSeconds: 720,
    isPremium: false,
    topic: 'Phonetic Transcription',
    objectives: [
      'Read the phonetic symbols for standard English vowels and diphthongs',
      'Use dictionary pronunciation brackets to verify unfamiliar vocabulary',
    ],
    notes: ['IPA provides a universal 1-to-1 mapping between symbol and sound.'],
    keyVocabulary: ['Phoneme', 'IPA', 'Schwa /ə/', 'Transcription'],
    createdAt: '2026-09-07T10:00:00Z',
  },
];

const DELETED_LESSONS_KEY = 'gspeak_deleted_course_lessons';

export function getDeletedCourseLessonIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(DELETED_LESSONS_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

export function recordDeletedCourseLessonId(id: string): void {
  if (typeof window === 'undefined') return;
  try {
    const set = getDeletedCourseLessonIds();
    set.add(id);
    localStorage.setItem(DELETED_LESSONS_KEY, JSON.stringify(Array.from(set)));
  } catch (e) {
    console.warn('Could not record deleted lesson ID', e);
  }
}

// Dynamic runtime store that incorporates Firestore-synced course lessons
let runtimeLessonsStore: CourseLesson[] = [...INITIAL_COURSE_LESSONS];

export function setCourseLessonsStore(lessons: CourseLesson[]): void {
  const deleted = getDeletedCourseLessonIds();
  runtimeLessonsStore = lessons.filter((l) => !deleted.has(l.id));
}

export function getCourseLessonsStore(): CourseLesson[] {
  const deleted = getDeletedCourseLessonIds();
  return runtimeLessonsStore.filter((l) => !deleted.has(l.id));
}

export function addCourseLessonToStore(lesson: CourseLesson): void {
  const deleted = getDeletedCourseLessonIds();
  if (deleted.has(lesson.id)) {
    // If it was previously marked deleted and now re-created, remove from deleted set
    deleted.delete(lesson.id);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(DELETED_LESSONS_KEY, JSON.stringify(Array.from(deleted)));
      } catch {}
    }
  }

  const idx = runtimeLessonsStore.findIndex((l) => l.id === lesson.id);
  if (idx >= 0) {
    runtimeLessonsStore[idx] = lesson;
  } else {
    runtimeLessonsStore.push(lesson);
  }
}

export function removeCourseLessonFromStore(lessonId: string): void {
  recordDeletedCourseLessonId(lessonId);
  runtimeLessonsStore = runtimeLessonsStore.filter((l) => l.id !== lessonId);
}

/**
 * Helper to fetch lessons by class, term, and week
 */
export function getLessonsForCourse(
  classId: SchoolClassId,
  termId: TermId,
  weekNumber: number
): CourseLesson[] {
  const deleted = getDeletedCourseLessonIds();
  return runtimeLessonsStore.filter(
    (l) => !deleted.has(l.id) && l.classId === classId && l.termId === termId && l.weekNumber === weekNumber
  ).sort((a, b) => a.lessonOrder - b.lessonOrder);
}

/**
 * Helper to get all lessons for a class & term
 */
export function getTermLessons(classId: SchoolClassId, termId: TermId): CourseLesson[] {
  const deleted = getDeletedCourseLessonIds();
  return runtimeLessonsStore.filter(
    (l) => !deleted.has(l.id) && l.classId === classId && l.termId === termId
  );
}

/**
 * Helper to get all lessons for an entire class
 */
export function getClassLessons(classId: SchoolClassId): CourseLesson[] {
  const deleted = getDeletedCourseLessonIds();
  return runtimeLessonsStore.filter((l) => !deleted.has(l.id) && l.classId === classId);
}



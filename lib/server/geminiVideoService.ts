import { GoogleGenAI, ThinkingLevel, Type, type Part } from '@google/genai';
import {
  AssessmentQuestion,
  AssessmentQuestionType,
  LessonAiDraftPayload,
  LessonNoteSection,
  VocabularyItem,
} from '../types';
import { extractYouTubeVideoId } from '../videoUtils';
import { assertSafePublicHttpUrl, safeFetchPublicUrl } from './urlSafety';

const GEMINI_ANALYSIS_MODEL = 'gemini-4-hydrogen';
const GEMINI_TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';
const MAX_INLINE_BYTES = 12 * 1024 * 1024; // 12 MB
const MAX_REMOTE_VIDEO_BYTES = 60 * 1024 * 1024; // 60 MB
const MAX_UPLOAD_BYTES = 95 * 1024 * 1024; // 95 MB

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export class VideoAnalysisError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface AnalyzeVideoLessonInput {
  sourceType: 'youtube' | 'direct' | 'upload';
  videoUrl?: string;
  fileBuffer?: Buffer;
  fileMimeType?: string;
  fileName?: string;
  lessonTitle?: string;
  topic?: string;
  targetAudienceLevel: string;
}

export interface AnalyzeVideoLessonResult {
  detectedTopic: string;
  analysisContext: string;
  draft: LessonAiDraftPayload;
}

export type RegenerableSection = 'objectives' | 'vocabulary' | 'notes' | 'quiz';

export interface RegenerateSectionInput {
  section: RegenerableSection;
  analysisContext: string;
  targetAudienceLevel: string;
  lessonTitle?: string;
  topic?: string;
  adminHint?: string;
}

function ensureGeminiConfigured() {
  if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_API_KEY.trim()) {
    throw new VideoAnalysisError(
      503,
      'GEMINI_NOT_CONFIGURED',
      'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable AI lesson analysis.'
    );
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTimedTextXml(xml: string): string {
  const segments: string[] = [];
  const regex = /<text[^>]*>([\s\S]*?)<\/text>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(xml)) !== null) {
    const clean = decodeHtmlEntities(match[1].replace(/<[^>]+>/g, ' '));
    if (clean) segments.push(clean);
  }
  if (segments.length > 0) return segments.join(' ');

  // Support <p> segments in newer YouTube timedtext format=srv3
  const pRegex = /<p[^>]*>([\s\S]*?)<\/p>/gi;
  while ((match = pRegex.exec(xml)) !== null) {
    const clean = decodeHtmlEntities(match[1].replace(/<[^>]+>/g, ' '));
    if (clean) segments.push(clean);
  }
  return segments.join(' ');
}

function extractBalancedJsonObject(source: string, marker: string): string | null {
  const markerIndex = source.indexOf(marker);
  if (markerIndex < 0) return null;
  const braceStart = source.indexOf('{', markerIndex);
  if (braceStart < 0) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = braceStart; i < source.length; i += 1) {
    const ch = source[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\' && inString) {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (ch === '{') depth += 1;
    if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return source.slice(braceStart, i + 1);
      }
    }
  }
  return null;
}

/**
 * Fetches official or auto-generated English captions from a public YouTube watch page when available.
 */
async function fetchYouTubeTranscript(videoId: string): Promise<string | null> {
  const watchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&hl=en`;
  try {
    const res = await safeFetchPublicUrl(watchUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; EducationalAnalyzer/1.0)',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      timeoutMs: 15000,
    });
    if (!res.ok) return null;
    const html = await res.text();
    const playerJsonRaw = extractBalancedJsonObject(html, 'ytInitialPlayerResponse');
    if (!playerJsonRaw) return null;

    const playerData = JSON.parse(playerJsonRaw) as {
      playabilityStatus?: { status?: string };
      captions?: {
        playerCaptionsTracklistRenderer?: {
          captionTracks?: {
            baseUrl?: string;
            languageCode?: string;
            kind?: string;
          }[];
        };
      };
    };

    if (playerData.playabilityStatus?.status && playerData.playabilityStatus.status !== 'OK') {
      return null;
    }

    const tracks = playerData.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
    if (!tracks.length) return null;

    const preferredTrack =
      tracks.find((t) => t.languageCode?.toLowerCase().startsWith('en') && t.kind !== 'asr') ||
      tracks.find((t) => t.languageCode?.toLowerCase().startsWith('en')) ||
      tracks[0];

    if (!preferredTrack?.baseUrl) return null;
    await assertSafePublicHttpUrl(preferredTrack.baseUrl);

    const captionRes = await safeFetchPublicUrl(preferredTrack.baseUrl, { timeoutMs: 12000 });
    if (!captionRes.ok) return null;
    const rawCaptions = await captionRes.text();
    const transcript = extractTimedTextXml(rawCaptions).slice(0, 32000).trim();
    const wordCount = transcript.split(/\s+/).filter(Boolean).length;
    return wordCount >= 20 ? transcript : null;
  } catch {
    return null;
  }
}

function guessMimeTypeFromUrlOrHeader(url: string, headerType: string | null): string | null {
  const cleanHeader = (headerType || '').split(';')[0].trim().toLowerCase();
  if (cleanHeader.startsWith('video/') || cleanHeader.startsWith('audio/')) {
    return cleanHeader;
  }
  const lowerUrl = url.split('?')[0].toLowerCase();
  if (lowerUrl.endsWith('.mp4') || lowerUrl.endsWith('.m4v')) return 'video/mp4';
  if (lowerUrl.endsWith('.webm')) return 'video/webm';
  if (lowerUrl.endsWith('.mov')) return 'video/quicktime';
  if (lowerUrl.endsWith('.mp3')) return 'audio/mpeg';
  if (lowerUrl.endsWith('.wav')) return 'audio/wav';
  if (lowerUrl.endsWith('.m4a')) return 'audio/mp4';
  if (cleanHeader === 'application/octet-stream') return 'video/mp4';
  return null;
}

async function readResponseWithLimit(res: Response, maxBytes: number): Promise<Buffer> {
  const contentLength = Number(res.headers.get('content-length') || 0);
  if (contentLength > maxBytes) {
    throw new VideoAnalysisError(
      413,
      'VIDEO_TOO_LARGE',
      `Remote video exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB server analysis limit.`
    );
  }
  if (!res.body) {
    const ab = await res.arrayBuffer();
    if (ab.byteLength > maxBytes) {
      throw new VideoAnalysisError(413, 'VIDEO_TOO_LARGE', 'Remote video exceeds size limit.');
    }
    return Buffer.from(ab);
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new VideoAnalysisError(
          413,
          'VIDEO_TOO_LARGE',
          `Remote video exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB server analysis limit.`
        );
      }
      chunks.push(value);
    }
  }

  return Buffer.concat(chunks);
}

async function runWithBinaryVideoPart<T>(
  buffer: Buffer,
  mimeType: string,
  displayName: string,
  runner: (mediaPart: Part) => Promise<T>
): Promise<T> {
  if (buffer.byteLength <= MAX_INLINE_BYTES) {
    const part: Part = {
      inlineData: {
        mimeType,
        data: buffer.toString('base64'),
      },
    };
    return runner(part);
  }

  const blob = new Blob([new Uint8Array(buffer)], { type: mimeType });
  const uploaded = await ai.files.upload({
    file: blob,
    config: {
      mimeType,
      displayName: displayName.slice(0, 100),
    },
  });

  if (!uploaded?.name) {
    throw new VideoAnalysisError(502, 'GEMINI_FILE_UPLOAD_FAILED', 'Failed to stage video file for AI analysis.');
  }

  try {
    let fileState = uploaded;
    const deadline = Date.now() + 75000;
    while (fileState.state === 'PROCESSING') {
      if (Date.now() > deadline) {
        throw new VideoAnalysisError(
          504,
          'VIDEO_PROCESSING_TIMEOUT',
          'Timed out waiting for uploaded video processing. Please try a shorter clip or retry.'
        );
      }
      await new Promise((r) => setTimeout(r, 2500));
      fileState = await ai.files.get({ name: uploaded.name });
    }

    if (fileState.state === 'FAILED' || !fileState.uri) {
      throw new VideoAnalysisError(
        422,
        'VIDEO_PROCESSING_FAILED',
        'Could not process this video encoding. Please upload a standard MP4 (H.264/AAC) or WebM file.'
      );
    }

    const part: Part = {
      fileData: {
        fileUri: fileState.uri,
        mimeType: fileState.mimeType || mimeType,
      },
    };
    return await runner(part);
  } finally {
    await ai.files.delete({ name: uploaded.name }).catch(() => {});
  }
}

const FULL_LESSON_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    videoAccessible: {
      type: Type.BOOLEAN,
      description:
        'True ONLY if actual spoken audio, dialogue, on-screen text, or instructional visuals from the video/transcript were directly observed. False if unreadable, inaccessible, silent without visuals, or empty.',
    },
    inaccessibleReason: {
      type: Type.STRING,
      description: 'Short factual reason if videoAccessible is false; empty string otherwise.',
    },
    detectedTopic: {
      type: Type.STRING,
      description: 'Concise 2-6 word educational topic directly observed in the video.',
    },
    analysisContext: {
      type: Type.STRING,
      description:
        'Detailed factual breakdown of what the instructor says, demonstrates, spells, or illustrates in the video, suitable for grounding follow-up edits without re-reading the video.',
    },
    objectives: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '3 to 5 clear, measurable learning objectives grounded directly in the video.',
    },
    vocabularyItems: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          word: { type: Type.STRING },
          definition: { type: Type.STRING },
          example: { type: Type.STRING },
        },
        required: ['word', 'definition', 'example'],
      },
      description: '5 to 10 key English words or terms taught or spoken in the video with age-appropriate definitions and examples.',
    },
    structuredNotes: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          heading: { type: Type.STRING },
          subheading: { type: Type.STRING },
          points: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['heading', 'points'],
      },
      description: '3 to 5 clearly organized study note sections summarizing key concepts, pronunciation rules, or etiquette points from the video.',
    },
    assessmentQuestions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          type: {
            type: Type.STRING,
            description: 'Must be one of: multiple_choice, true_false, short_answer',
          },
          question: { type: Type.STRING },
          options: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '4 options for multiple_choice, 2 options ["True","False"] for true_false, or empty array [] for short_answer.',
          },
          correctIndex: {
            type: Type.INTEGER,
            description: 'Zero-based index of the correct option for multiple_choice or true_false. Use 0 for short_answer.',
          },
          correctAnswer: { type: Type.STRING },
          acceptableAnswers: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Short answer accepted phrasing variants.',
          },
          explanation: { type: Type.STRING },
        },
        required: ['type', 'question', 'correctAnswer', 'explanation'],
      },
      description:
        '6 to 8 unique comprehension assessment questions directly testing what was taught in the video, mixing multiple_choice, true_false, and short_answer.',
    },
  },
  required: [
    'videoAccessible',
    'detectedTopic',
    'analysisContext',
    'objectives',
    'vocabularyItems',
    'structuredNotes',
    'assessmentQuestions',
  ],
};

interface RawGeminiLessonResponse {
  videoAccessible?: boolean;
  inaccessibleReason?: string;
  detectedTopic?: string;
  analysisContext?: string;
  objectives?: string[];
  vocabularyItems?: { word?: string; definition?: string; example?: string }[];
  structuredNotes?: { heading?: string; subheading?: string; points?: string[] }[];
  assessmentQuestions?: {
    type?: string;
    question?: string;
    options?: string[];
    correctIndex?: number;
    correctAnswer?: string;
    acceptableAnswers?: string[];
    explanation?: string;
  }[];
}

function sanitizeVocabularyItems(raw?: RawGeminiLessonResponse['vocabularyItems']): VocabularyItem[] {
  const seen = new Set<string>();
  const out: VocabularyItem[] = [];
  for (const item of raw || []) {
    const word = (item?.word || '').trim();
    const definition = (item?.definition || '').trim();
    const example = (item?.example || '').trim();
    if (!word || !definition) continue;
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      word: word.slice(0, 80),
      definition: definition.slice(0, 300),
      example: (example || `We practiced saying "${word}" clearly in today's lesson.`).slice(0, 300),
    });
    if (out.length >= 12) break;
  }
  return out;
}

function sanitizeStructuredNotes(raw?: RawGeminiLessonResponse['structuredNotes']): LessonNoteSection[] {
  const out: LessonNoteSection[] = [];
  for (const sec of raw || []) {
    const heading = (sec?.heading || '').trim();
    const subheading = (sec?.subheading || '').trim();
    const points = (sec?.points || [])
      .map((p) => String(p || '').trim())
      .filter(Boolean)
      .slice(0, 8);
    if (!heading || points.length === 0) continue;
    out.push({
      heading: heading.slice(0, 120),
      ...(subheading ? { subheading: subheading.slice(0, 160) } : {}),
      points: points.map((p) => p.slice(0, 400)),
    });
    if (out.length >= 8) break;
  }
  return out;
}

function sanitizeAssessmentQuestions(
  raw?: RawGeminiLessonResponse['assessmentQuestions']
): AssessmentQuestion[] {
  const seenQuestions = new Set<string>();
  const out: AssessmentQuestion[] = [];

  (raw || []).forEach((q, idx) => {
    const questionText = (q?.question || '').trim();
    const explanation = (q?.explanation || '').trim();
    if (!questionText) return;
    const dedupKey = questionText.toLowerCase();
    if (seenQuestions.has(dedupKey)) return;
    seenQuestions.add(dedupKey);

    const rawType = (q?.type || '').toLowerCase();
    let type: AssessmentQuestionType = 'multiple_choice';
    if (rawType === 'true_false' || rawType === 'true/false') type = 'true_false';
    else if (rawType === 'short_answer' || rawType === 'short-answer') type = 'short_answer';

    if (type === 'true_false') {
      const normalizedAns = (q?.correctAnswer || '').trim().toLowerCase();
      const isFalse = normalizedAns === 'false' || q?.correctIndex === 1;
      const correctIndex = isFalse ? 1 : 0;
      out.push({
        id: `q-${idx + 1}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'true_false',
        question: questionText.slice(0, 350),
        options: ['True', 'False'],
        correctIndex,
        correctAnswer: correctIndex === 0 ? 'True' : 'False',
        explanation: (explanation || 'Review the lesson example to confirm why this statement is accurate.').slice(0, 450),
      });
      return;
    }

    if (type === 'short_answer') {
      const ans = (q?.correctAnswer || '').trim();
      if (!ans) return;
      const acceptable = Array.from(
        new Set(
          [ans, ...(q?.acceptableAnswers || []).map((a) => String(a || '').trim())].filter(Boolean)
        )
      ).slice(0, 6);
      out.push({
        id: `q-${idx + 1}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'short_answer',
        question: questionText.slice(0, 350),
        correctAnswer: ans.slice(0, 180),
        acceptableAnswers: acceptable.map((a) => a.slice(0, 180)),
        explanation: (explanation || `Expected answer: ${ans}`).slice(0, 450),
      });
      return;
    }

    // Multiple Choice
    const options = (q?.options || []).map((o) => String(o || '').trim()).filter(Boolean).slice(0, 4);
    if (options.length < 2) return;
    let correctIndex =
      typeof q?.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex < options.length
        ? q.correctIndex
        : 0;
    const rawAns = (q?.correctAnswer || '').trim();
    if (rawAns) {
      const matchIdx = options.findIndex((o) => o.toLowerCase() === rawAns.toLowerCase());
      if (matchIdx >= 0) correctIndex = matchIdx;
    }
    out.push({
      id: `q-${idx + 1}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'multiple_choice',
      question: questionText.slice(0, 350),
      options,
      correctIndex,
      correctAnswer: options[correctIndex],
      explanation: (explanation || `Correct option: ${options[correctIndex]}`).slice(0, 450),
    });
  });

  return out.slice(0, 12);
}

function buildSystemInstruction(targetAudienceLevel: string): string {
  return [
    'You are an expert English speech, phonics, grammar, and etiquette curriculum designer for "G.O. Speak and Sound English".',
    `Target learner level: ${targetAudienceLevel}.`,
    'CRITICAL INTEGRITY RULES:',
    '1. Analyze ONLY the actual video visuals, speech, or provided transcript. NEVER guess or invent content solely from a lesson title, filename, or URL.',
    '2. If you cannot inspect/hear the video or there is insufficient spoken/visual educational content, set videoAccessible to false and provide an honest inaccessibleReason.',
    '3. Keep language clear, warm, accurate, and tailored to the target age/proficiency level.',
    '4. Always generate AT LEAST 6 (6 to 8) unique comprehension questions mixing multiple_choice, true_false, and short_answer, testing actual facts/sounds/examples from the video.',
  ].join('\n');
}

function parseGeminiJson<T>(rawText: string | undefined): T {
  if (!rawText || !rawText.trim()) {
    throw new VideoAnalysisError(502, 'EMPTY_AI_RESPONSE', 'The AI model returned an empty response. Please try again.');
  }
  try {
    return JSON.parse(rawText.trim()) as T;
  } catch {
    const cleaned = rawText
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '');
    return JSON.parse(cleaned) as T;
  }
}

async function generateGroundedPayload(parts: Part[], input: AnalyzeVideoLessonInput): Promise<AnalyzeVideoLessonResult> {
  const promptText = [
    `Analyze the attached educational lesson content carefully.`,
    input.lessonTitle ? `Optional admin reference label (do NOT use if it contradicts or isn't in the video): "${input.lessonTitle}"` : '',
    `Target learner level: ${input.targetAudienceLevel}.`,
    'Produce:',
    'A. Learning Objectives (3-5 measurable statements directly from the video)',
    'B. Vocabulary (5-10 important words/terms actually used or taught in the video, with simple age-appropriate definitions and examples)',
    'C. Structured Lesson Notes (3-5 sections with clear heading, optional subheading, and concrete bullet points)',
    'D. Assessment Questions (6-8 diverse questions mixing multiple_choice with 4 options, true_false, and short_answer, plus explanations).',
  ]
    .filter(Boolean)
    .join('\n');

  const response = await ai.models.generateContent({
    model: GEMINI_ANALYSIS_MODEL,
    contents: { parts: [...parts, { text: promptText }] },
    config: {
      systemInstruction: buildSystemInstruction(input.targetAudienceLevel),
      thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      responseMimeType: 'application/json',
      responseSchema: FULL_LESSON_RESPONSE_SCHEMA,
    },
  });

  const parsed = parseGeminiJson<RawGeminiLessonResponse>(response.text);

  if (parsed.videoAccessible === false) {
    throw new VideoAnalysisError(
      422,
      'VIDEO_INACCESSIBLE',
      parsed.inaccessibleReason ||
        'The video could not be analyzed directly (no accessible speech or visual lesson content was detected). Please upload an MP4/WebM file or provide a public video with audio/captions.'
    );
  }

  const analysisContext = (parsed.analysisContext || '').trim();
  if (analysisContext.length < 60) {
    throw new VideoAnalysisError(
      422,
      'INSUFFICIENT_VIDEO_CONTENT',
      'Not enough verifiable instructional content could be extracted from this video. Please upload the video file directly or ensure speech/captions are present.'
    );
  }

  const objectives = (parsed.objectives || [])
    .map((o) => String(o || '').trim())
    .filter(Boolean)
    .slice(0, 8);
  const vocabularyItems = sanitizeVocabularyItems(parsed.vocabularyItems);
  const structuredNotes = sanitizeStructuredNotes(parsed.structuredNotes);
  const assessmentQuestions = sanitizeAssessmentQuestions(parsed.assessmentQuestions);

  if (objectives.length === 0 || structuredNotes.length === 0 || assessmentQuestions.length < 5) {
    throw new VideoAnalysisError(
      422,
      'INCOMPLETE_GENERATION',
      'The AI analysis could not produce all required lesson materials (including at least 5 assessment questions) from this video. Try re-running analysis or uploading a clearer video.'
    );
  }

  return {
    detectedTopic: (parsed.detectedTopic || input.topic || 'English Lesson').trim().slice(0, 120),
    analysisContext: analysisContext.slice(0, 12000),
    draft: {
      objectives,
      vocabularyItems,
      structuredNotes,
      assessmentQuestions,
    },
  };
}

/**
 * Analyzes actual video content (uploaded binary, remote MP4/WebM URL, or YouTube URL/captions)
 * and builds structured educational materials grounded strictly in the observed video.
 */
export async function analyzeVideoLesson(input: AnalyzeVideoLessonInput): Promise<AnalyzeVideoLessonResult> {
  ensureGeminiConfigured();

  // 1. Direct Uploaded Video / Audio Buffer
  if (input.sourceType === 'upload') {
    if (!input.fileBuffer || input.fileBuffer.byteLength === 0) {
      throw new VideoAnalysisError(400, 'MISSING_FILE', 'No video file was received.');
    }
    if (input.fileBuffer.byteLength > MAX_UPLOAD_BYTES) {
      throw new VideoAnalysisError(413, 'FILE_TOO_LARGE', 'Uploaded file exceeds 95 MB limit.');
    }
    const mimeType = input.fileMimeType || 'video/mp4';
    if (!mimeType.startsWith('video/') && !mimeType.startsWith('audio/')) {
      throw new VideoAnalysisError(400, 'INVALID_MEDIA_TYPE', 'Please upload a valid MP4, WebM, MOV, or audio file.');
    }

    // If audio-only file, reinforce with explicit transcription via gemini-3.5-transcribe if helpful
    let extraTranscriptPart: Part[] = [];
    if (mimeType.startsWith('audio/') && input.fileBuffer.byteLength <= MAX_INLINE_BYTES) {
      try {
        const transcribeRes = await ai.models.generateContent({
          model: GEMINI_TRANSCRIBE_MODEL,
          contents: {
            parts: [
              { inlineData: { mimeType, data: input.fileBuffer.toString('base64') } },
              { text: 'Transcribe all spoken instructional English accurately.' },
            ],
          },
        });
        if (transcribeRes.text?.trim()) {
          extraTranscriptPart = [{ text: `Verified Speech Transcript:\n${transcribeRes.text.trim()}` }];
        }
      } catch {
        // Proceed with primary multimodal analysis
      }
    }

    return runWithBinaryVideoPart(
      input.fileBuffer,
      mimeType,
      input.fileName || input.lessonTitle || 'lesson-video',
      (mediaPart) => generateGroundedPayload([mediaPart, ...extraTranscriptPart], input)
    );
  }

  // Validate URL for YouTube or Direct Link
  const rawUrl = (input.videoUrl || '').trim();
  if (!rawUrl) {
    throw new VideoAnalysisError(400, 'MISSING_VIDEO_URL', 'Provide a video URL or upload a video file first.');
  }

  // 2. YouTube Video Analysis (Direct Gemini YouTube video understanding + real timedtext caption fallback)
  const yt = extractYouTubeVideoId(rawUrl);
  if (input.sourceType === 'youtube' || yt.videoId) {
    if (!yt.videoId) {
      throw new VideoAnalysisError(400, 'INVALID_YOUTUBE_URL', 'Could not identify a valid YouTube video ID.');
    }
    const canonicalWatchUrl = `https://www.youtube.com/watch?v=${yt.videoId}`;
    const captions = await fetchYouTubeTranscript(yt.videoId);

    // Attempt native Gemini YouTube video understanding first
    try {
      const parts: Part[] = [{ fileData: { fileUri: canonicalWatchUrl } }];
      if (captions) {
        parts.push({ text: `Extracted YouTube Captions:\n${captions}` });
      }
      return await generateGroundedPayload(parts, input);
    } catch (err) {
      // If fileData video fetch is blocked/unavailable by upstream API, fall back ONLY if real captions exist
      if (captions && captions.split(/\s+/).filter(Boolean).length >= 30) {
        return await generateGroundedPayload(
          [
            {
              text: `Verified Transcript Extracted Directly From YouTube Video (${yt.videoId}):\n${captions}`,
            },
          ],
          input
        );
      }

      if (err instanceof VideoAnalysisError) {
        throw err;
      }

      throw new VideoAnalysisError(
        422,
        'YOUTUBE_ANALYSIS_UNAVAILABLE',
        'Unable to access this YouTube video stream or captions (it may be private, age/embed-restricted, or have captions disabled). Please upload the MP4/WebM file directly or use a public video with captions.'
      );
    }
  }

  // 3. Remote Direct Video URL (Firebase Storage / CDN MP4 / WebM)
  await assertSafePublicHttpUrl(rawUrl);
  let remoteRes: Response;
  try {
    remoteRes = await safeFetchPublicUrl(rawUrl, { timeoutMs: 30000 });
  } catch (err) {
    throw new VideoAnalysisError(
      422,
      'REMOTE_FETCH_FAILED',
      err instanceof Error ? err.message : 'Could not fetch remote video URL.'
    );
  }

  if (!remoteRes.ok) {
    throw new VideoAnalysisError(
      422,
      'REMOTE_HTTP_ERROR',
      `Remote video host returned HTTP ${remoteRes.status}. Verify the URL is publicly accessible or upload the file directly.`
    );
  }

  const contentType = remoteRes.headers.get('content-type');
  if (contentType && contentType.toLowerCase().includes('text/html')) {
    throw new VideoAnalysisError(
      422,
      'HTML_PAGE_NOT_VIDEO',
      'That URL points to a web page rather than a direct video stream. Paste a YouTube link, a direct .mp4/.webm URL, or upload the video file.'
    );
  }

  const resolvedMime = guessMimeTypeFromUrlOrHeader(rawUrl, contentType);
  if (!resolvedMime) {
    throw new VideoAnalysisError(
      422,
      'UNSUPPORTED_REMOTE_FORMAT',
      `Unsupported remote file format (${contentType || 'unknown'}). Upload an MP4/WebM file or provide a direct video URL.`
    );
  }

  const remoteBuffer = await readResponseWithLimit(remoteRes, MAX_REMOTE_VIDEO_BYTES);
  if (remoteBuffer.byteLength < 1024) {
    throw new VideoAnalysisError(422, 'EMPTY_VIDEO_STREAM', 'Remote video file appears empty or corrupted.');
  }

  return runWithBinaryVideoPart(
    remoteBuffer,
    resolvedMime,
    input.lessonTitle || 'remote-lesson-video',
    (mediaPart) => generateGroundedPayload([mediaPart], input)
  );
}

/**
 * Regenerates a single educational material section using cached video analysisContext.
 */
export async function regenerateLessonSection(
  input: RegenerateSectionInput
): Promise<Partial<LessonAiDraftPayload>> {
  ensureGeminiConfigured();

  if (!input.analysisContext || input.analysisContext.trim().length < 40) {
    throw new VideoAnalysisError(
      400,
      'MISSING_ANALYSIS_CONTEXT',
      'Cached video analysis context is missing. Run Analyze Video first.'
    );
  }

  const baseContext = [
    `Verified Video Lesson Content Summary:\n${input.analysisContext}`,
    input.topic ? `Lesson Topic: ${input.topic}` : '',
    input.lessonTitle ? `Lesson Title: ${input.lessonTitle}` : '',
    `Target Learner Level: ${input.targetAudienceLevel}`,
    input.adminHint?.trim() ? `Administrator refinement note: ${input.adminHint.trim()}` : '',
    'Stay strictly grounded in the verified video content summary above.',
  ]
    .filter(Boolean)
    .join('\n\n');

  if (input.section === 'objectives') {
    const res = await ai.models.generateContent({
      model: GEMINI_ANALYSIS_MODEL,
      contents: `${baseContext}\n\nGenerate 3 to 5 clear, measurable learning objectives for students watching this lesson.`,
      config: {
        systemInstruction: buildSystemInstruction(input.targetAudienceLevel),
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['objectives'],
        },
      },
    });
    const parsed = parseGeminiJson<{ objectives?: string[] }>(res.text);
    const objectives = (parsed.objectives || []).map((o) => String(o || '').trim()).filter(Boolean).slice(0, 8);
    if (!objectives.length) {
      throw new VideoAnalysisError(422, 'SECTION_REGEN_FAILED', 'Could not regenerate objectives.');
    }
    return { objectives };
  }

  if (input.section === 'vocabulary') {
    const res = await ai.models.generateContent({
      model: GEMINI_ANALYSIS_MODEL,
      contents: `${baseContext}\n\nIdentify 6 to 10 key English words or terms taught in the lesson with simple age-appropriate definitions and example sentences.`,
      config: {
        systemInstruction: buildSystemInstruction(input.targetAudienceLevel),
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            vocabularyItems: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  word: { type: Type.STRING },
                  definition: { type: Type.STRING },
                  example: { type: Type.STRING },
                },
                required: ['word', 'definition', 'example'],
              },
            },
          },
          required: ['vocabularyItems'],
        },
      },
    });
    const parsed = parseGeminiJson<{ vocabularyItems?: RawGeminiLessonResponse['vocabularyItems'] }>(res.text);
    const vocabularyItems = sanitizeVocabularyItems(parsed.vocabularyItems);
    if (!vocabularyItems.length) {
      throw new VideoAnalysisError(422, 'SECTION_REGEN_FAILED', 'Could not regenerate vocabulary items.');
    }
    return { vocabularyItems };
  }

  if (input.section === 'notes') {
    const res = await ai.models.generateContent({
      model: GEMINI_ANALYSIS_MODEL,
      contents: `${baseContext}\n\nGenerate 3 to 5 structured study note sections with clear headings, subheadings, and concise student-friendly bullet points.`,
      config: {
        systemInstruction: buildSystemInstruction(input.targetAudienceLevel),
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            structuredNotes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  heading: { type: Type.STRING },
                  subheading: { type: Type.STRING },
                  points: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['heading', 'points'],
              },
            },
          },
          required: ['structuredNotes'],
        },
      },
    });
    const parsed = parseGeminiJson<{ structuredNotes?: RawGeminiLessonResponse['structuredNotes'] }>(res.text);
    const structuredNotes = sanitizeStructuredNotes(parsed.structuredNotes);
    if (!structuredNotes.length) {
      throw new VideoAnalysisError(422, 'SECTION_REGEN_FAILED', 'Could not regenerate structured notes.');
    }
    return { structuredNotes };
  }

  // quiz section
  const res = await ai.models.generateContent({
    model: GEMINI_ANALYSIS_MODEL,
    contents: `${baseContext}\n\nGenerate 6 to 8 unique comprehension assessment questions mixing multiple_choice (4 options), true_false, and short_answer, each with correct answers and clear explanations.`,
    config: {
      systemInstruction: buildSystemInstruction(input.targetAudienceLevel),
      thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          assessmentQuestions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING },
                question: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                correctIndex: { type: Type.INTEGER },
                correctAnswer: { type: Type.STRING },
                acceptableAnswers: { type: Type.ARRAY, items: { type: Type.STRING } },
                explanation: { type: Type.STRING },
              },
              required: ['type', 'question', 'correctAnswer', 'explanation'],
            },
          },
        },
        required: ['assessmentQuestions'],
      },
    },
  });
  const parsed = parseGeminiJson<{ assessmentQuestions?: RawGeminiLessonResponse['assessmentQuestions'] }>(res.text);
  const assessmentQuestions = sanitizeAssessmentQuestions(parsed.assessmentQuestions);
  if (assessmentQuestions.length < 5) {
    throw new VideoAnalysisError(422, 'SECTION_REGEN_FAILED', 'Could not regenerate at least 5 assessment questions.');
  }
  return { assessmentQuestions };
}

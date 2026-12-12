import { NextRequest, NextResponse } from 'next/server';
import { AdminAuthError, verifyAdminRequest } from '@/lib/server/verifyAdminToken';
import {
  RegenerableSection,
  regenerateLessonSection,
  VideoAnalysisError,
} from '@/lib/server/geminiVideoService';

export const runtime = 'nodejs';
export const maxDuration = 60;

const ALLOWED_SECTIONS = new Set<RegenerableSection>(['objectives', 'vocabulary', 'notes', 'quiz']);

export async function POST(req: NextRequest) {
  try {
    await verifyAdminRequest(req);

    const body = (await req.json()) as {
      section?: string;
      analysisContext?: string;
      targetAudienceLevel?: string;
      lessonTitle?: string;
      topic?: string;
      adminHint?: string;
    };

    const section = body.section as RegenerableSection;
    if (!ALLOWED_SECTIONS.has(section)) {
      return NextResponse.json(
        { error: 'INVALID_SECTION', message: 'Section must be objectives, vocabulary, notes, or quiz.' },
        { status: 400 }
      );
    }

    const patch = await regenerateLessonSection({
      section,
      analysisContext: body.analysisContext || '',
      targetAudienceLevel: (body.targetAudienceLevel || 'Primary English Learner').trim(),
      lessonTitle: body.lessonTitle,
      topic: body.topic,
      adminHint: body.adminHint,
    });

    return NextResponse.json({
      success: true,
      section,
      ...patch,
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: 'AUTH_ERROR', message: err.message }, { status: err.status });
    }
    if (err instanceof VideoAnalysisError) {
      return NextResponse.json({ error: err.code, message: err.message }, { status: err.status });
    }
    const rawMsg = err instanceof Error ? err.message : 'Failed to regenerate lesson section.';
    return NextResponse.json({ error: 'REGENERATION_FAILED', message: rawMsg }, { status: 500 });
  }
}

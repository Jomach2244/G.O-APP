import { NextRequest, NextResponse } from 'next/server';
import { AdminAuthError, verifyAdminRequest } from '@/lib/server/verifyAdminToken';
import {
  analyzeVideoLesson,
  VideoAnalysisError,
} from '@/lib/server/geminiVideoService';
import { extractYouTubeVideoId } from '@/lib/videoUtils';
import { computeVideoVersionHash } from '@/lib/videoVersion';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function POST(req: NextRequest) {
  try {
    await verifyAdminRequest(req);

    const contentType = (req.headers.get('content-type') || '').toLowerCase();

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const uploaded = formData.get('file');
      const targetAudienceLevel = String(formData.get('targetAudienceLevel') || 'Primary English Learner');
      const lessonTitle = String(formData.get('lessonTitle') || '');
      const topic = String(formData.get('topic') || '');
      const videoUrl = String(formData.get('videoUrl') || '').trim();

      if (!(uploaded instanceof File) || uploaded.size === 0) {
        return NextResponse.json(
          { error: 'MISSING_FILE', message: 'Please attach a valid video file.' },
          { status: 400 }
        );
      }

      const arrayBuffer = await uploaded.arrayBuffer();
      const fileBuffer = Buffer.from(arrayBuffer);
      const fileSignature = `${uploaded.name}:${uploaded.size}:${uploaded.lastModified}`;
      const videoVersionHash = computeVideoVersionHash({
        videoUrl: videoUrl || fileSignature,
        targetAudienceLevel,
        fileSignature,
      });

      const result = await analyzeVideoLesson({
        sourceType: 'upload',
        videoUrl: videoUrl || undefined,
        fileBuffer,
        fileMimeType: uploaded.type || 'video/mp4',
        fileName: uploaded.name,
        lessonTitle,
        topic,
        targetAudienceLevel,
      });

      return NextResponse.json({
        success: true,
        sourceType: 'upload',
        videoVersionHash,
        ...result,
      });
    }

    const body = (await req.json()) as {
      videoUrl?: string;
      targetAudienceLevel?: string;
      lessonTitle?: string;
      topic?: string;
    };

    const videoUrl = (body.videoUrl || '').trim();
    if (!videoUrl) {
      return NextResponse.json(
        { error: 'MISSING_VIDEO_URL', message: 'Provide a YouTube URL, direct video URL, or upload a video file.' },
        { status: 400 }
      );
    }

    const targetAudienceLevel = (body.targetAudienceLevel || 'Primary English Learner').trim();
    const yt = extractYouTubeVideoId(videoUrl);
    const sourceType: 'youtube' | 'direct' = yt.videoId ? 'youtube' : 'direct';
    const videoVersionHash = computeVideoVersionHash({
      videoUrl,
      targetAudienceLevel,
    });

    const result = await analyzeVideoLesson({
      sourceType,
      videoUrl,
      lessonTitle: body.lessonTitle,
      topic: body.topic,
      targetAudienceLevel,
    });

    return NextResponse.json({
      success: true,
      sourceType,
      videoVersionHash,
      ...result,
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: 'AUTH_ERROR', message: err.message }, { status: err.status });
    }
    if (err instanceof VideoAnalysisError) {
      return NextResponse.json({ error: err.code, message: err.message }, { status: err.status });
    }
    const rawMsg = err instanceof Error ? err.message : 'Unexpected server error analyzing video.';
    return NextResponse.json({ error: 'ANALYSIS_FAILED', message: rawMsg }, { status: 500 });
  }
}

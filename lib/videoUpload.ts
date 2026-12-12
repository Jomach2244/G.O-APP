import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { storage } from './firebase';

export const MAX_VIDEO_UPLOAD_BYTES = 95 * 1024 * 1024; // 95 MB

export interface VideoStorageUploadResult {
  downloadUrl: string;
  storagePath: string;
}

const ALLOWED_VIDEO_EXTENSIONS = /\.(mp4|webm|mov|m4v|mp3|wav|m4a)$/i;

export function isSupportedUploadMediaFile(file: File): boolean {
  const mime = (file.type || '').toLowerCase();
  if (mime.startsWith('video/') || mime.startsWith('audio/')) {
    return true;
  }
  return ALLOWED_VIDEO_EXTENSIONS.test(file.name);
}

/**
 * Uploads a lesson video or audio file to Firebase Storage under `lesson-videos/{lessonId}/...`
 * with progress reporting and a stall guard so the UI never hangs if Storage rules/CORS block uploads.
 */
export function uploadLessonVideoToStorage(
  lessonId: string,
  file: File,
  onProgress?: (percent: number) => void
): Promise<VideoStorageUploadResult> {
  return new Promise((resolve, reject) => {
    if (!isSupportedUploadMediaFile(file)) {
      reject(new Error('Unsupported media file. Choose MP4, WebM, MOV, MP3, or WAV.'));
      return;
    }
    if (file.size > MAX_VIDEO_UPLOAD_BYTES) {
      reject(new Error('Selected file exceeds the 95 MB upload limit.'));
      return;
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 80);
    const safeLessonId = (lessonId || 'lesson').replace(/[^a-zA-Z0-9_-]+/g, '');
    const storagePath = `lesson-videos/${safeLessonId}/${Date.now()}-${safeName}`;
    const storageRef = ref(storage, storagePath);

    const task = uploadBytesResumable(storageRef, file, {
      contentType: file.type || 'video/mp4',
    });

    let settled = false;
    let lastBytes = 0;

    // Abort upload gracefully if Storage stalls completely for 20 seconds
    const stallTimer = setInterval(() => {
      if (settled) return;
      if (task.snapshot.bytesTransferred === lastBytes) {
        settled = true;
        clearInterval(stallTimer);
        task.cancel();
        reject(new Error('Cloud Storage upload timed out or bucket rules blocked transfer.'));
      } else {
        lastBytes = task.snapshot.bytesTransferred;
      }
    }, 20000);

    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0 && onProgress) {
          const pct = Math.min(99, Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
          onProgress(pct);
        }
      },
      (err) => {
        if (settled) return;
        settled = true;
        clearInterval(stallTimer);
        reject(new Error(err?.message || 'Cloud Storage upload failed.'));
      },
      async () => {
        if (settled) return;
        settled = true;
        clearInterval(stallTimer);
        try {
          const downloadUrl = await getDownloadURL(task.snapshot.ref);
          onProgress?.(100);
          resolve({ downloadUrl, storagePath });
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Could not retrieve uploaded video URL.'));
        }
      }
    );
  });
}

import { initializeApp, getApps, getApp, App, cert } from 'firebase-admin/app';
import { getAuth, Auth } from 'firebase-admin/auth';

let adminApp: App | null = null;

export function isFirebaseAdminConfigured(): boolean {
  const key = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  return typeof key === 'string' && key.trim().length > 0;
}

/**
 * Initializes and returns the Firebase Admin SDK application instance.
 * Credentials priority:
 * 1. FIREBASE_SERVICE_ACCOUNT_KEY env var (JSON string or base64)
 */
export function getFirebaseAdminApp(): App {
  if (adminApp) {
    return adminApp;
  }

  const existingApps = getApps();
  if (existingApps.length > 0) {
    adminApp = existingApps[0]!;
    return adminApp;
  }

  const serviceAccountKey = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;

  if (serviceAccountKey) {
    try {
      const raw = serviceAccountKey.trim();
      const parsed = raw.startsWith('{')
        ? JSON.parse(raw)
        : JSON.parse(Buffer.from(raw, 'base64').toString('utf-8'));

      // Ensure private key newlines are correctly formatted if escaped
      if (parsed.private_key && typeof parsed.private_key === 'string') {
        parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
      }

      adminApp = initializeApp({
        credential: cert(parsed),
        projectId: parsed.project_id || 'gospeakandsoundenglishltd',
      });
      return adminApp;
    } catch (err) {
      console.error('Failed to parse FIREBASE_SERVICE_ACCOUNT_KEY:', err);
      throw new Error('FIREBASE_SERVICE_ACCOUNT_KEY_INVALID: Invalid JSON or key structure.');
    }
  }

  throw new Error('FIREBASE_ADMIN_NOT_CONFIGURED: FIREBASE_SERVICE_ACCOUNT_KEY is not set.');
}

export function getAdminAuth(): Auth {
  const app = getFirebaseAdminApp();
  return getAuth(app);
}

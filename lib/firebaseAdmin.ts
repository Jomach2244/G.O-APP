import { initializeApp, getApps, App, cert, ServiceAccount } from 'firebase-admin/app';
import { getAuth, Auth } from 'firebase-admin/auth';
import firebaseConfig from '../firebase-applet-config.json';

let adminApp: App | null = null;

interface RawServiceAccount extends ServiceAccount {
  project_id?: string;
  private_key?: string;
  client_email?: string;
}

function unwrapOuterQuotes(input: string): string {
  const trimmed = input.trim();
  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function tryJsonParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function parseServiceAccountKey(rawValue?: string): RawServiceAccount | null {
  if (!rawValue || typeof rawValue !== 'string') return null;

  let cleaned = unwrapOuterQuotes(rawValue);
  if (!cleaned || cleaned.startsWith('MY_') || cleaned.includes('private_key":"..."')) {
    return null;
  }

  let parsed: unknown = null;

  if (cleaned.startsWith('{')) {
    parsed = tryJsonParse(cleaned);
  } else if (/^[A-Za-z0-9+/=\s_-]+$/.test(cleaned)) {
    try {
      const normalizedB64 = cleaned.replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, '');
      const decoded = Buffer.from(normalizedB64, 'base64').toString('utf-8').trim();
      if (decoded.startsWith('{')) {
        parsed = tryJsonParse(decoded);
      }
    } catch {
      return null;
    }
  }

  // Handle double-encoded JSON strings safely
  if (typeof parsed === 'string') {
    const inner = unwrapOuterQuotes(parsed);
    if (inner.startsWith('{')) {
      parsed = tryJsonParse(inner);
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    return null;
  }

  const candidate = parsed as RawServiceAccount;
  const projectId = candidate.project_id || candidate.projectId;
  const clientEmail = candidate.client_email || candidate.clientEmail;
  const privateKey = candidate.private_key || candidate.privateKey;

  if (
    typeof projectId !== 'string' ||
    !projectId.trim() ||
    typeof clientEmail !== 'string' ||
    !clientEmail.includes('@') ||
    typeof privateKey !== 'string' ||
    !privateKey.includes('BEGIN')
  ) {
    return null;
  }

  return {
    ...candidate,
    projectId: projectId.trim(),
    clientEmail: clientEmail.trim(),
    privateKey: privateKey.replace(/\\n/g, '\n'),
    project_id: projectId.trim(),
    client_email: clientEmail.trim(),
    private_key: privateKey.replace(/\\n/g, '\n'),
  };
}

export function isFirebaseAdminConfigured(): boolean {
  return parseServiceAccountKey(process.env.FIREBASE_SERVICE_ACCOUNT_KEY) !== null;
}

/**
 * Initializes and returns the Firebase Admin SDK application instance.
 * Credentials priority:
 * 1. FIREBASE_SERVICE_ACCOUNT_KEY env var (valid JSON string or base64)
 */
export function getFirebaseAdminApp(): App {
  if (adminApp) {
    return adminApp;
  }

  const existingDefault = getApps().find((app) => app.name === '[DEFAULT]');
  if (existingDefault) {
    adminApp = existingDefault;
    return adminApp;
  }

  const parsed = parseServiceAccountKey(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
  if (!parsed) {
    throw new Error(
      'FIREBASE_ADMIN_NOT_CONFIGURED: Valid FIREBASE_SERVICE_ACCOUNT_KEY JSON is not set.'
    );
  }

  adminApp = initializeApp({
    credential: cert(parsed),
    projectId: parsed.project_id || firebaseConfig.projectId,
  });
  return adminApp;
}

export function getAdminAuth(): Auth {
  const app = getFirebaseAdminApp();
  return getAuth(app);
}

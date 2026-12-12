import { NextRequest } from 'next/server';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, DecodedIdToken } from 'firebase-admin/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { Role } from '../types';

const ROOT_OWNER_UID = 'NGxoTGmMotNnwzd2Dv4kuepyymy2';
const ROOT_OWNER_EMAIL = 'johnmaduka2244@gmail.com';
const ALLOWED_AI_ROLES = new Set<Role>(['owner', 'content_manager']);

export interface VerifiedAdminCaller {
  uid: string;
  email: string;
  displayName: string;
  role: Role;
}

export class AdminAuthError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function getVerifierAuth() {
  const appName = 'token-verifier';
  const existing = getApps().find((a) => a.name === appName);
  const app = existing || initializeApp({ projectId: firebaseConfig.projectId }, appName);
  return getAuth(app);
}

async function fetchUserDocViaRest(
  uid: string,
  idToken: string
): Promise<{ role?: string; status?: string; displayName?: string } | null> {
  const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
  const endpoint = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${encodeURIComponent(
    databaseId
  )}/documents/users/${encodeURIComponent(uid)}`;

  try {
    const res = await fetch(endpoint, {
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      fields?: Record<string, { stringValue?: string }>;
    };
    if (!json.fields) return null;
    return {
      role: json.fields.role?.stringValue,
      status: json.fields.status?.stringValue,
      displayName: json.fields.displayName?.stringValue,
    };
  } catch {
    return null;
  }
}

/**
 * Verifies the Firebase ID token from Authorization Bearer header and confirms active
 * owner/content_manager access without relying on privileged service account IAM.
 */
export async function verifyAdminRequest(req: NextRequest): Promise<VerifiedAdminCaller> {
  const authHeader = req.headers.get('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new AdminAuthError(401, 'Authentication required. Please sign in as an administrator.');
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    throw new AdminAuthError(401, 'Missing authentication token.');
  }

  let decoded: DecodedIdToken;
  try {
    const verifierAuth = getVerifierAuth();
    decoded = await verifierAuth.verifyIdToken(idToken);
  } catch {
    throw new AdminAuthError(401, 'Your session expired or is invalid. Please sign in again.');
  }

  const uid = decoded.uid;
  const email = (decoded.email || '').toLowerCase().trim();
  const isVerifiedRootOwner =
    uid === ROOT_OWNER_UID || (decoded.email_verified === true && email === ROOT_OWNER_EMAIL);

  if (isVerifiedRootOwner) {
    return {
      uid,
      email,
      displayName: (decoded.name as string | undefined) || 'Administrator',
      role: 'owner',
    };
  }

  const claimRole = typeof decoded.role === 'string' ? (decoded.role as Role) : undefined;
  const userDoc = await fetchUserDocViaRest(uid, idToken);

  if (userDoc) {
    if (userDoc.status && userDoc.status !== 'active') {
      throw new AdminAuthError(403, 'This administrator account is currently suspended.');
    }
    const resolvedRole = (userDoc.role as Role | undefined) || claimRole;
    if (resolvedRole && ALLOWED_AI_ROLES.has(resolvedRole)) {
      return {
        uid,
        email,
        displayName: userDoc.displayName || (decoded.name as string | undefined) || 'Staff Educator',
        role: resolvedRole,
      };
    }
  } else if (decoded.admin === true || (claimRole && ALLOWED_AI_ROLES.has(claimRole))) {
    return {
      uid,
      email,
      displayName: (decoded.name as string | undefined) || 'Staff Educator',
      role: claimRole || 'owner',
    };
  }

  throw new AdminAuthError(
    403,
    'Only active school owners and content managers can run AI lesson generation.'
  );
}

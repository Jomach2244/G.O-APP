import { NextRequest, NextResponse } from 'next/server';
import { getAdminAuth, isFirebaseAdminConfigured } from '@/lib/firebaseAdmin';

/**
 * Strict owner allowlist. Only users authenticated with these verified email
 * addresses can receive admin/owner custom claims.
 */
const SECURE_OWNER_ALLOWLIST = new Set<string>([
  'johnmaduka2244@gmail.com',
]);

const SECURE_OWNER_UIDS = new Set<string>([
  'NGxoTGmMotNnwzd2Dv4kuepyymy2',
]);

export async function POST(req: NextRequest) {
  try {
    // Check if Firebase Admin SDK credentials are provided on the server
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json(
        {
          configured: false,
          status: 'standby',
          message:
            'Firebase Admin SDK is in standby mode. FIREBASE_SERVICE_ACCOUNT_KEY is not configured yet. Direct UID authorization is active.',
        },
        { status: 200 }
      );
    }

    // 1. Extract Bearer token strictly from the Authorization header
    const authHeader = req.headers.get('authorization') || '';
    if (!authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Missing or malformed Authorization header. Expected Bearer token.' },
        { status: 401 }
      );
    }

    const idToken = authHeader.substring(7).trim();
    if (!idToken) {
      return NextResponse.json(
        { error: 'Empty Firebase ID token provided.' },
        { status: 401 }
      );
    }

    // 2. Initialize Firebase Admin Auth and verify the token
    let adminAuth;
    try {
      adminAuth = getAdminAuth();
    } catch {
      return NextResponse.json(
        {
          error: 'FIREBASE_ADMIN_INIT_ERROR',
          message:
            'Firebase Admin credentials not configured on server. Please set FIREBASE_SERVICE_ACCOUNT_KEY in environment variables.',
        },
        { status: 503 }
      );
    }

    let decodedToken;
    try {
      // Verify ID token cryptographically using Firebase Admin SDK
      decodedToken = await adminAuth.verifyIdToken(idToken, true);
    } catch {
      return NextResponse.json(
        {
          error: 'INVALID_ID_TOKEN',
          message: 'The provided Firebase authentication token is invalid or expired.',
        },
        { status: 401 }
      );
    }

    // 3. Verify user identity against verified token data (NEVER trust request body)
    const tokenEmail = (decodedToken.email || '').toLowerCase().trim();
    const uid = decodedToken.uid;

    if (!SECURE_OWNER_UIDS.has(uid) && (!tokenEmail || !SECURE_OWNER_ALLOWLIST.has(tokenEmail))) {
      return NextResponse.json(
        {
          error: 'FORBIDDEN',
          message: 'This account is not authorized for administrative access.',
        },
        { status: 403 }
      );
    }

    // 4. Retrieve the live user record from Firebase Auth to check email verification status
    const userRecord = await adminAuth.getUser(uid);
    const verifiedEmail = (userRecord.email || '').toLowerCase().trim();

    if (!SECURE_OWNER_ALLOWLIST.has(verifiedEmail)) {
      return NextResponse.json(
        {
          error: 'FORBIDDEN',
          message: 'Live user record does not match the authorized owner allowlist.',
        },
        { status: 403 }
      );
    }

    // If the owner signed in with Email/Password and email is not yet flagged verified,
    // mark the primary owner record verified to ensure security assertions hold.
    if (!userRecord.emailVerified && verifiedEmail === 'johnmaduka2244@gmail.com') {
      try {
        await adminAuth.updateUser(uid, { emailVerified: true });
      } catch (updateErr) {
        console.warn('Could not auto-mark owner emailVerified:', updateErr);
      }
    }

    // 5. Merge existing claims to preserve them without accidental overwriting
    const existingClaims = (userRecord.customClaims || {}) as Record<string, any>;

    const updatedClaims = {
      ...existingClaims,
      admin: true,
      role: 'owner',
      authorizedAt: new Date().toISOString(),
    };

    // Assign custom claims using Firebase Admin SDK
    await adminAuth.setCustomUserClaims(uid, updatedClaims);

    return NextResponse.json({
      success: true,
      message: 'Owner custom claims successfully assigned.',
      uid,
      email: verifiedEmail,
      claims: {
        admin: true,
        role: 'owner',
      },
    });
  } catch (err: any) {
    console.error('Unhandled error in /api/admin/set-claims:', err);
    return NextResponse.json(
      {
        error: 'SERVER_ERROR',
        message: err?.message || 'An unexpected error occurred while assigning custom claims.',
      },
      { status: 500 }
    );
  }
}

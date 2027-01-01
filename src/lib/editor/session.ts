import 'server-only';
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';

const cookieName = 'editor_session';
/** user tokens of GitHub Apps expire after 8 hours */
const defaultMaxAge = 8 * 60 * 60;

/** Credentials of the GitHub App used to sign in, undefined when it is not configured. */
export function getOAuthApp() {
  const clientId = process.env.GITHUB_APP_CLIENT_ID;
  const clientSecret = process.env.GITHUB_APP_CLIENT_SECRET;
  if (clientId && clientSecret) return { clientId, clientSecret };
}

function getKey(): Buffer | undefined {
  const app = getOAuthApp();
  if (app) return Buffer.from(hkdfSync('sha256', app.clientSecret, '', 'editor-session', 32));
}

export const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
} as const;

/** Store the GitHub token of the user, encrypted, in a cookie. */
export async function createSession(token: string, maxAge = defaultMaxAge) {
  const key = getKey();
  if (!key) throw new Error('The GitHub App is not configured');

  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  const value = Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64url');

  (await cookies()).set(cookieName, value, { ...cookieOptions, maxAge });
}

/** The GitHub token of the signed in user. */
export async function getSessionToken(): Promise<string | undefined> {
  const key = getKey();
  const value = (await cookies()).get(cookieName)?.value;
  if (!key || !value) return;

  try {
    const raw = Buffer.from(value, 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12), {
      authTagLength: 16,
    });
    decipher.setAuthTag(raw.subarray(12, 28));
    return decipher.update(raw.subarray(28), undefined, 'utf8') + decipher.final('utf8');
  } catch {
    // tampered, or encrypted with a previous secret
    return;
  }
}

export async function deleteSession() {
  (await cookies()).delete(cookieName);
}

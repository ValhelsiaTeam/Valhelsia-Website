import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { NextRequest } from 'next/server';
import { cookieOptions, getOAuthApp } from '@/lib/editor/session';

export async function GET(request: NextRequest) {
  const app = getOAuthApp();
  if (!app) return new Response('The GitHub App is not configured', { status: 503 });

  const next = request.nextUrl.searchParams.get('next') ?? '';
  const state = randomBytes(16).toString('hex');
  (await cookies()).set('editor_login', JSON.stringify({ state, next }), {
    ...cookieOptions,
    maxAge: 10 * 60,
  });

  const url = new URL('https://github.com/login/oauth/authorize');
  url.searchParams.set('client_id', app.clientId);
  url.searchParams.set('state', state);
  redirect(url.href);
}

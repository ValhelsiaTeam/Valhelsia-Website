import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { createSession, getOAuthApp } from '@/lib/editor/session';

const loginSchema = z.object({ state: z.string(), next: z.string() });
const tokenSchema = z.object({ access_token: z.string(), expires_in: z.number().optional() });

export async function GET(request: NextRequest) {
  const app = getOAuthApp();
  if (!app) return new Response('The GitHub App is not configured', { status: 503 });

  const store = await cookies();
  const login = parseLogin(store.get('editor_login')?.value);
  store.delete('editor_login');

  const code = request.nextUrl.searchParams.get('code');
  const state = request.nextUrl.searchParams.get('state');
  if (!code || !login || login.state !== state)
    return new Response('Could not sign in, go back to the page and try again.', { status: 400 });

  const res = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: app.clientId, client_secret: app.clientSecret, code }),
  });
  // GitHub answers 200 with an `error` property when the code is invalid
  const token = tokenSchema.safeParse(await res.json().catch(() => null));
  if (!token.success)
    return new Response('GitHub refused the sign in, go back to the page and try again.', {
      status: 502,
    });

  await createSession(token.data.access_token, token.data.expires_in);
  redirect(/^\/edit\/[\w./()%-]+$/.test(login.next) ? login.next : '/docs');
}

function parseLogin(value: string | undefined) {
  try {
    return loginSchema.safeParse(JSON.parse(value ?? '')).data;
  } catch {
    return;
  }
}

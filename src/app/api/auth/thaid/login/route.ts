export const runtime = 'edge';
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getThaiDConfig, getThaiDEndpoints } from '@/lib/thaid';

/**
 * GET /api/auth/thaid/login
 * Initiates ThaiD (DOPA) OAuth 2.0 / OIDC Authorization Code flow.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = url.origin;
  const role = (url.searchParams.get('role') || 'ประชาชนทั่วไป / ศิลปิน').trim().slice(0, 60);

  const config = getThaiDConfig(origin);
  if (!config.configured) {
    const errUrl = new URL('/login', origin);
    errUrl.searchParams.set('tab', 'guest');
    errUrl.searchParams.set('thaid_error', 'not_configured');
    return NextResponse.redirect(errUrl);
  }

  const endpoints = await getThaiDEndpoints();
  const state = crypto.randomUUID();

  const cookieStore = await cookies();
  cookieStore.set(
    'thaid_oauth_state',
    JSON.stringify({ state, role }),
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 600, // 10 minutes
      path: '/',
    }
  );

  const authUrl = new URL(endpoints.authorizationEndpoint);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('client_id', config.clientId);
  authUrl.searchParams.set('redirect_uri', config.redirectUri);
  authUrl.searchParams.set('scope', config.scope);
  authUrl.searchParams.set('state', state);

  return NextResponse.redirect(authUrl.toString());
}

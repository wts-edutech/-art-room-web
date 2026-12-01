export const runtime = 'edge';
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getDb } from '@/db';
import { guests } from '@/db/schema';
import { createSessionToken } from '@/lib/auth-utils';
import {
  getThaiDConfig,
  getThaiDEndpoints,
  encodeBasicAuth,
  decodeJwtPayload,
  sha256ShortHex,
} from '@/lib/thaid';

function redirectWithError(origin: string, code: string, detail?: string) {
  const errUrl = new URL('/login', origin);
  errUrl.searchParams.set('tab', 'guest');
  errUrl.searchParams.set('thaid_error', code);
  if (detail) {
    errUrl.searchParams.set('thaid_detail', detail.slice(0, 150));
  }
  return NextResponse.redirect(errUrl);
}

/**
 * GET /api/auth/thaid/callback
 * Handles the OAuth2 / OIDC callback from ThaiD (DOPA).
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = url.origin;

  const oauthError = url.searchParams.get('error');
  if (oauthError) {
    const desc = url.searchParams.get('error_description') || oauthError;
    return redirectWithError(origin, 'oauth_denied', desc);
  }

  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');

  if (!code || !state) {
    return redirectWithError(origin, 'missing_code');
  }

  const cookieStore = await cookies();
  const stateCookieRaw = cookieStore.get('thaid_oauth_state')?.value;
  cookieStore.set('thaid_oauth_state', '', { path: '/', maxAge: 0 });

  if (!stateCookieRaw) {
    return redirectWithError(origin, 'state_expired');
  }

  let savedState = '';
  let savedRole = 'ประชาชนทั่วไป / ศิลปิน';
  try {
    const parsed = JSON.parse(stateCookieRaw) as { state?: string; role?: string };
    savedState = parsed.state || '';
    if (parsed.role) savedRole = parsed.role;
  } catch {
    return redirectWithError(origin, 'invalid_state');
  }

  if (!savedState || savedState !== state) {
    return redirectWithError(origin, 'state_mismatch');
  }

  const config = getThaiDConfig(origin);
  if (!config.configured) {
    return redirectWithError(origin, 'not_configured');
  }

  try {
    const endpoints = await getThaiDEndpoints();

    // Exchange authorization code for tokens using HTTP Basic Auth (+ x-api-key if provided)
    const tokenHeaders: Record<string, string> = {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${encodeBasicAuth(config.clientId, config.clientSecret)}`,
    };
    if (config.apiKey) {
      tokenHeaders['x-api-key'] = config.apiKey;
    }

    const tokenBody = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: config.redirectUri,
    });

    const tokenRes = await fetch(endpoints.tokenEndpoint, {
      method: 'POST',
      headers: tokenHeaders,
      body: tokenBody.toString(),
    });

    if (!tokenRes.ok) {
      const errText = await tokenRes.text().catch(() => '');
      console.error('ThaiD token exchange failed:', tokenRes.status, errText);
      return redirectWithError(origin, 'token_exchange_failed');
    }

    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      id_token?: string;
      pid?: string;
      name?: string;
      given_name?: string;
      family_name?: string;
      title?: string;
    };

    // Merge claims from id_token, token response, and userinfo endpoint
    let claims: Record<string, unknown> = { ...tokenData };

    if (tokenData.id_token) {
      const idClaims = decodeJwtPayload(tokenData.id_token);
      if (idClaims) {
        claims = { ...claims, ...idClaims };
      }
    }

    if (tokenData.access_token && endpoints.userinfoEndpoint) {
      try {
        const userinfoHeaders: Record<string, string> = {
          Authorization: `Bearer ${tokenData.access_token}`,
        };
        if (config.apiKey) {
          userinfoHeaders['x-api-key'] = config.apiKey;
        }
        const uiRes = await fetch(endpoints.userinfoEndpoint, {
          headers: userinfoHeaders,
        });
        if (uiRes.ok) {
          const uiData = (await uiRes.json()) as Record<string, unknown>;
          claims = { ...claims, ...uiData };
        }
      } catch (uiErr) {
        console.warn('ThaiD userinfo fetch note:', uiErr);
      }
    }

    const title = String(claims.title || '').trim();
    const givenName = String(claims.given_name || claims.given_name_en || '').trim();
    const familyName = String(claims.family_name || claims.family_name_en || '').trim();
    const rawName = String(claims.name || claims.name_en || '').trim();

    const fullName = (
      rawName ||
      `${title}${givenName} ${familyName}`.trim() ||
      'ผู้ใช้งาน ThaiD'
    ).slice(0, 100);

    const rawPid = String(claims.pid || claims.sub || '').trim();
    const pidHash = rawPid
      ? await sha256ShortHex(rawPid, 12)
      : await sha256ShortHex(`${fullName}_${Date.now()}`, 12);

    const email = String(claims.email || `thaid.${pidHash}@thaid.verified`).trim().toLowerCase();
    const guestId = `thaid_${pidHash}`;

    // Store verified guest record in database
    const db = getDb();
    const storedNamePayload = JSON.stringify({
      name: fullName,
      email,
      role: savedRole,
      phone: '',
      provider: 'ThaiD',
      verified: true,
    });

    try {
      await db.insert(guests).values({
        id: `${guestId}_${Date.now()}`,
        name: storedNamePayload,
        createdAt: new Date().toISOString(),
      });
    } catch (dbErr) {
      console.warn('ThaiD guest insert DB note:', dbErr);
    }

    const sessionToken = await createSessionToken(guestId, fullName, 'guest', 24);
    cookieStore.set('session_token', sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24,
      path: '/',
    });

    const successUrl = new URL('/login', origin);
    successUrl.searchParams.set('tab', 'guest');
    successUrl.searchParams.set('thaid_success', '1');
    successUrl.searchParams.set('thaid_role', savedRole);
    successUrl.searchParams.set('thaid_email', email);
    return NextResponse.redirect(successUrl);
  } catch (err) {
    console.error('ThaiD callback error:', err);
    return redirectWithError(origin, 'server_error');
  }
}

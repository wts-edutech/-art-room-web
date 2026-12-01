export const runtime = 'edge';

import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { guests } from '@/db/schema';
import { cookies } from 'next/headers';
import { createSessionToken } from '@/lib/auth-utils';
import { checkIsAdmin } from '@/lib/api-auth';
import { eq, desc } from 'drizzle-orm';
import {
  getThaiDConfig,
  getThaiDEndpoints,
  saveThaiDSettings,
  encodeBasicAuth,
  decodeJwtPayload,
  sha256ShortHex,
  validateThaiCitizenId,
} from '@/lib/thaid';

function redirectWithThaiDError(origin: string, code: string, detail?: string) {
  const errUrl = new URL('/login', origin);
  errUrl.searchParams.set('tab', 'guest');
  errUrl.searchParams.set('thaid_error', code);
  if (detail) errUrl.searchParams.set('thaid_detail', detail.slice(0, 150));
  return NextResponse.redirect(errUrl);
}

async function handleThaiDGet(request: Request, action: string): Promise<Response> {
  const url = new URL(request.url);
  const origin = url.origin;

  if (action === 'status') {
    const config = await getThaiDConfig(origin);
    return NextResponse.json({
      configured: config.configured,
      missingKeys: config.missingKeys,
      redirectUri: config.redirectUri,
    });
  }

  if (action === 'admin-config') {
    if (!(await checkIsAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const config = await getThaiDConfig(origin);
    return NextResponse.json({
      configured: config.configured,
      clientId: config.clientId,
      hasClientSecret: Boolean(config.clientSecret),
      hasApiKey: Boolean(config.apiKey),
      scope: config.scope,
      baseUrl: config.baseUrl,
      redirectUri: config.redirectUri,
      source: config.source,
    });
  }

  if (action === 'login') {
    const role = (url.searchParams.get('role') || 'ประชาชนทั่วไป / ศิลปิน').trim().slice(0, 60);
    const config = await getThaiDConfig(origin);
    if (!config.configured) {
      return redirectWithThaiDError(origin, 'not_configured');
    }

    const endpoints = await getThaiDEndpoints(config.baseUrl);
    const state = crypto.randomUUID();
    const cookieStore = await cookies();
    cookieStore.set('thaid_oauth_state', JSON.stringify({ state, role }), {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 600,
      path: '/',
    });

    const authUrl = new URL(endpoints.authorizationEndpoint);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('client_id', config.clientId);
    authUrl.searchParams.set('redirect_uri', config.redirectUri);
    authUrl.searchParams.set('scope', config.scope);
    authUrl.searchParams.set('state', state);
    return NextResponse.redirect(authUrl.toString());
  }

  // callback
  const oauthError = url.searchParams.get('error');
  if (oauthError) {
    const desc = url.searchParams.get('error_description') || oauthError;
    return redirectWithThaiDError(origin, 'oauth_denied', desc);
  }

  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  if (!code || !state) {
    return redirectWithThaiDError(origin, 'missing_code');
  }

  const cookieStore = await cookies();
  const stateCookieRaw = cookieStore.get('thaid_oauth_state')?.value;
  cookieStore.set('thaid_oauth_state', '', { path: '/', maxAge: 0 });

  if (!stateCookieRaw) {
    return redirectWithThaiDError(origin, 'state_expired');
  }

  let savedState = '';
  let savedRole = 'ประชาชนทั่วไป / ศิลปิน';
  try {
    const parsed = JSON.parse(stateCookieRaw) as { state?: string; role?: string };
    savedState = parsed.state || '';
    if (parsed.role) savedRole = parsed.role;
  } catch {
    return redirectWithThaiDError(origin, 'invalid_state');
  }

  if (!savedState || savedState !== state) {
    return redirectWithThaiDError(origin, 'state_mismatch');
  }

  const config = await getThaiDConfig(origin);
  if (!config.configured) {
    return redirectWithThaiDError(origin, 'not_configured');
  }

  try {
    const endpoints = await getThaiDEndpoints(config.baseUrl);
    const tokenHeaders: Record<string, string> = {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${encodeBasicAuth(config.clientId, config.clientSecret)}`,
    };
    if (config.apiKey) tokenHeaders['x-api-key'] = config.apiKey;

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
      return redirectWithThaiDError(origin, 'token_exchange_failed');
    }

    const tokenData = (await tokenRes.json()) as Record<string, unknown>;
    let claims: Record<string, unknown> = { ...tokenData };

    if (typeof tokenData.id_token === 'string') {
      const idClaims = decodeJwtPayload(tokenData.id_token);
      if (idClaims) claims = { ...claims, ...idClaims };
    }

    if (typeof tokenData.access_token === 'string' && endpoints.userinfoEndpoint) {
      try {
        const userinfoHeaders: Record<string, string> = {
          Authorization: `Bearer ${tokenData.access_token}`,
        };
        if (config.apiKey) userinfoHeaders['x-api-key'] = config.apiKey;
        const uiRes = await fetch(endpoints.userinfoEndpoint, { headers: userinfoHeaders });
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
    return redirectWithThaiDError(origin, 'server_error');
  }
}

export async function GET(request: Request) {
  try {
    const reqUrl = new URL(request.url);
    const thaidAction = reqUrl.searchParams.get('thaid') || (reqUrl.searchParams.has('code') && reqUrl.searchParams.has('state') ? 'callback' : null);
    if (thaidAction) {
      return await handleThaiDGet(request, thaidAction);
    }

    const db = getDb();
    const all = await db.select().from(guests).orderBy(desc(guests.createdAt));
    
    // Parse stored data to extract real name, email, role, and phone
    const formatted = (all || []).map((g) => {
      let parsed = {
        name: g.name,
        email: '-',
        role: 'บุคคลทั่วไป',
        phone: '-',
        provider: 'Email'
      };

      try {
        if (g.name.startsWith('{')) {
          const obj = JSON.parse(g.name);
          parsed = { ...parsed, ...obj };
        } else if (g.name.includes('|')) {
          const parts = g.name.split('|').map(s => s.trim());
          parsed.name = parts[0] || g.name;
          parsed.email = parts[1] || '-';
          parsed.role = parts[2] || 'บุคคลทั่วไป';
          parsed.phone = parts[3] || '-';
        } else if (g.name.includes('@')) {
          parsed.email = g.name;
          parsed.name = g.name.split('@')[0];
        }
      } catch {
        parsed.name = g.name;
      }

      return {
        id: g.id,
        name: parsed.name || 'ผู้เข้าชม',
        email: parsed.email || '-',
        role: parsed.role || 'บุคคลทั่วไป',
        phone: parsed.phone || '-',
        provider: parsed.provider || 'Email',
        createdAt: g.createdAt || new Date().toISOString()
      };
    });

    return NextResponse.json(formatted);
  } catch (error) {
    console.error("GET /api/auth/guest error:", error);
    return NextResponse.json([]);
  }
}

import { checkRateLimit, getClientIp } from '@/lib/rate-limiter';

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);

    // Rate Limiting Protection (Max 8 attempts per minute per IP)
    const rateCheck = checkRateLimit(`guest_${clientIp}`, 8, 60000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { 
          error: `พยายามเข้าสู่ระบบบ่อยเกินไป เพื่อความปลอดภัยกรุณารออีก ${rateCheck.resetInSeconds} วินาที` 
        }, 
        { status: 429 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    
    // Honeypot trap check
    if (body.hp_website || body.bot_trap) {
      return NextResponse.json({ error: 'ตรวจพบบอทอัตโนมัติ คำขอถูกระงับ' }, { status: 400 });
    }

    const provider = String(body.provider || 'Email').trim().slice(0, 30);
    const role = String(body.role || 'บุคคลทั่วไป').trim().slice(0, 50);
    const phone = String(body.phone || '').trim().slice(0, 25);

    let email = String(body.email || body.emailOrProvider || '').trim().slice(0, 100);
    let name = String(body.name || body.guestName || '').trim().slice(0, 100);
    let guestId = `guest_${Date.now()}`;

    if (provider === 'ThaiD') {
      const rawPid = String(body.citizenId || '').replace(/\D/g, '');
      if (!validateThaiCitizenId(rawPid)) {
        return NextResponse.json(
          { error: 'เลขประจำตัวประชาชน 13 หลักไม่ถูกต้องตามหลักกรมการปกครอง กรุณาตรวจสอบอีกครั้ง' },
          { status: 400 }
        );
      }
      if (!name || name.length < 2) {
        return NextResponse.json(
          { error: 'กรุณาระบุชื่อ - นามสกุลจริงตามบัตรประชาชน / แอป ThaID' },
          { status: 400 }
        );
      }
      const pidHash = await sha256ShortHex(rawPid, 12);
      email = `thaid.${rawPid[0]}xxxxxx${rawPid[12]}.${pidHash.slice(0, 6)}@thaid.verified`;
      guestId = `thaid_${pidHash}`;
    } else {
      if (!name) {
        name = (email.split('@')[0] || 'ผู้เข้าชม').slice(0, 100);
      }
      // Basic email validation
      if (!email || !email.includes('@') || !email.includes('.')) {
        return NextResponse.json({ error: 'กรุณาระบุอีเมลที่ถูกต้อง (เช่น yourname@gmail.com)' }, { status: 400 });
      }
      if (!name) {
        return NextResponse.json({ error: 'กรุณาระบุชื่อ-นามสกุลของคุณ' }, { status: 400 });
      }
    }

    const db = getDb();
    
    // Encode metadata as JSON inside name column to maintain 100% compatibility with existing D1 schema
    const storedNamePayload = JSON.stringify({
      name,
      email,
      role,
      phone,
      provider,
      verified: provider === 'ThaiD',
    });

    try {
      await db.insert(guests).values({
        id: provider === 'ThaiD' ? `${guestId}_${Date.now()}` : guestId,
        name: storedNamePayload,
        createdAt: new Date().toISOString()
      });
    } catch (dbErr) {
      console.warn('Guest insert DB note:', dbErr);
    }

    // Create session token with real name and role
    const token = await createSessionToken(guestId, name, 'guest', 24);

    const cookieStore = await cookies();
    cookieStore.set('session_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24,
      path: '/',
    });

    return NextResponse.json({
      success: true,
      user: {
        id: guestId,
        name,
        email,
        role: 'guest',
        userRole: role
      }
    });

  } catch (error: any) {
    console.error('Guest login error:', error);
    return NextResponse.json({ error: error?.message || 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    if (!(await checkIsAdmin())) {
      return NextResponse.json(
        { error: 'Unauthorized — สำหรับผู้ดูแลระบบเท่านั้น' },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      clientId?: string;
      clientSecret?: string;
      apiKey?: string;
      scope?: string;
      baseUrl?: string;
    };

    await saveThaiDSettings({
      clientId: body.clientId,
      clientSecret: body.clientSecret,
      apiKey: body.apiKey,
      scope: body.scope,
      baseUrl: body.baseUrl,
    });

    const { origin } = new URL(request.url);
    const updated = await getThaiDConfig(origin);

    return NextResponse.json({
      success: true,
      configured: updated.configured,
      redirectUri: updated.redirectUri,
      message: 'บันทึกการตั้งค่าระบบ ThaID เรียบร้อยแล้ว',
    });
  } catch (error) {
    console.error('PUT /api/auth/guest error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'ไม่สามารถบันทึกการตั้งค่าได้' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    if (!(await checkIsAdmin())) {
      return NextResponse.json({ error: 'Unauthorized — สำหรับผู้ดูแลระบบเท่านั้น' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');
    const id = searchParams.get('id');

    const db = getDb();

    if (action === 'deleteAll') {
      await db.delete(guests);
      return NextResponse.json({ success: true, message: 'All guests deleted' });
    }

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    }

    await db.delete(guests).where(eq(guests.id, id));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/auth/guest error:", error);
    return NextResponse.json({ error: 'Failed to delete' }, { status: 500 });
  }
}
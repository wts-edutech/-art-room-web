/**
 * ThaiD (DOPA - กรมการปกครอง) OpenID Connect / OAuth 2.0 Helper
 * Supports configuration via Admin Dashboard (D1 site_settings) OR Cloudflare Pages ENV / process.env.
 */

import { getRequestContext } from '@cloudflare/next-on-pages';

export interface ThaiDStoredSettings {
  clientId?: string;
  clientSecret?: string;
  apiKey?: string;
  scope?: string;
  baseUrl?: string; // e.g. https://imauth.bora.dopa.go.th (or Sandbox URL if provided by BORA)
  updatedAt?: string;
}

export interface ThaiDConfig {
  configured: boolean;
  missingKeys: string[];
  clientId: string;
  clientSecret: string;
  apiKey: string;
  redirectUri: string;
  scope: string;
  baseUrl: string;
  source: 'd1' | 'env' | 'none';
}

export interface ThaiDEndpoints {
  authorizationEndpoint: string;
  tokenEndpoint: string;
  userinfoEndpoint: string;
}

const DEFAULT_BASE_URL = 'https://imauth.bora.dopa.go.th';
const SETTINGS_KEY = 'thaid_oidc_config';

interface D1Like {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(): Promise<T | null>;
      run(): Promise<unknown>;
    };
    first<T = Record<string, unknown>>(): Promise<T | null>;
    run(): Promise<unknown>;
  };
}

function getD1(): D1Like | null {
  try {
    const env = getRequestContext()?.env as unknown as { DB?: D1Like } | undefined;
    return env?.DB || null;
  } catch {
    return null;
  }
}

function readEnv(key: string): string {
  try {
    const cfEnv = getRequestContext()?.env as unknown as Record<string, string | undefined> | undefined;
    if (cfEnv && typeof cfEnv[key] === 'string' && cfEnv[key]!.trim()) {
      return cfEnv[key]!.trim();
    }
  } catch {
    // Ignore outside Cloudflare context
  }
  return (process.env[key] || '').trim();
}

async function readStoredThaiDSettings(): Promise<ThaiDStoredSettings | null> {
  const d1 = getD1();
  if (!d1) return null;
  try {
    const row = await d1
      .prepare(`SELECT value FROM site_settings WHERE key = ?`)
      .bind(SETTINGS_KEY)
      .first<{ value?: string }>();
    if (row?.value) {
      return JSON.parse(row.value) as ThaiDStoredSettings;
    }
  } catch {
    // Table may not exist yet
  }
  return null;
}

export async function saveThaiDSettings(input: ThaiDStoredSettings): Promise<void> {
  const d1 = getD1();
  if (!d1) {
    throw new Error('ไม่พบฐานข้อมูล D1 สำหรับบันทึกการตั้งค่า');
  }

  await d1
    .prepare(`
      CREATE TABLE IF NOT EXISTS site_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `)
    .run();

  const existing = (await readStoredThaiDSettings()) || {};
  const updatedAt = new Date().toISOString();

  // Keep existing secret/apiKey if admin leaves masked field blank while updating other fields
  const merged: ThaiDStoredSettings = {
    clientId: input.clientId !== undefined ? input.clientId.trim() : (existing.clientId || ''),
    clientSecret:
      input.clientSecret !== undefined && input.clientSecret !== 'KEEP_EXISTING'
        ? input.clientSecret.trim()
        : (existing.clientSecret || ''),
    apiKey:
      input.apiKey !== undefined && input.apiKey !== 'KEEP_EXISTING'
        ? input.apiKey.trim()
        : (existing.apiKey || ''),
    scope:
      (input.scope !== undefined ? input.scope.trim() : existing.scope) ||
      'openid pid title given_name family_name name',
    baseUrl:
      (input.baseUrl !== undefined ? input.baseUrl.trim() : existing.baseUrl)?.replace(/\/+$/, '') ||
      DEFAULT_BASE_URL,
    updatedAt,
  };

  await d1
    .prepare(`
      INSERT INTO site_settings (key, value, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `)
    .bind(SETTINGS_KEY, JSON.stringify(merged), updatedAt)
    .run();
}

export async function getThaiDConfig(origin: string): Promise<ThaiDConfig> {
  const stored = await readStoredThaiDSettings();

  const d1ClientId = (stored?.clientId || '').trim();
  const d1ClientSecret = (stored?.clientSecret || '').trim();
  const d1ApiKey = (stored?.apiKey || '').trim();

  const envClientId = readEnv('THAID_CLIENT_ID');
  const envClientSecret = readEnv('THAID_CLIENT_SECRET');
  const envApiKey = readEnv('THAID_API_KEY');

  const useD1 = Boolean(d1ClientId && d1ClientSecret);
  const clientId = useD1 ? d1ClientId : envClientId || d1ClientId;
  const clientSecret = useD1 ? d1ClientSecret : envClientSecret || d1ClientSecret;
  const apiKey = useD1 ? d1ApiKey || envApiKey : envApiKey || d1ApiKey;

  const baseUrl = (
    stored?.baseUrl ||
    readEnv('THAID_BASE_URL') ||
    DEFAULT_BASE_URL
  ).replace(/\/+$/, '');

  const redirectUri =
    readEnv('THAID_REDIRECT_URI') ||
    `${origin.replace(/\/+$/, '')}/api/auth/thaid/callback`;

  const scope =
    stored?.scope ||
    readEnv('THAID_SCOPE') ||
    'openid pid title given_name family_name name';

  const missingKeys: string[] = [];
  if (!clientId) missingKeys.push('THAID_CLIENT_ID');
  if (!clientSecret) missingKeys.push('THAID_CLIENT_SECRET');

  const configured = Boolean(clientId && clientSecret);
  const source: 'd1' | 'env' | 'none' = useD1
    ? 'd1'
    : envClientId && envClientSecret
      ? 'env'
      : 'none';

  return {
    configured,
    missingKeys,
    clientId,
    clientSecret,
    apiKey,
    redirectUri,
    scope,
    baseUrl,
    source,
  };
}

export async function getThaiDEndpoints(baseUrl: string = DEFAULT_BASE_URL): Promise<ThaiDEndpoints> {
  const cleanBase = (baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const fallback: ThaiDEndpoints = {
    authorizationEndpoint: `${cleanBase}/api/v2/oauth2/auth/`,
    tokenEndpoint: `${cleanBase}/api/v2/oauth2/token/`,
    userinfoEndpoint: `${cleanBase}/api/v2/oauth2/userinfo/`,
  };

  const envAuth = readEnv('THAID_AUTH_URL');
  const envToken = readEnv('THAID_TOKEN_URL');
  const envUserinfo = readEnv('THAID_USERINFO_URL');

  if (envAuth && envToken) {
    return {
      authorizationEndpoint: envAuth,
      tokenEndpoint: envToken,
      userinfoEndpoint: envUserinfo || fallback.userinfoEndpoint,
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`${cleanBase}/.well-known/openid-configuration`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timer);

    if (res.ok) {
      const doc = (await res.json()) as Record<string, string>;
      return {
        authorizationEndpoint: envAuth || doc.authorization_endpoint || fallback.authorizationEndpoint,
        tokenEndpoint: envToken || doc.token_endpoint || fallback.tokenEndpoint,
        userinfoEndpoint: envUserinfo || doc.userinfo_endpoint || fallback.userinfoEndpoint,
      };
    }
  } catch {
    // Fallback to standard BORA v2 paths
  }

  return {
    authorizationEndpoint: envAuth || fallback.authorizationEndpoint,
    tokenEndpoint: envToken || fallback.tokenEndpoint,
    userinfoEndpoint: envUserinfo || fallback.userinfoEndpoint,
  };
}

export function encodeBasicAuth(clientId: string, clientSecret: string): string {
  const raw = `${clientId}:${clientSecret}`;
  const bytes = new TextEncoder().encode(raw);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

export function decodeJwtPayload(jwt: string): Record<string, unknown> | null {
  try {
    const parts = jwt.split('.');
    if (parts.length < 2) return null;
    const base64Url = parts[1];
    const pad = base64Url.length % 4;
    const base64 = (base64Url + '===='.slice(pad || 4))
      .replace(/-/g, '+')
      .replace(/_/g, '/');
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function sha256ShortHex(input: string, length: number = 12): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuf = await crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(hashBuf);
  let hex = '';
  for (const b of bytes) {
    hex += b.toString(16).padStart(2, '0');
  }
  return hex.slice(0, length);
}

/**
 * Validates a 13-digit Thai National ID using DOPA's official Mod-11 checksum.
 */
export function validateThaiCitizenId(raw: string): boolean {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length !== 13) return false;
  if (/^(\d)\1{12}$/.test(digits)) return false;
  if (digits[0] === '0' || digits[0] === '9') return false;

  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(digits[i]) * (13 - i);
  }
  const checkDigit = (11 - (sum % 11)) % 10;
  return checkDigit === Number(digits[12]);
}


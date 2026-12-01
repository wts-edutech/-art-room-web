/**
 * ThaiD (DOPA - กรมการปกครอง) OpenID Connect / OAuth 2.0 Helper
 * Edge Runtime & Cloudflare Pages compatible (reads both Cloudflare env & process.env).
 */

import { getRequestContext } from '@cloudflare/next-on-pages';

export interface ThaiDConfig {
  configured: boolean;
  missingKeys: string[];
  clientId: string;
  clientSecret: string;
  apiKey: string;
  redirectUri: string;
  scope: string;
}

export interface ThaiDEndpoints {
  authorizationEndpoint: string;
  tokenEndpoint: string;
  userinfoEndpoint: string;
}

const DEFAULT_ENDPOINTS: ThaiDEndpoints = {
  authorizationEndpoint: 'https://imauth.bora.dopa.go.th/api/v2/oauth2/auth/',
  tokenEndpoint: 'https://imauth.bora.dopa.go.th/api/v2/oauth2/token/',
  userinfoEndpoint: 'https://imauth.bora.dopa.go.th/api/v2/oauth2/userinfo/',
};

const DISCOVERY_URL = 'https://imauth.bora.dopa.go.th/.well-known/openid-configuration';

function readEnv(key: string): string {
  try {
    const cfEnv = getRequestContext()?.env as unknown as Record<string, string | undefined> | undefined;
    if (cfEnv && typeof cfEnv[key] === 'string' && cfEnv[key]!.trim()) {
      return cfEnv[key]!.trim();
    }
  } catch {
    // Fallback to process.env outside Cloudflare request context
  }
  return (process.env[key] || '').trim();
}

export function getThaiDConfig(origin: string): ThaiDConfig {
  const clientId = readEnv('THAID_CLIENT_ID');
  const clientSecret = readEnv('THAID_CLIENT_SECRET');
  const apiKey = readEnv('THAID_API_KEY');
  const redirectUri =
    readEnv('THAID_REDIRECT_URI') ||
    `${origin.replace(/\/+$/, '')}/api/auth/thaid/callback`;
  const scope =
    readEnv('THAID_SCOPE') ||
    'openid pid title given_name family_name name';

  const missingKeys: string[] = [];
  if (!clientId) missingKeys.push('THAID_CLIENT_ID');
  if (!clientSecret) missingKeys.push('THAID_CLIENT_SECRET');
  if (!apiKey) missingKeys.push('THAID_API_KEY');

  return {
    configured: Boolean(clientId && clientSecret),
    missingKeys,
    clientId,
    clientSecret,
    apiKey,
    redirectUri,
    scope,
  };
}

export async function getThaiDEndpoints(): Promise<ThaiDEndpoints> {
  const envAuth = readEnv('THAID_AUTH_URL');
  const envToken = readEnv('THAID_TOKEN_URL');
  const envUserinfo = readEnv('THAID_USERINFO_URL');

  if (envAuth && envToken) {
    return {
      authorizationEndpoint: envAuth,
      tokenEndpoint: envToken,
      userinfoEndpoint: envUserinfo || DEFAULT_ENDPOINTS.userinfoEndpoint,
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(DISCOVERY_URL, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timer);

    if (res.ok) {
      const doc = (await res.json()) as Record<string, string>;
      return {
        authorizationEndpoint: envAuth || doc.authorization_endpoint || DEFAULT_ENDPOINTS.authorizationEndpoint,
        tokenEndpoint: envToken || doc.token_endpoint || DEFAULT_ENDPOINTS.tokenEndpoint,
        userinfoEndpoint: envUserinfo || doc.userinfo_endpoint || DEFAULT_ENDPOINTS.userinfoEndpoint,
      };
    }
  } catch {
    // Fallback to standard DOPA v2 endpoints if discovery is unreachable
  }

  return {
    authorizationEndpoint: envAuth || DEFAULT_ENDPOINTS.authorizationEndpoint,
    tokenEndpoint: envToken || DEFAULT_ENDPOINTS.tokenEndpoint,
    userinfoEndpoint: envUserinfo || DEFAULT_ENDPOINTS.userinfoEndpoint,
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

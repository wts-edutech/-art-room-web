/**
 * ThaiD (DOPA - กรมการปกครอง) OpenID Connect / OAuth 2.0 Helper
 * Edge Runtime compatible (no Node.js Buffer/crypto dependencies).
 */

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

export function getThaiDConfig(origin: string): ThaiDConfig {
  const clientId = (process.env.THAID_CLIENT_ID || '').trim();
  const clientSecret = (process.env.THAID_CLIENT_SECRET || '').trim();
  const apiKey = (process.env.THAID_API_KEY || '').trim();
  const redirectUri = (
    process.env.THAID_REDIRECT_URI || `${origin.replace(/\/+$/, '')}/api/auth/thaid/callback`
  ).trim();
  const scope = (
    process.env.THAID_SCOPE || 'openid pid title given_name family_name name'
  ).trim();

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
  const envAuth = process.env.THAID_AUTH_URL?.trim();
  const envToken = process.env.THAID_TOKEN_URL?.trim();
  const envUserinfo = process.env.THAID_USERINFO_URL?.trim();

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

/**
 * Edge-safe Base64 encoding for HTTP Basic Auth header.
 */
export function encodeBasicAuth(clientId: string, clientSecret: string): string {
  const raw = `${clientId}:${clientSecret}`;
  const bytes = new TextEncoder().encode(raw);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

/**
 * Edge-safe JWT payload decoder (for OIDC id_token claims).
 */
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

/**
 * Edge-safe SHA-256 hex digest (used to anonymize national ID / pid into a stable ID).
 */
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

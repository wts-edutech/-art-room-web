export const runtime = 'edge';
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getThaiDConfig } from '@/lib/thaid';

/**
 * GET /api/auth/thaid/status
 * Reports whether ThaiD OIDC credentials are configured (never exposes secret values).
 */
export async function GET(request: Request) {
  const { origin } = new URL(request.url);
  const config = getThaiDConfig(origin);

  return NextResponse.json({
    configured: config.configured,
    missingKeys: config.missingKeys,
    redirectUri: config.redirectUri,
  });
}

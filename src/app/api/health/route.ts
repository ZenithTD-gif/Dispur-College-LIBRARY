import { NextResponse } from 'next/server';
import {
  getPublicEnv,
  getServerSecrets,
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from '@/lib/env';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { supabaseUrl, supabasePublishableKey } = getPublicEnv();
  const { supabaseSecretKey } = getServerSecrets();

  return NextResponse.json({
    status: 'ok',
    service: 'Dispur College - Professional Studies Department Digital Library',
    supabaseConfigured: isSupabaseConfigured(),
    supabaseAdminConfigured: isSupabaseAdminConfigured(),
    checks: {
      hasSupabaseUrl: Boolean(supabaseUrl && supabaseUrl.startsWith('https://')),
      hasPublishableKey: Boolean(supabasePublishableKey),
      hasSecretKey: Boolean(supabaseSecretKey),
    },
    timestamp: new Date().toISOString(),
  });
}


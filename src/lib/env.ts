const PLACEHOLDER_MARKERS = [
  'your-project-ref',
  'your_publishable_key',
  'your_secret_key',
  'example.supabase.co',
];

function cleanEnvValue(value: string | undefined): string {
  if (!value) return '';
  let trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function isRealValue(value: string | undefined): value is string {
  const trimmed = cleanEnvValue(value);
  if (!trimmed) return false;
  return !PLACEHOLDER_MARKERS.some((marker) => trimmed.includes(marker));
}

export function normalizeSupabaseUrl(raw: string | undefined): string {
  const trimmed = cleanEnvValue(raw);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const cleanedPath = parsed.pathname
      .replace(/\/+(rest|auth|storage|realtime)\/v\d+\/?.*$/i, '')
      .replace(/\/+$/, '');
    return `${parsed.origin}${cleanedPath}`;
  } catch {
    return trimmed
      .replace(/\/+(rest|auth|storage|realtime)\/v\d+\/?.*$/i, '')
      .replace(/\/+$/, '');
  }
}

export function getPublicEnv() {
  const isServer = typeof window === 'undefined';
  const rawUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    (isServer ? process.env.SUPABASE_URL : undefined);
  const supabaseUrl = normalizeSupabaseUrl(rawUrl);
  const supabasePublishableKey =
    cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) ||
    cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) ||
    (isServer
      ? cleanEnvValue(process.env.SUPABASE_PUBLISHABLE_KEY) ||
        cleanEnvValue(process.env.SUPABASE_ANON_KEY)
      : '') ||
    '';

  const siteUrl = cleanEnvValue(process.env.NEXT_PUBLIC_SITE_URL) || 'http://localhost:3000';

  return {
    supabaseUrl,
    supabasePublishableKey,
    siteUrl,
  };
}

export function getServerSecrets() {
  const supabaseSecretKey =
    cleanEnvValue(process.env.SUPABASE_SECRET_KEY) ||
    cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY) ||
    '';

  return {
    supabaseSecretKey,
  };
}

export function getUploadLimits() {
  const maxBookMb = Number(process.env.MAX_BOOK_FILE_SIZE_MB || '50');
  const maxCoverMb = Number(process.env.MAX_COVER_FILE_SIZE_MB || '5');

  const safeBookMb = Number.isFinite(maxBookMb) && maxBookMb > 0 ? maxBookMb : 50;
  const safeCoverMb = Number.isFinite(maxCoverMb) && maxCoverMb > 0 ? maxCoverMb : 5;

  return {
    maxBookMb: safeBookMb,
    maxBookBytes: Math.round(safeBookMb * 1024 * 1024),
    maxCoverMb: safeCoverMb,
    maxCoverBytes: Math.round(safeCoverMb * 1024 * 1024),
  };
}

export function isSupabaseConfigured(): boolean {
  const { supabaseUrl, supabasePublishableKey } = getPublicEnv();
  return (
    isRealValue(supabaseUrl) &&
    supabaseUrl.startsWith('https://') &&
    isRealValue(supabasePublishableKey)
  );
}

export function isSupabaseAdminConfigured(): boolean {
  const { supabaseSecretKey } = getServerSecrets();
  return isSupabaseConfigured() && isRealValue(supabaseSecretKey);
}


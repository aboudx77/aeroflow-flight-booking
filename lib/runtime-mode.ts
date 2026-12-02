/**
 * Runtime Mode & Environment Detection Helpers
 *
 * Determines whether each external infrastructure dependency is configured
 * with valid non-placeholder credentials, enabling a seamless Demo-First
 * experience locally while staying 100% Production-Ready when env vars exist.
 */

const PLACEHOLDER_MARKERS = ['xxx', 'placeholder', 'your_', 'your-'];

function hasConfiguredValue(value: string | undefined): boolean {
  if (!value) return false;
  const normalized = value.trim();
  if (!normalized) return false;
  const lower = normalized.toLowerCase();
  return !PLACEHOLDER_MARKERS.some((marker) => lower.includes(marker));
}

export function isExplicitDemoMode(): boolean {
  return process.env.AEROFLOW_DEMO_MODE === 'true';
}

export function isDatabaseConfigured(): boolean {
  if (isExplicitDemoMode()) return false;
  const url = process.env.DATABASE_URL;
  return hasConfiguredValue(url) && Boolean(url?.trim().startsWith('postgres'));
}

export function isRedisConfigured(): boolean {
  if (isExplicitDemoMode()) return false;
  return (
    hasConfiguredValue(process.env.UPSTASH_REDIS_REST_URL) &&
    hasConfiguredValue(process.env.UPSTASH_REDIS_REST_TOKEN)
  );
}

export function isStripeConfigured(): boolean {
  if (isExplicitDemoMode()) return false;
  const key = process.env.STRIPE_SECRET_KEY;
  return (
    hasConfiguredValue(key) &&
    Boolean(key?.trim().startsWith('sk_'))
  );
}

export function isClerkConfigured(): boolean {
  if (isDemoMode()) return false;
  return (
    hasConfiguredValue(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) &&
    hasConfiguredValue(process.env.CLERK_SECRET_KEY)
  );
}

export function isDemoMode(): boolean {
  return isExplicitDemoMode() || !isDatabaseConfigured();
}

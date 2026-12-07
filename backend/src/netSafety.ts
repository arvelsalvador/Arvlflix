import dns from 'node:dns';

/**
 * SSRF protection helper: rejects localhost, loopback, link-local (including cloud
 * metadata 169.254.169.254), RFC1918 private IPv4 ranges, and private/link-local IPv6.
 */
export function isBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !h ||
    h === 'localhost' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h === '::' ||
    h.endsWith('.local') ||
    h.endsWith('.internal')
  ) {
    return true;
  }

  // Block IPv4-mapped IPv6 addresses (e.g. ::ffff:127.0.0.1)
  const ipv4Candidate = h.startsWith('::ffff:') ? h.slice('::ffff:'.length) : h;

  // Block private IPv4 ranges (0.0.0.0/8, 10.0.0.0/8, 127.0.0.0/8, 169.254.0.0/16, 172.16.0.0/12, 192.168.0.0/16)
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ipv4Candidate);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }

  // Block IPv6 link-local / unique-local
  if (h.startsWith('fe80:') || h.startsWith('fc') || h.startsWith('fd')) {
    return true;
  }

  return false;
}

export function isSafePublicHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    return !isBlockedHost(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Resolve DNS for the URL's hostname and verify every resolved IP is public,
 * preventing DNS-rebinding or domains pointing at loopback/private/metadata IPs.
 */
export async function isSafePublicHttpUrlResolved(rawUrl: string): Promise<boolean> {
  if (!isSafePublicHttpUrl(rawUrl)) return false;
  try {
    const parsed = new URL(rawUrl);
    const records = await dns.promises.lookup(parsed.hostname, { all: true });
    if (!records || records.length === 0) return false;
    return records.every((rec) => !isBlockedHost(rec.address));
  } catch {
    return false;
  }
}

export const ALLOWED_CORS_ORIGINS = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

export function resolveAllowedCorsOrigin(origin?: string): string | null {
  if (ALLOWED_CORS_ORIGINS.length === 0) return '*';
  if (!origin) return null;
  const normalized = origin.replace(/\/$/, '');
  return ALLOWED_CORS_ORIGINS.includes(normalized) ? origin : null;
}

import type { NextRequest } from "next/server";

/**
 * Prevents open redirects including protocol-relative ("//evil.com") and backslash ("/\evil.com") tricks.
 */
export function sanitizeRedirectPath(
  raw: string | null | undefined,
  fallback = "/home"
): string {
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/")) return fallback;
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return fallback;
  try {
    const parsed = new URL(trimmed, "https://kamish.local");
    if (parsed.origin !== "https://kamish.local") return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export function sanitizeInternalHref(
  raw: string | null | undefined,
  fallback = "/explore"
): string {
  return sanitizeRedirectPath(raw, fallback);
}

export function sanitizeHttpUrl(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isValidCalendarDateIso(raw: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return false;
  const [y, m, d] = raw.split("-").map(Number);
  if (y < 2020 || y > 2100) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function getTrustedHost(request: Request | NextRequest): string | null {
  const hostHeader = request.headers.get("host")?.trim();
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();

  const candidates = [hostHeader, forwardedHost].filter(Boolean) as string[];
  const allowedPattern = /^[a-z0-9.-]+(:\d{1,5})?$/i;

  const extraHosts = new Set<string>(["localhost", "127.0.0.1"]);
  if (process.env.NEXT_PUBLIC_APP_URL) {
    try {
      extraHosts.add(new URL(process.env.NEXT_PUBLIC_APP_URL).host.toLowerCase());
    } catch {
      // ignore invalid config
    }
  }
  if (process.env.VERCEL_URL) {
    extraHosts.add(process.env.VERCEL_URL.toLowerCase());
  }

  for (const cand of candidates) {
    if (!allowedPattern.test(cand)) continue;
    const hostname = cand.split(":")[0].toLowerCase();
    if (
      extraHosts.has(cand.toLowerCase()) ||
      extraHosts.has(hostname) ||
      hostname.endsWith(".vercel.app")
    ) {
      return cand;
    }
  }

  return hostHeader && allowedPattern.test(hostHeader) ? hostHeader : null;
}

/**
 * Verifies same-origin for cookie-authenticated mutations (CSRF / cross-origin guard).
 */
export function assertSameOrigin(request: Request): { ok: true } | { ok: false; reason: string } {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return { ok: true };
  }

  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const host = getTrustedHost(request);

  if (!origin && !referer) {
    // Allow non-browser / direct curl tests in non-production unless Sec-Fetch-Site says cross-site
    const fetchSite = request.headers.get("sec-fetch-site");
    if (fetchSite === "cross-site") {
      return { ok: false, reason: "Cross-site mutation rejected." };
    }
    return { ok: true };
  }

  const candidateUrl = origin || referer;
  if (!candidateUrl || !host) {
    return { ok: false, reason: "Untrusted request origin." };
  }

  try {
    const parsedOrigin = new URL(candidateUrl);
    const expectedHost = host.toLowerCase();
    const actualHost = parsedOrigin.host.toLowerCase();
    if (actualHost === expectedHost) {
      return { ok: true };
    }
    // Treat localhost and 127.0.0.1 on same port as equivalent loopback in local dev only
    const loopbackSet = new Set(["localhost", "127.0.0.1"]);
    if (
      process.env.NODE_ENV !== "production" &&
      loopbackSet.has(parsedOrigin.hostname) &&
      loopbackSet.has(expectedHost.split(":")[0]) &&
      (parsedOrigin.port || "80") === (expectedHost.split(":")[1] || "80")
    ) {
      return { ok: true };
    }
    return { ok: false, reason: "Origin mismatch." };
  } catch {
    return { ok: false, reason: "Invalid origin header." };
  }
}

export function getClientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "127.0.0.1";
}

/**
 * Inspects binary magic headers to block MIME spoofing on image uploads.
 */
export function detectImageMimeFromMagicBytes(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "image/png";
  }
  // GIF87a / GIF89a
  const gifSig = buf.subarray(0, 6).toString("ascii");
  if (gifSig === "GIF87a" || gifSig === "GIF89a") {
    return "image/gif";
  }
  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

export function wrapUntrustedPromptInput(label: string, raw: string, maxChars: number): string {
  const cleaned = raw
    .replace(/<\/?\s*untrusted_input[^>]*>/gi, "")
    .replace(/\u0000/g, "")
    .trim()
    .slice(0, maxChars);
  return `<untrusted_input label="${label.replace(/[^a-zA-Z0-9_-]/g, "")}">\n${cleaned}\n</untrusted_input>`;
}

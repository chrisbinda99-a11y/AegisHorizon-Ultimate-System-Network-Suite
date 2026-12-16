import type { DnsAnalysisResult, DnsVerdict, WhitelistEntry } from './types';

const KNOWN_TRACKER_DOMAINS = [
  'doubleclick.net',
  'googlesyndication.com',
  'google-analytics.com',
  'telemetry.microsoft.com',
  'vortex.data.microsoft.com',
  'ads.yahoo.com',
  'pixel.facebook.com',
  'metrics.icloud.com',
  'adservice.google.com',
];

const KNOWN_TRACKER_LABEL_PREFIXES = [
  'tracking.',
  'telemetry.',
  'beacon.',
  'adserver.',
  'analytics.',
];

const KNOWN_CNAME_CLOAKS: Record<string, string> = {
  'metrics.shop-example.de': 'cname.eulerian.net',
  'stats.news-portal.example': 'edge.omtrdc.net',
  't.media-hub.example': 'cname.pardot.com',
  'c.retail-cloud.example': 'track.adobedtm.com',
};

const COMMON_NATURAL_BIGRAMS = new Set([
  'th', 'he', 'in', 'er', 'an', 're', 'on', 'at', 'en', 'nd',
  'ti', 'es', 'or', 'te', 'of', 'ed', 'is', 'it', 'al', 'ar',
  'st', 'to', 'nt', 'ng', 'se', 'ha', 'as', 'ou', 'io', 'le',
  've', 'co', 'me', 'de', 'hi', 'ri', 'ro', 'ic', 'ne', 'ea',
  'ra', 'ce', 'li', 'ch', 'll', 'be', 'ma', 'si', 'om', 'ur',
  'ca', 'el', 'ta', 'la', 'ns', 'di', 'fo', 'ho', 'pe', 'ec',
  'pr', 'no', 'ct', 'us', 'ac', 'ot', 'il', 'tr', 'ly', 'nc',
  'et', 'ut', 'ss', 'so', 'rs', 'un', 'lo', 'wa', 'ge', 'ie',
  'wh', 'ee', 'wi', 'em', 'ad', 'ol', 'rt', 'po', 'we', 'na',
  'ul', 'ni', 'ts', 'mo', 'ow', 'pa', 'im', 'mi', 'ai', 'sh',
  'ir', 'su', 'id', 'os', 'iv', 'ia', 'am', 'fi', 'ci', 'vi',
  'pl', 'ig', 'tu', 'ev', 'ld', 'ry', 'mp', 'fe', 'bl', 'ab',
  'gh', 'ty', 'op', 'wo', 'sa', 'ay', 'ex', 'ke', 'fr', 'oo',
  'av', 'ag', 'if', 'ap', 'gr', 'od', 'bo', 'sp', 'rd', 'do',
  'uc', 'bu', 'ei', 'ov', 'by', 'rm', 'ep', 'tt', 'oc', 'fa',
  'ef', 'cu', 'rn', 'sc', 'gi', 'da', 'yo', 'cr', 'cl', 'du',
  'ga', 'qu', 'ue', 'au', 'eu', 'ck', 'tz', 'un', 'be', 'ig',
]);

function normalizeHostInput(raw: string): string {
  const trimmed = raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '');

  // Preserve IPv6 literals inside brackets or raw IPv6 addresses
  if (trimmed.startsWith('[')) {
    const closeIdx = trimmed.indexOf(']');
    if (closeIdx > 1) {
      return trimmed.slice(1, closeIdx);
    }
  }
  const colonCount = (trimmed.match(/:/g) ?? []).length;
  if (colonCount >= 2) {
    return trimmed.replace(/^\.+|\.+$/g, '');
  }

  return trimmed.replace(/:\d+$/, '').replace(/^\.+|\.+$/g, '');
}

function isLocalPrivateIpOrLoopback(host: string): boolean {
  if (
    host === 'localhost' ||
    host === '::1' ||
    host.startsWith('fe80:') ||
    host.startsWith('fc') && host.includes(':') ||
    host.startsWith('fd') && host.includes(':') ||
    host.startsWith('192.168.') ||
    host.startsWith('10.') ||
    host.startsWith('127.') ||
    host.startsWith('169.254.')
  ) {
    return true;
  }

  // RFC 1918 172.16.0.0/12 (172.16.0.0 – 172.31.255.255)
  const rfc172 = /^172\.(\d{1,3})\./.exec(host);
  if (rfc172) {
    const secondOctet = Number(rfc172[1]);
    if (secondOctet >= 16 && secondOctet <= 31) {
      return true;
    }
  }
  return false;
}

function matchesKnownTracker(domain: string): boolean {
  if (KNOWN_TRACKER_DOMAINS.some((pat) => domain === pat || domain.endsWith(`.${pat}`))) {
    return true;
  }
  return KNOWN_TRACKER_LABEL_PREFIXES.some(
    (prefix) => domain.startsWith(prefix) || domain.includes(`.${prefix}`)
  );
}

/**
 * Computes exact Shannon Entropy H(X) = -sum(p(x_i) * log2(p(x_i))) in bits per symbol.
 */
export function calculateShannonEntropy(input: string): number {
  const clean = input.trim().toLowerCase();
  if (clean.length === 0) return 0;

  const freq = new Map<string, number>();
  for (const ch of clean) {
    freq.set(ch, (freq.get(ch) ?? 0) + 1);
  }

  let entropy = 0;
  const len = clean.length;
  for (const count of freq.values()) {
    const p = count / len;
    entropy -= p * Math.log2(p);
  }
  return Number(entropy.toFixed(3));
}

/**
 * Extracts the primary registrable or leftmost informative label for DGA inspection.
 */
export function extractInspectableLabel(rawDomain: string): string {
  const sanitized = normalizeHostInput(rawDomain);
  const parts = sanitized.split('.').filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0];

  // Pick longest non-TLD label (catches both DGA subdomains and DGA SLD)
  const nonTld = parts.slice(0, -1);
  return nonTld.reduce((best, cur) => (cur.length > best.length ? cur : best), nonTld[0]);
}

/**
 * Computes a local bigram naturalness anomaly score in [0, 1] (higher = more DGA/random-like).
 */
export function calculateNgramAnomaly(label: string): number {
  const alphaOnly = label.toLowerCase().replace(/[^a-z]/g, '');
  if (alphaOnly.length < 4) {
    return label.replace(/[^0-9]/g, '').length >= 3 ? 0.72 : 0.15;
  }

  let totalBigrams = 0;
  let naturalMatches = 0;
  for (let i = 0; i < alphaOnly.length - 1; i++) {
    totalBigrams++;
    const bg = alphaOnly.slice(i, i + 2);
    if (COMMON_NATURAL_BIGRAMS.has(bg)) {
      naturalMatches++;
    }
  }

  const naturalRatio = totalBigrams > 0 ? naturalMatches / totalBigrams : 0;
  const vowelCount = (alphaOnly.match(/[aeiou]/g) ?? []).length;
  const vowelRatio = vowelCount / alphaOnly.length;
  const vowelPenalty = vowelRatio < 0.16 || vowelRatio > 0.75 ? 0.25 : 0;

  const rawAnomaly = 1 - naturalRatio + vowelPenalty;
  return Number(Math.max(0, Math.min(1, rawAnomaly)).toFixed(3));
}

export function isWhitelistedDomain(domain: string, whitelist: WhitelistEntry[]): WhitelistEntry | null {
  const clean = normalizeHostInput(domain);
  if (!clean) return null;

  // Local RFC1918 / APIPA / IPv6 loopback & link-local literals are always zero-breakage protected
  if (isLocalPrivateIpOrLoopback(clean)) {
    return {
      domain: clean,
      category: 'local_lan',
      reasonDe: 'Lokale RFC1918-/IPv6-/Loopback-Adresse (Zero-Breakage)',
      reasonEn: 'Local RFC1918 / IPv6 / loopback address (Zero-Breakage)',
    };
  }

  for (const entry of whitelist) {
    const w = normalizeHostInput(entry.domain);
    if (w && (clean === w || clean.endsWith(`.${w}`))) {
      return entry;
    }
  }
  return null;
}

/**
 * Runs 100% local deterministic Event Horizon DNS classification (< 2 ms).
 */
export function analyzeDomainLocally(
  rawInput: string,
  whitelist: WhitelistEntry[],
  options: { wireGuardActive: boolean; dohUpstream: string }
): DnsAnalysisResult {
  const start = typeof performance !== 'undefined' ? performance.now() : 0;

  const domain = normalizeHostInput(rawInput);
  const label = extractInspectableLabel(domain);
  const entropy = calculateShannonEntropy(label);
  const ngramScore = calculateNgramAnomaly(label);
  const digits = (label.match(/[0-9]/g) ?? []).length;
  const digitRatio = label.length > 0 ? Number((digits / label.length).toFixed(3)) : 0;

  const matchedWhitelist = isWhitelistedDomain(domain, whitelist);
  const cnameTarget = KNOWN_CNAME_CLOAKS[domain];
  const isKnownTracker = matchesKnownTracker(domain);

  let verdict: DnsVerdict = 'allowed';
  let actionTarget = options.wireGuardActive
    ? `WireGuard Tunnel -> ${options.dohUpstream}`
    : `DoH -> ${options.dohUpstream}`;
  let reasonDe = 'Unauffällige Domain. Verschlüsselt weitergeleitet.';
  let reasonEn = 'Benign domain. Forwarded via encrypted upstream.';

  if (matchedWhitelist) {
    verdict = 'whitelisted';
    actionTarget =
      matchedWhitelist.category === 'local_lan'
        ? 'Local LAN Resolver (Split-Exception)'
        : actionTarget;
    reasonDe = `Zero-Breakage Whitelist: ${matchedWhitelist.reasonDe}`;
    reasonEn = `Zero-Breakage Whitelist: ${matchedWhitelist.reasonEn}`;
  } else if (cnameTarget) {
    verdict = 'blackholed_cname';
    actionTarget = '0.0.0.0 / :: (Event Horizon Sinkhole)';
    reasonDe = `CNAME-Cloaking erkannt (zeigt auf ${cnameTarget}) -> lokal versenkt.`;
    reasonEn = `CNAME cloaking detected (resolves to ${cnameTarget}) -> sinkholed locally.`;
  } else if (isKnownTracker) {
    verdict = 'blackholed_tracker';
    actionTarget = '0.0.0.0 / :: (Event Horizon Sinkhole)';
    reasonDe = 'Bekannte Telemetrie-/Tracker-Signatur -> lokal blockiert (kein MITM).';
    reasonEn = 'Known telemetry/tracker signature -> blocked locally (zero MITM).';
  } else if (
    (label.length >= 10 && entropy >= 3.35 && ngramScore >= 0.55) ||
    (label.length >= 12 && digitRatio >= 0.3 && entropy >= 3.1)
  ) {
    verdict = 'blackholed_dga';
    actionTarget = '0.0.0.0 / :: (Event Horizon AI Sinkhole)';
    reasonDe = `Lokale KI-DGA-Erkennung: Hohe Shannon-Entropie (${entropy.toFixed(2)} bit) + N-Gramm-Anomalie (${Math.round(ngramScore * 100)}%).`;
    reasonEn = `Local AI DGA detection: High Shannon entropy (${entropy.toFixed(2)} bits) + N-gram anomaly (${Math.round(ngramScore * 100)}%).`;
  }

  const elapsed = typeof performance !== 'undefined' ? performance.now() - start : 0.05;
  const latencyMs = Number(Math.max(0.01, elapsed).toFixed(2));

  return {
    id: `dns-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    domain,
    normalizedLabel: label,
    timestamp: new Date().toLocaleTimeString('de-DE', { hour12: false }),
    entropy,
    ngramScore,
    digitRatio,
    cnameTarget,
    verdict,
    actionTarget,
    latencyMs,
    reasonDe,
    reasonEn,
  };
}

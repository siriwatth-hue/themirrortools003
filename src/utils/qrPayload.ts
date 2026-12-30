/**
 * Pure QR Code payload encoder/decoder helpers.
 * Encodes tool deep links so printed badges open the exact item directly when scanned,
 * while staying 100% backward-compatible with plain SKU codes.
 */

export function buildToolQrValue(toolCode: string, origin?: string): string {
  const cleanCode = toolCode.trim();
  if (!cleanCode) return '';
  if (!origin) return cleanCode;
  const trimmedOrigin = origin.replace(/\/+$/, '');
  return `${trimmedOrigin}/?tool=${encodeURIComponent(cleanCode)}`;
}

export function extractToolCodeFromQr(rawValue: string): string {
  const trimmed = (rawValue || '').trim();
  if (!trimmed) return '';

  // Support URL deep links like https://example.com/?tool=PW-DW-101
  if (/^https?:\/\//i.test(trimmed) || trimmed.includes('?tool=')) {
    try {
      const parsed = trimmed.startsWith('http')
        ? new URL(trimmed)
        : new URL(trimmed, 'http://localhost');
      const codeParam = parsed.searchParams.get('tool');
      if (codeParam && codeParam.trim()) {
        return codeParam.trim();
      }
    } catch {
      // fall back to raw string
    }
  }

  return trimmed;
}

import type { AppBranding } from '../types/inventory';

export const DEFAULT_APP_BRANDING: AppBranding = {
  appName: 'ToolVault Pro',
  badgeText: 'คลังช่าง',
  subtitle: 'ระบบจัดการคลังและเบิก-ยืม-คืนเครื่องมือช่าง',
  logoUrl: '',
};

export const BRANDING_LIMITS = {
  appNameMax: 60,
  badgeTextMax: 24,
  subtitleMax: 100,
};

const DATA_IMAGE_REGEX = /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,[a-zA-Z0-9+/=]+$/i;

export function isValidLogoUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (DATA_IMAGE_REGEX.test(trimmed)) return true;

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateBranding(input: Partial<AppBranding>): {
  valid: boolean;
  error?: string;
  normalized: AppBranding;
} {
  const appName = (input.appName ?? '').trim();
  const badgeText = (input.badgeText ?? '').trim();
  const subtitle = (input.subtitle ?? '').trim();
  const logoUrl = (input.logoUrl ?? '').trim();

  const normalized: AppBranding = {
    appName,
    badgeText,
    subtitle,
    logoUrl,
  };

  if (!appName) {
    return {
      valid: false,
      error: 'กรุณากรอกชื่อแอปพลิเคชัน',
      normalized,
    };
  }

  if (appName.length > BRANDING_LIMITS.appNameMax) {
    return {
      valid: false,
      error: `ชื่อแอปต้องไม่เกิน ${BRANDING_LIMITS.appNameMax} ตัวอักษร`,
      normalized,
    };
  }

  if (badgeText.length > BRANDING_LIMITS.badgeTextMax) {
    return {
      valid: false,
      error: `ป้ายกำกับต้องไม่เกิน ${BRANDING_LIMITS.badgeTextMax} ตัวอักษร`,
      normalized,
    };
  }

  if (subtitle.length > BRANDING_LIMITS.subtitleMax) {
    return {
      valid: false,
      error: `คำบรรยายต้องไม่เกิน ${BRANDING_LIMITS.subtitleMax} ตัวอักษร`,
      normalized,
    };
  }

  if (!isValidLogoUrl(logoUrl)) {
    return {
      valid: false,
      error: 'ลิงก์โลโก้ไม่ถูกต้อง กรุณาใช้ลิงก์ https://, http:// หรืออัปโหลดไฟล์รูปภาพ',
      normalized,
    };
  }

  return { valid: true, normalized };
}

export function normalizeStoredBranding(raw: unknown): AppBranding {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_APP_BRANDING };
  }
  const candidate = raw as Partial<AppBranding>;
  const appName =
    typeof candidate.appName === 'string' && candidate.appName.trim()
      ? candidate.appName.trim().slice(0, BRANDING_LIMITS.appNameMax)
      : DEFAULT_APP_BRANDING.appName;
  const badgeText =
    typeof candidate.badgeText === 'string'
      ? candidate.badgeText.trim().slice(0, BRANDING_LIMITS.badgeTextMax)
      : DEFAULT_APP_BRANDING.badgeText;
  const subtitle =
    typeof candidate.subtitle === 'string'
      ? candidate.subtitle.trim().slice(0, BRANDING_LIMITS.subtitleMax)
      : DEFAULT_APP_BRANDING.subtitle;
  const logoUrl =
    typeof candidate.logoUrl === 'string' && isValidLogoUrl(candidate.logoUrl)
      ? candidate.logoUrl.trim()
      : '';

  return { appName, badgeText, subtitle, logoUrl };
}

export function splitBrandName(name: string): { primary: string; accent: string } {
  const cleaned = name.trim().replace(/\s+/g, ' ');
  if (!cleaned) {
    return { primary: 'ToolVault', accent: 'Pro' };
  }
  const parts = cleaned.split(' ');
  if (parts.length === 1) {
    return { primary: parts[0], accent: '' };
  }
  const accent = parts.pop() || '';
  return { primary: parts.join(' '), accent };
}

export function buildReportFilename(appName: string, month: string): string {
  const safeName = appName
    .trim()
    .replace(/[^a-zA-Z0-9\u0E00-\u0E7F_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const prefix = safeName || 'ToolVault';
  return `${prefix}_Report_${month}.csv`;
}

export function sanitizePageTitle(branding: AppBranding): string {
  const name = branding.appName.trim() || DEFAULT_APP_BRANDING.appName;
  const subtitle = branding.subtitle.trim();
  return subtitle ? `${name} - ${subtitle}` : name;
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_APP_BRANDING,
  BRANDING_LIMITS,
  isValidLogoUrl,
  validateBranding,
  normalizeStoredBranding,
  splitBrandName,
  buildReportFilename,
  sanitizePageTitle,
} from './branding';

test('isValidLogoUrl accepts empty, http/https URLs, and valid image data URIs', () => {
  assert.equal(isValidLogoUrl(''), true);
  assert.equal(isValidLogoUrl('   '), true);
  assert.equal(isValidLogoUrl('https://example.com/logo.png'), true);
  assert.equal(isValidLogoUrl('http://localhost:3000/logo.svg'), true);
  assert.equal(isValidLogoUrl('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(isValidLogoUrl('data:image/jpeg;base64,/9j/4AAQ'), true);
});

test('isValidLogoUrl rejects unsafe or invalid URLs', () => {
  assert.equal(isValidLogoUrl('javascript:alert(1)'), false);
  assert.equal(isValidLogoUrl('data:text/html;base64,PHNjcmlwdD4='), false);
  assert.equal(isValidLogoUrl('not-a-valid-url'), false);
  assert.equal(isValidLogoUrl('ftp://example.com/logo.png'), false);
});

test('validateBranding normalizes valid inputs and rejects empty/oversized/unsafe values', () => {
  const validRes = validateBranding({
    appName: '  Acme Tools Pro  ',
    badgeText: '  โรงงาน A  ',
    subtitle: '  ระบบเบิกคืนเครื่องมือ  ',
    logoUrl: '  https://example.com/logo.png  ',
  });
  assert.equal(validRes.valid, true);
  assert.deepEqual(validRes.normalized, {
    appName: 'Acme Tools Pro',
    badgeText: 'โรงงาน A',
    subtitle: 'ระบบเบิกคืนเครื่องมือ',
    logoUrl: 'https://example.com/logo.png',
  });

  const emptyName = validateBranding({ appName: '   ' });
  assert.equal(emptyName.valid, false);
  assert.ok(emptyName.error);

  const longName = validateBranding({ appName: 'A'.repeat(BRANDING_LIMITS.appNameMax + 1) });
  assert.equal(longName.valid, false);

  const badLogo = validateBranding({ appName: 'Safe Name', logoUrl: 'javascript:alert(1)' });
  assert.equal(badLogo.valid, false);
});

test('normalizeStoredBranding falls back safely on corrupt or partial data', () => {
  assert.deepEqual(normalizeStoredBranding(null), DEFAULT_APP_BRANDING);
  assert.deepEqual(normalizeStoredBranding('bad'), DEFAULT_APP_BRANDING);

  const partial = normalizeStoredBranding({
    appName: 'My Workshop',
    logoUrl: 'javascript:void(0)',
  });
  assert.equal(partial.appName, 'My Workshop');
  assert.equal(partial.badgeText, DEFAULT_APP_BRANDING.badgeText);
  assert.equal(partial.subtitle, DEFAULT_APP_BRANDING.subtitle);
  assert.equal(partial.logoUrl, '');
});

test('splitBrandName highlights trailing word when multiple words exist', () => {
  assert.deepEqual(splitBrandName('ToolVault Pro'), { primary: 'ToolVault', accent: 'Pro' });
  assert.deepEqual(splitBrandName('ABC Tool Hub'), { primary: 'ABC Tool', accent: 'Hub' });
  assert.deepEqual(splitBrandName('คลังช่าง'), { primary: 'คลังช่าง', accent: '' });
  assert.deepEqual(splitBrandName('   '), { primary: 'ToolVault', accent: 'Pro' });
});

test('buildReportFilename produces clean filenames for English and Thai names', () => {
  assert.equal(buildReportFilename('ToolVault Pro', '2026-11'), 'ToolVault_Pro_Report_2026-11.csv');
  assert.equal(buildReportFilename('คลังเครื่องมือ สาขา 1', '2026-11'), 'คลังเครื่องมือ_สาขา_1_Report_2026-11.csv');
  assert.equal(buildReportFilename('***', '2026-11'), 'ToolVault_Report_2026-11.csv');
});

test('sanitizePageTitle composes app name and optional subtitle', () => {
  assert.equal(
    sanitizePageTitle({ appName: 'Mirror Tool', badgeText: '', subtitle: 'คลังอุปกรณ์', logoUrl: '' }),
    'Mirror Tool - คลังอุปกรณ์'
  );
  assert.equal(
    sanitizePageTitle({ appName: 'Mirror Tool', badgeText: '', subtitle: '   ', logoUrl: '' }),
    'Mirror Tool'
  );
});

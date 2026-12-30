import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_ADMIN_PASSCODE,
  DEFAULT_ADMIN_PROFILE,
  isValidAdminPasscode,
  normalizeAdminProfile,
  validatePasscodeChange,
} from './adminAuth';

test('default admin passcode is valid 5-digit code 00000', () => {
  assert.equal(DEFAULT_ADMIN_PASSCODE, '00000');
  assert.equal(isValidAdminPasscode(DEFAULT_ADMIN_PASSCODE), true);
});

test('isValidAdminPasscode accepts 4-8 digits only', () => {
  assert.equal(isValidAdminPasscode('0000'), true);
  assert.equal(isValidAdminPasscode('00000'), true);
  assert.equal(isValidAdminPasscode('12345678'), true);
  assert.equal(isValidAdminPasscode('123'), false);
  assert.equal(isValidAdminPasscode('123456789'), false);
  assert.equal(isValidAdminPasscode('00a00'), false);
  assert.equal(isValidAdminPasscode(''), false);
});

test('normalizeAdminProfile enforces ADMIN role and falls back on corrupt input', () => {
  const fromNull = normalizeAdminProfile(null);
  assert.equal(fromNull.role, 'ADMIN');
  assert.equal(fromNull.displayName, DEFAULT_ADMIN_PROFILE.displayName);

  const tamperedRole = normalizeAdminProfile({
    displayName: 'สมศักดิ์ หัวหน้าคลัง',
    department: 'คลังกลาง',
    role: 'STAFF',
  });
  assert.equal(tamperedRole.role, 'ADMIN');
  assert.equal(tamperedRole.displayName, 'สมศักดิ์ หัวหน้าคลัง');
  assert.equal(tamperedRole.department, 'คลังกลาง');
});

test('validatePasscodeChange rejects wrong current code, invalid format, and mismatched confirmation', () => {
  assert.equal(
    validatePasscodeChange({ currentValid: false, newPasscode: '12345', confirmPasscode: '12345' }).valid,
    false
  );
  assert.equal(
    validatePasscodeChange({ currentValid: true, newPasscode: '12', confirmPasscode: '12' }).valid,
    false
  );
  assert.equal(
    validatePasscodeChange({ currentValid: true, newPasscode: '12345', confirmPasscode: '54321' }).valid,
    false
  );
  assert.equal(
    validatePasscodeChange({ currentValid: true, newPasscode: '24680', confirmPasscode: '24680' }).valid,
    true
  );
});

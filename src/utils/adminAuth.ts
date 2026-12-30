import type { UserProfile } from '../types/inventory';

export const DEFAULT_ADMIN_PASSCODE = '00000';
export const ADMIN_PASSCODE_SALT = 'toolvault-admin-gate-v1';

export const DEFAULT_ADMIN_PROFILE: UserProfile = {
  uid: 'warehouse-admin',
  employeeId: 'ADMIN-001',
  email: 'admin@internal.local',
  displayName: 'ผู้ดูแลคลัง (Admin)',
  role: 'ADMIN',
  department: 'ฝ่ายดูแลคลังเครื่องมือช่าง',
};

export function isValidAdminPasscode(passcode: string): boolean {
  return /^\d{4,8}$/.test(passcode.trim());
}

export function normalizeAdminProfile(
  raw: unknown,
  fallback: UserProfile = DEFAULT_ADMIN_PROFILE
): UserProfile {
  if (!raw || typeof raw !== 'object') {
    return { ...fallback, role: 'ADMIN' };
  }
  const obj = raw as Record<string, unknown>;
  const displayName =
    typeof obj.displayName === 'string' && obj.displayName.trim()
      ? obj.displayName.trim().slice(0, 60)
      : fallback.displayName;
  const department =
    typeof obj.department === 'string' && obj.department.trim()
      ? obj.department.trim().slice(0, 80)
      : fallback.department;
  const employeeId =
    typeof obj.employeeId === 'string' && obj.employeeId.trim()
      ? obj.employeeId.trim().slice(0, 24)
      : fallback.employeeId;

  return {
    uid: fallback.uid,
    email: fallback.email,
    employeeId,
    displayName,
    department,
    role: 'ADMIN',
  };
}

export function validatePasscodeChange(params: {
  currentValid: boolean;
  newPasscode: string;
  confirmPasscode: string;
}): { valid: boolean; error?: string } {
  if (!params.currentValid) {
    return { valid: false, error: 'รหัสผ่านปัจจุบันไม่ถูกต้อง' };
  }
  const next = params.newPasscode.trim();
  const confirm = params.confirmPasscode.trim();
  if (!isValidAdminPasscode(next)) {
    return { valid: false, error: 'รหัสผ่านใหม่ต้องเป็นตัวเลข 4–8 หลักเท่านั้น' };
  }
  if (next !== confirm) {
    return { valid: false, error: 'รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน' };
  }
  return { valid: true };
}

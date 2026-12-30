/**
 * Admin-Only Authentication Service
 * Verifies admin passcode against the server-side salted SHA-256 hash (/api/auth/*)
 * and persists the issued session token so multi-device real-time sync works securely.
 */

import { UserProfile } from '../types/inventory';
import {
  DEFAULT_ADMIN_PROFILE,
  normalizeAdminProfile,
} from '../utils/adminAuth';
import {
  disconnectSyncClient,
  emitMutation,
  getAuthToken,
  runAsRemoteUpdate,
  setAuthToken,
} from './sync';

const STORAGE_ADMIN_PROFILE_KEY = 'toolvault_admin_profile_v1';

export interface AdminSessionState {
  authenticated: boolean;
  user: UserProfile;
}

type SessionListener = (state: AdminSessionState) => void;
const listeners = new Set<SessionListener>();

function notifySession(): void {
  const state: AdminSessionState = {
    authenticated: isAdminAuthenticated(),
    user: getAdminProfile(),
  };
  listeners.forEach(fn => fn(state));
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (
      event.key === 'toolvault_admin_token_v1' ||
      event.key === STORAGE_ADMIN_PROFILE_KEY
    ) {
      notifySession();
    }
  });
}

export function subscribeToAdminSession(fn: SessionListener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function isAdminAuthenticated(): boolean {
  return Boolean(getAuthToken());
}

export function getAdminProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(STORAGE_ADMIN_PROFILE_KEY);
    if (!raw) return { ...DEFAULT_ADMIN_PROFILE };
    return normalizeAdminProfile(JSON.parse(raw), DEFAULT_ADMIN_PROFILE);
  } catch {
    return { ...DEFAULT_ADMIN_PROFILE };
  }
}

function saveAdminProfileLocal(profile: UserProfile): UserProfile {
  const normalized = normalizeAdminProfile(profile, DEFAULT_ADMIN_PROFILE);
  try {
    localStorage.setItem(STORAGE_ADMIN_PROFILE_KEY, JSON.stringify(normalized));
  } catch {
    // ignore storage quota errors
  }
  return normalized;
}

/**
 * Apply an adminProfile update received from another device without echoing it back.
 */
export function applyRemoteAdminProfile(profile: UserProfile): void {
  runAsRemoteUpdate(() => {
    saveAdminProfileLocal(profile);
    notifySession();
  });
}

export function updateAdminProfile(params: {
  displayName: string;
  department: string;
}): { success: boolean; message: string; user: UserProfile } {
  const name = params.displayName.trim();
  const dept = params.department.trim();
  if (!name) {
    return { success: false, message: 'กรุณากรอกชื่อผู้ดูแลคลัง', user: getAdminProfile() };
  }
  const updated = saveAdminProfileLocal(
    normalizeAdminProfile(
      {
        displayName: name,
        department: dept || DEFAULT_ADMIN_PROFILE.department,
      },
      DEFAULT_ADMIN_PROFILE
    )
  );
  emitMutation({ type: 'adminProfile:set', value: updated });
  notifySession();
  return {
    success: true,
    message: 'บันทึกข้อมูลผู้ดูแลคลังเรียบร้อยแล้ว',
    user: updated,
  };
}

/**
 * Kept as a lightweight no-op for callers that previously seeded client-side hashes.
 * Passcode hashing is now enforced authoritatively on the server.
 */
export async function ensureAdminPasscodeInitialized(): Promise<string> {
  return '';
}

/**
 * Verify existing session token against the server on startup/reload.
 */
export async function verifyServerSession(): Promise<boolean> {
  const token = getAuthToken();
  if (!token) return false;
  try {
    const res = await fetch('/api/auth/session', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401) {
      setAuthToken(null);
      disconnectSyncClient();
      notifySession();
      return false;
    }
    if (!res.ok) return true;
    const data = (await res.json()) as { success?: boolean; user?: UserProfile };
    if (data.success && data.user) {
      runAsRemoteUpdate(() => {
        saveAdminProfileLocal(data.user!);
        notifySession();
      });
    }
    return true;
  } catch {
    // Keep current token on transient offline state; WebSocket will reconcile on reconnect
    return true;
  }
}

/**
 * Verify admin passcode via server and unlock the system.
 */
export async function loginAdmin(
  passcode: string
): Promise<{ success: boolean; message: string; user?: UserProfile }> {
  const trimmed = passcode.trim();
  if (!trimmed) {
    return { success: false, message: 'กรุณากรอกรหัสผ่านผู้ดูแลคลัง' };
  }

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: trimmed }),
    });
    const data = (await res.json()) as {
      success?: boolean;
      sessionToken?: string;
      user?: UserProfile;
      message?: string;
    };

    if (!res.ok || !data.success || !data.sessionToken) {
      return {
        success: false,
        message: data.message || 'รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง',
      };
    }

    setAuthToken(data.sessionToken);
    const user = saveAdminProfileLocal(data.user || DEFAULT_ADMIN_PROFILE);
    notifySession();

    return {
      success: true,
      message: data.message || `เข้าสู่ระบบสำเร็จ ยินดีต้อนรับ ${user.displayName}`,
      user,
    };
  } catch {
    return {
      success: false,
      message: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง',
    };
  }
}

/**
 * Lock the system, revoke server session token, and disconnect real-time sync.
 */
export function logoutAdmin(): void {
  const token = getAuthToken();
  setAuthToken(null);
  disconnectSyncClient();
  if (token) {
    void fetch('/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {
      // ignore network error on logout
    });
  }
  notifySession();
}

/**
 * Change the authoritative admin passcode on the server.
 */
export async function changeAdminPasscode(params: {
  currentPasscode: string;
  newPasscode: string;
  confirmPasscode: string;
}): Promise<{ success: boolean; message: string }> {
  const token = getAuthToken();
  if (!token) {
    return { success: false, message: 'กรุณาเข้าสู่ระบบผู้ดูแลคลังก่อนเปลี่ยนรหัสผ่าน' };
  }

  try {
    const res = await fetch('/api/auth/passcode', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        currentPasscode: params.currentPasscode.trim(),
        newPasscode: params.newPasscode.trim(),
        confirmPasscode: params.confirmPasscode.trim(),
      }),
    });

    if (res.status === 401) {
      logoutAdmin();
      return { success: false, message: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง' };
    }

    const data = (await res.json()) as { success?: boolean; message?: string };
    return {
      success: Boolean(res.ok && data.success),
      message: data.message || (res.ok ? 'เปลี่ยนรหัสผ่านผู้ดูแลคลังเรียบร้อยแล้ว' : 'ไม่สามารถเปลี่ยนรหัสผ่านได้'),
    };
  } catch {
    return {
      success: false,
      message: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง',
    };
  }
}

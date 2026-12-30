import React, { useState, useEffect } from 'react';
import {
  X,
  ShieldCheck,
  Lock,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  LogOut,
  Save,
} from 'lucide-react';
import { UserProfile } from '../types/inventory';
import {
  changeAdminPasscode,
  logoutAdmin,
  updateAdminProfile,
} from '../services/auth';

interface SecurityAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  setCurrentUser: (user: UserProfile) => void;
  onSuccess: (message: string) => void;
}

export const SecurityAuthModal: React.FC<SecurityAuthModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  setCurrentUser,
  onSuccess,
}) => {
  const [displayName, setDisplayName] = useState<string>(currentUser.displayName);
  const [department, setDepartment] = useState<string>(currentUser.department);

  const [currentPasscode, setCurrentPasscode] = useState<string>('');
  const [newPasscode, setNewPasscode] = useState<string>('');
  const [confirmPasscode, setConfirmPasscode] = useState<string>('');

  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    setDisplayName(currentUser.displayName);
    setDepartment(currentUser.department);
    setCurrentPasscode('');
    setNewPasscode('');
    setConfirmPasscode('');
    setError(null);
    setStatusMsg(null);
  }, [isOpen, currentUser.displayName, currentUser.department]);

  // Early return BELOW all hooks (React Rules of Hooks)
  if (!isOpen) return null;

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    const res = updateAdminProfile({ displayName, department });
    if (!res.success) {
      setError(res.message);
      return;
    }
    setCurrentUser(res.user);
    setStatusMsg(res.message);
    onSuccess(res.message);
  };

  const handleChangePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    setIsBusy(true);
    try {
      const res = await changeAdminPasscode({
        currentPasscode,
        newPasscode,
        confirmPasscode,
      });
      if (!res.success) {
        setError(res.message);
        return;
      }
      setCurrentPasscode('');
      setNewPasscode('');
      setConfirmPasscode('');
      setStatusMsg(res.message);
      onSuccess(res.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleLockSystem = () => {
    logoutAdmin();
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/45 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label="ตั้งค่าบัญชีแอดมินและรหัสผ่าน"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="bg-white border border-slate-200 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-100 bg-slate-50/80">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">บัญชีผู้ดูแลคลัง (Admin Only)</h2>
              <p className="text-xs text-slate-500">
                แก้ไขชื่อผู้ดูแล เปลี่ยนรหัสผ่านเข้าสู่ระบบ หรือล็อกหน้าจอ
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="ปิดหน้าต่างบัญชีผู้ดูแลคลัง"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start space-x-2 text-rose-700 text-xs font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          {statusMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start space-x-2 text-emerald-800 text-xs font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>{statusMsg}</span>
            </div>
          )}

          {/* Profile Info Form */}
          <form
            onSubmit={handleSaveProfile}
            className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900">ข้อมูลผู้ดูแลคลังปัจจุบัน</h3>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200">
                <ShieldCheck className="w-3 h-3 text-blue-600" />
                Admin
              </span>
            </div>

            <div className="space-y-2.5">
              <div>
                <label htmlFor="admin-display-name" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  ชื่อผู้ดูแลคลัง
                </label>
                <input
                  id="admin-display-name"
                  type="text"
                  maxLength={60}
                  value={displayName}
                  onChange={e => setDisplayName(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                />
              </div>

              <div>
                <label htmlFor="admin-department" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  แผนก / ฝ่าย
                </label>
                <input
                  id="admin-department"
                  type="text"
                  maxLength={80}
                  value={department}
                  onChange={e => setDepartment(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Save className="w-3.5 h-3.5 text-amber-400" />
              <span>บันทึกชื่อผู้ดูแล</span>
            </button>
          </form>

          {/* Change Admin Passcode Form */}
          <form
            onSubmit={handleChangePasscode}
            className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-3"
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-950">
              <KeyRound className="w-4 h-4 text-amber-600" />
              <span>เปลี่ยนรหัสผ่านผู้ดูแลคลัง (ตัวเลข 4–8 หลัก)</span>
            </div>

            <div className="space-y-2.5">
              <div>
                <label htmlFor="current-admin-passcode" className="block text-[11px] font-semibold text-slate-700 mb-1">
                  รหัสผ่านปัจจุบัน
                </label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="current-admin-passcode"
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    placeholder="กรอกรหัสผ่านปัจจุบัน"
                    value={currentPasscode}
                    onChange={e => setCurrentPasscode(e.target.value.replace(/\D/g, ''))}
                    className="w-full bg-white border border-amber-200 rounded-xl pl-8 pr-3 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="new-admin-passcode" className="block text-[11px] font-semibold text-slate-700 mb-1">
                    รหัสผ่านใหม่
                  </label>
                  <input
                    id="new-admin-passcode"
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    placeholder="ตัวเลข 4–8 หลัก"
                    value={newPasscode}
                    onChange={e => setNewPasscode(e.target.value.replace(/\D/g, ''))}
                    className="w-full bg-white border border-amber-200 rounded-xl px-3 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  />
                </div>

                <div>
                  <label htmlFor="confirm-admin-passcode" className="block text-[11px] font-semibold text-slate-700 mb-1">
                    ยืนยันรหัสผ่านใหม่
                  </label>
                  <input
                    id="confirm-admin-passcode"
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    placeholder="กรอกซ้ำอีกครั้ง"
                    value={confirmPasscode}
                    onChange={e => setConfirmPasscode(e.target.value.replace(/\D/g, ''))}
                    className="w-full bg-white border border-amber-200 rounded-xl px-3 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-sm transition-colors disabled:opacity-50"
            >
              {isBusy ? 'กำลังบันทึก...' : 'อัปเดตรหัสผ่านผู้ดูแล'}
            </button>
          </form>

          {/* Logout / Lock System */}
          <button
            type="button"
            onClick={handleLockSystem}
            className="w-full py-2.5 px-4 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>ออกจากระบบ / ล็อกหน้าจอ</span>
          </button>
        </div>
      </div>
    </div>
  );
};

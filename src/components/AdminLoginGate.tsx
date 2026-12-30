import React, { useState } from 'react';
import { Lock, ShieldCheck, Eye, EyeOff, AlertCircle, LogIn } from 'lucide-react';
import { AppBranding, UserProfile } from '../types/inventory';
import { BrandLogo } from './BrandLogo';
import { splitBrandName } from '../utils/branding';
import { loginAdmin } from '../services/auth';

interface AdminLoginGateProps {
  branding: AppBranding;
  onLoginSuccess: (user: UserProfile, message: string) => void;
}

export const AdminLoginGate: React.FC<AdminLoginGateProps> = ({
  branding,
  onLoginSuccess,
}) => {
  const [passcode, setPasscode] = useState<string>('');
  const [showPasscode, setShowPasscode] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const brandName = splitBrandName(branding.appName);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await loginAdmin(passcode);
      if (!res.success || !res.user) {
        setError(res.message);
        setPasscode('');
        return;
      }
      setPasscode('');
      onLoginSuccess(res.user, res.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      {/* Subtle Workshop Ambient Accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -right-32 w-96 h-96 rounded-full bg-amber-400/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-orange-400/10 blur-3xl"
      />

      <div className="w-full max-w-md relative z-10">
        <div className="bg-white border border-slate-200 rounded-3xl shadow-xl shadow-slate-900/5 p-6 sm:p-8 space-y-6">
          {/* App Brand Header */}
          <div className="flex flex-col items-center text-center space-y-3">
            <BrandLogo logoUrl={branding.logoUrl} appName={branding.appName} size="lg" />

            <div className="space-y-1">
              <div className="flex items-center justify-center gap-2 flex-wrap">
                <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                  {brandName.primary}
                  {brandName.accent && (
                    <>
                      {' '}
                      <span className="text-amber-600">{brandName.accent}</span>
                    </>
                  )}
                </h1>
                {branding.badgeText.trim() && (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-amber-100 text-amber-800 border border-amber-300 rounded-full">
                    {branding.badgeText.trim()}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                {branding.subtitle.trim() || 'ระบบบริหารคลังอุปกรณ์และเครื่องมือช่าง'}
              </p>
            </div>
          </div>

          {/* Admin-Only Gate Notice */}
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200/80 flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                เข้าสู่ระบบเฉพาะผู้ดูแลคลัง (Admin Only)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                ระบบนี้สงวนสิทธิ์เฉพาะแอดมินผู้ดูแลคลังเท่านั้น กรุณากรอกรหัสผ่านเพื่อเข้าใช้งาน
              </p>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-2 text-rose-700 text-xs font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          {/* Passcode Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-gate-passcode"
                className="block text-xs font-bold text-slate-700"
              >
                รหัสผ่านผู้ดูแลคลัง
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-gate-passcode"
                  type={showPasscode ? 'text' : 'password'}
                  inputMode="numeric"
                  autoComplete="current-password"
                  autoFocus
                  maxLength={8}
                  placeholder="กรอกรหัสผ่านผู้ดูแล"
                  value={passcode}
                  onChange={e => {
                    setPasscode(e.target.value.replace(/\D/g, ''));
                    if (error) setError(null);
                  }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl pl-10 pr-11 py-3.5 text-center text-lg font-mono font-bold tracking-[0.35em] text-slate-900 placeholder:tracking-normal placeholder:font-sans placeholder:font-normal placeholder:text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-400 focus:bg-white transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode(prev => !prev)}
                  aria-label={showPasscode ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors"
                >
                  {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !passcode.trim()}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-extrabold text-sm shadow-lg shadow-orange-500/20 flex items-center justify-center gap-2 transition-all active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <LogIn className="w-4 h-4" />
              <span>{isSubmitting ? 'กำลังตรวจสอบรหัสผ่าน...' : 'เข้าสู่ระบบผู้ดูแลคลัง'}</span>
            </button>
          </form>

          <p className="text-center text-[11px] text-slate-400">
            ระบบยืนยันตัวตนภายในองค์กร • รหัสผ่านถูกเข้ารหัสแบบ SHA-256
          </p>
        </div>
      </div>
    </div>
  );
};

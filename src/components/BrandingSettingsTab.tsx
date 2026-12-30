import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Lock,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppBranding, UserProfile } from '../types/inventory';
import {
  BRANDING_LIMITS,
  DEFAULT_APP_BRANDING,
  splitBrandName,
  validateBranding,
} from '../utils/branding';
import { saveBranding, resetBranding } from '../services/storage';
import { compressAndConvertToBase64 } from '../services/imageUtils';
import { BrandLogo } from './BrandLogo';

interface BrandingSettingsTabProps {
  currentUser: UserProfile;
  branding: AppBranding;
  onSuccess: (message: string) => void;
  onOpenAuth?: () => void;
}

export const BrandingSettingsTab: React.FC<BrandingSettingsTabProps> = ({
  currentUser,
  branding,
  onSuccess,
  onOpenAuth,
}) => {
  const isAdmin = currentUser.role === 'ADMIN';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [draft, setDraft] = useState<AppBranding>(branding);
  const [isProcessingLogo, setIsProcessingLogo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(branding);
  }, [branding]);

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto py-8 px-6 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
          <Lock className="w-7 h-7" />
        </div>
        <div className="space-y-1.5">
          <h3 className="text-base font-bold text-slate-900">
            เฉพาะผู้ดูแลคลัง (Admin) เท่านั้น
          </h3>
          <p className="text-sm text-slate-500">
            การแก้ไขชื่อและโลโก้แอปถูกจำกัดสิทธิ์ไว้สำหรับผู้ดูแลคลัง
            กรุณายืนยันตัวตนด้วยรหัส PIN ในหน้าบัญชีผู้ใช้งานก่อนดำเนินการ
          </p>
        </div>
        {onOpenAuth && (
          <button
            type="button"
            onClick={onOpenAuth}
            className="inline-flex items-center space-x-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-5 py-2.5 rounded-xl text-sm shadow-sm transition-all"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>เปิดหน้ายืนยันสิทธิ์ผู้ดูแลคลัง</span>
          </button>
        )}
      </div>
    );
  }

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('กรุณาเลือกไฟล์รูปภาพเท่านั้น (PNG, JPG, WEBP, SVG)');
      return;
    }

    try {
      setIsProcessingLogo(true);
      setError(null);
      const isTransparentType =
        file.type === 'image/png' ||
        file.type === 'image/webp' ||
        file.type === 'image/svg+xml' ||
        file.type === 'image/gif';
      const dataUrl = await compressAndConvertToBase64(
        file,
        256,
        256,
        0.9,
        isTransparentType ? 'image/png' : 'image/jpeg'
      );
      setDraft(prev => ({ ...prev, logoUrl: dataUrl }));
    } catch {
      setError('ไม่สามารถประมวลผลไฟล์โลโก้ได้ โปรดลองใช้ไฟล์รูปภาพอื่น');
    } finally {
      setIsProcessingLogo(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const check = validateBranding(draft);
    if (!check.valid) {
      setError(check.error || 'กรุณาตรวจสอบข้อมูลให้ถูกต้อง');
      return;
    }
    const res = saveBranding(draft);
    if (!res.success) {
      setError(res.message);
      return;
    }
    setDraft(res.branding);
    onSuccess(res.message);
  };

  const handleReset = () => {
    setError(null);
    const restored = resetBranding();
    setDraft(restored);
    onSuccess(`คืนค่าชื่อและโลโก้เริ่มต้น "${restored.appName}" เรียบร้อยแล้ว`);
  };

  const isDirty =
    draft.appName !== branding.appName ||
    draft.badgeText !== branding.badgeText ||
    draft.subtitle !== branding.subtitle ||
    draft.logoUrl !== branding.logoUrl;

  const isDefault =
    draft.appName === DEFAULT_APP_BRANDING.appName &&
    draft.badgeText === DEFAULT_APP_BRANDING.badgeText &&
    draft.subtitle === DEFAULT_APP_BRANDING.subtitle &&
    draft.logoUrl === DEFAULT_APP_BRANDING.logoUrl;

  const previewName = splitBrandName(draft.appName || DEFAULT_APP_BRANDING.appName);

  return (
    <form onSubmit={handleSave} className="space-y-5 max-w-2xl mx-auto">
      {error && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center space-x-2 text-rose-700 text-xs font-medium"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      {/* Live Preview */}
      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-700">
            ตัวอย่างการแสดงผลจริง (Live Preview)
          </span>
          <span className="inline-flex items-center space-x-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
            <ShieldCheck className="w-3 h-3" />
            <span>สิทธิ์ผู้ดูแลคลัง</span>
          </span>
        </div>

        {/* Navbar header preview */}
        <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 shadow-sm flex items-center space-x-3">
          <BrandLogo
            logoUrl={draft.logoUrl}
            appName={draft.appName || DEFAULT_APP_BRANDING.appName}
            size="md"
          />
          <div className="min-w-0">
            <div className="flex items-center space-x-2 flex-wrap">
              <span className="text-lg font-extrabold tracking-tight text-slate-900 truncate">
                {previewName.primary}
                {previewName.accent && (
                  <>
                    {' '}
                    <span className="text-amber-600">{previewName.accent}</span>
                  </>
                )}
              </span>
              {draft.badgeText.trim() && (
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-amber-100 text-amber-800 border border-amber-300 rounded-full">
                  {draft.badgeText.trim()}
                </span>
              )}
            </div>
            {draft.subtitle.trim() && (
              <p className="text-xs text-slate-500 truncate">{draft.subtitle.trim()}</p>
            )}
          </div>
        </div>

        {/* QR badge header preview */}
        <div className="bg-white border border-dashed border-slate-300 rounded-xl px-3.5 py-2 flex items-center justify-between">
          <div className="flex items-center space-x-1.5 min-w-0">
            <BrandLogo
              logoUrl={draft.logoUrl}
              appName={draft.appName || DEFAULT_APP_BRANDING.appName}
              size="sm"
            />
            <span className="font-bold text-xs tracking-wider uppercase text-slate-800 truncate">
              {draft.appName.trim() || DEFAULT_APP_BRANDING.appName}
            </span>
          </div>
          <span className="text-[10px] font-medium text-slate-400 shrink-0 ml-2">
            ตัวอย่างหัวป้าย QR Code
          </span>
        </div>
      </div>

      {/* Logo Upload & URL */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
        <label className="block text-xs font-bold text-slate-900">
          โลโก้แอปพลิเคชัน (App Logo)
        </label>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="relative shrink-0">
            <BrandLogo
              logoUrl={draft.logoUrl}
              appName={draft.appName || DEFAULT_APP_BRANDING.appName}
              size="lg"
            />
            {isProcessingLogo && (
              <div className="absolute inset-0 bg-white/85 rounded-2xl flex items-center justify-center text-[10px] text-amber-700 font-bold">
                กำลังย่อ...
              </div>
            )}
          </div>

          <div className="flex-1 space-y-2.5 w-full">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="py-1.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center space-x-1.5 shadow-sm transition-all active:scale-95"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>อัปโหลดโลโก้</span>
              </button>

              {draft.logoUrl && (
                <button
                  type="button"
                  onClick={() => setDraft(prev => ({ ...prev, logoUrl: '' }))}
                  className="py-1.5 px-2.5 rounded-xl bg-white hover:bg-rose-50 text-rose-600 text-xs font-semibold border border-slate-200 flex items-center space-x-1 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>ลบโลโก้ (ใช้ไอคอนเดิม)</span>
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
              onChange={handleLogoFileChange}
              aria-label="อัปโหลดไฟล์โลโก้แอป"
              className="hidden"
            />

            <div>
              <label htmlFor="branding-logo-url" className="sr-only">
                ลิงก์รูปภาพโลโก้แอป
              </label>
              <input
                id="branding-logo-url"
                type="text"
                placeholder="หรือวางลิงก์รูปภาพโลโก้ (เช่น https://example.com/logo.png)"
                value={draft.logoUrl}
                onChange={e => {
                  setDraft(prev => ({ ...prev, logoUrl: e.target.value }));
                  if (error) setError(null);
                }}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:bg-white"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                รองรับไฟล์ PNG พื้นหลังโปร่งใส, JPG, WEBP หรือ SVG (ย่อขนาดอัตโนมัติไม่เกิน 256×256 px)
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Text Branding Fields */}
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="branding-app-name" className="text-xs font-bold text-slate-800">
                ชื่อแอปพลิเคชัน *
              </label>
              <span className="text-[10px] text-slate-400 tabular-nums">
                {draft.appName.length}/{BRANDING_LIMITS.appNameMax}
              </span>
            </div>
            <input
              id="branding-app-name"
              type="text"
              maxLength={BRANDING_LIMITS.appNameMax}
              placeholder="เช่น ToolVault Pro หรือ คลังช่างโรงงาน 2"
              value={draft.appName}
              onChange={e => {
                setDraft(prev => ({ ...prev, appName: e.target.value }));
                if (error) setError(null);
              }}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:bg-white"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="branding-badge-text" className="text-xs font-bold text-slate-800">
                ป้ายกำกับสั้น
              </label>
              <span className="text-[10px] text-slate-400 tabular-nums">
                {draft.badgeText.length}/{BRANDING_LIMITS.badgeTextMax}
              </span>
            </div>
            <input
              id="branding-badge-text"
              type="text"
              maxLength={BRANDING_LIMITS.badgeTextMax}
              placeholder="เช่น คลังช่าง"
              value={draft.badgeText}
              onChange={e => setDraft(prev => ({ ...prev, badgeText: e.target.value }))}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:bg-white"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="branding-subtitle" className="text-xs font-bold text-slate-800">
              คำบรรยายใต้ชื่อแอป
            </label>
            <span className="text-[10px] text-slate-400 tabular-nums">
              {draft.subtitle.length}/{BRANDING_LIMITS.subtitleMax}
            </span>
          </div>
          <input
            id="branding-subtitle"
            type="text"
            maxLength={BRANDING_LIMITS.subtitleMax}
            placeholder="เช่น ระบบจัดการคลังและเบิก-ยืม-คืนเครื่องมือช่าง"
            value={draft.subtitle}
            onChange={e => setDraft(prev => ({ ...prev, subtitle: e.target.value }))}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:bg-white"
          />
        </div>
      </div>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
        <button
          type="button"
          onClick={handleReset}
          disabled={isDefault}
          className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 flex items-center space-x-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>คืนค่าเริ่มต้น</span>
        </button>

        <button
          type="submit"
          disabled={!isDirty && isAdmin}
          className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-5 py-2.5 rounded-xl text-sm shadow-md transition-all flex items-center space-x-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Save className="w-4 h-4" />
          <span>บันทึกชื่อและโลโก้</span>
        </button>
      </div>
    </form>
  );
};

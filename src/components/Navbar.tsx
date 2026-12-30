import React from 'react';
import {
  Wrench,
  QrCode,
  Bell,
  FileSpreadsheet,
  Settings,
  BarChart3,
  Boxes,
  ShieldCheck,
  User,
  LogOut,
  Car,
} from 'lucide-react';
import { UserProfile, AppBranding } from '../types/inventory';
import { BrandLogo } from './BrandLogo';
import { splitBrandName } from '../utils/branding';

export type AppNavTab = 'inventory' | 'vehicles' | 'history' | 'analytics';

interface NavbarProps {
  user: UserProfile;
  branding: AppBranding;
  unreadAlertCount: number;
  vehicleAlertCount?: number;
  onOpenScan: () => void;
  onOpenAlerts: () => void;
  onOpenSheetsSync: () => void;
  onOpenBackoffice: () => void;
  onOpenAuth: () => void;
  currentTab: AppNavTab;
  setCurrentTab: (tab: AppNavTab) => void;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  user,
  branding,
  unreadAlertCount,
  vehicleAlertCount = 0,
  onOpenScan,
  onOpenAlerts,
  onOpenSheetsSync,
  onOpenBackoffice,
  onOpenAuth,
  currentTab,
  setCurrentTab,
  onLogout,
}) => {
  const brandName = splitBrandName(branding.appName);

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-3 sm:px-5 lg:px-6">
        <div className="flex items-center justify-between gap-2 sm:gap-3 h-16">
          {/* Brand Logo & Name */}
          <div className="flex items-center space-x-2.5 min-w-0 shrink-0">
            <BrandLogo logoUrl={branding.logoUrl} appName={branding.appName} size="md" />
            <div className="min-w-0">
              <div className="flex items-center space-x-2">
                <span className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap">
                  {brandName.primary}
                  {brandName.accent && (
                    <>
                      {' '}
                      <span className="text-amber-600">{brandName.accent}</span>
                    </>
                  )}
                </span>
                {branding.badgeText.trim() && (
                  <span className="hidden xl:inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-amber-100 text-amber-800 border border-amber-300 rounded-full shrink-0 whitespace-nowrap">
                    {branding.badgeText.trim()}
                  </span>
                )}
              </div>
              {branding.subtitle.trim() && (
                <p className="text-[11px] text-slate-500 hidden lg:block truncate max-w-[210px]">
                  {branding.subtitle.trim()}
                </p>
              )}
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="hidden md:flex items-center space-x-1 bg-slate-100 p-1 rounded-xl border border-slate-200 shrink-0">
            <button
              onClick={() => setCurrentTab('inventory')}
              className={`flex items-center space-x-1.5 px-2.5 lg:px-3 py-1.5 rounded-lg text-xs lg:text-sm font-medium transition-all whitespace-nowrap shrink-0 ${
                currentTab === 'inventory'
                  ? 'bg-white text-slate-900 font-bold shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              <Boxes className="w-4 h-4 text-amber-600 shrink-0" />
              <span>คลังอุปกรณ์</span>
            </button>
            <button
              onClick={() => setCurrentTab('vehicles')}
              className={`flex items-center space-x-1.5 px-2.5 lg:px-3 py-1.5 rounded-lg text-xs lg:text-sm font-medium transition-all whitespace-nowrap shrink-0 ${
                currentTab === 'vehicles'
                  ? 'bg-white text-slate-900 font-bold shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              <Car className="w-4 h-4 text-amber-600 shrink-0" />
              <span>ยานพาหนะ</span>
              {vehicleAlertCount > 0 && (
                <span className="ml-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                  {vehicleAlertCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setCurrentTab('history')}
              className={`flex items-center space-x-1.5 px-2.5 lg:px-3 py-1.5 rounded-lg text-xs lg:text-sm font-medium transition-all whitespace-nowrap shrink-0 ${
                currentTab === 'history'
                  ? 'bg-white text-slate-900 font-bold shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
              <span>ประวัติเบิก-คืน</span>
            </button>
            <button
              onClick={() => setCurrentTab('analytics')}
              className={`flex items-center space-x-1.5 px-2.5 lg:px-3 py-1.5 rounded-lg text-xs lg:text-sm font-medium transition-all whitespace-nowrap shrink-0 ${
                currentTab === 'analytics'
                  ? 'bg-white text-slate-900 font-bold shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              <BarChart3 className="w-4 h-4 text-amber-600 shrink-0" />
              <span>สถิติ</span>
            </button>
          </nav>

          {/* Action Buttons */}
          <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0">
            {/* Quick Scan QR Code Button */}
            <button
              onClick={onOpenScan}
              className="flex items-center space-x-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white px-3 py-2 rounded-xl text-xs lg:text-sm font-semibold shadow-md shadow-emerald-600/20 transition-all transform active:scale-95 whitespace-nowrap shrink-0"
              title="สแกน QR Code เพื่อเบิกหรือคืนอุปกรณ์"
            >
              <QrCode className="w-4 h-4 shrink-0" />
              <span className="hidden xl:inline">สแกน QR Code</span>
              <span className="hidden sm:inline xl:hidden">สแกน QR</span>
              <span className="sm:hidden">สแกน</span>
            </button>

            {/* CSV / Google Sheets Export Button */}
            <button
              onClick={onOpenSheetsSync}
              className="flex items-center space-x-1.5 bg-slate-100 hover:bg-slate-200 text-emerald-700 px-2.5 py-2 rounded-xl text-xs lg:text-sm font-medium border border-slate-200 transition-all whitespace-nowrap shrink-0"
              title="ส่งออก CSV / เชื่อมลิงก์ Google Sheets"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="hidden xl:inline text-slate-700 font-medium">Sheets</span>
            </button>

            {/* Backoffice Button (Admin) */}
            <button
              onClick={onOpenBackoffice}
              aria-label="ระบบหลังบ้าน: จัดการอุปกรณ์และตั้งค่าแอป"
              className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl border border-slate-200 transition-all shrink-0"
              title="ระบบหลังบ้าน: จัดการอุปกรณ์และตั้งค่าแอป"
            >
              <Settings className="w-4 h-4" />
            </button>

            {/* Real-time Notifications Bell with Badge */}
            <button
              onClick={onOpenAlerts}
              aria-label="การแจ้งเตือนสต็อกและการเบิกใช้งาน"
              className="relative p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl border border-slate-200 transition-all shrink-0"
              title="การแจ้งเตือนสต็อกและการเบิกใช้งาน"
            >
              <Bell className="w-4 h-4" />
              {unreadAlertCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white ring-2 ring-white">
                  {unreadAlertCount}
                </span>
              )}
            </button>

            {/* Admin Profile & Quick Lock */}
            <div className="flex items-center space-x-1.5 pl-1.5 border-l border-slate-200 shrink-0">
              <button
                onClick={onOpenAuth}
                className="flex items-center space-x-2 p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-all whitespace-nowrap shrink-0"
                title={`บัญชีแอดมิน: ${user.displayName}`}
              >
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.displayName}
                    className="w-7 h-7 rounded-lg object-cover ring-1 ring-amber-400 shrink-0"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center font-bold text-xs shrink-0">
                    {user.displayName.charAt(0)}
                  </div>
                )}
                <div className="text-left hidden 2xl:block pr-1">
                  <div className="text-xs font-bold text-slate-800 leading-tight max-w-[110px] truncate">
                    {user.displayName}
                  </div>
                  <div className="text-[10px] text-amber-700 font-semibold">
                    ผู้ดูแลคลัง
                  </div>
                </div>
              </button>

              <button
                onClick={onLogout}
                aria-label="ออกจากระบบ / ล็อกหน้าจอ"
                title="ออกจากระบบ / ล็อกหน้าจอ"
                className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl border border-rose-200 transition-all shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation bar */}
        <div className="flex md:hidden items-center justify-around py-2 border-t border-slate-200 text-xs">
          <button
            onClick={() => setCurrentTab('inventory')}
            className={`flex items-center space-x-1.5 py-1 px-3 rounded-lg ${
              currentTab === 'inventory' ? 'bg-amber-100 text-amber-900 font-bold' : 'text-slate-600'
            }`}
          >
            <Boxes className="w-3.5 h-3.5" />
            <span>คลังอุปกรณ์</span>
          </button>
          <button
            onClick={() => setCurrentTab('vehicles')}
            className={`relative flex items-center space-x-1 py-1 px-2.5 rounded-lg ${
              currentTab === 'vehicles' ? 'bg-amber-100 text-amber-900 font-bold' : 'text-slate-600'
            }`}
          >
            <Car className="w-3.5 h-3.5" />
            <span>ยานพาหนะ</span>
            {vehicleAlertCount > 0 && (
              <span className="ml-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
                {vehicleAlertCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setCurrentTab('history')}
            className={`flex items-center space-x-1 py-1 px-2.5 rounded-lg ${
              currentTab === 'history' ? 'bg-amber-100 text-amber-900 font-bold' : 'text-slate-600'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>ประวัติ</span>
          </button>
          <button
            onClick={() => setCurrentTab('analytics')}
            className={`flex items-center space-x-1 py-1 px-2.5 rounded-lg ${
              currentTab === 'analytics' ? 'bg-amber-100 text-amber-900 font-bold' : 'text-slate-600'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>สถิติ</span>
          </button>
        </div>
      </div>
    </header>
  );
};

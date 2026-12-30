import React from 'react';
import {
  Boxes,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowUpRight,
  PlusCircle,
  QrCode,
  Zap,
} from 'lucide-react';
import { ToolItem, BorrowTransaction } from '../types/inventory';
import { getTransactionDueStatus } from '../utils/notifications';

interface DashboardStatsProps {
  tools: ToolItem[];
  transactions: BorrowTransaction[];
  categoriesCount?: number;
  overdueCount?: number;
  dueSoonCount?: number;
  vehicleAlertCount?: number;
  onOpenScan: () => void;
  onOpenAddTool: () => void;
  onFilterStatus: (status: string) => void;
}

export const DashboardStats: React.FC<DashboardStatsProps> = ({
  tools,
  transactions,
  categoriesCount,
  overdueCount: overdueCountProp,
  dueSoonCount: dueSoonCountProp,
  vehicleAlertCount = 0,
  onOpenScan,
  onOpenAddTool,
  onFilterStatus,
}) => {
  const totalSkus = tools.length;
  const totalUnits = tools.reduce((acc, t) => acc + t.totalQty, 0);
  const availableUnits = tools.reduce((acc, t) => acc + t.availableQty, 0);
  const borrowedUnits = tools.reduce((acc, t) => acc + t.borrowedQty, 0);
  const maintenanceUnits = tools.reduce((acc, t) => acc + t.maintenanceQty, 0);

  const lowStockTools = tools.filter(t => t.availableQty <= t.minThreshold);
  const activeBorrows = transactions.filter(
    t =>
      (t.status === 'ACTIVE' || t.status === 'OVERDUE') &&
      t.type !== 'DISPENSE' &&
      t.returnMode !== 'CONSUMABLE'
  );
  const computedOverdue = transactions.filter(t => getTransactionDueStatus(t).kind === 'OVERDUE').length;
  const computedDueSoon = transactions.filter(t => getTransactionDueStatus(t).kind === 'DUE_SOON').length;
  const overdueCount = overdueCountProp ?? computedOverdue;
  const dueSoonCount = dueSoonCountProp ?? computedDueSoon;
  const resolvedCategoriesCount = categoriesCount ?? new Set(tools.map(t => t.categoryId || t.category)).size;

  const availabilityRate = totalUnits > 0 ? Math.round((availableUnits / totalUnits) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Top Banner / Welcome & Quick Action Bar (Light Theme) */}
      <div className="bg-gradient-to-r from-amber-500 via-amber-600 to-orange-500 rounded-3xl p-5 sm:p-6 text-slate-950 shadow-md relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center space-x-2">
              <span className="flex h-2.5 w-2.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-white"></span>
              </span>
              <span className="text-xs font-black uppercase tracking-wider text-amber-950 bg-white/40 px-2 py-0.5 rounded-full">
                ระบบสต็อกเรียลไทม์ • ยืมด่วน 1 คลิก
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-950 mt-1.5">
              คลังเครื่องมือ มูลนิธิกระจกเงา
            </h1>
            <p className="text-sm text-amber-950/80 mt-0.5 font-medium">
              ใส่แค่ชื่อผู้ยืมแล้วรับของได้ทันที พร้อมสแกน QR Code ตรวจสอบสต็อก
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              onClick={onOpenScan}
              className="flex items-center space-x-2 bg-slate-950 hover:bg-slate-900 text-white font-bold px-4 py-2.5 rounded-2xl shadow-md transition-all transform active:scale-95 text-sm"
            >
              <QrCode className="w-4 h-4 text-amber-400" />
              <span>สแกน QR Code</span>
            </button>
            <button
              onClick={onOpenAddTool}
              className="flex items-center space-x-2 bg-white/90 hover:bg-white text-slate-900 font-bold px-4 py-2.5 rounded-2xl transition-all text-sm shadow-sm"
            >
              <PlusCircle className="w-4 h-4 text-amber-600" />
              <span>เพิ่มอุปกรณ์ใหม่</span>
            </button>
          </div>
        </div>
      </div>

      {/* Metrics Cards Grid (Light Theme) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Card 1: Total Inventory */}
        <div
          onClick={() => onFilterStatus('ALL')}
          className="bg-white hover:bg-slate-50/80 cursor-pointer rounded-3xl p-5 border border-slate-200 shadow-sm hover:shadow-md transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">อุปกรณ์ทั้งหมด</span>
            <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Boxes className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold text-slate-900">{totalSkus}</span>
            <span className="text-xs text-slate-500 font-medium">รายการ ({totalUnits} ชิ้นรวม)</span>
          </div>
          <div className="mt-2.5 flex items-center text-xs text-blue-600 font-semibold">
            <span>
              ครอบคลุม {resolvedCategoriesCount} หมวดหมู่ในคลัง
            </span>
            <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
          </div>
        </div>

        {/* Card 2: Ready to Use (Available) */}
        <div
          onClick={() => onFilterStatus('AVAILABLE')}
          className="bg-white hover:bg-emerald-50/30 cursor-pointer rounded-3xl p-5 border border-emerald-200 shadow-sm hover:shadow-md transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-700">พร้อมใช้งานทันที</span>
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold text-emerald-600">{availableUnits}</span>
            <span className="text-xs text-slate-500 font-medium">ชิ้น ({availabilityRate}% ของคลัง)</span>
          </div>
          <div className="mt-3 w-full bg-slate-100 rounded-full h-2 overflow-hidden">
            <div
              className="bg-emerald-500 h-2 rounded-full transition-all duration-500"
              style={{ width: `${availabilityRate}%` }}
            />
          </div>
        </div>

        {/* Card 3: Currently Borrowed */}
        <div
          onClick={() => onFilterStatus('BORROWED')}
          className="bg-white hover:bg-amber-50/30 cursor-pointer rounded-3xl p-5 border border-amber-200 shadow-sm hover:shadow-md transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-700">กำลังถูกเบิกใช้งาน</span>
            <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold text-amber-600">{borrowedUnits}</span>
            <span className="text-xs text-slate-500 font-medium">ชิ้น ({activeBorrows.length} ผู้เบิก)</span>
          </div>
          <div className="mt-2.5 flex items-center text-xs text-amber-700 font-medium">
            <span>ส่งซ่อมบำรุง {maintenanceUnits} เครื่อง</span>
          </div>
        </div>

        {/* Card 4: Low stock & Overdue Alerts */}
        <div
          onClick={() => onFilterStatus('LOW_STOCK')}
          className="bg-white hover:bg-rose-50/30 cursor-pointer rounded-3xl p-5 border border-rose-200 shadow-sm hover:shadow-md transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-700">แจ้งเตือน / เกินกำหนด</span>
            <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold text-rose-600">
              {lowStockTools.length + overdueCount + dueSoonCount + vehicleAlertCount}
            </span>
            <span className="text-xs text-slate-500 font-medium">รายการที่ต้องดูแล</span>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-slate-500 font-medium flex-wrap">
            <span className="text-rose-600">สต็อกต่ำ {lowStockTools.length}</span>
            <span className="text-amber-600">คืน/ใกล้คืน {overdueCount + dueSoonCount}</span>
            {vehicleAlertCount > 0 && (
              <span className="text-rose-700 font-bold">รถ {vehicleAlertCount}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

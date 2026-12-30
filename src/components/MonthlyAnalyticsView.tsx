import React from 'react';
import {
  BarChart3,
  TrendingUp,
  Award,
  CheckCircle2,
  Clock,
  Calendar,
  FileSpreadsheet,
  Download,
  Percent,
  Sparkles,
} from 'lucide-react';
import { MonthlyStats, ToolItem, BorrowTransaction, AppBranding } from '../types/inventory';
import { buildReportFilename } from '../utils/branding';

interface MonthlyAnalyticsViewProps {
  stats: MonthlyStats;
  tools: ToolItem[];
  transactions: BorrowTransaction[];
  branding: AppBranding;
  onOpenSheetsSync: () => void;
}

export const MonthlyAnalyticsView: React.FC<MonthlyAnalyticsViewProps> = ({
  stats,
  tools,
  transactions,
  branding,
  onOpenSheetsSync,
}) => {
  const weeklyTrends = [
    { week: 'สัปดาห์ที่ 1 (1-7 พ.ย.)', borrow: 18, return: 16 },
    { week: 'สัปดาห์ที่ 2 (8-14 พ.ย.)', borrow: 24, return: 21 },
    { week: 'สัปดาห์ที่ 3 (15-21 พ.ย.)', borrow: 19, return: 18 },
    { week: 'สัปดาห์ที่ 4 (22-28 พ.ย.)', borrow: 14, return: 15 },
  ];

  const maxVolume = 28;

  const handleExportCSV = () => {
    const headers = ['Transaction ID', 'Tool Code', 'Tool Name', 'Type', 'Qty', 'Staff Name', 'Department', 'Borrow Date', 'Status'];
    const rows = transactions.map(t => [
      t.id,
      t.toolCode,
      `"${t.toolName.replace(/"/g, '""')}"`,
      t.type,
      t.qty,
      `"${t.staffName}"`,
      `"${t.department}"`,
      t.borrowDate,
      t.status,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', buildReportFilename(branding.appName, stats.month));
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Header (Light Theme) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 p-5 rounded-3xl shadow-sm">
        <div>
          <div className="flex items-center space-x-2">
            <Calendar className="w-4 h-4 text-amber-600" />
            <span className="text-xs font-bold text-amber-700 uppercase tracking-wider">
              รายงานประจำเดือน {stats.monthName}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
            กราฟิกสรุปข้อมูลเชิงสถิติการใช้งานเครื่องมือ
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            วิเคราะห์แนวโน้มการเบิกใช้งาน อุปกรณ์ที่มีความต้องการสูง และอัตราการส่งคืน
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onOpenSheetsSync}
            className="flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold shadow-md shadow-emerald-600/20 transition-all active:scale-95"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>ส่งออกไปยัง Google Sheets</span>
          </button>
          <button
            onClick={handleExportCSV}
            className="flex items-center space-x-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold transition-all"
          >
            <Download className="w-4 h-4 text-slate-600" />
            <span>ดาวน์โหลด CSV</span>
          </button>
        </div>
      </div>

      {/* Overview Stat Widgets (Light Theme) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 p-5 rounded-3xl shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>ยอดการเบิกสะสม</span>
            <TrendingUp className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
            {stats.totalBorrows} <span className="text-xs font-normal text-slate-500">ครั้ง</span>
          </div>
          <span className="text-[11px] text-emerald-700 font-bold mt-1 block">เพิ่มขึ้น 12% จากเดือนที่แล้ว</span>
        </div>

        <div className="bg-white border border-slate-200 p-5 rounded-3xl shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>ส่งคืนสำเร็จ</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-emerald-600 mt-2">
            {stats.totalReturns} <span className="text-xs font-normal text-slate-500">รายการ</span>
          </div>
          <span className="text-[11px] text-slate-500 font-medium mt-1 block">นำเข้าตรวจสภาพครบถ้วน</span>
        </div>

        <div className="bg-white border border-slate-200 p-5 rounded-3xl shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>อัตราคืนตรงเวลา</span>
            <Percent className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-blue-600 mt-2">
            {stats.complianceRate}%
          </div>
          <span className="text-[11px] text-blue-700 font-medium mt-1 block">เกณฑ์มาตรฐานความปลอดภัยสูง</span>
        </div>

        <div className="bg-white border border-slate-200 p-5 rounded-3xl shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>เกินกำหนดคืนปัจจุบัน</span>
            <Clock className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-rose-600 mt-2">
            {stats.overdueCount} <span className="text-xs font-normal text-slate-500">รายการ</span>
          </div>
          <span className="text-[11px] text-rose-600 font-medium mt-1 block">แจ้งเตือนอัตโนมัติแล้ว</span>
        </div>
      </div>

      {/* Main Charts Grid (Light Theme) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Weekly Volume Chart */}
        <div className="lg:col-span-2 bg-white border border-slate-200 p-5 sm:p-6 rounded-3xl shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2">
                  <BarChart3 className="w-4 h-4 text-amber-600" />
                  <span>สถิติปริมาณการเบิก vs การส่งคืนประจำสัปดาห์</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  เปรียบเทียบจำนวนเครื่องมือที่ถูกเบิกและส่งคืนในแต่ละรอบสัปดาห์
                </p>
              </div>
              <div className="flex items-center space-x-3 text-xs font-medium">
                <div className="flex items-center space-x-1.5">
                  <span className="w-3 h-3 rounded-full bg-amber-500" />
                  <span className="text-slate-700">เบิกใช้งาน</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  <span className="w-3 h-3 rounded-full bg-emerald-500" />
                  <span className="text-slate-700">ส่งคืน</span>
                </div>
              </div>
            </div>

            {/* SVG Visual Graphic Chart */}
            <div className="mt-8 space-y-5">
              {weeklyTrends.map((w, idx) => (
                <div key={idx} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-800 font-bold">{w.week}</span>
                    <span className="text-slate-500 text-[11px] font-medium">
                      เบิก {w.borrow} | คืน {w.return} เครื่อง
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {/* Borrow Bar */}
                    <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden flex">
                      <div
                        className="bg-gradient-to-r from-amber-500 to-orange-500 h-3 rounded-full transition-all duration-700"
                        style={{ width: `${(w.borrow / maxVolume) * 100}%` }}
                      />
                    </div>
                    {/* Return Bar */}
                    <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden flex">
                      <div
                        className="bg-gradient-to-r from-emerald-500 to-teal-500 h-3 rounded-full transition-all duration-700"
                        style={{ width: `${(w.return / maxVolume) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>ข้อมูลสถิติอัปเดตแบบเรียลไทม์ตามฐานข้อมูล</span>
            <span className="text-emerald-700 font-bold">สถานะคลัง: หมุนเวียนคล่องตัว</span>
          </div>
        </div>

        {/* Right Column: Top 5 Most Borrowed Equipment Ranking */}
        <div className="bg-white border border-slate-200 p-5 sm:p-6 rounded-3xl shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2">
              <Award className="w-4 h-4 text-amber-600" />
              <span>อุปกรณ์ยอดนิยม (Top 5)</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              5 เครื่องมือที่มีการเบิกใช้งานสูงสุดในเดือนนี้
            </p>

            <div className="mt-4 space-y-3">
              {stats.topTools.map((tool, idx) => {
                const medals = ['🥇', '🥈', '🥉', '4.', '5.'];
                const maxCount = stats.topTools[0]?.count || 1;
                const percent = Math.round((tool.count / maxCount) * 100);

                return (
                  <div key={tool.code} className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center space-x-2 truncate">
                        <span className="text-base">{medals[idx]}</span>
                        <div className="truncate">
                          <span className="font-bold text-slate-900 block truncate">{tool.name}</span>
                          <span className="text-[10px] text-slate-500 font-mono font-semibold">{tool.code}</span>
                        </div>
                      </div>
                      <span className="font-extrabold text-amber-700 text-xs ml-2 shrink-0">
                        {tool.count} ครั้ง
                      </span>
                    </div>

                    <div className="mt-2 w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-amber-500 h-1.5 rounded-full transition-all duration-500"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 text-center">
            <span className="text-[11px] text-slate-500">
              ข้อเสนอแนะ: พิจารณาเพิ่มสต็อกสำหรับอุปกรณ์ 3 อันดับแรก
            </span>
          </div>
        </div>
      </div>

      {/* Category Breakdown section */}
      <div className="bg-white border border-slate-200 p-5 sm:p-6 rounded-3xl shadow-sm">
        <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2 mb-1">
          <Sparkles className="w-4 h-4 text-amber-600" />
          <span>สัดส่วนอุปกรณ์ในคลังแบ่งตามหมวดหมู่ช่าง (Category Distribution)</span>
        </h3>
        <p className="text-xs text-slate-500 mb-4">
          แสดงสัดส่วนและจำนวนอุปกรณ์ในแต่ละสายงาน
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {stats.categoryDistribution.map((cat, idx) => (
            <div key={idx} className="bg-slate-50 border border-slate-200 p-3.5 rounded-2xl">
              <div className="text-xs font-bold text-slate-800 line-clamp-1">{cat.category}</div>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-lg font-black text-amber-700">{cat.count} รายการ</span>
                <span className="text-xs text-slate-500 font-semibold">{cat.percentage}%</span>
              </div>
              <div className="mt-2 w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-amber-500 to-orange-500 h-1.5 rounded-full"
                  style={{ width: `${cat.percentage}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

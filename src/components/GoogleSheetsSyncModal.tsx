import React, { useState, useEffect } from 'react';
import {
  X,
  FileSpreadsheet,
  ExternalLink,
  Download,
  CheckCircle2,
  AlertTriangle,
  Link2,
} from 'lucide-react';
import { ToolItem, BorrowTransaction, UserProfile } from '../types/inventory';
import {
  exportToolsToCsv,
  exportTransactionsToCsv,
  getLinkedSpreadsheetId,
  setLinkedSpreadsheetId,
} from '../services/sheets';

interface GoogleSheetsSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  tools: ToolItem[];
  transactions: BorrowTransaction[];
  currentUser: UserProfile;
  onOpenAuth: () => void;
  onSuccess: (message: string) => void;
}

export const GoogleSheetsSyncModal: React.FC<GoogleSheetsSyncModalProps> = ({
  isOpen,
  onClose,
  tools,
  transactions,
  onSuccess,
}) => {
  const [spreadsheetId, setSpreadsheetId] = useState<string | null>(null);
  const [customSheetId, setCustomSheetId] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSpreadsheetId(getLinkedSpreadsheetId());
    setStatusMessage(null);
    setError(null);
  }, [isOpen]);

  // Early return AFTER all hooks (React Rules of Hooks)
  if (!isOpen) return null;

  const handleExportTools = () => {
    setError(null);
    try {
      const filename = exportToolsToCsv(tools);
      const msg = `ส่งออกไฟล์สต็อกอุปกรณ์ "${filename}" เรียบร้อยแล้ว`;
      setStatusMessage(msg);
      onSuccess(msg);
    } catch {
      setError('ไม่สามารถส่งออกไฟล์ CSV รายการอุปกรณ์ได้');
    }
  };

  const handleExportTransactions = () => {
    setError(null);
    try {
      const filename = exportTransactionsToCsv(transactions);
      const msg = `ส่งออกไฟล์ประวัติยืม-คืน "${filename}" เรียบร้อยแล้ว`;
      setStatusMessage(msg);
      onSuccess(msg);
    } catch {
      setError('ไม่สามารถส่งออกไฟล์ CSV ประวัติยืม-คืนได้');
    }
  };

  const handleLinkExisting = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customSheetId.trim()) return;

    let cleanId = customSheetId.trim();
    const match = cleanId.match(/\/d\/([a-zA-Z0-9-_]+)/);
    if (match) {
      cleanId = match[1];
    }

    setLinkedSpreadsheetId(cleanId);
    setSpreadsheetId(cleanId);
    setCustomSheetId('');
    setStatusMessage('บันทึกลิงก์ Google Sheet ภายในองค์กรเรียบร้อยแล้ว');
    onSuccess('บันทึกลิงก์ Google Sheet เรียบร้อยแล้ว');
  };

  const handleUnlink = () => {
    if (window.confirm('คุณต้องการลบลิงก์ Google Sheet ที่บันทึกไว้นี้ใช่หรือไม่?')) {
      setLinkedSpreadsheetId(null);
      setSpreadsheetId(null);
      setStatusMessage('ลบลิงก์ที่บันทึกไว้แล้ว');
    }
  };

  const sheetUrl = spreadsheetId
    ? `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`
    : null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label="ส่งออกข้อมูล CSV และลิงก์ชีตภายใน"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="bg-white border border-slate-200 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/80">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">ส่งออกข้อมูล (CSV / Google Sheets)</h2>
              <p className="text-xs text-slate-500">
                ไม่ต้องล็อกอิน Google • ดาวน์โหลดไปเปิดใน Excel หรือนำเข้า Sheets ได้ทันที
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="ปิดหน้าต่างส่งออกข้อมูล"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start space-x-2 text-rose-700 text-xs">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          {statusMessage && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center space-x-2 text-emerald-800 text-xs font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{statusMessage}</span>
            </div>
          )}

          {/* Direct CSV Exports */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <h3 className="text-xs font-bold text-slate-800">
              ดาวน์โหลดไฟล์ CSV (รองรับภาษาไทย UTF-8):
            </h3>

            <button
              type="button"
              onClick={handleExportTools}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center space-x-2 shadow-sm transition-all"
            >
              <Download className="w-4 h-4" />
              <span>ส่งออกสต็อกอุปกรณ์ทั้งหมด ({tools.length} รายการ)</span>
            </button>

            <button
              type="button"
              onClick={handleExportTransactions}
              className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 font-bold text-xs sm:text-sm flex items-center justify-center space-x-2 transition-all"
            >
              <Download className="w-4 h-4 text-emerald-600" />
              <span>ส่งออกประวัติเบิก-ยืม-คืน ({transactions.length} รายการ)</span>
            </button>
          </div>

          {/* Optional Sheet Bookmark */}
          <div className="pt-2 border-t border-slate-100 space-y-2.5">
            <label className="block text-xs font-semibold text-slate-700 flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-slate-500" />
              <span>ทางลัดเปิดไฟล์ Google Sheet ประจำคลัง (ไม่บังคับ):</span>
            </label>

            {spreadsheetId ? (
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-emerald-700 truncate">
                  {spreadsheetId}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {sheetUrl && (
                    <a
                      href={sheetUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="p-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-800 transition-colors"
                      title="เปิดชีตในแท็บใหม่"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={handleUnlink}
                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-600 text-[11px] font-semibold border border-slate-200"
                  >
                    ลบ
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleLinkExisting} className="flex gap-2">
                <input
                  type="text"
                  placeholder="วาง URL หรือ Spreadsheet ID"
                  value={customSheetId}
                  onChange={e => setCustomSheetId(e.target.value)}
                  className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
                />
                <button
                  type="submit"
                  className="bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold px-3 py-2 rounded-xl transition-colors shadow-sm"
                >
                  บันทึก
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

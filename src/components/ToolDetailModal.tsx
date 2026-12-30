import React, { useEffect } from 'react';
import {
  X,
  QrCode,
  Zap,
  CheckCircle2,
  MapPin,
  Tag,
  Layers,
  Hash,
  ShieldCheck,
  FileText,
  Calendar,
  Wrench,
  Award,
} from 'lucide-react';
import { ToolItem } from '../types/inventory';
import { isSponsorBrand } from '../utils/catalogSearch';

interface ToolDetailModalProps {
  tool: ToolItem | null;
  isOpen: boolean;
  onClose: () => void;
  onBorrow: (tool: ToolItem) => void;
  onReturn: (tool: ToolItem) => void;
  onOpenQR: (tool: ToolItem) => void;
}

export const ToolDetailModal: React.FC<ToolDetailModalProps> = ({
  tool,
  isOpen,
  onClose,
  onBorrow,
  onReturn,
  onOpenQR,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !tool) return null;

  const isLowStock = tool.availableQty <= tool.minThreshold;
  const isOutOfStock = tool.availableQty === 0;
  const percentAvailable =
    tool.totalQty > 0 ? Math.round((tool.availableQty / tool.totalQty) * 100) : 0;
  const sponsor = isSponsorBrand(tool.brand);

  const formattedDate = (() => {
    try {
      return new Date(tool.lastUpdated).toLocaleDateString('th-TH', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return '-';
    }
  })();

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label={`รายละเอียดอุปกรณ์ ${tool.name}`}
    >
      <div
        onClick={e => e.stopPropagation()}
        className="bg-white border border-slate-200 rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 sm:px-6 py-4 border-b border-slate-100 bg-slate-50/80">
          <div className="min-w-0">
            <div className="flex items-center flex-wrap gap-2 mb-1">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-slate-900 text-amber-400 font-mono text-xs font-bold">
                <QrCode className="w-3 h-3" />
                {tool.code}
              </span>

              {sponsor && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold">
                  <Award className="w-3 h-3 text-amber-600" />
                  ผู้สนับสนุน: {tool.brand}
                </span>
              )}

              {isOutOfStock ? (
                <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold">
                  ถูกยืมหมด
                </span>
              ) : isLowStock ? (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold">
                  สต็อกต่ำ
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                  พร้อมใช้งาน
                </span>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-snug">
              {tool.name}
            </h2>
          </div>

          <button
            onClick={onClose}
            aria-label="ปิดหน้าต่างรายละเอียดอุปกรณ์"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {/* Top photo + core info */}
          <div className="flex flex-col sm:flex-row gap-4 sm:gap-5">
            <div className="w-full sm:w-44 h-44 rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0 shadow-sm">
              {tool.imageUrl ? (
                <img
                  src={tool.imageUrl}
                  alt={tool.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-slate-400">
                  <Wrench className="w-8 h-8 mb-1" />
                  <span className="text-xs">ไม่มีรูปภาพ</span>
                </div>
              )}
            </div>

            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-slate-500 flex items-center gap-1 font-medium">
                  <Tag className="w-3.5 h-3.5 text-amber-600" />
                  ยี่ห้อ / รุ่น
                </span>
                <p className="text-sm font-bold text-slate-900 mt-1 break-words">
                  {tool.brand || '-'} {tool.model || ''}
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-slate-500 flex items-center gap-1 font-medium">
                  <Layers className="w-3.5 h-3.5 text-amber-600" />
                  หมวดหมู่
                </span>
                <p className="text-xs font-bold text-slate-900 mt-1 leading-relaxed">
                  {tool.category}
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-slate-500 flex items-center gap-1 font-medium">
                  <MapPin className="w-3.5 h-3.5 text-amber-600" />
                  ตำแหน่งจัดเก็บ
                </span>
                <p className="text-sm font-bold text-slate-900 mt-1 break-words">
                  {tool.location}
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-slate-500 flex items-center gap-1 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  สภาพอุปกรณ์
                </span>
                <p className="text-sm font-bold text-slate-900 mt-1">
                  {tool.condition}
                </p>
              </div>
            </div>
          </div>

          {/* Stock Breakdown */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-bold text-slate-700">สถานะสต็อกคงเหลือ</span>
              <div>
                <span className="text-xl font-extrabold text-emerald-600">
                  {tool.availableQty}
                </span>
                <span className="text-xs text-slate-500 font-medium">
                  {' '}/ {tool.totalQty} {tool.unit} ({percentAvailable}%)
                </span>
              </div>
            </div>

            <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
              <div
                className={`h-2.5 rounded-full transition-all duration-500 ${
                  isOutOfStock
                    ? 'bg-rose-500'
                    : isLowStock
                    ? 'bg-amber-400'
                    : 'bg-emerald-500'
                }`}
                style={{ width: `${percentAvailable}%` }}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-center">
              <div className="bg-white rounded-xl py-2 px-2 border border-slate-100">
                <span className="block text-[10px] text-slate-500">พร้อมใช้งาน</span>
                <span className="text-sm font-extrabold text-emerald-600">
                  {tool.availableQty} {tool.unit}
                </span>
              </div>
              <div className="bg-white rounded-xl py-2 px-2 border border-slate-100">
                <span className="block text-[10px] text-slate-500">กำลังถูกยืม</span>
                <span className="text-sm font-extrabold text-amber-600">
                  {tool.borrowedQty} {tool.unit}
                </span>
              </div>
              <div className="bg-white rounded-xl py-2 px-2 border border-slate-100">
                <span className="block text-[10px] text-slate-500">ส่งซ่อมบำรุง</span>
                <span className="text-sm font-extrabold text-rose-600">
                  {tool.maintenanceQty} {tool.unit}
                </span>
              </div>
              <div className="bg-white rounded-xl py-2 px-2 border border-slate-100">
                <span className="block text-[10px] text-slate-500">เกณฑ์แจ้งเตือน</span>
                <span className="text-sm font-extrabold text-slate-800">
                  {tool.minThreshold} {tool.unit}
                </span>
              </div>
            </div>
          </div>

          {/* Detailed Specifications / Notes */}
          <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-2">
            <h3 className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-amber-600" />
              <span>รายละเอียดสเปก ขนาด และการใช้งาน</span>
            </h3>
            <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
              {tool.notes?.trim() || 'ยังไม่มีรายละเอียดเพิ่มเติมสำหรับรายการนี้'}
            </p>
          </div>

          {/* Metadata Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1">
            <span className="inline-flex items-center gap-1 font-mono">
              <Hash className="w-3.5 h-3.5 text-slate-400" />
              Serial: <strong className="text-slate-700">{tool.serialNumber || '-'}</strong>
            </span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              อัปเดตล่าสุด: <strong className="text-slate-700">{formattedDate}</strong>
            </span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 sm:px-6 py-4 border-t border-slate-100 bg-slate-50/80 flex flex-wrap items-center gap-2 justify-end">
          <button
            onClick={() => {
              onClose();
              onOpenQR(tool);
            }}
            className="py-2.5 px-3.5 rounded-2xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            <QrCode className="w-3.5 h-3.5 text-amber-600" />
            <span>ป้าย QR Code</span>
          </button>

          <button
            onClick={() => {
              onClose();
              onReturn(tool);
            }}
            disabled={tool.borrowedQty <= 0}
            className={`py-2.5 px-3.5 rounded-2xl text-xs font-bold flex items-center gap-1.5 transition-all ${
              tool.borrowedQty > 0
                ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                : 'bg-slate-100 text-slate-300 border border-slate-100 cursor-not-allowed'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>คืน ({tool.borrowedQty})</span>
          </button>

          <button
            onClick={() => {
              onClose();
              onBorrow(tool);
            }}
            disabled={tool.availableQty <= 0}
            className={`py-2.5 px-5 rounded-2xl text-xs font-bold flex items-center gap-1.5 transition-all ${
              tool.availableQty > 0
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 shadow-md shadow-orange-500/20'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            <Zap className="w-3.5 h-3.5 fill-current" />
            <span>ยืมด่วน</span>
          </button>

          <button
            onClick={onClose}
            className="py-2.5 px-4 rounded-2xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 transition-colors"
          >
            ปิด
          </button>
        </div>
      </div>
    </div>
  );
};

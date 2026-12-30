import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  X,
  Printer,
  Download,
  Copy,
  Check,
  QrCode,
  Wrench,
  MapPin,
  Tag,
} from 'lucide-react';
import { ToolItem, AppBranding } from '../types/inventory';
import { BrandLogo } from './BrandLogo';
import { buildToolQrValue } from '../utils/qrPayload';

interface QRCodeBadgeModalProps {
  tool: ToolItem | null;
  branding: AppBranding;
  isOpen: boolean;
  onClose: () => void;
}

export const QRCodeBadgeModal: React.FC<QRCodeBadgeModalProps> = ({
  tool,
  branding,
  isOpen,
  onClose,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  const qrPayloadValue = tool
    ? buildToolQrValue(
        tool.code,
        typeof window !== 'undefined' ? window.location.origin : undefined
      )
    : '';

  useEffect(() => {
    if (isOpen && tool && qrPayloadValue) {
      QRCode.toDataURL(qrPayloadValue, {
        width: 320,
        margin: 2,
        color: {
          dark: '#0f172a',
          light: '#ffffff',
        },
      })
        .then(url => setQrDataUrl(url))
        .catch(err => console.error('Failed to generate QR:', err));
    }
  }, [isOpen, tool, qrPayloadValue]);

  if (!isOpen || !tool) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `QR-${tool.code}-${tool.name}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(qrPayloadValue || tool.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 animate-in fade-in duration-150">
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/80 no-print">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <QrCode className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">ป้าย QR Code เครื่องมือ</h2>
              <p className="text-xs text-slate-500">สำหรับติดบนตัวเครื่องมือหรือชั้นวาง</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="ปิดหน้าต่างป้าย QR Code"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Badge Preview (Printable Area) */}
        <div className="p-6 flex flex-col items-center">
          <div
            id="printable-badge"
            className="w-full bg-white text-slate-900 p-5 rounded-2xl shadow-xl border-2 border-slate-300 flex flex-col items-center text-center relative"
          >
            {/* Tag Header */}
            <div className="w-full flex items-center justify-between border-b pb-2 mb-3 border-slate-200">
              <div className="flex items-center space-x-1.5 min-w-0">
                <BrandLogo logoUrl={branding.logoUrl} appName={branding.appName} size="sm" />
                <span className="font-bold text-xs tracking-wider uppercase text-slate-800 truncate">
                  {branding.appName}
                </span>
              </div>
              <span className="text-[10px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-300">
                PROPERTY OF FACTORY
              </span>
            </div>

            {/* QR Code and Tool Photo side by side / integrated */}
            <div className="flex items-center justify-center gap-3 w-full">
              {tool.imageUrl && (
                <div className="p-1 bg-white rounded-xl border border-slate-200 shadow-sm shrink-0">
                  <img
                    src={tool.imageUrl}
                    alt={tool.name}
                    className="w-24 h-24 sm:w-28 sm:h-28 object-cover rounded-lg"
                  />
                  <span className="text-[9px] text-slate-500 block text-center mt-0.5">ภาพอุปกรณ์</span>
                </div>
              )}

              <div className="p-1.5 bg-white rounded-xl border border-slate-200 shadow-sm shrink-0">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt={tool.code} className="w-28 h-28 sm:w-32 sm:h-32 object-contain" />
                ) : (
                  <div className="w-28 h-28 flex items-center justify-center bg-slate-100 text-slate-400 text-xs">
                    กำลังสร้าง QR...
                  </div>
                )}
                <span className="text-[9px] text-slate-500 block text-center mt-0.5">QR เบิก-คืน</span>
              </div>
            </div>

            {/* Code SKU */}
            <div className="mt-3 font-mono font-black text-xl tracking-wider text-slate-950 bg-slate-100 px-4 py-1 rounded-lg border border-slate-300 w-full">
              {tool.code}
            </div>

            {/* Tool Name and Details */}
            <div className="mt-2 text-center w-full">
              <h3 className="font-bold text-sm text-slate-900 line-clamp-1">{tool.name}</h3>
              <p className="text-xs text-slate-600 font-medium">
                {tool.brand} {tool.model}
              </p>
            </div>

            {/* Location & Instructions */}
            <div className="mt-3 w-full pt-2 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-600">
              <div className="flex items-center space-x-1">
                <MapPin className="w-3.5 h-3.5 text-amber-600" />
                <span className="font-medium">{tool.location}</span>
              </div>
              <span className="text-[10px] text-slate-400 font-mono">สแกนเพื่อเบิก-คืน</span>
            </div>
          </div>

          <p className="text-xs text-slate-500 mt-4 text-center no-print">
            สามารถพิมพ์ขนาดสติกเกอร์ 60x60mm หรือ 80x80mm เพื่อติดที่กล่องหรือด้ามจับเครื่องมือ
          </p>
        </div>

        {/* Actions */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 grid grid-cols-3 gap-2 no-print">
          <button
            type="button"
            onClick={handleCopyCode}
            className="flex items-center justify-center space-x-1.5 py-2 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200 shadow-sm transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
            <span>{copied ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="flex items-center justify-center space-x-1.5 py-2 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200 shadow-sm transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>โหลด PNG</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center justify-center space-x-1.5 py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shadow-md shadow-amber-500/20 transition-all active:scale-95"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>พิมพ์ป้าย QR</span>
          </button>
        </div>
      </div>
    </div>
  );
};

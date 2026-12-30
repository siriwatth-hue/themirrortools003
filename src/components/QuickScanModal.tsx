import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import {
  X,
  Camera,
  Upload,
  Search,
  CheckCircle2,
  AlertCircle,
  Wrench,
  RefreshCw,
  Zap,
} from 'lucide-react';
import { ToolItem } from '../types/inventory';
import { extractToolCodeFromQr } from '../utils/qrPayload';

interface QuickScanModalProps {
  isOpen: boolean;
  onClose: () => void;
  tools: ToolItem[];
  onSelectToolForBorrow: (tool: ToolItem) => void;
  onSelectToolForReturn: (tool: ToolItem) => void;
}

export const QuickScanModal: React.FC<QuickScanModalProps> = ({
  isOpen,
  onClose,
  tools,
  onSelectToolForBorrow,
  onSelectToolForReturn,
}) => {
  const [activeTab, setActiveTab] = useState<'camera' | 'upload' | 'manual'>('camera');
  const [scannedResult, setScannedResult] = useState<string | null>(null);
  const [matchedTool, setMatchedTool] = useState<ToolItem | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [manualCode, setManualCode] = useState<string>('');

  const qrReaderRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const playScanBeep = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.15);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.15);
    } catch {
      // AudioContext not supported
    }
  };

  const handleDecodedCode = (decodedText: string) => {
    const cleanText = decodedText.trim();
    const extracted = extractToolCodeFromQr(cleanText);
    setScannedResult(extracted || cleanText);
    playScanBeep();

    const lookup = extracted.toLowerCase();
    const found = tools.find(
      t =>
        t.code.toLowerCase() === lookup ||
        t.id.toLowerCase() === lookup ||
        (t.serialNumber && t.serialNumber.toLowerCase() === lookup)
    );

    if (found) {
      setMatchedTool(found);
      setErrorMessage(null);
    } else {
      setMatchedTool(null);
      setErrorMessage(`ไม่พบอุปกรณ์ที่ตรงกับรหัส "${extracted || cleanText}" ในระบบคลัง`);
    }

    stopCamera();
  };

  const startCamera = async () => {
    try {
      setErrorMessage(null);
      const elementId = 'qr-reader-container';
      const container = document.getElementById(elementId);
      if (!container) return;

      if (!qrReaderRef.current) {
        qrReaderRef.current = new Html5Qrcode(elementId, {
          formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE, Html5QrcodeSupportedFormats.CODE_128],
          verbose: false,
        });
      }

      await qrReaderRef.current.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
          aspectRatio: 1.0,
        },
        (decodedText) => {
          handleDecodedCode(decodedText);
        },
        () => {
          // Frame scan error
        }
      );
      setIsScanning(true);
    } catch (err: any) {
      console.warn('Camera start error:', err);
      setIsScanning(false);
      setErrorMessage(
        'ไม่สามารถเปิดกล้องได้ (โปรดตรวจสอบสิทธิ์การใช้งานกล้อง หรือใช้วิธีอัปโหลดรูปภาพ / ป้อนรหัสแทน)'
      );
    }
  };

  const stopCamera = async () => {
    if (qrReaderRef.current && qrReaderRef.current.isScanning) {
      try {
        await qrReaderRef.current.stop();
      } catch (e) {
        // ignore
      }
      setIsScanning(false);
    }
  };

  useEffect(() => {
    if (isOpen && activeTab === 'camera') {
      const timer = setTimeout(() => {
        startCamera();
      }, 300);
      return () => {
        clearTimeout(timer);
        stopCamera();
      };
    } else {
      stopCamera();
    }
  }, [isOpen, activeTab]);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setScannedResult(null);
      setMatchedTool(null);
      setErrorMessage(null);
      setManualCode('');
    }
  }, [isOpen]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setErrorMessage(null);
      const html5QrCode = new Html5Qrcode('qr-file-detector', false);
      const decodedText = await html5QrCode.scanFile(file, true);
      html5QrCode.clear();
      handleDecodedCode(decodedText);
    } catch (err: any) {
      setErrorMessage('ไม่สามารถอ่าน QR Code จากรูปภาพนี้ได้ กรุณาลองใช้ภาพที่ชัดเจนขึ้น');
    }
  };

  const handleManualSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    handleDecodedCode(manualCode);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/80">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">สแกน QR Code เครื่องมือ</h2>
              <p className="text-xs text-slate-500">สแกนป้ายเพื่อเบิก หรือส่งคืนอุปกรณ์ทันที</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab selection */}
        <div className="flex border-b border-slate-100 bg-slate-50 p-1.5 gap-1.5 text-xs">
          <button
            onClick={() => {
              setActiveTab('camera');
              setScannedResult(null);
              setMatchedTool(null);
            }}
            className={`flex-1 py-2 px-3 rounded-xl flex items-center justify-center space-x-1.5 font-bold transition-all ${
              activeTab === 'camera'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Camera className="w-3.5 h-3.5 text-amber-600" />
            <span>กล้องสแกน</span>
          </button>
          <button
            onClick={() => {
              setActiveTab('upload');
              stopCamera();
            }}
            className={`flex-1 py-2 px-3 rounded-xl flex items-center justify-center space-x-1.5 font-bold transition-all ${
              activeTab === 'upload'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Upload className="w-3.5 h-3.5 text-amber-600" />
            <span>อัปโหลดรูปภาพ</span>
          </button>
          <button
            onClick={() => {
              setActiveTab('manual');
              stopCamera();
            }}
            className={`flex-1 py-2 px-3 rounded-xl flex items-center justify-center space-x-1.5 font-bold transition-all ${
              activeTab === 'manual'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Search className="w-3.5 h-3.5 text-amber-600" />
            <span>ค้นด้วยรหัส SKU</span>
          </button>
        </div>

        {/* Hidden div for file scanner */}
        <div id="qr-file-detector" className="hidden" />

        {/* Body Content */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* CAMERA TAB */}
          {activeTab === 'camera' && (
            <div className="space-y-3">
              <div className="relative bg-slate-950 rounded-2xl overflow-hidden min-h-[260px] flex items-center justify-center border border-slate-200">
                <div id="qr-reader-container" className="w-full h-full min-h-[260px]" />
                
                {/* Aiming Reticle Overlay */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="w-48 h-48 border-2 border-amber-400 rounded-2xl relative shadow-[0_0_0_9999px_rgba(0,0,0,0.4)]">
                    <div className="absolute top-0 left-0 w-4 h-4 border-t-4 border-l-4 border-amber-400 -mt-1 -ml-1 rounded-tl" />
                    <div className="absolute top-0 right-0 w-4 h-4 border-t-4 border-r-4 border-amber-400 -mt-1 -mr-1 rounded-tr" />
                    <div className="absolute bottom-0 left-0 w-4 h-4 border-b-4 border-l-4 border-amber-400 -mb-1 -ml-1 rounded-bl" />
                    <div className="absolute bottom-0 right-0 w-4 h-4 border-b-4 border-r-4 border-amber-400 -mb-1 -mr-1 rounded-br" />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>เล็งกรอบกล้องไปที่ QR Code บนป้ายอุปกรณ์</span>
                <button
                  type="button"
                  onClick={startCamera}
                  className="flex items-center space-x-1 text-amber-600 hover:text-amber-700 font-semibold"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>รีเฟรชกล้อง</span>
                </button>
              </div>
            </div>
          )}

          {/* UPLOAD TAB */}
          {activeTab === 'upload' && (
            <div className="space-y-3">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 hover:border-amber-500 rounded-2xl p-8 text-center cursor-pointer transition-all bg-slate-50 hover:bg-amber-50/20"
              >
                <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 mx-auto flex items-center justify-center mb-3">
                  <Upload className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-slate-800">
                  คลิกเพื่อเลือกรูปภาพที่มี QR Code
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  รองรับไฟล์ PNG, JPG, JPEG จากมือถือหรือภาพถ่ายหน้างาน
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </div>
            </div>
          )}

          {/* MANUAL CODE TAB */}
          {activeTab === 'manual' && (
            <form onSubmit={handleManualSearch} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ป้อนรหัสอุปกรณ์ (เช่น TL-EL-101, TL-MS-201)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={manualCode}
                    onChange={e => setManualCode(e.target.value)}
                    placeholder="พิมพ์รหัส SKU เช่น TL-EL-101..."
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:bg-white"
                  />
                  <button
                    type="submit"
                    className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2 rounded-xl text-sm transition-all"
                  >
                    ค้นหา
                  </button>
                </div>
              </div>

              {/* Quick suggestions */}
              <div className="pt-2">
                <span className="text-[11px] text-slate-500 block mb-1.5 font-medium">รหัสแนะนำที่พบบ่อย:</span>
                <div className="flex flex-wrap gap-1.5">
                  {tools.slice(0, 5).map(t => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleDecodedCode(t.code)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-amber-100 text-xs font-mono font-semibold text-slate-700 border border-slate-200"
                    >
                      {t.code} ({t.name.slice(0, 15)}...)
                    </button>
                  ))}
                </div>
              </div>
            </form>
          )}

          {/* Error Notice */}
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start space-x-2 text-rose-700 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* MATCHED TOOL RESULT CARD (Light Theme) */}
          {matchedTool && (
            <div className="p-4 rounded-2xl bg-slate-50 border border-emerald-300 shadow-md space-y-3 animate-in fade-in-50">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start space-x-3">
                  {matchedTool.imageUrl && (
                    <img
                      src={matchedTool.imageUrl}
                      alt={matchedTool.name}
                      className="w-16 h-16 rounded-xl object-cover ring-1 ring-slate-200 shrink-0 bg-white shadow-sm"
                    />
                  )}
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-xs font-mono font-bold rounded">
                        {matchedTool.code}
                      </span>
                      <span className="text-xs text-slate-500 font-medium">
                        ตำแหน่ง: {matchedTool.location}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-1">
                      {matchedTool.name}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {matchedTool.brand} {matchedTool.model} • {matchedTool.category}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs text-slate-500 font-medium">พร้อมใช้งาน</div>
                  <div className="text-xl font-extrabold text-emerald-600">
                    {matchedTool.availableQty} / {matchedTool.totalQty} {matchedTool.unit}
                  </div>
                </div>
              </div>

              {/* Status details */}
              <div className="grid grid-cols-3 gap-2 py-2 border-y border-slate-200 text-center text-xs">
                <div>
                  <span className="text-slate-500 block">กำลังยืม</span>
                  <span className="font-bold text-amber-600">
                    {matchedTool.borrowedQty} {matchedTool.unit}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">ส่งซ่อม</span>
                  <span className="font-bold text-slate-700">
                    {matchedTool.maintenanceQty} {matchedTool.unit}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">สภาพ</span>
                  <span className="font-bold text-slate-800 truncate block">
                    {matchedTool.condition}
                  </span>
                </div>
              </div>

              {/* Action Buttons: Fast Borrow or Return */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  onClick={() => {
                    onClose();
                    onSelectToolForBorrow(matchedTool);
                  }}
                  disabled={matchedTool.availableQty <= 0}
                  className={`py-2.5 px-3 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center space-x-1.5 transition-all ${
                    matchedTool.availableQty > 0
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 shadow-md shadow-orange-500/20 active:scale-95'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <Zap className="w-4 h-4 fill-current" />
                  <span>ยืมด่วน 1 คลิก</span>
                </button>

                <button
                  onClick={() => {
                    onClose();
                    onSelectToolForReturn(matchedTool);
                  }}
                  className="py-2.5 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-800 font-bold text-xs sm:text-sm flex items-center justify-center space-x-1.5 transition-all active:scale-95 border border-slate-300 shadow-sm"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>ส่งคืนอุปกรณ์</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

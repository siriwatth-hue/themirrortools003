import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import {
  X,
  ShoppingBasket,
  Trash2,
  Plus,
  Minus,
  AlertTriangle,
  CheckCircle2,
  Printer,
  HeartHandshake,
  RotateCcw,
  Gift,
  User,
  Phone,
  FileText,
  Calendar,
} from 'lucide-react';
import {
  AppBranding,
  BorrowTransaction,
  PatientHandoverInfo,
  UserProfile,
} from '../types/inventory';
import {
  HandoverCartItem,
  groupTransactionsByReturnMode,
  summarizeHandoverCart,
  validateHandoverSubmission,
} from '../utils/patientLoan';
import { executeBatchHandover } from '../services/storage';
import { getTodayDateOnly } from '../utils/vehicleService';
import { BrandLogo } from './BrandLogo';

interface PatientHandoverCartModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: HandoverCartItem[];
  onUpdateQty: (toolId: string, qty: number) => void;
  onUpdateReturnDate: (toolId: string, expectedReturnDate: string) => void;
  onRemoveItem: (toolId: string) => void;
  onClearCart: () => void;
  currentUser: UserProfile;
  branding: AppBranding;
  onSuccess: (message: string) => void;
  /** Optional read-only summary view for reopening a past handover bill from History */
  viewBatchTransactions?: BorrowTransaction[] | null;
}

const EMPTY_PATIENT_INFO: PatientHandoverInfo = {
  patientName: '',
  symptoms: '',
  recipientName: '',
  contactPhone: '',
};

export const PatientHandoverCartModal: React.FC<PatientHandoverCartModalProps> = ({
  isOpen,
  onClose,
  items,
  onUpdateQty,
  onUpdateReturnDate,
  onRemoveItem,
  onClearCart,
  currentUser,
  branding,
  onSuccess,
  viewBatchTransactions,
}) => {
  const [borrowDate, setBorrowDate] = useState<string>(() => getTodayDateOnly());
  const [patientInfo, setPatientInfo] = useState<PatientHandoverInfo>(EMPTY_PATIENT_INFO);
  const [error, setError] = useState<string | null>(null);
  const [completedTxs, setCompletedTxs] = useState<BorrowTransaction[] | null>(null);
  const [completedBatchId, setCompletedBatchId] = useState<string>('');

  useEffect(() => {
    if (isOpen) {
      setError(null);
      if (viewBatchTransactions && viewBatchTransactions.length > 0) {
        setCompletedTxs(viewBatchTransactions);
        setCompletedBatchId(viewBatchTransactions[0].batchId || viewBatchTransactions[0].id);
      } else {
        setCompletedTxs(null);
        setCompletedBatchId('');
        setBorrowDate(getTodayDateOnly());
      }
    }
  }, [isOpen, viewBatchTransactions]);

  if (!isOpen) return null;

  const returnableCartItems = items.filter(i => i.patientItemType === 'RETURNABLE');
  const consumableCartItems = items.filter(i => i.patientItemType === 'CONSUMABLE');
  const cartSummary = summarizeHandoverCart(items);

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const check = validateHandoverSubmission({
      items,
      patientInfo,
      borrowDate,
    });
    if (!check.valid) {
      setError(check.error || 'กรุณาตรวจสอบข้อมูลให้ครบถ้วน');
      return;
    }

    const res = executeBatchHandover({
      items,
      patientInfo,
      borrowDate,
      adminName: currentUser.displayName,
    });

    if (!res.success || !res.transactions) {
      setError(res.message);
      return;
    }

    try {
      confetti({ particleCount: 55, spread: 65, origin: { y: 0.6 } });
    } catch {
      // ignore
    }

    setCompletedTxs(res.transactions);
    setCompletedBatchId(res.batchId || res.transactions[0]?.batchId || '');
    onClearCart();
    setPatientInfo(EMPTY_PATIENT_INFO);
    onSuccess(res.message);
  };

  const handlePrint = () => {
    window.print();
  };

  // SUMMARY / RECEIPT VIEW
  if (completedTxs && completedTxs.length > 0) {
    const grouped = groupTransactionsByReturnMode(completedTxs);
    const first = completedTxs[0];
    const info: PatientHandoverInfo = first.patientInfo || {
      patientName: first.department.replace(/^ผู้ป่วย:\s*/, ''),
      symptoms: '',
      recipientName: first.staffName,
      contactPhone: first.phone,
    };

    return (
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 animate-in fade-in duration-150">
        <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-emerald-50/70 no-print">
            <div className="flex items-center space-x-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  ใบสรุปการส่งมอบหมวด &quot;ป่วยให้ยืม&quot;
                </h2>
                <p className="text-xs text-slate-500 font-mono">{completedBatchId}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่างใบสรุปการส่งมอบ"
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Printable Receipt Content */}
          <div id="printable-handover-receipt" className="p-5 sm:p-6 overflow-y-auto space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div className="flex items-center space-x-2.5">
                <BrandLogo logoUrl={branding.logoUrl} appName={branding.appName} size="sm" />
                <div>
                  <div className="font-black text-sm text-slate-900">{branding.appName}</div>
                  <div className="text-xs text-slate-500">ใบส่งมอบอุปกรณ์และวัสดุช่วยเหลือผู้ป่วย</div>
                </div>
              </div>
              <div className="text-right">
                <div className="font-mono text-xs font-extrabold text-slate-900 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
                  {completedBatchId}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  วันที่ส่งมอบ:{' '}
                  {new Date(first.borrowDate).toLocaleDateString('th-TH', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </div>
              </div>
            </div>

            {/* Patient & Recipient Box */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
              <div>
                <div className="text-[11px] font-bold text-slate-500">ชื่อผู้ป่วย</div>
                <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                  {info.patientName || '-'}
                </div>
                {info.symptoms && (
                  <div className="text-xs text-slate-600 mt-1">
                    อาการ/รายละเอียด: <span className="font-medium">{info.symptoms}</span>
                  </div>
                )}
              </div>
              <div>
                <div className="text-[11px] font-bold text-slate-500">ญาติ / ผู้มารับของ</div>
                <div className="text-sm font-bold text-slate-900 mt-0.5">
                  {info.recipientName || '-'}
                </div>
                <div className="text-xs font-mono text-slate-700 mt-1">
                  โทร: {info.contactPhone || '-'}
                </div>
              </div>
            </div>

            {/* Section 1: Returnable items */}
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <RotateCcw className="w-4 h-4 text-sky-600" />
                <h3 className="text-xs font-extrabold text-sky-900">
                  รายการยืมชั่วคราว — ต้องคืน ({grouped.returnable.length} รายการ)
                </h3>
              </div>
              {grouped.returnable.length === 0 ? (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-400">
                  ไม่มีรายการที่ต้องคืนในใบส่งมอบนี้
                </div>
              ) : (
                <div className="border border-sky-200 rounded-2xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-sky-50 text-sky-900 text-[11px]">
                      <tr>
                        <th className="py-2 px-3">รายการ</th>
                        <th className="py-2 px-3 text-center">จำนวน</th>
                        <th className="py-2 px-3 text-right">กำหนดคืน</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sky-100">
                      {grouped.returnable.map(tx => (
                        <tr key={tx.id}>
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-slate-900">{tx.toolName}</div>
                            <div className="text-[10px] font-mono text-sky-700">{tx.toolCode}</div>
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold text-slate-900">
                            {tx.qty}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-600">
                            {tx.expectedReturnDate
                              ? new Date(tx.expectedReturnDate).toLocaleDateString('th-TH', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                })
                              : 'ไม่กำหนดวันคืน'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Section 2: Consumable / Non-returnable items */}
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <Gift className="w-4 h-4 text-violet-600" />
                <h3 className="text-xs font-extrabold text-violet-900">
                  รายการไม่ต้องคืน — ให้เลย / ตัดสต็อกถาวร ({grouped.consumable.length} รายการ)
                </h3>
              </div>
              {grouped.consumable.length === 0 ? (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-400">
                  ไม่มีรายการแจกจ่ายแบบไม่ต้องคืนในใบส่งมอบนี้
                </div>
              ) : (
                <div className="border border-violet-200 rounded-2xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-violet-50 text-violet-900 text-[11px]">
                      <tr>
                        <th className="py-2 px-3">รายการ</th>
                        <th className="py-2 px-3 text-center">จำนวน</th>
                        <th className="py-2 px-3 text-right">เงื่อนไข</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-violet-100">
                      {grouped.consumable.map(tx => (
                        <tr key={tx.id}>
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-slate-900">{tx.toolName}</div>
                            <div className="text-[10px] font-mono text-violet-700">{tx.toolCode}</div>
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold text-slate-900">
                            {tx.qty}
                          </td>
                          <td className="py-2.5 px-3 text-right text-violet-700 font-semibold">
                            ไม่ต้องคืน (ตัดสต็อกแล้ว)
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-2 no-print">
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>พิมพ์ใบสรุป</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
            >
              เสร็จสิ้น / ปิดหน้าต่าง
            </button>
          </div>
        </div>
      </div>
    );
  }

  // CART CHECKOUT MODE
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 animate-in fade-in duration-150">
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-sky-50/70">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center">
              <ShoppingBasket className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                ตะกร้าส่งมอบหมวด &quot;ป่วยให้ยืม&quot;
              </h2>
              <p className="text-xs text-slate-600">
                รวมทั้งหมด {cartSummary.totalLines} รายการ ({cartSummary.totalQty} ชิ้น) • ต้องคืน{' '}
                <strong className="text-sky-700">{cartSummary.returnableLines}</strong> • ไม่ต้องคืน{' '}
                <strong className="text-violet-700">{cartSummary.consumableLines}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างตะกร้าส่งมอบ"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleConfirm} className="overflow-y-auto p-5 space-y-5 flex-1">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center space-x-2 text-rose-700 text-xs font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          {items.length === 0 ? (
            <div className="py-12 text-center space-y-2 text-slate-400">
              <ShoppingBasket className="w-10 h-10 mx-auto text-slate-300" />
              <p className="text-sm font-bold text-slate-600">ยังไม่มีรายการในตะกร้าส่งมอบ</p>
              <p className="text-xs">
                เลือกสิ่งของในหมวด &quot;ป่วยให้ยืม&quot; แล้วกด &quot;+ ใส่ตะกร้า&quot; เพื่อส่งมอบพร้อมกันได้
              </p>
            </div>
          ) : (
            <>
              {/* Returnable Items Section */}
              {returnableCartItems.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center space-x-1.5 text-xs font-extrabold text-sky-900">
                    <RotateCcw className="w-4 h-4 text-sky-600" />
                    <span>
                      ยืมชั่วคราว — ต้องคืน ({returnableCartItems.length} รายการ)
                    </span>
                  </div>
                  <div className="space-y-2">
                    {returnableCartItems.map(item => (
                      <div
                        key={item.toolId}
                        className="p-3.5 rounded-2xl bg-sky-50/50 border border-sky-200 flex flex-col sm:flex-row sm:items-center gap-3"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 border border-sky-200">
                              {item.toolCode}
                            </span>
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white text-sky-700 border border-sky-200">
                              ต้องคืน
                            </span>
                          </div>
                          <div className="font-bold text-sm text-slate-900 mt-1 truncate">
                            {item.toolName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            คงเหลือพร้อมใช้: {item.maxQty} {item.unit}
                          </div>
                        </div>

                        {/* Optional Due Date */}
                        <div className="flex flex-col gap-1 sm:w-44">
                          <label className="text-[10px] font-bold text-slate-600">
                            กำหนดวันคืน (ไม่บังคับ)
                          </label>
                          <input
                            type="date"
                            aria-label={`กำหนดวันคืน ${item.toolName}`}
                            value={item.expectedReturnDate || ''}
                            min={borrowDate}
                            onChange={e => onUpdateReturnDate(item.toolId, e.target.value)}
                            className="bg-white border border-sky-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                          />
                        </div>

                        {/* Qty Stepper & Remove */}
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="flex items-center bg-white border border-sky-200 rounded-xl overflow-hidden">
                            <button
                              type="button"
                              aria-label={`ลดจำนวน ${item.toolName}`}
                              onClick={() => onUpdateQty(item.toolId, Math.max(1, item.qty - 1))}
                              className="p-1.5 text-slate-600 hover:bg-slate-100"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-2.5 text-xs font-extrabold text-slate-900 min-w-[2rem] text-center">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              aria-label={`เพิ่มจำนวน ${item.toolName}`}
                              onClick={() =>
                                onUpdateQty(item.toolId, Math.min(item.maxQty, item.qty + 1))
                              }
                              className="p-1.5 text-slate-600 hover:bg-slate-100"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <button
                            type="button"
                            aria-label={`นำ ${item.toolName} ออกจากตะกร้า`}
                            onClick={() => onRemoveItem(item.toolId)}
                            className="p-2 rounded-xl text-rose-500 hover:bg-rose-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Consumable / Non-returnable Items Section */}
              {consumableCartItems.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center space-x-1.5 text-xs font-extrabold text-violet-900">
                    <Gift className="w-4 h-4 text-violet-600" />
                    <span>
                      ไม่ต้องคืน — ให้เลย / ตัดสต็อกถาวร ({consumableCartItems.length} รายการ)
                    </span>
                  </div>
                  <div className="space-y-2">
                    {consumableCartItems.map(item => (
                      <div
                        key={item.toolId}
                        className="p-3.5 rounded-2xl bg-violet-50/50 border border-violet-200 flex flex-col sm:flex-row sm:items-center gap-3"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-violet-100 text-violet-800 border border-violet-200">
                              {item.toolCode}
                            </span>
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white text-violet-700 border border-violet-200">
                              ไม่ต้องคืน • ตัดสต็อกถาวร
                            </span>
                          </div>
                          <div className="font-bold text-sm text-slate-900 mt-1 truncate">
                            {item.toolName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            คงเหลือพร้อมแจก: {item.maxQty} {item.unit} • ไม่แจ้งเตือนทวงคืน
                          </div>
                        </div>

                        {/* Qty Stepper & Remove */}
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="flex items-center bg-white border border-violet-200 rounded-xl overflow-hidden">
                            <button
                              type="button"
                              aria-label={`ลดจำนวน ${item.toolName}`}
                              onClick={() => onUpdateQty(item.toolId, Math.max(1, item.qty - 1))}
                              className="p-1.5 text-slate-600 hover:bg-slate-100"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-2.5 text-xs font-extrabold text-slate-900 min-w-[2rem] text-center">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              aria-label={`เพิ่มจำนวน ${item.toolName}`}
                              onClick={() =>
                                onUpdateQty(item.toolId, Math.min(item.maxQty, item.qty + 1))
                              }
                              className="p-1.5 text-slate-600 hover:bg-slate-100"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <button
                            type="button"
                            aria-label={`นำ ${item.toolName} ออกจากตะกร้า`}
                            onClick={() => onRemoveItem(item.toolId)}
                            className="p-2 rounded-xl text-rose-500 hover:bg-rose-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Shared Patient & Recipient Form */}
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center space-x-2">
                    <HeartHandshake className="w-4 h-4 text-amber-600" />
                    <h3 className="text-xs font-extrabold text-slate-900">
                      ข้อมูลผู้ป่วยและผู้มารับ (ใช้ร่วมกันทั้งใบส่งมอบ)
                    </h3>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <label className="text-[11px] font-bold text-slate-600">วันที่ส่งมอบ</label>
                    <input
                      type="date"
                      value={borrowDate}
                      onChange={e => setBorrowDate(e.target.value)}
                      className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs text-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      <User className="w-3.5 h-3.5 inline mr-1 text-slate-400" />
                      ชื่อผู้ป่วย *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="เช่น นายสมศักดิ์ ใจดี"
                      value={patientInfo.patientName}
                      onChange={e =>
                        setPatientInfo(prev => ({ ...prev, patientName: e.target.value }))
                      }
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      <User className="w-3.5 h-3.5 inline mr-1 text-slate-400" />
                      ชื่อญาติ / ผู้มารับของ *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="เช่น นางสาวสมหญิง ใจดี (บุตรสาว)"
                      value={patientInfo.recipientName}
                      onChange={e =>
                        setPatientInfo(prev => ({ ...prev, recipientName: e.target.value }))
                      }
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      <FileText className="w-3.5 h-3.5 inline mr-1 text-slate-400" />
                      อาการ / รายละเอียด
                    </label>
                    <input
                      type="text"
                      placeholder="เช่น เป็นโรคมะเร็งนอนติดเตียง"
                      value={patientInfo.symptoms}
                      onChange={e =>
                        setPatientInfo(prev => ({ ...prev, symptoms: e.target.value }))
                      }
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      <Phone className="w-3.5 h-3.5 inline mr-1 text-slate-400" />
                      เบอร์ติดต่อ *
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="เช่น 081-234-5678"
                      value={patientInfo.contactPhone}
                      onChange={e =>
                        setPatientInfo(prev => ({ ...prev, contactPhone: e.target.value }))
                      }
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Footer Submit Bar */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
            <button
              type="button"
              onClick={onClearCart}
              disabled={items.length === 0}
              className="px-3.5 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              ล้างตะกร้า
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                เลือกของต่อ
              </button>
              <button
                type="submit"
                disabled={items.length === 0}
                className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-extrabold text-sm shadow-md disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>ยืนยันการส่งมอบ</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import {
  X,
  CheckCircle2,
  Wrench,
  AlertTriangle,
  Calendar,
  User,
  ShieldCheck,
} from 'lucide-react';
import { ToolItem, BorrowTransaction, UserProfile } from '../types/inventory';
import { executeReturn } from '../services/storage';

interface ReturnModalProps {
  tool: ToolItem | null;
  activeTransactions: BorrowTransaction[];
  currentUser: UserProfile;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export const ReturnModal: React.FC<ReturnModalProps> = ({
  tool,
  activeTransactions,
  currentUser,
  isOpen,
  onClose,
  onSuccess,
}) => {
  if (!isOpen) return null;

  const candidateTransactions = tool
    ? activeTransactions.filter(t => t.toolId === tool.id && (t.status === 'ACTIVE' || t.status === 'OVERDUE'))
    : activeTransactions.filter(t => t.status === 'ACTIVE' || t.status === 'OVERDUE');

  const [selectedTxId, setSelectedTxId] = useState<string>(
    candidateTransactions[0]?.id || ''
  );
  const [conditionOnReturn, setConditionOnReturn] = useState<string>('อุปกรณ์ครบ สภาพเรียบร้อย 100%');
  const [sendToMaintenance, setSendToMaintenance] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const selectedTx = candidateTransactions.find(t => t.id === selectedTxId) || candidateTransactions[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedTx) {
      setError('ไม่พบรายการเบิกที่ต้องการคืน');
      return;
    }

    const res = executeReturn({
      transactionId: selectedTx.id,
      conditionOnReturn: conditionOnReturn.trim(),
      adminName: currentUser.displayName,
      returnToMaintenance: sendToMaintenance,
    });

    if (res.success) {
      try {
        confetti({
          particleCount: 40,
          spread: 50,
          origin: { y: 0.6 },
        });
      } catch (e) {
        // ignore
      }
      onSuccess(res.message);
      onClose();
    } else {
      setError(res.message);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-emerald-50/50">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">บันทึกรับคืนอุปกรณ์เข้าคลัง</h2>
              <p className="text-xs text-slate-500">ตรวจสอบสภาพอุปกรณ์และเติมสต็อกคงเหลือ</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center space-x-2 text-rose-700 text-xs">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          {/* Tool Snapshot card if tool is known */}
          {tool && (
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center space-x-3.5">
              {tool.imageUrl ? (
                <img
                  src={tool.imageUrl}
                  alt={tool.name}
                  className="w-14 h-14 rounded-xl object-cover ring-1 ring-slate-200 bg-white shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0 text-slate-400">
                  <Wrench className="w-5 h-5" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center space-x-2">
                  <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-mono text-[10px] font-bold rounded">
                    {tool.code}
                  </span>
                  <span className="text-xs text-slate-500 truncate">{tool.location}</span>
                </div>
                <h4 className="text-sm font-bold text-slate-900 mt-0.5 truncate">{tool.name}</h4>
                <div className="text-xs text-amber-700 font-semibold">
                  กำลังถูกยืม: {tool.borrowedQty} {tool.unit}
                </div>
              </div>
            </div>
          )}

          {candidateTransactions.length === 0 ? (
            <div className="text-center py-8 space-y-2">
              <ShieldCheck className="w-12 h-12 text-slate-400 mx-auto" />
              <p className="text-sm font-bold text-slate-700">
                ไม่มีรายการเบิกค้างส่งคืนสำหรับอุปกรณ์นี้
              </p>
              <p className="text-xs text-slate-500">
                อุปกรณ์ทั้งหมดอยู่ในคลังเรียบร้อยแล้ว
              </p>
            </div>
          ) : (
            <>
              {/* Select Loan Record */}
              <div>
                <label className="block text-xs font-bold text-slate-900 mb-1.5">
                  เลือกรายการเบิกที่ต้องการส่งคืน *
                </label>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {candidateTransactions.map(tx => {
                    const isSelected = selectedTx?.id === tx.id;
                    const isOverdue = tx.status === 'OVERDUE';
                    return (
                      <div
                        key={tx.id}
                        onClick={() => setSelectedTxId(tx.id)}
                        className={`p-3 rounded-2xl border cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-amber-50 border-amber-500 shadow-sm'
                            : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <span className="font-bold text-xs text-slate-900">
                              {tx.toolName} ({tx.toolCode})
                            </span>
                            {isOverdue && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">
                                เกินกำหนด
                              </span>
                            )}
                          </div>
                          <span className="text-xs font-bold text-amber-700">
                            จำนวน: {tx.qty}
                          </span>
                        </div>

                        <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
                          <div className="flex items-center space-x-1">
                            <User className="w-3.5 h-3.5 text-slate-400" />
                            <span>{tx.staffName} ({tx.department})</span>
                          </div>
                          <div className="flex items-center space-x-1">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            <span>
                              {tx.expectedReturnDate
                                ? `กำหนด: ${new Date(tx.expectedReturnDate).toLocaleDateString('th-TH')}`
                                : 'ไม่กำหนดวันคืน'}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Tool inspection condition */}
              <div>
                <label className="block text-xs font-bold text-slate-900 mb-1.5">
                  สภาพอุปกรณ์ตอนรับคืน *
                </label>
                <select
                  value={conditionOnReturn}
                  onChange={e => setConditionOnReturn(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:bg-white"
                >
                  <option value="อุปกรณ์ครบ สภาพเรียบร้อย 100%">อุปกรณ์ครบ สภาพเรียบร้อย 100%</option>
                  <option value="พร้อมใช้งานปกติ มีฝุ่นและรอยเปื้อนเล็กน้อย">พร้อมใช้งานปกติ มีฝุ่นและรอยเปื้อนเล็กน้อย</option>
                  <option value="มีรอยกระแทก/สึกหรอเล็กน้อย แต่ยังใช้งานได้">มีรอยกระแทก/สึกหรอเล็กน้อย แต่ยังใช้งานได้</option>
                  <option value="ชำรุดเสียหาย อุปกรณ์ไม่ครบ (ต้องส่งซ่อม)">ชำรุดเสียหาย อุปกรณ์ไม่ครบ (ต้องส่งซ่อม)</option>
                </select>
              </div>

              {/* Send to maintenance checkbox */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl flex items-start space-x-3">
                <input
                  type="checkbox"
                  id="sendMaintenance"
                  checked={sendToMaintenance}
                  onChange={e => setSendToMaintenance(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                />
                <label htmlFor="sendMaintenance" className="text-xs cursor-pointer">
                  <span className="font-bold text-slate-900 block">
                    ส่งเข้าคิวซ่อมบำรุง / สอบเทียบ (Maintenance)
                  </span>
                  <span className="text-slate-500">
                    หากอุปกรณ์ชำรุด ระบบจะเพิ่มเข้ายอดรอซ่อมแทนการเติมเข้าสต็อกพร้อมใช้
                  </span>
                </label>
              </div>

              {/* Action buttons */}
              <div className="pt-2 flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-5 py-2.5 rounded-2xl text-sm shadow-md shadow-emerald-600/20 transition-all transform active:scale-95 flex items-center space-x-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>ยืนยันรับคืนอุปกรณ์</span>
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
};

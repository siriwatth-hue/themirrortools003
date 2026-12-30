import React, { useState } from 'react';
import {
  Search,
  ShieldCheck,
  Clock,
  CheckCircle2,
  AlertTriangle,
  User,
  Calendar,
  FileSpreadsheet,
  Gift,
  RotateCcw,
  FileText,
} from 'lucide-react';
import { BorrowTransaction, ToolItem } from '../types/inventory';
import { getTransactionDueStatus } from '../utils/notifications';

interface TransactionHistoryViewProps {
  transactions: BorrowTransaction[];
  tools: ToolItem[];
  onTriggerReturn: (tx: BorrowTransaction) => void;
  onOpenSheetsSync: () => void;
  onViewBatchSummary?: (batchTxs: BorrowTransaction[]) => void;
}

export const TransactionHistoryView: React.FC<TransactionHistoryViewProps> = ({
  transactions,
  tools,
  onTriggerReturn,
  onOpenSheetsSync,
  onViewBatchSummary,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'ACTIVE' | 'DUE_SOON' | 'RETURNED' | 'OVERDUE' | 'DISPENSED'
  >('ALL');

  const filteredTxs = transactions.filter(tx => {
    const query = searchQuery.toLowerCase();
    const matchSearch =
      tx.toolName.toLowerCase().includes(query) ||
      tx.toolCode.toLowerCase().includes(query) ||
      tx.staffName.toLowerCase().includes(query) ||
      tx.department.toLowerCase().includes(query) ||
      (tx.batchId || '').toLowerCase().includes(query) ||
      (tx.patientInfo?.patientName || '').toLowerCase().includes(query) ||
      (tx.patientInfo?.symptoms || '').toLowerCase().includes(query) ||
      (tx.patientInfo?.recipientName || '').toLowerCase().includes(query) ||
      tx.id.toLowerCase().includes(query);

    const due = getTransactionDueStatus(tx);
    let matchStatus = true;
    if (statusFilter === 'RETURNED') {
      matchStatus = due.kind === 'RETURNED';
    } else if (statusFilter === 'DISPENSED') {
      matchStatus = due.kind === 'DISPENSED';
    } else if (statusFilter === 'OVERDUE') {
      matchStatus = due.kind === 'OVERDUE';
    } else if (statusFilter === 'DUE_SOON') {
      matchStatus = due.kind === 'DUE_SOON';
    } else if (statusFilter === 'ACTIVE') {
      matchStatus = due.kind !== 'RETURNED' && due.kind !== 'DISPENSED';
    }

    return matchSearch && matchStatus;
  });

  const activeCount = transactions.filter(t => {
    const k = getTransactionDueStatus(t).kind;
    return k !== 'RETURNED' && k !== 'DISPENSED';
  }).length;
  const dueSoonCount = transactions.filter(t => getTransactionDueStatus(t).kind === 'DUE_SOON').length;
  const overdueCount = transactions.filter(t => getTransactionDueStatus(t).kind === 'OVERDUE').length;
  const returnedCount = transactions.filter(t => getTransactionDueStatus(t).kind === 'RETURNED').length;
  const dispensedCount = transactions.filter(t => getTransactionDueStatus(t).kind === 'DISPENSED').length;

  return (
    <div className="space-y-4">
      {/* Header and Filter (Light Theme) */}
      <div className="bg-white border border-slate-200 p-4 sm:p-5 rounded-3xl shadow-sm space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
              <ShieldCheck className="w-5 h-5 text-amber-600" />
              <span>ประวัติการเบิก-ยืม-คืนอุปกรณ์ทั้งหมด</span>
            </h2>
            <p className="text-xs text-slate-500">
              ตรวจสอบสถานะการยืม วันกำหนดคืน และบันทึกการส่งคืนเครื่องมือ
            </p>
          </div>

          <button
            onClick={onOpenSheetsSync}
            className="flex items-center space-x-1.5 bg-slate-100 hover:bg-slate-200 text-emerald-800 border border-slate-200 px-3.5 py-2 rounded-xl text-xs font-bold transition-all self-start sm:self-auto"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>ซิงค์ประวัติไปยัง Google Sheets</span>
          </button>
        </div>

        {/* Search & Tabs */}
        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
            <input
              type="text"
              placeholder="ค้นหาชื่อผู้เบิก, รหัสพนักงาน, แผนก หรือชื่อเครื่องมือ..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-2xl pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto text-xs pb-1 sm:pb-0">
            <button
              onClick={() => setStatusFilter('ALL')}
              className={`px-3 py-2 rounded-xl font-bold transition-all shrink-0 ${
                statusFilter === 'ALL'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              ทั้งหมด ({transactions.length})
            </button>
            <button
              onClick={() => setStatusFilter('ACTIVE')}
              className={`px-3 py-2 rounded-xl font-bold transition-all shrink-0 ${
                statusFilter === 'ACTIVE'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              กำลังยืม ({activeCount})
            </button>
            <button
              onClick={() => setStatusFilter('DUE_SOON')}
              className={`px-3 py-2 rounded-xl font-bold transition-all shrink-0 ${
                statusFilter === 'DUE_SOON'
                  ? 'bg-amber-400 text-slate-950 shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              ใกล้ครบกำหนด ({dueSoonCount})
            </button>
            <button
              onClick={() => setStatusFilter('OVERDUE')}
              className={`px-3 py-2 rounded-xl font-bold transition-all shrink-0 ${
                statusFilter === 'OVERDUE'
                  ? 'bg-rose-500 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              เกินกำหนด ({overdueCount})
            </button>
            <button
              onClick={() => setStatusFilter('RETURNED')}
              className={`px-3 py-2 rounded-xl font-bold transition-all shrink-0 ${
                statusFilter === 'RETURNED'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              คืนแล้ว ({returnedCount})
            </button>
            <button
              onClick={() => setStatusFilter('DISPENSED')}
              className={`px-3 py-2 rounded-xl font-bold transition-all shrink-0 ${
                statusFilter === 'DISPENSED'
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              แจกจ่าย/ไม่ต้องคืน ({dispensedCount})
            </button>
          </div>
        </div>
      </div>

      {/* Transactions Table (Light Theme) */}
      <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] tracking-wider border-b border-slate-200 font-bold">
              <tr>
                <th className="py-3.5 px-4">รหัสรายการ</th>
                <th className="py-3.5 px-4">เครื่องมือที่เบิก</th>
                <th className="py-3.5 px-4">ผู้เบิก & แผนก</th>
                <th className="py-3.5 px-4">วันที่เบิก</th>
                <th className="py-3.5 px-4">กำหนดคืน</th>
                <th className="py-3.5 px-4">สถานะ</th>
                <th className="py-3.5 px-4 text-right">ดำเนินการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTxs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    ไม่พบรายการประวัติที่ค้นหา
                  </td>
                </tr>
              ) : (
                filteredTxs.map(tx => {
                  const dueStatus = getTransactionDueStatus(tx);
                  const isOverdue = dueStatus.kind === 'OVERDUE';
                  const isDueSoon = dueStatus.kind === 'DUE_SOON';
                  const isReturned = dueStatus.kind === 'RETURNED';
                  const isDispensed = dueStatus.kind === 'DISPENSED';

                  return (
                    <tr key={tx.id} className="hover:bg-slate-50 transition-colors">
                      {/* ID & Batch */}
                      <td className="py-3.5 px-4 font-mono font-medium text-slate-500">
                        <div>{tx.id}</div>
                        {tx.batchId && (
                          <div className="text-[10px] font-bold text-sky-700 mt-0.5">
                            {tx.batchId}
                          </div>
                        )}
                      </td>

                      {/* Tool Info */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 text-sm line-clamp-1">
                          {tx.toolName}
                        </div>
                        <div className="flex items-center flex-wrap gap-1.5 mt-0.5">
                          <span className="font-mono text-amber-700 font-bold">
                            {tx.toolCode}
                          </span>
                          <span className="text-slate-500">
                            จำนวน: <strong className="text-slate-800">{tx.qty}</strong>
                          </span>
                          {tx.returnMode === 'CONSUMABLE' && (
                            <span className="px-1.5 py-0.5 rounded bg-violet-50 text-violet-700 border border-violet-200 text-[10px] font-bold">
                              ไม่ต้องคืน
                            </span>
                          )}
                          {tx.returnMode === 'RETURNABLE' && (
                            <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 text-[10px] font-bold">
                              ต้องคืน
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Staff / Patient Info */}
                      <td className="py-3.5 px-4">
                        {tx.patientInfo ? (
                          <div>
                            <div className="font-bold text-slate-900">
                              ผู้ป่วย: {tx.patientInfo.patientName}
                            </div>
                            {tx.patientInfo.symptoms && (
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {tx.patientInfo.symptoms}
                              </div>
                            )}
                            <div className="text-[10px] text-slate-600 mt-0.5">
                              ผู้รับ: {tx.patientInfo.recipientName} •{' '}
                              <span className="font-mono">{tx.patientInfo.contactPhone}</span>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div className="font-bold text-slate-900">{tx.staffName}</div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {tx.department} ({tx.staffId})
                            </div>
                            {tx.phone && tx.phone !== '-' && (
                              <div className="text-[10px] text-slate-400 font-mono">{tx.phone}</div>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Borrow Date */}
                      <td className="py-3.5 px-4 text-slate-700">
                        {new Date(tx.borrowDate).toLocaleDateString('th-TH', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                        <div className="text-[10px] text-slate-400">
                          {new Date(tx.borrowDate).toLocaleTimeString('th-TH', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </td>

                      {/* Expected Return */}
                      <td className="py-3.5 px-4">
                        {isDispensed ? (
                          <span className="text-violet-700 font-semibold text-[11px]">
                            ไม่ต้องคืน
                          </span>
                        ) : tx.expectedReturnDate ? (
                          <div
                            className={`font-semibold ${
                              isOverdue ? 'text-rose-600 font-bold' : 'text-slate-700'
                            }`}
                          >
                            {new Date(tx.expectedReturnDate).toLocaleDateString('th-TH', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </div>
                        ) : (
                          <span className="text-slate-400 text-[11px]">ไม่กำหนดวันคืน</span>
                        )}
                        {isReturned && tx.actualReturnDate && (
                          <div className="text-[10px] text-emerald-700 font-medium">
                            คืนเมื่อ:{' '}
                            {new Date(tx.actualReturnDate).toLocaleDateString('th-TH', {
                              day: 'numeric',
                              month: 'short',
                            })}
                          </div>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        {isDispensed ? (
                          <span className="px-2.5 py-1 rounded-full bg-violet-50 text-violet-800 border border-violet-200 text-[11px] font-bold inline-flex items-center space-x-1">
                            <Gift className="w-3 h-3 text-violet-600" />
                            <span>{dueStatus.label}</span>
                          </span>
                        ) : isReturned ? (
                          <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold inline-flex items-center space-x-1">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>{dueStatus.label}</span>
                          </span>
                        ) : isOverdue ? (
                          <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold inline-flex items-center space-x-1">
                            <AlertTriangle className="w-3 h-3 text-rose-500" />
                            <span>{dueStatus.label}</span>
                          </span>
                        ) : isDueSoon ? (
                          <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold inline-flex items-center space-x-1">
                            <Clock className="w-3 h-3 text-amber-700" />
                            <span>{dueStatus.label}</span>
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full bg-sky-50 text-sky-800 border border-sky-200 text-[11px] font-bold inline-flex items-center space-x-1">
                            <RotateCcw className="w-3 h-3 text-sky-600" />
                            <span>{dueStatus.label}</span>
                          </span>
                        )}

                        {tx.conditionOnReturn && (
                          <div className="text-[10px] text-slate-500 mt-1 italic truncate max-w-[140px]">
                            {tx.conditionOnReturn}
                          </div>
                        )}
                      </td>

                      {/* Action */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                        {tx.batchId && onViewBatchSummary && (
                          <button
                            type="button"
                            onClick={() =>
                              onViewBatchSummary(
                                transactions.filter(item => item.batchId === tx.batchId)
                              )
                            }
                            className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-2.5 py-1.5 rounded-xl text-xs transition-all inline-flex items-center space-x-1"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>ใบสรุป</span>
                          </button>
                        )}
                        {!isReturned && !isDispensed ? (
                          <button
                            onClick={() => onTriggerReturn(tx)}
                            className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1.5 rounded-xl text-xs shadow-sm transition-all active:scale-95 inline-flex items-center space-x-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>รับคืน</span>
                          </button>
                        ) : !tx.batchId ? (
                          <span className="text-slate-400 text-xs">-</span>
                        ) : null}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

import type { BorrowTransaction, StockAlert, Vehicle } from '../types/inventory';
import { calculateVehicleServiceStatus, diffDaysBetween, getTodayDateOnly } from './vehicleService';

/**
 * Pure helper to compute real-time due-soon / overdue borrow alerts
 * and vehicle service / fault alerts without duplicating records in storage.
 */
export function computeDerivedAlerts(params: {
  transactions: BorrowTransaction[];
  vehicles: Vehicle[];
  todayStr?: string;
  dueSoonDays?: number;
}): StockAlert[] {
  const todayStr = params.todayStr || getTodayDateOnly();
  const dueSoonDays = params.dueSoonDays ?? 2;
  const derived: StockAlert[] = [];

  // 1) Borrow transactions due soon or overdue (skip RETURNED and non-returnable DISPENSED items)
  for (const tx of params.transactions) {
    if (
      tx.status === 'RETURNED' ||
      tx.status === 'DISPENSED' ||
      tx.type === 'DISPENSE' ||
      tx.returnMode === 'CONSUMABLE'
    ) {
      continue;
    }
    const dueDateStr = (tx.expectedReturnDate || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDateStr)) continue;

    const daysLeft = diffDaysBetween(todayStr, dueDateStr);
    if (daysLeft < 0) {
      derived.push({
        id: `drv-overdue-${tx.id}`,
        toolId: tx.toolId,
        toolCode: tx.toolCode,
        toolName: tx.toolName,
        type: 'OVERDUE',
        title: `เกินกำหนดคืน ${Math.abs(daysLeft)} วัน: ${tx.toolName}`,
        message: `${tx.staffName} ยืมไป ${tx.qty} ชิ้น (กำหนดคืน ${dueDateStr})`,
        timestamp: tx.expectedReturnDate,
        read: false,
        severity: 'danger',
        derived: true,
      });
    } else if (daysLeft <= dueSoonDays) {
      derived.push({
        id: `drv-duesoon-${tx.id}`,
        toolId: tx.toolId,
        toolCode: tx.toolCode,
        toolName: tx.toolName,
        type: 'DUE_SOON',
        title:
          daysLeft === 0
            ? `ครบกำหนดคืนวันนี้: ${tx.toolName}`
            : `ใกล้ครบกำหนดคืนใน ${daysLeft} วัน: ${tx.toolName}`,
        message: `${tx.staffName} ยืมไป ${tx.qty} ชิ้น (กำหนดคืน ${dueDateStr})`,
        timestamp: tx.expectedReturnDate,
        read: false,
        severity: 'warning',
        derived: true,
      });
    }
  }

  // 2) Vehicle service / fault alerts (RED and YELLOW vehicles)
  for (const vehicle of params.vehicles) {
    const evalResult = calculateVehicleServiceStatus(vehicle, todayStr);
    if (evalResult.statusColor === 'GREEN') continue;

    derived.push({
      id: `drv-veh-${vehicle.id}-${evalResult.statusColor.toLowerCase()}`,
      toolId: vehicle.id,
      toolCode: vehicle.plateNumber,
      toolName: vehicle.name,
      type: 'VEHICLE',
      title: `${vehicle.plateNumber} — ${evalResult.statusLabel}`,
      message: evalResult.reasons.join(' • '),
      timestamp: vehicle.lastUpdated || new Date().toISOString(),
      read: false,
      severity: evalResult.statusColor === 'RED' ? 'danger' : 'warning',
      vehicleId: vehicle.id,
      derived: true,
    });
  }

  return derived.sort((a, b) => {
    const rank = { danger: 0, warning: 1, info: 2 };
    return rank[a.severity] - rank[b.severity];
  });
}

export function getTransactionDueStatus(
  tx: BorrowTransaction,
  todayStr: string = getTodayDateOnly(),
  dueSoonDays: number = 2
): {
  kind: 'RETURNED' | 'DISPENSED' | 'OVERDUE' | 'DUE_SOON' | 'ON_TIME';
  daysLeft: number;
  label: string;
} {
  if (tx.status === 'DISPENSED' || tx.type === 'DISPENSE' || tx.returnMode === 'CONSUMABLE') {
    return { kind: 'DISPENSED', daysLeft: 0, label: 'ไม่ต้องคืน (แจกจ่ายแล้ว)' };
  }
  if (tx.status === 'RETURNED') {
    return { kind: 'RETURNED', daysLeft: 0, label: 'คืนแล้ว' };
  }
  const dueDateStr = (tx.expectedReturnDate || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDateStr)) {
    return { kind: 'ON_TIME', daysLeft: 999, label: 'ยืมชั่วคราว (ไม่กำหนดวันคืน)' };
  }
  const daysLeft = diffDaysBetween(todayStr, dueDateStr);
  if (daysLeft < 0) {
    return { kind: 'OVERDUE', daysLeft, label: `เกินกำหนด ${Math.abs(daysLeft)} วัน` };
  }
  if (daysLeft <= dueSoonDays) {
    return {
      kind: 'DUE_SOON',
      daysLeft,
      label: daysLeft === 0 ? 'ครบกำหนดวันนี้' : `ใกล้ครบกำหนด (${daysLeft} วัน)`,
    };
  }
  return { kind: 'ON_TIME', daysLeft, label: `เหลือ ${daysLeft} วัน` };
}

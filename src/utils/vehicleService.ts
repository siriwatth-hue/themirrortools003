import type { Vehicle, VehicleStatusColor } from '../types/inventory';

export interface VehicleServiceEvaluation {
  nextServiceDate: string;      // YYYY-MM-DD
  daysUntilService: number;     // negative when overdue
  nextServiceMileage: number;   // km
  kmUntilService: number;       // negative when overdue
  mileageProgressPct: number;   // 0..100
  openFaultsCount: number;
  statusColor: VehicleStatusColor;
  statusLabel: string;
  reasons: string[];
}

function parseDateOnlyUtc(dateStr: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec((dateStr || '').trim());
  if (!m) return new Date(Date.UTC(2026, 0, 1));
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

export function formatDateOnlyUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayDateOnly(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Adds months to a YYYY-MM-DD string safely (clamps month-end dates like Jan 31 + 1m => Feb 28/29).
 */
export function addMonthsToDateStr(dateStr: string, months: number): string {
  const base = parseDateOnlyUtc(dateStr);
  const safeMonths = Number.isFinite(months) && months > 0 ? Math.round(months) : 6;
  const origDay = base.getUTCDate();
  const targetYear = base.getUTCFullYear();
  const targetMonth = base.getUTCMonth() + safeMonths;
  const lastDayOfTarget = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(origDay, lastDayOfTarget);
  return formatDateOnlyUtc(new Date(Date.UTC(targetYear, targetMonth, clampedDay)));
}

export function diffDaysBetween(fromDateStr: string, toDateStr: string): number {
  const fromMs = parseDateOnlyUtc(fromDateStr).getTime();
  const toMs = parseDateOnlyUtc(toDateStr).getTime();
  return Math.round((toMs - fromMs) / 86400000);
}

/**
 * Computes next service schedule (by date and mileage), active faults,
 * and final status color (GREEN / YELLOW / RED).
 */
export function calculateVehicleServiceStatus(
  vehicle: Vehicle,
  todayStr: string = getTodayDateOnly()
): VehicleServiceEvaluation {
  const intervalMonths = Math.max(1, Number(vehicle.serviceIntervalMonths) || 6);
  const intervalKm = Math.max(100, Number(vehicle.serviceIntervalKm) || 10000);
  const lastMileage = Math.max(0, Number(vehicle.lastServiceMileage) || 0);
  const currentMileage = Math.max(0, Number(vehicle.currentMileage) || 0);
  const reminderDays = Math.max(0, Number(vehicle.reminderDaysBefore) || 0);
  const reminderKm = Math.max(0, Number(vehicle.reminderKmBefore) || 0);

  const nextServiceDate = addMonthsToDateStr(vehicle.lastServiceDate || todayStr, intervalMonths);
  const daysUntilService = diffDaysBetween(todayStr, nextServiceDate);

  const nextServiceMileage = lastMileage + intervalKm;
  const kmUntilService = nextServiceMileage - currentMileage;
  const kmDriven = Math.max(0, currentMileage - lastMileage);
  const mileageProgressPct = Math.min(100, Math.round((kmDriven / intervalKm) * 100));

  const openFaultsCount = (vehicle.faults || []).filter(f => f.status !== 'RESOLVED').length;

  const redReasons: string[] = [];
  const yellowReasons: string[] = [];

  if (vehicle.manualStatus === 'BROKEN') {
    redReasons.push('ถูกระบุสถานะชำรุด/งดใช้งาน');
  }
  if (openFaultsCount > 0) {
    redReasons.push(`มีอาการเสีย/แจ้งซ่อมค้างอยู่ ${openFaultsCount} รายการ`);
  }
  if (daysUntilService < 0) {
    redReasons.push(`เกินกำหนดเซอร์วิส ${Math.abs(daysUntilService)} วัน`);
  }
  if (kmUntilService < 0) {
    redReasons.push(`เกินระยะไมล์เซอร์วิส ${Math.abs(kmUntilService).toLocaleString('th-TH')} กม.`);
  }

  if (vehicle.manualStatus === 'IN_SERVICE') {
    yellowReasons.push('อยู่ระหว่างนำเข้าเซอร์วิส/ตรวจเช็ก');
  }
  if (daysUntilService >= 0 && daysUntilService <= reminderDays) {
    yellowReasons.push(
      daysUntilService === 0
        ? 'ครบกำหนดเซอร์วิสวันนี้'
        : `ใกล้ถึงรอบเซอร์วิสในอีก ${daysUntilService} วัน`
    );
  }
  if (kmUntilService >= 0 && kmUntilService <= reminderKm) {
    yellowReasons.push(`เหลืออีก ${kmUntilService.toLocaleString('th-TH')} กม. ถึงรอบเช็กระยะ`);
  }

  let statusColor: VehicleStatusColor = 'GREEN';
  let statusLabel = 'พร้อมใช้งาน';
  let reasons: string[] = [];

  if (redReasons.length > 0) {
    statusColor = 'RED';
    statusLabel = openFaultsCount > 0 || vehicle.manualStatus === 'BROKEN'
      ? 'ชำรุด / เกินกำหนด'
      : 'เกินกำหนดเซอร์วิส';
    reasons = [...redReasons, ...yellowReasons];
  } else if (yellowReasons.length > 0) {
    statusColor = 'YELLOW';
    statusLabel = vehicle.manualStatus === 'IN_SERVICE'
      ? 'อยู่ระหว่างเซอร์วิส'
      : 'ใกล้ถึงรอบเซอร์วิส';
    reasons = yellowReasons;
  } else {
    statusColor = 'GREEN';
    statusLabel = 'พร้อมใช้งาน';
    reasons = [
      `ครบกำหนดอีก ${daysUntilService} วัน (${nextServiceDate}) หรืออีก ${kmUntilService.toLocaleString('th-TH')} กม.`,
    ];
  }

  return {
    nextServiceDate,
    daysUntilService,
    nextServiceMileage,
    kmUntilService,
    mileageProgressPct,
    openFaultsCount,
    statusColor,
    statusLabel,
    reasons,
  };
}

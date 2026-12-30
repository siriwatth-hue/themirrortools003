import assert from 'node:assert/strict';
import test from 'node:test';
import type { BorrowTransaction, Vehicle } from '../types/inventory';
import { computeDerivedAlerts, getTransactionDueStatus } from './notifications';

function makeTx(overrides: Partial<BorrowTransaction> = {}): BorrowTransaction {
  return {
    id: 'TX-1',
    toolId: 't1',
    toolCode: 'TL-01',
    toolName: 'รถเข็นผู้ป่วย',
    type: 'BORROW',
    qty: 1,
    staffName: 'สมชาย',
    staffId: 'EMP-1',
    department: 'คลัง',
    phone: '-',
    borrowDate: '2026-12-20T10:00:00.000Z',
    expectedReturnDate: '2026-12-30T17:00:00.000Z',
    status: 'ACTIVE',
    notes: '',
    adminName: 'แอดมิน',
    ...overrides,
  };
}

function makeVehicle(overrides: Partial<Vehicle> = {}): Vehicle {
  return {
    id: 'v1',
    name: 'รถตู้พยาบาล',
    plateNumber: 'ขค 5678',
    type: 'รถตู้',
    department: 'ฝ่ายช่วยเหลือ',
    lastServiceDate: '2026-11-01',
    lastServiceMileage: 10000,
    currentMileage: 12000,
    serviceIntervalMonths: 6,
    serviceIntervalKm: 10000,
    reminderDaysBefore: 7,
    reminderKmBefore: 1000,
    manualStatus: 'AUTO',
    faults: [],
    lastUpdated: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

test('getTransactionDueStatus classifies returned, overdue, due-soon, and on-time transactions', () => {
  assert.equal(getTransactionDueStatus(makeTx({ status: 'RETURNED' }), '2026-12-29').kind, 'RETURNED');
  assert.equal(getTransactionDueStatus(makeTx({ expectedReturnDate: '2026-12-25T17:00:00.000Z' }), '2026-12-29').kind, 'OVERDUE');
  assert.equal(getTransactionDueStatus(makeTx({ expectedReturnDate: '2026-12-31T17:00:00.000Z' }), '2026-12-29').kind, 'DUE_SOON');
  assert.equal(getTransactionDueStatus(makeTx({ expectedReturnDate: '2027-01-10T17:00:00.000Z' }), '2026-12-29').kind, 'ON_TIME');
});

test('computeDerivedAlerts produces sorted danger/warning alerts for borrows and vehicles and skips green/returned', () => {
  const alerts = computeDerivedAlerts({
    todayStr: '2026-12-29',
    dueSoonDays: 2,
    transactions: [
      makeTx({ id: 'tx-overdue', expectedReturnDate: '2026-12-27T17:00:00.000Z' }),
      makeTx({ id: 'tx-soon', expectedReturnDate: '2026-12-30T17:00:00.000Z' }),
      makeTx({ id: 'tx-returned', status: 'RETURNED', expectedReturnDate: '2026-12-01T17:00:00.000Z' }),
      makeTx({ id: 'tx-ok', expectedReturnDate: '2027-01-15T17:00:00.000Z' }),
    ],
    vehicles: [
      makeVehicle({ id: 'v-green' }),
      makeVehicle({ id: 'v-yellow', manualStatus: 'IN_SERVICE' }),
      makeVehicle({ id: 'v-red', manualStatus: 'BROKEN', plateNumber: 'งจ 9012' }),
    ],
  });

  assert.equal(alerts.length, 4);
  assert.equal(alerts[0].severity, 'danger');
  assert.equal(alerts[1].severity, 'danger');
  assert.equal(alerts[2].severity, 'warning');
  assert.equal(alerts[3].severity, 'warning');
  assert.ok(alerts.some(a => a.id === 'drv-overdue-tx-overdue' && a.type === 'OVERDUE'));
  assert.ok(alerts.some(a => a.id === 'drv-duesoon-tx-soon' && a.type === 'DUE_SOON'));
  assert.ok(alerts.some(a => a.id === 'drv-veh-v-yellow-yellow' && a.type === 'VEHICLE'));
  assert.ok(alerts.some(a => a.id === 'drv-veh-v-red-red' && a.type === 'VEHICLE'));
});

test('DISPENSED/CONSUMABLE and open-ended RETURNABLE patient loans never trigger due-soon or overdue alerts', () => {
  assert.equal(
    getTransactionDueStatus(makeTx({ status: 'DISPENSED', type: 'DISPENSE', returnMode: 'CONSUMABLE', expectedReturnDate: '' }), '2026-12-29').kind,
    'DISPENSED'
  );
  assert.equal(
    getTransactionDueStatus(makeTx({ status: 'ACTIVE', returnMode: 'RETURNABLE', expectedReturnDate: '' }), '2026-12-29').label,
    'ยืมชั่วคราว (ไม่กำหนดวันคืน)'
  );
  const alerts = computeDerivedAlerts({
    todayStr: '2026-12-29',
    dueSoonDays: 2,
    transactions: [
      makeTx({ id: 'tx-cons', status: 'DISPENSED', type: 'DISPENSE', returnMode: 'CONSUMABLE', expectedReturnDate: '2026-12-01T17:00:00.000Z' }),
      makeTx({ id: 'tx-open', status: 'ACTIVE', returnMode: 'RETURNABLE', expectedReturnDate: '' }),
    ],
    vehicles: [],
  });
  assert.equal(alerts.length, 0);
});


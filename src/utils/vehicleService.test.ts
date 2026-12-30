import assert from 'node:assert/strict';
import test from 'node:test';
import type { Vehicle } from '../types/inventory';
import {
  addMonthsToDateStr,
  calculateVehicleServiceStatus,
  diffDaysBetween,
} from './vehicleService';

function makeVehicle(overrides: Partial<Vehicle> = {}): Vehicle {
  return {
    id: 'veh-1',
    name: 'รถกระบะทดสอบ',
    plateNumber: 'กข 1234',
    type: 'รถกระบะ',
    department: 'ฝ่ายช่าง',
    lastServiceDate: '2026-07-01',
    lastServiceMileage: 20000,
    currentMileage: 24000,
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

test('addMonthsToDateStr clamps month-end dates safely', () => {
  assert.equal(addMonthsToDateStr('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonthsToDateStr('2024-01-31', 1), '2024-02-29');
  assert.equal(addMonthsToDateStr('2026-07-15', 6), '2027-01-15');
});

test('diffDaysBetween computes exact calendar day delta', () => {
  assert.equal(diffDaysBetween('2026-12-20', '2026-12-27'), 7);
  assert.equal(diffDaysBetween('2026-12-27', '2026-12-20'), -7);
  assert.equal(diffDaysBetween('2026-12-20', '2026-12-20'), 0);
});

test('calculateVehicleServiceStatus returns GREEN when well within schedule and no faults', () => {
  const result = calculateVehicleServiceStatus(
    makeVehicle({
      lastServiceDate: '2026-09-01',
      lastServiceMileage: 10000,
      currentMileage: 15000,
    }),
    '2026-12-29'
  );
  assert.equal(result.statusColor, 'GREEN');
  assert.equal(result.nextServiceDate, '2027-03-01');
  assert.equal(result.nextServiceMileage, 20000);
  assert.equal(result.kmUntilService, 5000);
  assert.equal(result.mileageProgressPct, 50);
  assert.equal(result.openFaultsCount, 0);
});

test('calculateVehicleServiceStatus returns YELLOW when within reminder days or km threshold', () => {
  // Due in 3 days (reminderDaysBefore = 7)
  const byDate = calculateVehicleServiceStatus(
    makeVehicle({ lastServiceDate: '2026-07-01', serviceIntervalMonths: 6 }),
    '2026-12-29'
  );
  assert.equal(byDate.statusColor, 'YELLOW');
  assert.equal(byDate.daysUntilService, 3);

  // Remaining 600 km (reminderKmBefore = 1000)
  const byKm = calculateVehicleServiceStatus(
    makeVehicle({
      lastServiceDate: '2026-11-01',
      lastServiceMileage: 10000,
      currentMileage: 19400,
      serviceIntervalKm: 10000,
      reminderKmBefore: 1000,
    }),
    '2026-12-29'
  );
  assert.equal(byKm.statusColor, 'YELLOW');
  assert.equal(byKm.kmUntilService, 600);

  // Manual IN_SERVICE status
  const manualInService = calculateVehicleServiceStatus(
    makeVehicle({
      lastServiceDate: '2026-11-01',
      currentMileage: 21000,
      manualStatus: 'IN_SERVICE',
    }),
    '2026-12-29'
  );
  assert.equal(manualInService.statusColor, 'YELLOW');
});

test('calculateVehicleServiceStatus returns RED for overdue date, overdue km, broken status, or open fault', () => {
  const overdueDate = calculateVehicleServiceStatus(
    makeVehicle({ lastServiceDate: '2026-06-01', serviceIntervalMonths: 6 }),
    '2026-12-29'
  );
  assert.equal(overdueDate.statusColor, 'RED');
  assert.ok(overdueDate.daysUntilService < 0);

  const overdueKm = calculateVehicleServiceStatus(
    makeVehicle({
      lastServiceDate: '2026-11-01',
      lastServiceMileage: 10000,
      currentMileage: 20500,
      serviceIntervalKm: 10000,
    }),
    '2026-12-29'
  );
  assert.equal(overdueKm.statusColor, 'RED');
  assert.equal(overdueKm.kmUntilService, -500);

  const withOpenFault = calculateVehicleServiceStatus(
    makeVehicle({
      lastServiceDate: '2026-11-01',
      currentMileage: 21000,
      faults: [
        {
          id: 'f1',
          title: 'ผ้าเบรกหมด',
          description: '',
          severity: 'HIGH',
          status: 'OPEN',
          reportedDate: '2026-12-28',
        },
      ],
    }),
    '2026-12-29'
  );
  assert.equal(withOpenFault.statusColor, 'RED');
  assert.equal(withOpenFault.openFaultsCount, 1);

  // Once fault is RESOLVED, status returns to GREEN
  const withResolvedFault = calculateVehicleServiceStatus(
    makeVehicle({
      lastServiceDate: '2026-11-01',
      currentMileage: 21000,
      faults: [
        {
          id: 'f1',
          title: 'ผ้าเบรกหมด',
          description: '',
          severity: 'HIGH',
          status: 'RESOLVED',
          reportedDate: '2026-12-28',
          resolvedDate: '2026-12-29',
        },
      ],
    }),
    '2026-12-29'
  );
  assert.equal(withResolvedFault.statusColor, 'GREEN');
  assert.equal(withResolvedFault.openFaultsCount, 0);
});

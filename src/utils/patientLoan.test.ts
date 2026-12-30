import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isPatientLoanCategory,
  getEffectivePatientItemType,
  isReturnableTransaction,
  groupTransactionsByReturnMode,
  summarizeHandoverCart,
  validateHandoverSubmission,
  computeHandoverToolUpdate,
  buildHandoverBatchId,
  type HandoverCartItem,
} from './patientLoan';
import type { BorrowTransaction, ToolItem } from '../types/inventory';

const baseTool: ToolItem = {
  id: 't1',
  code: 'PT-001',
  name: 'เตียงผู้ป่วยไฟฟ้า',
  category: 'ป่วยให้ยืม',
  categoryId: 'cat-patient',
  patientItemType: 'RETURNABLE',
  brand: 'Generic',
  model: 'B1',
  location: 'โกดัง A',
  totalQty: 10,
  availableQty: 8,
  borrowedQty: 2,
  maintenanceQty: 0,
  minThreshold: 2,
  unit: 'เตียง',
  condition: 'พร้อมใช้งานปกติ',
  lastUpdated: '2026-12-01T00:00:00.000Z',
};

test('isPatientLoanCategory matches default id and Thai/English names', () => {
  assert.equal(isPatientLoanCategory({ categoryId: 'cat-patient' }), true);
  assert.equal(isPatientLoanCategory({ categoryName: 'ป่วยให้ยืม' }), true);
  assert.equal(isPatientLoanCategory({ categoryName: 'อุปกรณ์ผู้ป่วย' }), true);
  assert.equal(isPatientLoanCategory({ categoryName: 'เครื่องมือช่างและอื่นๆ' }), false);
  assert.equal(isPatientLoanCategory({ categoryId: 'cat-disaster', categoryName: 'ภัยพิบัติ' }), false);
});

test('getEffectivePatientItemType defaults legacy items to RETURNABLE', () => {
  assert.equal(getEffectivePatientItemType({}), 'RETURNABLE');
  assert.equal(getEffectivePatientItemType({ patientItemType: 'RETURNABLE' }), 'RETURNABLE');
  assert.equal(getEffectivePatientItemType({ patientItemType: 'CONSUMABLE' }), 'CONSUMABLE');
});

test('computeHandoverToolUpdate handles RETURNABLE vs CONSUMABLE accurately', () => {
  const retRes = computeHandoverToolUpdate(baseTool, 2, 'RETURNABLE', '2026-12-29T00:00:00.000Z');
  assert.equal(retRes.ok, true);
  assert.equal(retRes.updated?.totalQty, 10);
  assert.equal(retRes.updated?.availableQty, 6);
  assert.equal(retRes.updated?.borrowedQty, 4);

  const consTool: ToolItem = { ...baseTool, id: 't2', name: 'ผ้าอ้อมผู้ใหญ่', patientItemType: 'CONSUMABLE', borrowedQty: 0, totalQty: 20, availableQty: 20 };
  const consRes = computeHandoverToolUpdate(consTool, 5, 'CONSUMABLE', '2026-12-29T00:00:00.000Z');
  assert.equal(consRes.ok, true);
  assert.equal(consRes.updated?.totalQty, 15);
  assert.equal(consRes.updated?.availableQty, 15);
  assert.equal(consRes.updated?.borrowedQty, 0);

  const overRes = computeHandoverToolUpdate(baseTool, 99, 'RETURNABLE');
  assert.equal(overRes.ok, false);
});

test('validateHandoverSubmission enforces required patient/recipient fields and allows blank return date', () => {
  const items: HandoverCartItem[] = [
    {
      toolId: 't1',
      toolCode: 'PT-001',
      toolName: 'เตียงผู้ป่วย',
      unit: 'เตียง',
      patientItemType: 'RETURNABLE',
      qty: 1,
      maxQty: 5,
      expectedReturnDate: '',
    },
    {
      toolId: 't2',
      toolCode: 'PT-002',
      toolName: 'ผ้าอ้อมผู้ใหญ่',
      unit: 'ห่อ',
      patientItemType: 'CONSUMABLE',
      qty: 3,
      maxQty: 10,
    },
  ];

  assert.equal(
    validateHandoverSubmission({
      items,
      patientInfo: { patientName: '', symptoms: '', recipientName: 'สมชาย', contactPhone: '0812345678' },
    }).valid,
    false
  );

  assert.equal(
    validateHandoverSubmission({
      items,
      patientInfo: { patientName: 'นางสมศรี', symptoms: 'นอนติดเตียง', recipientName: 'สมชาย', contactPhone: '0812345678' },
      borrowDate: '2026-12-29',
    }).valid,
    true
  );

  const badDateItems = [{ ...items[0], expectedReturnDate: '2026-12-20' }];
  assert.equal(
    validateHandoverSubmission({
      items: badDateItems,
      patientInfo: { patientName: 'นางสมศรี', symptoms: '', recipientName: 'สมชาย', contactPhone: '0812345678' },
      borrowDate: '2026-12-29',
    }).valid,
    false
  );
});

test('summarizeHandoverCart and groupTransactionsByReturnMode separate returnable vs consumable', () => {
  const items: HandoverCartItem[] = [
    { toolId: 't1', toolCode: 'A', toolName: 'เตียง', unit: 'เตียง', patientItemType: 'RETURNABLE', qty: 1, maxQty: 5 },
    { toolId: 't2', toolCode: 'B', toolName: 'ผ้าอ้อม', unit: 'ห่อ', patientItemType: 'CONSUMABLE', qty: 4, maxQty: 10 },
  ];
  const summary = summarizeHandoverCart(items);
  assert.equal(summary.totalLines, 2);
  assert.equal(summary.totalQty, 5);
  assert.equal(summary.returnableQty, 1);
  assert.equal(summary.consumableQty, 4);

  const txs: BorrowTransaction[] = [
    {
      id: 'tx-1', toolId: 't1', toolCode: 'A', toolName: 'เตียง', type: 'BORROW', qty: 1,
      staffName: 'สมชาย', staffId: 'PATIENT', department: 'ป่วยให้ยืม', phone: '081',
      borrowDate: '2026-12-29T00:00:00.000Z', expectedReturnDate: '', status: 'ACTIVE',
      returnMode: 'RETURNABLE', adminName: 'แอดมิน',
    },
    {
      id: 'tx-2', toolId: 't2', toolCode: 'B', toolName: 'ผ้าอ้อม', type: 'DISPENSE', qty: 4,
      staffName: 'สมชาย', staffId: 'PATIENT', department: 'ป่วยให้ยืม', phone: '081',
      borrowDate: '2026-12-29T00:00:00.000Z', expectedReturnDate: '', status: 'DISPENSED',
      returnMode: 'CONSUMABLE', adminName: 'แอดมิน',
    },
  ];
  assert.equal(isReturnableTransaction(txs[0]), true);
  assert.equal(isReturnableTransaction(txs[1]), false);
  const grouped = groupTransactionsByReturnMode(txs);
  assert.equal(grouped.returnable.length, 1);
  assert.equal(grouped.consumable.length, 1);
  assert.match(buildHandoverBatchId(new Date('2026-12-29T00:00:00.000Z')), /^HO-2026-/);
});

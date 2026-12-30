import test from 'node:test';
import assert from 'node:assert/strict';
import { ToolItem } from '../types/inventory';
import { filterInventoryTools, countToolsByBrand, matchesBrandFilter } from './catalogSearch';

const SAMPLE_TOOLS: ToolItem[] = [
  {
    id: '1',
    code: 'PW-DW-101',
    name: 'สว่านกระแทกไร้สาย 20V',
    category: 'เครื่องมือไฟฟ้าและไร้สาย (Power & Cordless)',
    brand: 'DeWalt',
    model: 'DCD796N',
    location: 'A1',
    totalQty: 5,
    availableQty: 3,
    borrowedQty: 2,
    maintenanceQty: 0,
    minThreshold: 2,
    unit: 'เครื่อง',
    condition: 'ดีเยี่ยม (100%)',
    notes: 'มอเตอร์ไร้แปรงถ่าน แบต 5.0Ah',
    lastUpdated: '2026-12-20T00:00:00Z',
  },
  {
    id: '2',
    code: 'FS-NT-403',
    name: 'น๊อตหกเหลี่ยม M8',
    category: 'น๊อต สกรู และยึดตรึง (Fasteners)',
    brand: 'ทั่วไป (Grade 8.8)',
    model: 'DIN 933 M8',
    location: 'D1',
    totalQty: 100,
    availableQty: 20,
    borrowedQty: 80,
    maintenanceQty: 0,
    minThreshold: 30,
    unit: 'ตัว',
    condition: 'ดีเยี่ยม (100%)',
    notes: 'เกลียว 1.25 mm ประแจเบอร์ 13',
    lastUpdated: '2026-12-20T00:00:00Z',
  },
  {
    id: '3',
    code: 'AG-OS-901',
    name: 'เครื่องตัดหญ้าไร้สาย 20V',
    category: 'อุปกรณ์การเกษตรและสวน (Agriculture & Garden)',
    brand: 'Osuka',
    model: 'OCGT411',
    location: 'I1',
    totalQty: 3,
    availableQty: 0,
    borrowedQty: 3,
    maintenanceQty: 0,
    minThreshold: 1,
    unit: 'เครื่อง',
    condition: 'พร้อมใช้งานปกติ',
    notes: 'รองรับใบมีดและเอ็นตัดหญ้า',
    lastUpdated: '2026-12-20T00:00:00Z',
  },
  {
    id: '4',
    code: 'WR-PK-201',
    name: 'ชุดประแจแหวนข้างปากตาย 14 ตัว',
    category: 'ประแจและชุดขัน (Wrenches & Sockets)',
    brand: 'Pumpkin',
    model: 'PTT-CW14',
    location: 'B1',
    totalQty: 4,
    availableQty: 4,
    borrowedQty: 0,
    maintenanceQty: 0,
    minThreshold: 1,
    unit: 'ชุด',
    condition: 'ดีเยี่ยม (100%)',
    notes: 'เหล็ก Cr-V ขนาด 8-24 mm',
    lastUpdated: '2026-12-20T00:00:00Z',
  },
];

test('matchesBrandFilter distinguishes sponsor brands and other brands', () => {
  assert.equal(matchesBrandFilter('DeWalt', 'DeWalt'), true);
  assert.equal(matchesBrandFilter('Pumpkin / ทั่วไป', 'Pumpkin'), true);
  assert.equal(matchesBrandFilter('Osuka', 'OTHER'), false);
  assert.equal(matchesBrandFilter('ทั่วไป (Grade 8.8)', 'OTHER'), true);
});

test('filterInventoryTools searches inside notes, model, category, and code', () => {
  const byNote = filterInventoryTools(SAMPLE_TOOLS, {
    searchQuery: 'ประแจเบอร์ 13',
    category: 'ALL',
    brand: 'ALL',
    status: 'ALL',
  });
  assert.equal(byNote.length, 1);
  assert.equal(byNote[0].code, 'FS-NT-403');

  const byBrandAndStatus = filterInventoryTools(SAMPLE_TOOLS, {
    searchQuery: '',
    category: 'ALL',
    brand: 'Osuka',
    status: 'LOW_STOCK',
  });
  assert.equal(byBrandAndStatus.length, 1);
  assert.equal(byBrandAndStatus[0].code, 'AG-OS-901');
});

test('countToolsByBrand returns accurate counts for all filter pills', () => {
  assert.deepEqual(countToolsByBrand(SAMPLE_TOOLS), {
    ALL: 4,
    Pumpkin: 1,
    DeWalt: 1,
    Osuka: 1,
    OTHER: 1,
  });
});

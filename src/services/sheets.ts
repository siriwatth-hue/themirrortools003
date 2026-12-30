import { ToolItem, BorrowTransaction } from '../types/inventory';
import { getBranding } from './storage';
import { buildReportFilename } from '../utils/branding';

const SPREADSHEET_KEY = 'toolvault_google_spreadsheet_id';

export function getLinkedSpreadsheetId(): string | null {
  return localStorage.getItem(SPREADSHEET_KEY);
}

export function setLinkedSpreadsheetId(id: string | null) {
  if (id) {
    localStorage.setItem(SPREADSHEET_KEY, id);
  } else {
    localStorage.removeItem(SPREADSHEET_KEY);
  }
}

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsvFile(filename: string, rows: (string | number)[][]): void {
  const csvContent = '\uFEFF' + rows.map(r => r.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportToolsToCsv(tools: ToolItem[]): string {
  const branding = getBranding();
  const headers = [
    'รหัสอุปกรณ์ (SKU)',
    'ชื่ออุปกรณ์/เครื่องมือ',
    'หมวดหมู่',
    'ยี่ห้อ',
    'รุ่น',
    'หมายเลขเครื่อง (Serial)',
    'ตำแหน่งจัดเก็บ',
    'สต็อกทั้งหมด',
    'พร้อมใช้งาน',
    'กำลังถูกยืม',
    'ส่งซ่อม',
    'เกณฑ์ขั้นต่ำ',
    'หน่วย',
    'สภาพ',
    'รายละเอียด/หมายเหตุ',
    'อัปเดตล่าสุด',
  ];

  const rows = tools.map(t => [
    t.code,
    t.name,
    t.category,
    t.brand,
    t.model,
    t.serialNumber || '',
    t.location,
    t.totalQty,
    t.availableQty,
    t.borrowedQty,
    t.maintenanceQty,
    t.minThreshold,
    t.unit,
    t.condition,
    t.notes || '',
    new Date(t.lastUpdated).toLocaleString('th-TH'),
  ]);

  const filename = buildReportFilename(branding.appName, 'inventory');
  downloadCsvFile(filename, [headers, ...rows]);
  return filename;
}

export function exportTransactionsToCsv(transactions: BorrowTransaction[]): string {
  const branding = getBranding();
  const headers = [
    'รหัสบันทึก',
    'รหัสอุปกรณ์',
    'ชื่ออุปกรณ์',
    'ประเภทรายการ',
    'จำนวน',
    'ผู้เบิก/ส่งคืน',
    'รหัสพนักงาน',
    'แผนก/ฝ่าย',
    'เบอร์ติดต่อ',
    'วันที่เบิก',
    'กำหนดส่งคืน',
    'วันที่คืนจริง',
    'สถานะ',
    'ผู้บันทึก',
    'หมายเหตุ',
  ];

  const rows = transactions.map(tx => [
    tx.id,
    tx.toolCode,
    tx.toolName,
    tx.type === 'BORROW' ? 'เบิกใช้งาน' : tx.type === 'RETURN' ? 'ส่งคืนอุปกรณ์' : tx.type,
    tx.qty,
    tx.staffName,
    tx.staffId,
    tx.department,
    tx.phone,
    new Date(tx.borrowDate).toLocaleString('th-TH'),
    new Date(tx.expectedReturnDate).toLocaleDateString('th-TH'),
    tx.actualReturnDate ? new Date(tx.actualReturnDate).toLocaleString('th-TH') : '-',
    tx.status === 'ACTIVE' ? 'กำลังใช้งาน' : tx.status === 'RETURNED' ? 'คืนแล้ว' : 'เกินกำหนด',
    tx.adminName,
    tx.notes || '',
  ]);

  const filename = buildReportFilename(branding.appName, 'transactions');
  downloadCsvFile(filename, [headers, ...rows]);
  return filename;
}

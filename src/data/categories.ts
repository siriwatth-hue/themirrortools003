import type { CategoryItem, ToolCategory } from '../types/inventory';

export const DEFAULT_CATEGORY_IDS = {
  patient: 'cat-patient',
  tools: 'cat-tools',
  disaster: 'cat-disaster',
} as const;

export const DEFAULT_CATEGORIES: CategoryItem[] = [
  {
    id: DEFAULT_CATEGORY_IDS.patient,
    name: 'ป่วยให้ยืม',
    description: 'อุปกรณ์ช่วยเหลือผู้ป่วย เช่น รถเข็น เตียงผู้ป่วย ถังออกซิเจน และไม้ค้ำยัน',
    sortOrder: 1,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: DEFAULT_CATEGORY_IDS.tools,
    name: 'เครื่องมือช่างและอื่นๆ',
    description: 'เครื่องมือไฟฟ้า ประแจ น๊อต/สกรู อุปกรณ์ช่างทั่วไป การเกษตร และของสิ้นเปลือง',
    sortOrder: 2,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: DEFAULT_CATEGORY_IDS.disaster,
    name: 'ภัยพิบัติ',
    description: 'อุปกรณ์กู้ภัยและบรรเทาสาธารณภัย เช่น เรือยาง เครื่องปั่นไฟ ไฟฉายฉุกเฉิน และเสื้อชูชีพ',
    sortOrder: 3,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
];

export interface ToolCategoryMeta {
  value: ToolCategory;
  label: string;
  shortLabel: string;
}

export const TOOL_CATEGORIES: ToolCategoryMeta[] = DEFAULT_CATEGORIES.map(c => ({
  value: c.name,
  label: c.name,
  shortLabel: c.name,
}));

export const TOOL_CATEGORY_VALUES: ToolCategory[] = DEFAULT_CATEGORIES.map(c => c.name);

export const SPONSOR_BRANDS = ['Pumpkin', 'DeWalt', 'Osuka'] as const;

export type BrandFilterValue = 'ALL' | 'Pumpkin' | 'DeWalt' | 'Osuka' | 'OTHER';

export const BRAND_FILTERS: { value: BrandFilterValue; label: string }[] = [
  { value: 'ALL', label: 'ทั้งหมด' },
  { value: 'Pumpkin', label: 'Pumpkin' },
  { value: 'DeWalt', label: 'DeWalt' },
  { value: 'Osuka', label: 'Osuka' },
  { value: 'OTHER', label: 'ทั่วไป/อื่นๆ' },
];

/**
 * Pure helper to map legacy workshop category strings onto one of the 3 default categories.
 */
export function resolveDefaultCategoryId(legacyCategory?: string): string {
  const text = (legacyCategory || '').toLowerCase();
  if (text.includes('ป่วย') || text.includes('patient') || text.includes('medical')) {
    return DEFAULT_CATEGORY_IDS.patient;
  }
  if (text.includes('ภัยพิบัติ') || text.includes('กู้ภัย') || text.includes('disaster') || text.includes('rescue')) {
    return DEFAULT_CATEGORY_IDS.disaster;
  }
  return DEFAULT_CATEGORY_IDS.tools;
}

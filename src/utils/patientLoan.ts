import type {
  BorrowTransaction,
  CategoryItem,
  PatientHandoverInfo,
  PatientItemType,
  ToolItem,
} from '../types/inventory';

export const PATIENT_CATEGORY_ID = 'cat-patient';

export interface HandoverCartItem {
  toolId: string;
  toolCode: string;
  toolName: string;
  unit: string;
  imageUrl?: string;
  patientItemType: PatientItemType;
  qty: number;
  maxQty: number;
  expectedReturnDate?: string; // optional YYYY-MM-DD (used only for RETURNABLE)
}

/**
 * Determine if a category belongs to the "ป่วยให้ยืม" patient loan category.
 */
export function isPatientLoanCategory(params: {
  categoryId?: string;
  categoryName?: string;
  categories?: CategoryItem[];
}): boolean {
  if (params.categoryId === PATIENT_CATEGORY_ID) return true;
  const name = (params.categoryName || '').trim().toLowerCase();
  if (name.includes('ป่วย') || name.includes('patient') || name.includes('medical')) {
    return true;
  }
  if (params.categoryId && params.categories) {
    const found = params.categories.find(c => c.id === params.categoryId);
    if (found) {
      const foundName = found.name.trim().toLowerCase();
      return (
        found.id === PATIENT_CATEGORY_ID ||
        foundName.includes('ป่วย') ||
        foundName.includes('patient') ||
        foundName.includes('medical')
      );
    }
  }
  return false;
}

/**
 * Resolve effective patient item type (defaults to RETURNABLE for backward compatibility).
 */
export function getEffectivePatientItemType(
  tool: Pick<ToolItem, 'patientItemType'>
): PatientItemType {
  return tool.patientItemType === 'CONSUMABLE' ? 'CONSUMABLE' : 'RETURNABLE';
}

/**
 * Returns true if a transaction requires return tracking and can be returned.
 */
export function isReturnableTransaction(
  tx: Pick<BorrowTransaction, 'type' | 'status' | 'returnMode'>
): boolean {
  if (tx.type === 'DISPENSE') return false;
  if (tx.status === 'DISPENSED') return false;
  if (tx.returnMode === 'CONSUMABLE') return false;
  return true;
}

/**
 * Split transactions into returnable vs permanent consumable handouts.
 */
export function groupTransactionsByReturnMode(transactions: BorrowTransaction[]): {
  returnable: BorrowTransaction[];
  consumable: BorrowTransaction[];
} {
  const returnable: BorrowTransaction[] = [];
  const consumable: BorrowTransaction[] = [];
  for (const tx of transactions) {
    if (isReturnableTransaction(tx)) {
      returnable.push(tx);
    } else {
      consumable.push(tx);
    }
  }
  return { returnable, consumable };
}

/**
 * Summarize a handover cart into item counts by return type.
 */
export function summarizeHandoverCart(items: HandoverCartItem[]): {
  totalLines: number;
  totalQty: number;
  returnableLines: number;
  returnableQty: number;
  consumableLines: number;
  consumableQty: number;
} {
  let totalQty = 0;
  let returnableLines = 0;
  let returnableQty = 0;
  let consumableLines = 0;
  let consumableQty = 0;

  for (const item of items) {
    const qty = Math.max(0, Number(item.qty) || 0);
    totalQty += qty;
    if (item.patientItemType === 'CONSUMABLE') {
      consumableLines += 1;
      consumableQty += qty;
    } else {
      returnableLines += 1;
      returnableQty += qty;
    }
  }

  return {
    totalLines: items.length,
    totalQty,
    returnableLines,
    returnableQty,
    consumableLines,
    consumableQty,
  };
}

/**
 * Validate patient handover cart and shared patient/recipient form before confirming.
 */
export function validateHandoverSubmission(params: {
  items: HandoverCartItem[];
  patientInfo: PatientHandoverInfo;
  borrowDate?: string;
}): { valid: boolean; error?: string } {
  if (!params.items || params.items.length === 0) {
    return { valid: false, error: 'กรุณาเลือกรายการสิ่งของลงในตะกร้าอย่างน้อย 1 รายการ' };
  }

  if (!params.patientInfo.patientName.trim()) {
    return { valid: false, error: 'กรุณากรอกชื่อผู้ป่วย' };
  }
  if (!params.patientInfo.recipientName.trim()) {
    return { valid: false, error: 'กรุณากรอกชื่อญาติหรือผู้มารับของ' };
  }
  if (!params.patientInfo.contactPhone.trim()) {
    return { valid: false, error: 'กรุณากรอกเบอร์ติดต่อผู้มารับ' };
  }

  const borrowDateOnly = (params.borrowDate || '').slice(0, 10);
  for (const item of params.items) {
    if (!Number.isFinite(item.qty) || item.qty < 1) {
      return { valid: false, error: `จำนวนของ "${item.toolName}" ต้องมากกว่า 0` };
    }
    if (item.patientItemType === 'RETURNABLE' && item.expectedReturnDate) {
      const due = item.expectedReturnDate.trim().slice(0, 10);
      if (
        due &&
        /^\d{4}-\d{2}-\d{2}$/.test(due) &&
        /^\d{4}-\d{2}-\d{2}$/.test(borrowDateOnly) &&
        Date.parse(due) < Date.parse(borrowDateOnly)
      ) {
        return {
          valid: false,
          error: `กำหนดวันคืนของ "${item.toolName}" ต้องไม่ก่อนวันที่ส่งมอบ`,
        };
      }
    }
  }

  return { valid: true };
}

/**
 * Compute updated tool stock records for a batch handover.
 * - RETURNABLE: availableQty -= qty, borrowedQty += qty (totalQty unchanged)
 * - CONSUMABLE: totalQty -= qty, availableQty -= qty (permanent deduction, borrowedQty unchanged)
 */
export function computeHandoverToolUpdate(
  tool: ToolItem,
  qty: number,
  returnMode: PatientItemType,
  nowIso: string = new Date().toISOString()
): { ok: boolean; error?: string; updated?: ToolItem } {
  const safeQty = Math.floor(Number(qty) || 0);
  if (safeQty < 1) {
    return { ok: false, error: `จำนวนของ "${tool.name}" ต้องอย่างน้อย 1 ${tool.unit}` };
  }
  if (tool.availableQty < safeQty) {
    return {
      ok: false,
      error: `สต็อก "${tool.name}" ไม่เพียงพอ (คงเหลือ ${tool.availableQty} ${tool.unit})`,
    };
  }

  if (returnMode === 'CONSUMABLE') {
    return {
      ok: true,
      updated: {
        ...tool,
        totalQty: Math.max(0, tool.totalQty - safeQty),
        availableQty: tool.availableQty - safeQty,
        lastUpdated: nowIso,
      },
    };
  }

  return {
    ok: true,
    updated: {
      ...tool,
      availableQty: tool.availableQty - safeQty,
      borrowedQty: tool.borrowedQty + safeQty,
      lastUpdated: nowIso,
    },
  };
}

/**
 * Generate a human-readable shared handover bill ID.
 */
export function buildHandoverBatchId(now: Date = new Date()): string {
  const year = now.getFullYear();
  const timeSuffix = String(now.getTime()).slice(-5);
  const rand = Math.random().toString(36).slice(2, 4).toUpperCase();
  return `HO-${year}-${timeSuffix}${rand}`;
}

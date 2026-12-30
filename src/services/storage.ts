import {
  ToolItem,
  CategoryItem,
  Vehicle,
  VehicleFault,
  VehicleFaultStatus,
  BorrowTransaction,
  PatientHandoverInfo,
  StockAlert,
  MonthlyStats,
  AppBranding,
} from '../types/inventory';
import {
  DEFAULT_APP_BRANDING,
  normalizeStoredBranding,
  validateBranding,
} from '../utils/branding';
import {
  INITIAL_TOOLS,
  INITIAL_TRANSACTIONS,
  INITIAL_ALERTS,
} from '../data/toolCatalog';
import { DEFAULT_CATEGORIES, resolveDefaultCategoryId } from '../data/categories';
import { INITIAL_VEHICLES } from '../data/vehicles';
import { CATEGORY_IMAGES, CATEGORY_PRESET_IMAGES } from './imageUtils';
import {
  applySyncMutation,
  type SyncMutation,
  type SyncStoreData,
} from '../utils/syncProtocol';
import { DEFAULT_ADMIN_PROFILE } from '../utils/adminAuth';
import { emitMutation, runAsRemoteUpdate, setSyncRevision } from './sync';
import { getTodayDateOnly } from '../utils/vehicleService';
import {
  buildHandoverBatchId,
  computeHandoverToolUpdate,
  getEffectivePatientItemType,
  validateHandoverSubmission,
  type HandoverCartItem,
} from '../utils/patientLoan';

const STORAGE_TOOLS_KEY = 'toolvault_inventory_tools_v2';
const STORAGE_CATEGORIES_KEY = 'toolvault_categories_v1';
const STORAGE_VEHICLES_KEY = 'toolvault_vehicles_v1';
const STORAGE_TRANSACTIONS_KEY = 'toolvault_transactions_v2';
const STORAGE_ALERTS_KEY = 'toolvault_alerts_v2';
const STORAGE_BORROWERS_KEY = 'toolvault_borrowers_v1';
const STORAGE_BRANDING_KEY = 'toolvault_app_branding_v1';
const STORAGE_READ_DERIVED_ALERTS_KEY = 'toolvault_read_derived_alerts_v1';

const SYNCED_STORAGE_KEYS = new Set([
  STORAGE_TOOLS_KEY,
  STORAGE_CATEGORIES_KEY,
  STORAGE_VEHICLES_KEY,
  STORAGE_TRANSACTIONS_KEY,
  STORAGE_ALERTS_KEY,
  STORAGE_BORROWERS_KEY,
  STORAGE_BRANDING_KEY,
  STORAGE_READ_DERIVED_ALERTS_KEY,
]);

// Default saved borrower directory for fast 1-click selection
const INITIAL_BORROWERS: string[] = [
  'ช่างสมชาย',
  'ช่างธีรเดช',
  'ช่างอนุชา',
  'QC วาสนา',
  'สมเกียรติ สิทธิคุณ',
  'มานพ มั่นคง',
  'กิตติศักดิ์ เจริญพร',
];

// Listeners for in-app real-time synchronization
type Listener = () => void;
const listeners = new Set<Listener>();
const appliedRemoteMutationIds = new Set<string>();

function notify() {
  listeners.forEach(fn => fn());
}

// Same-browser cross-tab fallback when localStorage updates in another tab
if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key && SYNCED_STORAGE_KEYS.has(event.key)) {
      notify();
    }
  });
}

export function subscribeToStore(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function needsBundledImage(imageUrl?: string): boolean {
  return !imageUrl || imageUrl.startsWith('/src/assets/images/');
}

function enrichToolImages(tools: ToolItem[]): ToolItem[] {
  return tools.map(t => {
    if (!needsBundledImage(t.imageUrl)) return t;
    const match = INITIAL_TOOLS.find(it => it.id === t.id || it.code === t.code);
    const lookupCategory = t.subCategory || t.category;
    return {
      ...t,
      imageUrl:
        match?.imageUrl ||
        CATEGORY_PRESET_IMAGES[lookupCategory] ||
        CATEGORY_IMAGES.powerCordless,
    };
  });
}

function normalizeToolsWithCategories(tools: ToolItem[], categories: CategoryItem[]): ToolItem[] {
  const safeCats = categories.length > 0 ? categories : DEFAULT_CATEGORIES;
  const catById = new Map(safeCats.map(c => [c.id, c]));

  return tools.map(t => {
    const existingById = t.categoryId ? catById.get(t.categoryId) : undefined;
    if (existingById) {
      return existingById.name === t.category ? t : { ...t, category: existingById.name };
    }
    const existingByName = safeCats.find(c => c.name === t.category);
    if (existingByName) {
      return { ...t, categoryId: existingByName.id, category: existingByName.name };
    }
    const mappedId = resolveDefaultCategoryId(t.category);
    const targetCat = catById.get(mappedId) || safeCats[0];
    return {
      ...t,
      subCategory: t.subCategory || t.category,
      categoryId: targetCat.id,
      category: targetCat.name,
    };
  });
}

/**
 * Returns initial/local store contents for one-time atomic server seeding.
 */
export function getSeedPayload(): Pick<
  SyncStoreData,
  'tools' | 'categories' | 'vehicles' | 'transactions' | 'alerts' | 'borrowers' | 'branding'
> {
  const categories = getCategories();
  return {
    tools: normalizeToolsWithCategories(getTools(), categories),
    categories,
    vehicles: getVehicles(),
    transactions: getTransactions(),
    alerts: getAlerts(),
    borrowers: getBorrowers(),
    branding: getBranding(),
  };
}

/**
 * Replace local store with an authoritative server snapshot without re-emitting mutations.
 */
export function applyRemoteSnapshot(data: SyncStoreData): void {
  runAsRemoteUpdate(() => {
    const categories =
      Array.isArray(data.categories) && data.categories.length > 0
        ? [...data.categories].sort((a, b) => a.sortOrder - b.sortOrder)
        : DEFAULT_CATEGORIES.map(c => ({ ...c }));
    const normalizedTools = normalizeToolsWithCategories(
      enrichToolImages(data.tools || []),
      categories
    );
    const vehicles = Array.isArray(data.vehicles) ? data.vehicles : [];

    localStorage.setItem(STORAGE_CATEGORIES_KEY, JSON.stringify(categories));
    localStorage.setItem(STORAGE_TOOLS_KEY, JSON.stringify(normalizedTools));
    localStorage.setItem(STORAGE_VEHICLES_KEY, JSON.stringify(vehicles));
    localStorage.setItem(STORAGE_TRANSACTIONS_KEY, JSON.stringify(data.transactions || []));
    localStorage.setItem(STORAGE_ALERTS_KEY, JSON.stringify(data.alerts || []));
    localStorage.setItem(STORAGE_BORROWERS_KEY, JSON.stringify(data.borrowers || []));
    localStorage.setItem(
      STORAGE_BRANDING_KEY,
      JSON.stringify(normalizeStoredBranding(data.branding))
    );
    setSyncRevision(data.revision);
    notify();
  });
}

/**
 * Apply an incoming idempotent delta mutation from another device without echoing it back.
 */
export function applyRemoteMutation(mutation: SyncMutation, revision: number): void {
  if (mutation.type === 'adminProfile:set') {
    setSyncRevision(revision);
    return;
  }

  runAsRemoteUpdate(() => {
    const currentCategories = getCategories();
    const currentState: SyncStoreData = {
      seeded: true,
      revision,
      tools: getTools(),
      categories: currentCategories,
      vehicles: getVehicles(),
      transactions: getTransactions(),
      alerts: getAlerts(),
      borrowers: getBorrowers(),
      branding: getBranding(),
      adminProfile: { ...DEFAULT_ADMIN_PROFILE },
      brandingUpdatedAt: '',
      borrowersUpdatedAt: '',
      adminProfileUpdatedAt: '',
    };

    const result = applySyncMutation(currentState, mutation, appliedRemoteMutationIds);
    if (!result.applied) {
      setSyncRevision(revision);
      return;
    }

    switch (mutation.type) {
      case 'tool:upsert':
      case 'tool:delete':
        localStorage.setItem(
          STORAGE_TOOLS_KEY,
          JSON.stringify(enrichToolImages(result.state.tools))
        );
        break;
      case 'category:upsert':
      case 'category:delete':
        localStorage.setItem(STORAGE_CATEGORIES_KEY, JSON.stringify(result.state.categories));
        localStorage.setItem(
          STORAGE_TOOLS_KEY,
          JSON.stringify(enrichToolImages(result.state.tools))
        );
        break;
      case 'vehicle:upsert':
      case 'vehicle:delete':
        localStorage.setItem(STORAGE_VEHICLES_KEY, JSON.stringify(result.state.vehicles));
        break;
      case 'transaction:upsert':
        localStorage.setItem(STORAGE_TRANSACTIONS_KEY, JSON.stringify(result.state.transactions));
        break;
      case 'alert:upsert':
      case 'alerts:markAllRead':
        localStorage.setItem(STORAGE_ALERTS_KEY, JSON.stringify(result.state.alerts));
        break;
      case 'borrowers:set':
        localStorage.setItem(STORAGE_BORROWERS_KEY, JSON.stringify(result.state.borrowers));
        break;
      case 'branding:set':
        localStorage.setItem(
          STORAGE_BRANDING_KEY,
          JSON.stringify(normalizeStoredBranding(result.state.branding))
        );
        break;
    }

    setSyncRevision(revision);
    notify();
  });
}

// ==========================================
// CATEGORIES CRUD (Real-time synced)
// ==========================================

export function getCategories(): CategoryItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_CATEGORIES_KEY);
    if (!raw) {
      const seeded = DEFAULT_CATEGORIES.map(c => ({ ...c }));
      localStorage.setItem(STORAGE_CATEGORIES_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return DEFAULT_CATEGORIES.map(c => ({ ...c }));
    }
    return [...parsed].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  } catch (err) {
    console.error('Failed to load categories:', err);
    return DEFAULT_CATEGORIES.map(c => ({ ...c }));
  }
}

export function addCategory(params: {
  name: string;
  description?: string;
}): { success: boolean; message: string; category?: CategoryItem } {
  const name = params.name.trim();
  if (!name) {
    return { success: false, message: 'กรุณากรอกชื่อหมวดหมู่' };
  }
  const current = getCategories();
  if (current.some(c => c.name.trim().toLowerCase() === name.toLowerCase())) {
    return { success: false, message: `มีหมวดหมู่ "${name}" อยู่แล้ว` };
  }
  const now = new Date().toISOString();
  const nextOrder = current.reduce((max, c) => Math.max(max, c.sortOrder || 0), 0) + 1;
  const newCategory: CategoryItem = {
    id: `cat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    description: (params.description || '').trim(),
    sortOrder: nextOrder,
    createdAt: now,
    updatedAt: now,
  };
  const updated = [...current, newCategory].sort((a, b) => a.sortOrder - b.sortOrder);
  localStorage.setItem(STORAGE_CATEGORIES_KEY, JSON.stringify(updated));
  emitMutation({ type: 'category:upsert', item: newCategory });
  notify();
  return { success: true, message: `เพิ่มหมวดหมู่ "${name}" เรียบร้อยแล้ว`, category: newCategory };
}

export function updateCategory(params: {
  id: string;
  name: string;
  description?: string;
}): { success: boolean; message: string; category?: CategoryItem } {
  const name = params.name.trim();
  if (!name) {
    return { success: false, message: 'กรุณากรอกชื่อหมวดหมู่' };
  }
  const current = getCategories();
  const idx = current.findIndex(c => c.id === params.id);
  if (idx === -1) {
    return { success: false, message: 'ไม่พบหมวดหมู่ที่ต้องการแก้ไข' };
  }
  if (
    current.some(
      c => c.id !== params.id && c.name.trim().toLowerCase() === name.toLowerCase()
    )
  ) {
    return { success: false, message: `มีหมวดหมู่ "${name}" อยู่แล้ว` };
  }

  const updatedCat: CategoryItem = {
    ...current[idx],
    name,
    description: params.description !== undefined ? params.description.trim() : current[idx].description,
    updatedAt: new Date().toISOString(),
  };

  const nextCats = [...current];
  nextCats[idx] = updatedCat;
  localStorage.setItem(STORAGE_CATEGORIES_KEY, JSON.stringify(nextCats));

  // Keep tool display labels synced locally immediately
  const nextTools = getTools().map(t =>
    t.categoryId === updatedCat.id ? { ...t, category: updatedCat.name } : t
  );
  localStorage.setItem(STORAGE_TOOLS_KEY, JSON.stringify(nextTools));

  emitMutation({ type: 'category:upsert', item: updatedCat });
  notify();
  return { success: true, message: `แก้ไขชื่อหมวดหมู่เป็น "${name}" แล้ว`, category: updatedCat };
}

export function deleteCategory(params: {
  id: string;
  fallbackCategoryId: string;
}): { success: boolean; message: string } {
  const current = getCategories();
  if (current.length <= 1) {
    return { success: false, message: 'ต้องมีหมวดหมู่อย่างน้อย 1 หมวดหมู่ในระบบ' };
  }
  const target = current.find(c => c.id === params.id);
  if (!target) {
    return { success: false, message: 'ไม่พบหมวดหมู่ที่ต้องการลบ' };
  }
  const remaining = current.filter(c => c.id !== params.id);
  const fallback =
    remaining.find(c => c.id === params.fallbackCategoryId) || remaining[0];

  const nextTools = getTools().map(t =>
    t.categoryId === params.id
      ? {
          ...t,
          categoryId: fallback.id,
          category: fallback.name,
          lastUpdated: new Date().toISOString(),
        }
      : t
  );

  localStorage.setItem(STORAGE_CATEGORIES_KEY, JSON.stringify(remaining));
  localStorage.setItem(STORAGE_TOOLS_KEY, JSON.stringify(nextTools));

  emitMutation({
    type: 'category:delete',
    itemId: params.id,
    fallbackCategoryId: fallback.id,
    fallbackCategoryName: fallback.name,
  });
  notify();
  return {
    success: true,
    message: `ลบหมวดหมู่ "${target.name}" และย้ายรายการไปยัง "${fallback.name}" แล้ว`,
  };
}

export function moveToolToCategory(toolId: string, targetCategoryId: string): {
  success: boolean;
  message: string;
} {
  const categories = getCategories();
  const targetCat = categories.find(c => c.id === targetCategoryId);
  if (!targetCat) {
    return { success: false, message: 'ไม่พบหมวดหมู่ปลายทาง' };
  }
  const tools = getTools();
  const idx = tools.findIndex(t => t.id === toolId);
  if (idx === -1) {
    return { success: false, message: 'ไม่พบอุปกรณ์ที่ต้องการย้าย' };
  }
  const updatedTool: ToolItem = {
    ...tools[idx],
    categoryId: targetCat.id,
    category: targetCat.name,
    lastUpdated: new Date().toISOString(),
  };
  tools[idx] = updatedTool;
  saveTools(tools);
  emitMutation({ type: 'tool:upsert', item: updatedTool });
  return {
    success: true,
    message: `ย้าย "${updatedTool.name}" ไปยังหมวดหมู่ "${targetCat.name}" แล้ว`,
  };
}

// ==========================================
// VEHICLES CRUD & FAULTS (Real-time synced)
// ==========================================

export function getVehicles(): Vehicle[] {
  try {
    const raw = localStorage.getItem(STORAGE_VEHICLES_KEY);
    if (!raw) {
      const seeded = INITIAL_VEHICLES.map(v => ({ ...v, faults: [...(v.faults || [])] }));
      localStorage.setItem(STORAGE_VEHICLES_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Failed to load vehicles:', err);
    return [];
  }
}

export function addVehicle(
  input: Omit<Vehicle, 'id' | 'lastUpdated' | 'faults'> & { faults?: VehicleFault[] }
): Vehicle {
  const vehicles = getVehicles();
  const newVehicle: Vehicle = {
    ...input,
    id: `veh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    faults: input.faults ? [...input.faults] : [],
    lastUpdated: new Date().toISOString(),
  };
  const updated = [newVehicle, ...vehicles];
  localStorage.setItem(STORAGE_VEHICLES_KEY, JSON.stringify(updated));
  emitMutation({ type: 'vehicle:upsert', item: newVehicle });
  notify();
  return newVehicle;
}

export function updateVehicle(updatedVehicle: Vehicle): void {
  const vehicles = getVehicles();
  const idx = vehicles.findIndex(v => v.id === updatedVehicle.id);
  if (idx === -1) return;
  const saved: Vehicle = {
    ...updatedVehicle,
    lastUpdated: new Date().toISOString(),
  };
  vehicles[idx] = saved;
  localStorage.setItem(STORAGE_VEHICLES_KEY, JSON.stringify(vehicles));
  emitMutation({ type: 'vehicle:upsert', item: saved });
  notify();
}

export function deleteVehicle(vehicleId: string): void {
  const updated = getVehicles().filter(v => v.id !== vehicleId);
  localStorage.setItem(STORAGE_VEHICLES_KEY, JSON.stringify(updated));
  emitMutation({ type: 'vehicle:delete', itemId: vehicleId });
  notify();
}

export function recordVehicleServiceDone(params: {
  vehicleId: string;
  serviceDate: string;
  serviceMileage: number;
  note?: string;
}): { success: boolean; message: string } {
  const vehicles = getVehicles();
  const idx = vehicles.findIndex(v => v.id === params.vehicleId);
  if (idx === -1) return { success: false, message: 'ไม่พบข้อมูลยานพาหนะ' };
  const target = vehicles[idx];
  const saved: Vehicle = {
    ...target,
    lastServiceDate: params.serviceDate || getTodayDateOnly(),
    lastServiceMileage: Math.max(0, Number(params.serviceMileage) || target.currentMileage),
    currentMileage: Math.max(target.currentMileage, Number(params.serviceMileage) || target.currentMileage),
    manualStatus: 'AUTO',
    notes: params.note !== undefined ? params.note : target.notes,
    lastUpdated: new Date().toISOString(),
  };
  vehicles[idx] = saved;
  localStorage.setItem(STORAGE_VEHICLES_KEY, JSON.stringify(vehicles));
  emitMutation({ type: 'vehicle:upsert', item: saved });
  notify();
  return { success: true, message: `บันทึกการเซอร์วิส ${saved.plateNumber} เรียบร้อยแล้ว` };
}

export function addVehicleFault(
  vehicleId: string,
  fault: Omit<VehicleFault, 'id'>
): { success: boolean; message: string } {
  const vehicles = getVehicles();
  const idx = vehicles.findIndex(v => v.id === vehicleId);
  if (idx === -1) return { success: false, message: 'ไม่พบข้อมูลยานพาหนะ' };
  const target = vehicles[idx];
  const newFault: VehicleFault = {
    ...fault,
    id: `flt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  };
  const saved: Vehicle = {
    ...target,
    faults: [newFault, ...(target.faults || [])],
    lastUpdated: new Date().toISOString(),
  };
  vehicles[idx] = saved;
  localStorage.setItem(STORAGE_VEHICLES_KEY, JSON.stringify(vehicles));
  emitMutation({ type: 'vehicle:upsert', item: saved });
  notify();
  return { success: true, message: `บันทึกอาการเสีย "${newFault.title}" แล้ว` };
}

export function updateVehicleFaultStatus(
  vehicleId: string,
  faultId: string,
  status: VehicleFaultStatus
): void {
  const vehicles = getVehicles();
  const idx = vehicles.findIndex(v => v.id === vehicleId);
  if (idx === -1) return;
  const target = vehicles[idx];
  const faults = (target.faults || []).map(f =>
    f.id === faultId
      ? {
          ...f,
          status,
          resolvedDate: status === 'RESOLVED' ? getTodayDateOnly() : undefined,
        }
      : f
  );
  const saved: Vehicle = {
    ...target,
    faults,
    lastUpdated: new Date().toISOString(),
  };
  vehicles[idx] = saved;
  localStorage.setItem(STORAGE_VEHICLES_KEY, JSON.stringify(vehicles));
  emitMutation({ type: 'vehicle:upsert', item: saved });
  notify();
}

export function deleteVehicleFault(vehicleId: string, faultId: string): void {
  const vehicles = getVehicles();
  const idx = vehicles.findIndex(v => v.id === vehicleId);
  if (idx === -1) return;
  const target = vehicles[idx];
  const saved: Vehicle = {
    ...target,
    faults: (target.faults || []).filter(f => f.id !== faultId),
    lastUpdated: new Date().toISOString(),
  };
  vehicles[idx] = saved;
  localStorage.setItem(STORAGE_VEHICLES_KEY, JSON.stringify(vehicles));
  emitMutation({ type: 'vehicle:upsert', item: saved });
  notify();
}

// ==========================================
// TOOLS CRUD
// ==========================================

export function getTools(): ToolItem[] {
  try {
    const categories = getCategories();
    const raw = localStorage.getItem(STORAGE_TOOLS_KEY);
    if (!raw) {
      const normalized = normalizeToolsWithCategories(INITIAL_TOOLS, categories);
      localStorage.setItem(STORAGE_TOOLS_KEY, JSON.stringify(normalized));
      return normalized;
    }
    const parsed: ToolItem[] = JSON.parse(raw);
    let updated = false;
    const enriched = parsed.map(t => {
      if (needsBundledImage(t.imageUrl)) {
        const match = INITIAL_TOOLS.find(it => it.id === t.id || it.code === t.code);
        const lookupCategory = t.subCategory || t.category;
        updated = true;
        return {
          ...t,
          imageUrl:
            match?.imageUrl ||
            CATEGORY_PRESET_IMAGES[lookupCategory] ||
            CATEGORY_IMAGES.powerCordless,
        };
      }
      return t;
    });
    const normalized = normalizeToolsWithCategories(enriched, categories);
    if (
      updated ||
      normalized.some((t, i) => t.categoryId !== parsed[i]?.categoryId || t.category !== parsed[i]?.category)
    ) {
      localStorage.setItem(STORAGE_TOOLS_KEY, JSON.stringify(normalized));
    }
    return normalized;
  } catch (err) {
    console.error('Failed to load tools:', err);
    return INITIAL_TOOLS;
  }
}

export function saveTools(tools: ToolItem[]): void {
  localStorage.setItem(STORAGE_TOOLS_KEY, JSON.stringify(tools));
  notify();
}

// Get transactions
export function getTransactions(): BorrowTransaction[] {
  try {
    const raw = localStorage.getItem(STORAGE_TRANSACTIONS_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_TRANSACTIONS_KEY, JSON.stringify(INITIAL_TRANSACTIONS));
      return INITIAL_TRANSACTIONS;
    }
    return JSON.parse(raw);
  } catch (err) {
    console.error('Failed to load transactions:', err);
    return INITIAL_TRANSACTIONS;
  }
}

export function saveTransactions(txs: BorrowTransaction[]): void {
  localStorage.setItem(STORAGE_TRANSACTIONS_KEY, JSON.stringify(txs));
  notify();
}

// Get alerts
export function getAlerts(): StockAlert[] {
  try {
    const raw = localStorage.getItem(STORAGE_ALERTS_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_ALERTS_KEY, JSON.stringify(INITIAL_ALERTS));
      return INITIAL_ALERTS;
    }
    return JSON.parse(raw);
  } catch (err) {
    console.error('Failed to load alerts:', err);
    return INITIAL_ALERTS;
  }
}

export function saveAlerts(alerts: StockAlert[]): void {
  localStorage.setItem(STORAGE_ALERTS_KEY, JSON.stringify(alerts));
  notify();
}

// Derived alert read state (stored per browser so dynamic alerts don't spam server sync)
export function getReadDerivedAlertIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_READ_DERIVED_ALERTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function markDerivedAlertAsRead(alertId: string): void {
  const set = new Set(getReadDerivedAlertIds());
  set.add(alertId);
  localStorage.setItem(STORAGE_READ_DERIVED_ALERTS_KEY, JSON.stringify(Array.from(set).slice(-300)));
  notify();
}

export function markAllDerivedAlertsAsRead(alertIds: string[]): void {
  const set = new Set(getReadDerivedAlertIds());
  alertIds.forEach(id => set.add(id));
  localStorage.setItem(STORAGE_READ_DERIVED_ALERTS_KEY, JSON.stringify(Array.from(set).slice(-300)));
  notify();
}

// Get saved borrowers list
export function getBorrowers(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_BORROWERS_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_BORROWERS_KEY, JSON.stringify(INITIAL_BORROWERS));
      return [...INITIAL_BORROWERS];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [...INITIAL_BORROWERS];
    }
    return parsed
      .filter((name): name is string => typeof name === 'string')
      .map(name => name.trim())
      .filter(Boolean);
  } catch (err) {
    console.error('Failed to load borrowers:', err);
    return [...INITIAL_BORROWERS];
  }
}

export function saveBorrowers(list: string[]): void {
  const cleaned: string[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    const trimmed = item.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      cleaned.push(trimmed);
    }
  }
  localStorage.setItem(STORAGE_BORROWERS_KEY, JSON.stringify(cleaned));
  emitMutation({ type: 'borrowers:set', items: cleaned });
  notify();
}

export function addBorrower(name: string): { success: boolean; message: string; list: string[] } {
  const trimmed = name.trim();
  const current = getBorrowers();
  if (!trimmed) {
    return { success: false, message: 'กรุณาใส่ชื่อผู้ยืม', list: current };
  }
  if (current.includes(trimmed)) {
    return { success: false, message: `มีชื่อ "${trimmed}" อยู่ในรายชื่อแล้ว`, list: current };
  }
  const updated = [...current, trimmed];
  saveBorrowers(updated);
  return { success: true, message: `บันทึกชื่อ "${trimmed}" เรียบร้อยแล้ว`, list: updated };
}

export function updateBorrower(
  oldName: string,
  newName: string
): { success: boolean; message: string; list: string[] } {
  const trimmed = newName.trim();
  const current = getBorrowers();
  if (!trimmed) {
    return { success: false, message: 'กรุณาใส่ชื่อผู้ยืม', list: current };
  }
  const index = current.indexOf(oldName);
  if (index === -1) {
    return { success: false, message: 'ไม่พบรายชื่อที่ต้องการแก้ไข', list: current };
  }
  if (trimmed !== oldName && current.includes(trimmed)) {
    return { success: false, message: `มีชื่อ "${trimmed}" อยู่ในรายชื่อแล้ว`, list: current };
  }
  const updated = [...current];
  updated[index] = trimmed;
  saveBorrowers(updated);
  return { success: true, message: `แก้ไขเป็น "${trimmed}" เรียบร้อยแล้ว`, list: updated };
}

export function deleteBorrower(name: string): string[] {
  const updated = getBorrowers().filter(item => item !== name);
  saveBorrowers(updated);
  return updated;
}

// Get app branding (name, badge, subtitle, logo)
export function getBranding(): AppBranding {
  try {
    const raw = localStorage.getItem(STORAGE_BRANDING_KEY);
    if (!raw) {
      return { ...DEFAULT_APP_BRANDING };
    }
    return normalizeStoredBranding(JSON.parse(raw));
  } catch (err) {
    console.error('Failed to load branding:', err);
    return { ...DEFAULT_APP_BRANDING };
  }
}

export function saveBranding(input: Partial<AppBranding>): {
  success: boolean;
  message: string;
  branding: AppBranding;
} {
  const result = validateBranding(input);
  if (!result.valid) {
    return {
      success: false,
      message: result.error || 'ข้อมูลไม่ถูกต้อง',
      branding: getBranding(),
    };
  }
  localStorage.setItem(STORAGE_BRANDING_KEY, JSON.stringify(result.normalized));
  emitMutation({ type: 'branding:set', value: result.normalized });
  notify();
  return {
    success: true,
    message: `บันทึกชื่อและโลโก้แอป "${result.normalized.appName}" เรียบร้อยแล้ว`,
    branding: result.normalized,
  };
}

export function resetBranding(): AppBranding {
  const defaults = { ...DEFAULT_APP_BRANDING };
  localStorage.removeItem(STORAGE_BRANDING_KEY);
  emitMutation({ type: 'branding:set', value: defaults });
  notify();
  return defaults;
}

export function markAlertAsRead(alertId: string): void {
  if (alertId.startsWith('drv-')) {
    markDerivedAlertAsRead(alertId);
    return;
  }
  let updatedAlert: StockAlert | null = null;
  const alerts = getAlerts().map(a => {
    if (a.id === alertId) {
      updatedAlert = { ...a, read: true };
      return updatedAlert;
    }
    return a;
  });
  saveAlerts(alerts);
  if (updatedAlert) {
    emitMutation({ type: 'alert:upsert', item: updatedAlert });
  }
}

export function markAllAlertsAsRead(derivedIds: string[] = []): void {
  const alerts = getAlerts().map(a => ({ ...a, read: true }));
  saveAlerts(alerts);
  emitMutation({ type: 'alerts:markAllRead' });
  if (derivedIds.length > 0) {
    markAllDerivedAlertsAsRead(derivedIds);
  }
}

export function pushAlert(alert: Omit<StockAlert, 'id' | 'timestamp' | 'read'>): StockAlert {
  const alerts = getAlerts();
  const newAlert: StockAlert = {
    ...alert,
    id: `alt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toISOString(),
    read: false,
  };
  const updated = [newAlert, ...alerts];
  saveAlerts(updated);
  emitMutation({ type: 'alert:upsert', item: newAlert });
  return newAlert;
}

function toIsoDate(input?: string, fallbackDaysFromNow = 0): string {
  if (input && input.trim()) {
    const trimmed = input.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return `${trimmed}T17:00:00.000Z`;
    }
    const parsed = Date.parse(trimmed);
    if (Number.isFinite(parsed)) {
      return new Date(parsed).toISOString();
    }
  }
  return new Date(Date.now() + fallbackDaysFromNow * 86400000).toISOString();
}

/**
 * Handle Borrow Operation with Stock deduction, borrow/return dates, and alert triggering
 */
export function executeBorrow(params: {
  toolId: string;
  staffName: string;
  qty?: number;
  staffId?: string;
  department?: string;
  phone?: string;
  borrowDate?: string;
  expectedReturnDate?: string;
  notes?: string;
  adminName?: string;
}): { success: boolean; message: string; transaction?: BorrowTransaction } {
  const tools = getTools();
  const index = tools.findIndex(t => t.id === params.toolId);

  if (index === -1) {
    return { success: false, message: 'ไม่พบอุปกรณ์ในฐานข้อมูล' };
  }

  const tool = tools[index];
  const borrowQty = params.qty && params.qty > 0 ? params.qty : 1;

  if (tool.availableQty < borrowQty) {
    return {
      success: false,
      message: `จำนวนพร้อมใช้งานไม่เพียงพอ (มีพร้อมใช้ ${tool.availableQty} ${tool.unit})`,
    };
  }

  const borrowIso = toIsoDate(params.borrowDate, 0);
  const returnIso = toIsoDate(params.expectedReturnDate, 7);

  if (Date.parse(returnIso.slice(0, 10)) < Date.parse(borrowIso.slice(0, 10))) {
    return {
      success: false,
      message: 'วันที่กำหนดคืนต้องไม่ก่อนวันที่เบิกอุปกรณ์',
    };
  }

  const updatedTool: ToolItem = {
    ...tool,
    availableQty: tool.availableQty - borrowQty,
    borrowedQty: tool.borrowedQty + borrowQty,
    lastUpdated: new Date().toISOString(),
  };

  tools[index] = updatedTool;
  saveTools(tools);
  emitMutation({ type: 'tool:upsert', item: updatedTool });

  const newTx: BorrowTransaction = {
    id: `TX-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`,
    toolId: tool.id,
    toolCode: tool.code,
    toolName: tool.name,
    type: 'BORROW',
    qty: borrowQty,
    staffName: params.staffName.trim(),
    staffId: params.staffId || 'EMP-GENERAL',
    department: params.department || 'ฝ่ายปฏิบัติการ/ช่าง',
    phone: params.phone || '-',
    borrowDate: borrowIso,
    expectedReturnDate: returnIso,
    status: 'ACTIVE',
    notes: params.notes || 'เบิกใช้งานด่วน',
    adminName: params.adminName || 'เจ้าหน้าที่คลัง',
  };

  const transactions = [newTx, ...getTransactions()];
  saveTransactions(transactions);
  emitMutation({ type: 'transaction:upsert', item: newTx });

  pushAlert({
    toolId: tool.id,
    toolCode: tool.code,
    toolName: tool.name,
    type: 'BORROWED',
    title: `เบิกอุปกรณ์: ${tool.name} (${borrowQty} ${tool.unit})`,
    message: `${newTx.staffName} (${newTx.department}) เบิกไปใช้งาน กำหนดคืน ${new Date(newTx.expectedReturnDate).toLocaleDateString('th-TH')}`,
    severity: 'info',
  });

  if (updatedTool.availableQty <= updatedTool.minThreshold) {
    pushAlert({
      toolId: tool.id,
      toolCode: tool.code,
      toolName: tool.name,
      type: 'LOW_STOCK',
      title:
        updatedTool.availableQty === 0
          ? `สต็อกหมดคลัง! (${tool.name})`
          : `สต็อกเหลือน้อยต่ำกว่าเกณฑ์ (${tool.name})`,
      message: `คงเหลือพร้อมใช้งานเพียง ${updatedTool.availableQty} ${tool.unit} (เกณฑ์แจ้งเตือน: ${tool.minThreshold} ${tool.unit})`,
      severity: updatedTool.availableQty === 0 ? 'danger' : 'warning',
    });
  }

  return { success: true, message: `เบิกอุปกรณ์ ${tool.name} สำเร็จ`, transaction: newTx };
}

/**
 * Handle Return Operation with Stock replenishment
 */
export function executeReturn(params: {
  transactionId: string;
  conditionOnReturn: string;
  adminName: string;
  returnToMaintenance?: boolean;
}): { success: boolean; message: string } {
  const transactions = getTransactions();
  const txIndex = transactions.findIndex(t => t.id === params.transactionId);

  if (txIndex === -1) {
    return { success: false, message: 'ไม่พบประวัติรายการยืมนี้' };
  }

  const tx = transactions[txIndex];
  if (tx.status === 'RETURNED') {
    return { success: false, message: 'รายการนี้ได้รับการส่งคืนไปแล้ว' };
  }
  if (tx.status === 'DISPENSED' || tx.type === 'DISPENSE' || tx.returnMode === 'CONSUMABLE') {
    return { success: false, message: 'รายการนี้เป็นวัสดุสิ้นเปลืองแบบไม่ต้องคืน ไม่สามารถรับคืนได้' };
  }

  const tools = getTools();
  const toolIndex = tools.findIndex(t => t.id === tx.toolId);

  if (toolIndex !== -1) {
    const tool = tools[toolIndex];
    const newBorrowedQty = Math.max(0, tool.borrowedQty - tx.qty);
    let updatedTool: ToolItem;

    if (params.returnToMaintenance) {
      updatedTool = {
        ...tool,
        borrowedQty: newBorrowedQty,
        maintenanceQty: tool.maintenanceQty + tx.qty,
        lastUpdated: new Date().toISOString(),
      };
      tools[toolIndex] = updatedTool;
      saveTools(tools);
      emitMutation({ type: 'tool:upsert', item: updatedTool });
      pushAlert({
        toolId: tool.id,
        toolCode: tool.code,
        toolName: tool.name,
        type: 'MAINTENANCE',
        title: `ส่งอุปกรณ์เข้าซ่อมบำรุง (${tool.name})`,
        message: `${tool.name} จำนวน ${tx.qty} ${tool.unit} ส่งซ่อมบำรุงเนื่องจาก: ${params.conditionOnReturn}`,
        severity: 'warning',
      });
    } else {
      updatedTool = {
        ...tool,
        borrowedQty: newBorrowedQty,
        availableQty: tool.availableQty + tx.qty,
        lastUpdated: new Date().toISOString(),
      };
      tools[toolIndex] = updatedTool;
      saveTools(tools);
      emitMutation({ type: 'tool:upsert', item: updatedTool });
    }
  }

  const updatedTx: BorrowTransaction = {
    ...tx,
    status: 'RETURNED',
    actualReturnDate: new Date().toISOString(),
    conditionOnReturn: params.conditionOnReturn,
  };
  transactions[txIndex] = updatedTx;
  saveTransactions(transactions);
  emitMutation({ type: 'transaction:upsert', item: updatedTx });

  return { success: true, message: `รับคืนอุปกรณ์ ${tx.toolName} เรียบร้อยแล้ว` };
}

/**
 * Atomically process a mixed batch handover cart for "ป่วยให้ยืม"
 * (supports both RETURNABLE temporary loans and CONSUMABLE permanent handouts).
 */
export function executeBatchHandover(params: {
  items: HandoverCartItem[];
  patientInfo: PatientHandoverInfo;
  borrowDate?: string;
  adminName?: string;
}): {
  success: boolean;
  message: string;
  batchId?: string;
  transactions?: BorrowTransaction[];
} {
  const validation = validateHandoverSubmission({
    items: params.items,
    patientInfo: params.patientInfo,
    borrowDate: params.borrowDate,
  });
  if (!validation.valid) {
    return { success: false, message: validation.error || 'ข้อมูลการส่งมอบไม่ครบถ้วน' };
  }

  const tools = getTools();
  const toolIndexMap = new Map(tools.map((t, i) => [t.id, i]));
  const nowIso = new Date().toISOString();
  const borrowIso = toIsoDate(params.borrowDate, 0);
  const batchId = buildHandoverBatchId(new Date());

  // Validate stock for all items before mutating anything
  const stagedToolUpdates: Array<{ index: number; updated: ToolItem }> = [];
  for (const cartItem of params.items) {
    const idx = toolIndexMap.get(cartItem.toolId);
    if (idx === undefined) {
      return { success: false, message: `ไม่พบรายการ "${cartItem.toolName}" ในคลัง` };
    }
    const tool = tools[idx];
    const mode = cartItem.patientItemType || getEffectivePatientItemType(tool);
    const calc = computeHandoverToolUpdate(tool, cartItem.qty, mode, nowIso);
    if (!calc.ok || !calc.updated) {
      return { success: false, message: calc.error || `ไม่สามารถตัดสต็อก "${tool.name}" ได้` };
    }
    stagedToolUpdates.push({ index: idx, updated: calc.updated });
  }

  const patientInfoClean: PatientHandoverInfo = {
    patientName: params.patientInfo.patientName.trim(),
    symptoms: params.patientInfo.symptoms.trim(),
    recipientName: params.patientInfo.recipientName.trim(),
    contactPhone: params.patientInfo.contactPhone.trim(),
  };

  // Apply stock updates
  const nextTools = [...tools];
  for (const entry of stagedToolUpdates) {
    nextTools[entry.index] = entry.updated;
  }
  saveTools(nextTools);
  for (const entry of stagedToolUpdates) {
    emitMutation({ type: 'tool:upsert', item: entry.updated });
  }

  // Create one transaction per cart line with shared batchId and patientInfo
  const year = new Date().getFullYear();
  const timeStamp = Date.now().toString().slice(-6);
  const createdTxs: BorrowTransaction[] = params.items.map((cartItem, i) => {
    const tool = stagedToolUpdates[i].updated;
    const mode = cartItem.patientItemType || getEffectivePatientItemType(tool);
    const isConsumable = mode === 'CONSUMABLE';
    const expectedReturnIso =
      !isConsumable && cartItem.expectedReturnDate && cartItem.expectedReturnDate.trim()
        ? toIsoDate(cartItem.expectedReturnDate, 0)
        : '';
    const rand = Math.random().toString(36).slice(2, 5).toUpperCase();
    const noteParts = [`ผู้ป่วย: ${patientInfoClean.patientName}`];
    if (patientInfoClean.symptoms) {
      noteParts.push(`อาการ: ${patientInfoClean.symptoms}`);
    }
    noteParts.push(isConsumable ? 'ไม่ต้องคืน (ตัดสต็อกถาวร)' : 'ยืมชั่วคราว (ต้องคืน)');

    return {
      id: `TX-${year}-${timeStamp}-${i + 1}${rand}`,
      toolId: tool.id,
      toolCode: tool.code,
      toolName: tool.name,
      type: isConsumable ? 'DISPENSE' : 'BORROW',
      qty: Math.floor(Number(cartItem.qty) || 1),
      staffName: patientInfoClean.recipientName,
      staffId: batchId,
      department: `ผู้ป่วย: ${patientInfoClean.patientName}`,
      phone: patientInfoClean.contactPhone,
      borrowDate: borrowIso,
      expectedReturnDate: expectedReturnIso,
      status: isConsumable ? 'DISPENSED' : 'ACTIVE',
      returnMode: mode,
      batchId,
      patientInfo: patientInfoClean,
      notes: noteParts.join(' • '),
      adminName: params.adminName || 'ผู้ดูแลคลัง (Admin)',
    };
  });

  const nextTransactions = [...createdTxs, ...getTransactions()];
  saveTransactions(nextTransactions);
  for (const tx of createdTxs) {
    emitMutation({ type: 'transaction:upsert', item: tx });
  }

  // Push summary alert (info) + LOW_STOCK alerts only if below threshold (NO overdue alerts)
  const returnableCount = createdTxs.filter(t => t.returnMode === 'RETURNABLE').length;
  const consumableCount = createdTxs.filter(t => t.returnMode === 'CONSUMABLE').length;
  pushAlert({
    toolId: createdTxs[0].toolId,
    toolCode: batchId,
    toolName: `ส่งมอบผู้ป่วย: ${patientInfoClean.patientName}`,
    type: 'BORROWED',
    title: `ส่งมอบหมวดป่วยให้ยืม (${batchId})`,
    message: `ผู้ป่วย ${patientInfoClean.patientName} • ผู้มารับ ${patientInfoClean.recipientName} (${patientInfoClean.contactPhone}) • ต้องคืน ${returnableCount} รายการ, ไม่ต้องคืน ${consumableCount} รายการ`,
    severity: 'info',
  });

  for (const entry of stagedToolUpdates) {
    const updatedTool = entry.updated;
    if (updatedTool.availableQty <= updatedTool.minThreshold) {
      pushAlert({
        toolId: updatedTool.id,
        toolCode: updatedTool.code,
        toolName: updatedTool.name,
        type: 'LOW_STOCK',
        title:
          updatedTool.availableQty === 0
            ? `สต็อกหมดคลัง! (${updatedTool.name})`
            : `สต็อกเหลือน้อยต่ำกว่าเกณฑ์ (${updatedTool.name})`,
        message: `คงเหลือพร้อมใช้งานเพียง ${updatedTool.availableQty} ${updatedTool.unit} (เกณฑ์แจ้งเตือน: ${updatedTool.minThreshold} ${updatedTool.unit})`,
        severity: updatedTool.availableQty === 0 ? 'danger' : 'warning',
      });
    }
  }

  return {
    success: true,
    message: `บันทึกการส่งมอบ ${batchId} (${createdTxs.length} รายการ) เรียบร้อยแล้ว`,
    batchId,
    transactions: createdTxs,
  };
}

/**
 * Add new Tool to Inventory (Back-office)
 */
export function addTool(newTool: Omit<ToolItem, 'id' | 'lastUpdated'>): ToolItem {
  const categories = getCategories();
  const matchedCat =
    categories.find(c => c.id === newTool.categoryId) ||
    categories.find(c => c.name === newTool.category) ||
    categories[0];

  const tools = getTools();
  const id = `tool-${Date.now()}`;
  const tool: ToolItem = {
    ...newTool,
    id,
    categoryId: matchedCat.id,
    category: matchedCat.name,
    lastUpdated: new Date().toISOString(),
  };

  const updated = [tool, ...tools];
  saveTools(updated);
  emitMutation({ type: 'tool:upsert', item: tool });
  return tool;
}

/**
 * Update existing tool details (Back-office)
 */
export function updateTool(updatedTool: ToolItem): void {
  const categories = getCategories();
  const matchedCat =
    categories.find(c => c.id === updatedTool.categoryId) ||
    categories.find(c => c.name === updatedTool.category) ||
    categories[0];

  const tools = getTools();
  const index = tools.findIndex(t => t.id === updatedTool.id);
  if (index !== -1) {
    const saved: ToolItem = {
      ...updatedTool,
      categoryId: matchedCat.id,
      category: matchedCat.name,
      lastUpdated: new Date().toISOString(),
    };
    tools[index] = saved;
    saveTools(tools);
    emitMutation({ type: 'tool:upsert', item: saved });
  }
}

/**
 * Delete tool from Inventory (Back-office)
 */
export function deleteTool(toolId: string): void {
  const tools = getTools();
  const updated = tools.filter(t => t.id !== toolId);
  saveTools(updated);
  emitMutation({ type: 'tool:delete', itemId: toolId });
}

/**
 * Compute monthly statistics and metrics
 */
export function calculateMonthlyStats(): MonthlyStats {
  const txs = getTransactions();
  const tools = getTools();

  const borrows = txs.filter(t => t.type === 'BORROW');
  const returns = txs.filter(t => t.status === 'RETURNED');
  const activeBorrows = txs.filter(t => t.status === 'ACTIVE' || t.status === 'OVERDUE');
  const overdueBorrows = txs.filter(t => t.status === 'OVERDUE');

  const toolCountMap: Record<string, { name: string; code: string; count: number }> = {};
  borrows.forEach(b => {
    if (!toolCountMap[b.toolId]) {
      toolCountMap[b.toolId] = { name: b.toolName, code: b.toolCode, count: 0 };
    }
    toolCountMap[b.toolId].count += b.qty;
  });

  const topTools = Object.values(toolCountMap)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const catMap: Record<string, number> = {};
  tools.forEach(t => {
    catMap[t.category] = (catMap[t.category] || 0) + t.totalQty;
  });

  const totalAllItems = tools.reduce((sum, t) => sum + t.totalQty, 0) || 1;
  const categoryDistribution = Object.entries(catMap).map(([category, count]) => ({
    category,
    count,
    percentage: Math.round((count / totalAllItems) * 100),
  }));

  const completedReturns = txs.filter(
    t => t.status === 'RETURNED' && t.actualReturnDate && t.expectedReturnDate
  );
  let onTimeCount = 0;
  completedReturns.forEach(t => {
    if (new Date(t.actualReturnDate!).getTime() <= new Date(t.expectedReturnDate).getTime() + 86400000) {
      onTimeCount++;
    }
  });

  const complianceRate =
    completedReturns.length > 0 ? Math.round((onTimeCount / completedReturns.length) * 100) : 94;

  return {
    month: '2026-12',
    monthName: 'ธันวาคม 2026',
    totalBorrows: borrows.length,
    totalReturns: returns.length,
    activeBorrows: activeBorrows.length,
    overdueCount: overdueBorrows.length,
    topTools,
    categoryDistribution,
    complianceRate,
  };
}

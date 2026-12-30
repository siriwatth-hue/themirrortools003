export type ToolCategory = string;

export interface CategoryItem {
  id: string;
  name: string;
  description?: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export type ToolStatus = 'พร้อมใช้งาน' | 'สต็อกต่ำ' | 'ถูกยืมทั้งหมด' | 'ส่งซ่อมบำรุง';

export type PatientItemType = 'RETURNABLE' | 'CONSUMABLE';

export interface PatientHandoverInfo {
  patientName: string;
  symptoms: string;
  recipientName: string;
  contactPhone: string;
}

export interface ToolItem {
  id: string;
  code: string; // e.g. "TL-EL-001"
  name: string;
  category: ToolCategory; // display name synced with CategoryItem.name
  categoryId?: string; // stable reference to CategoryItem.id
  subCategory?: string; // optional preserved workshop group (e.g. Power & Cordless)
  patientItemType?: PatientItemType; // used for "ป่วยให้ยืม" (RETURNABLE vs CONSUMABLE)
  brand: string;
  model: string;
  serialNumber?: string;
  location: string; // e.g. "ตู้ A-02 / ชั้น 3"
  totalQty: number;
  availableQty: number;
  borrowedQty: number;
  maintenanceQty: number;
  minThreshold: number;
  unit: string; // ชิ้น, ตัว, ชุด, เครื่อง
  condition: 'ดีเยี่ยม (100%)' | 'พร้อมใช้งานปกติ' | 'มีรอยการใช้งาน' | 'รอส่งซ่อม';
  notes?: string;
  imageUrl?: string;
  lastUpdated: string;
}

export type TransactionType = 'BORROW' | 'RETURN' | 'RESTOCK' | 'MAINTENANCE' | 'DISPENSE';

export interface BorrowTransaction {
  id: string;
  toolId: string;
  toolCode: string;
  toolName: string;
  type: TransactionType;
  qty: number;
  staffName: string;
  staffId: string;
  department: string;
  phone: string;
  borrowDate: string; // ISO string
  expectedReturnDate: string; // ISO string (empty string if no due date)
  actualReturnDate?: string;
  status: 'ACTIVE' | 'RETURNED' | 'OVERDUE' | 'DISPENSED';
  returnMode?: PatientItemType; // RETURNABLE (tracked) or CONSUMABLE (permanent handover)
  batchId?: string; // shared handover bill id (e.g. "HO-2026-0001")
  patientInfo?: PatientHandoverInfo; // attached for patient loan handovers
  conditionOnReturn?: string;
  notes?: string;
  adminName: string;
  googleSynced?: boolean;
}

export interface StockAlert {
  id: string;
  toolId: string;
  toolCode: string;
  toolName: string;
  type: 'BORROWED' | 'LOW_STOCK' | 'DUE_SOON' | 'OVERDUE' | 'MAINTENANCE' | 'VEHICLE';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  severity: 'info' | 'warning' | 'danger';
  vehicleId?: string;
  derived?: boolean;
}

export type VehicleFaultSeverity = 'LOW' | 'MEDIUM' | 'HIGH';
export type VehicleFaultStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
export type VehicleManualStatus = 'AUTO' | 'IN_SERVICE' | 'BROKEN';
export type VehicleStatusColor = 'GREEN' | 'YELLOW' | 'RED';

export interface VehicleFault {
  id: string;
  title: string;
  description: string;
  severity: VehicleFaultSeverity;
  reportedDate: string; // YYYY-MM-DD
  status: VehicleFaultStatus;
  resolvedDate?: string;
}

export interface Vehicle {
  id: string;
  plateNumber: string; // e.g. "กข 1234 เชียงใหม่"
  name: string;        // e.g. "รถกระบะกู้ภัย Isuzu D-Max"
  type: string;        // e.g. "รถกระบะ / รถตู้ / รถกู้ชีพ"
  department?: string;
  lastServiceDate: string;       // YYYY-MM-DD
  lastServiceMileage: number;    // km
  currentMileage: number;        // km
  serviceIntervalMonths: number; // every X months
  serviceIntervalKm: number;     // every X km
  reminderDaysBefore: number;    // alert X days before due
  reminderKmBefore: number;      // alert X km before due
  manualStatus?: VehicleManualStatus;
  faults: VehicleFault[];
  notes?: string;
  lastUpdated: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: 'ADMIN' | 'STAFF';
  department: string;
  employeeId?: string;
  avatarUrl?: string;
}

export interface InternalAccount {
  uid: string;
  displayName: string;
  employeeId: string;
  email: string;
  department: string;
  role: 'ADMIN' | 'STAFF';
  pinHash: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminActivityRecord {
  id: string;
  fromUid: string;
  fromName: string;
  toUid: string;
  toName: string;
  action: 'PROMOTE_ADMIN' | 'DEMOTE_ADMIN' | 'CREATE_USER' | 'UPDATE_PIN' | 'DELETE_USER';
  note?: string;
  timestamp: string;
}

export interface MonthlyStats {
  month: string; // e.g. "2026-11"
  monthName: string; // e.g. "พฤศจิกายน 2026"
  totalBorrows: number;
  totalReturns: number;
  activeBorrows: number;
  overdueCount: number;
  topTools: { name: string; code: string; count: number }[];
  categoryDistribution: { category: string; count: number; percentage: number }[];
  complianceRate: number; // % returned on time
}

export interface AppBranding {
  appName: string;
  badgeText: string;
  subtitle: string;
  logoUrl: string;
}

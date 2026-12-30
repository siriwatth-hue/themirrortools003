import React, { useMemo, useState } from 'react';
import {
  Car,
  PlusCircle,
  Search,
  Wrench,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Edit2,
  Trash2,
  X,
  Gauge,
  Calendar,
  Bell,
  Save,
  ShieldAlert,
} from 'lucide-react';
import type {
  Vehicle,
  VehicleFaultSeverity,
  VehicleFaultStatus,
  VehicleManualStatus,
  VehicleStatusColor,
} from '../types/inventory';
import {
  addVehicle,
  updateVehicle,
  deleteVehicle,
  recordVehicleServiceDone,
  addVehicleFault,
  updateVehicleFaultStatus,
  deleteVehicleFault,
} from '../services/storage';
import {
  calculateVehicleServiceStatus,
  getTodayDateOnly,
} from '../utils/vehicleService';

interface VehiclesViewProps {
  vehicles: Vehicle[];
  onSuccess: (message: string) => void;
}

const STATUS_BADGE_MAP: Record<
  VehicleStatusColor,
  { border: string; badge: string; bar: string; dot: string }
> = {
  GREEN: {
    border: 'border-l-emerald-500 border-emerald-200',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    bar: 'bg-emerald-500',
    dot: 'bg-emerald-500',
  },
  YELLOW: {
    border: 'border-l-amber-400 border-amber-200',
    badge: 'bg-amber-100 text-amber-900 border-amber-300',
    bar: 'bg-amber-400',
    dot: 'bg-amber-400',
  },
  RED: {
    border: 'border-l-rose-500 border-rose-200',
    badge: 'bg-rose-100 text-rose-800 border-rose-200',
    bar: 'bg-rose-500',
    dot: 'bg-rose-500',
  },
};

const FAULT_STATUS_LABEL: Record<VehicleFaultStatus, string> = {
  OPEN: 'รอซ่อม',
  IN_PROGRESS: 'กำลังซ่อม',
  RESOLVED: 'ซ่อมเสร็จแล้ว',
};

const FAULT_SEVERITY_LABEL: Record<VehicleFaultSeverity, string> = {
  LOW: 'เล็กน้อย',
  MEDIUM: 'ปานกลาง',
  HIGH: 'เร่งด่วน/อันตราย',
};

const MANUAL_STATUS_LABEL: Record<VehicleManualStatus, string> = {
  AUTO: 'คำนวณอัตโนมัติ',
  IN_SERVICE: 'อยู่ระหว่างเซอร์วิส (เหลือง)',
  BROKEN: 'ชำรุด/งดใช้งาน (แดง)',
};

function formatThaiDate(dateStr: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr || '');
  if (!m) return dateStr || '-';
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toLocaleDateString('th-TH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

interface VehicleFormState {
  name: string;
  plateNumber: string;
  type: string;
  department: string;
  lastServiceDate: string;
  lastServiceMileage: number;
  currentMileage: number;
  serviceIntervalMonths: number;
  serviceIntervalKm: number;
  reminderDaysBefore: number;
  reminderKmBefore: number;
  manualStatus: VehicleManualStatus;
  notes: string;
}

function makeDefaultVehicleForm(): VehicleFormState {
  return {
    name: '',
    plateNumber: '',
    type: 'รถกระบะบรรทุก',
    department: '',
    lastServiceDate: getTodayDateOnly(),
    lastServiceMileage: 0,
    currentMileage: 0,
    serviceIntervalMonths: 6,
    serviceIntervalKm: 10000,
    reminderDaysBefore: 7,
    reminderKmBefore: 1000,
    manualStatus: 'AUTO',
    notes: '',
  };
}

export const VehiclesView: React.FC<VehiclesViewProps> = ({ vehicles, onSuccess }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [colorFilter, setColorFilter] = useState<'ALL' | VehicleStatusColor>('ALL');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  // Add / Edit modal
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [formState, setFormState] = useState<VehicleFormState>(() => makeDefaultVehicleForm());
  const [formError, setFormError] = useState<string | null>(null);

  // Quick Service Done modal
  const [serviceTarget, setServiceTarget] = useState<Vehicle | null>(null);
  const [serviceDate, setServiceDate] = useState(getTodayDateOnly());
  const [serviceMileage, setServiceMileage] = useState(0);
  const [serviceNote, setServiceNote] = useState('');

  // Fault log modal
  const [faultTargetId, setFaultTargetId] = useState<string | null>(null);
  const [faultTitle, setFaultTitle] = useState('');
  const [faultSeverity, setFaultSeverity] = useState<VehicleFaultSeverity>('MEDIUM');
  const [faultDate, setFaultDate] = useState(getTodayDateOnly());
  const [faultDesc, setFaultDesc] = useState('');

  const faultTarget = useMemo(
    () => vehicles.find(v => v.id === faultTargetId) || null,
    [vehicles, faultTargetId]
  );

  const evaluatedList = useMemo(() => {
    const today = getTodayDateOnly();
    return vehicles.map(vehicle => ({
      vehicle,
      eval: calculateVehicleServiceStatus(vehicle, today),
    }));
  }, [vehicles]);

  const counts = useMemo(() => {
    return {
      ALL: evaluatedList.length,
      GREEN: evaluatedList.filter(x => x.eval.statusColor === 'GREEN').length,
      YELLOW: evaluatedList.filter(x => x.eval.statusColor === 'YELLOW').length,
      RED: evaluatedList.filter(x => x.eval.statusColor === 'RED').length,
    };
  }, [evaluatedList]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return evaluatedList.filter(({ vehicle, eval: ev }) => {
      const matchColor = colorFilter === 'ALL' || ev.statusColor === colorFilter;
      const matchSearch =
        !q ||
        vehicle.name.toLowerCase().includes(q) ||
        vehicle.plateNumber.toLowerCase().includes(q) ||
        (vehicle.department || '').toLowerCase().includes(q) ||
        vehicle.type.toLowerCase().includes(q);
      return matchColor && matchSearch;
    });
  }, [evaluatedList, colorFilter, searchQuery]);

  const openAddModal = () => {
    setEditingVehicle(null);
    setFormState(makeDefaultVehicleForm());
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditModal = (v: Vehicle) => {
    setEditingVehicle(v);
    setFormState({
      name: v.name,
      plateNumber: v.plateNumber,
      type: v.type,
      department: v.department || '',
      lastServiceDate: v.lastServiceDate,
      lastServiceMileage: v.lastServiceMileage,
      currentMileage: v.currentMileage,
      serviceIntervalMonths: v.serviceIntervalMonths,
      serviceIntervalKm: v.serviceIntervalKm,
      reminderDaysBefore: v.reminderDaysBefore,
      reminderKmBefore: v.reminderKmBefore,
      manualStatus: v.manualStatus || 'AUTO',
      notes: v.notes || '',
    });
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleSaveVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!formState.name.trim() || !formState.plateNumber.trim()) {
      setFormError('กรุณากรอกชื่อรถและทะเบียนรถให้ครบถ้วน');
      return;
    }

    const payload = {
      name: formState.name.trim(),
      plateNumber: formState.plateNumber.trim(),
      type: formState.type.trim() || 'รถยนต์',
      department: formState.department.trim(),
      lastServiceDate: formState.lastServiceDate || getTodayDateOnly(),
      lastServiceMileage: Math.max(0, Number(formState.lastServiceMileage) || 0),
      currentMileage: Math.max(0, Number(formState.currentMileage) || 0),
      serviceIntervalMonths: Math.max(1, Number(formState.serviceIntervalMonths) || 6),
      serviceIntervalKm: Math.max(100, Number(formState.serviceIntervalKm) || 10000),
      reminderDaysBefore: Math.max(0, Number(formState.reminderDaysBefore) || 0),
      reminderKmBefore: Math.max(0, Number(formState.reminderKmBefore) || 0),
      manualStatus: formState.manualStatus,
      notes: formState.notes.trim(),
    };

    if (editingVehicle) {
      updateVehicle({
        ...editingVehicle,
        ...payload,
      });
      onSuccess(`แก้ไขข้อมูลรถ ${payload.plateNumber} เรียบร้อยแล้ว`);
    } else {
      addVehicle(payload);
      onSuccess(`เพิ่มยานพาหนะ ${payload.plateNumber} เรียบร้อยแล้ว`);
    }
    setIsFormOpen(false);
  };

  const handleDeleteVehicle = (v: Vehicle) => {
    if (pendingDeleteId !== v.id) {
      setPendingDeleteId(v.id);
      return;
    }
    deleteVehicle(v.id);
    setPendingDeleteId(null);
    onSuccess(`ลบยานพาหนะ ${v.plateNumber} ออกจากระบบแล้ว`);
  };

  const openServiceDoneModal = (v: Vehicle) => {
    setServiceTarget(v);
    setServiceDate(getTodayDateOnly());
    setServiceMileage(v.currentMileage);
    setServiceNote(v.notes || '');
  };

  const handleConfirmServiceDone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceTarget) return;
    const res = recordVehicleServiceDone({
      vehicleId: serviceTarget.id,
      serviceDate,
      serviceMileage,
      note: serviceNote,
    });
    if (res.success) {
      onSuccess(res.message);
      setServiceTarget(null);
    }
  };

  const handleAddFault = (e: React.FormEvent) => {
    e.preventDefault();
    if (!faultTarget || !faultTitle.trim()) return;
    const res = addVehicleFault(faultTarget.id, {
      title: faultTitle.trim(),
      description: faultDesc.trim(),
      severity: faultSeverity,
      status: 'OPEN',
      reportedDate: faultDate || getTodayDateOnly(),
    });
    if (res.success) {
      setFaultTitle('');
      setFaultDesc('');
      setFaultSeverity('MEDIUM');
      setFaultDate(getTodayDateOnly());
      onSuccess(res.message);
    }
  };

  const handleChangeFaultStatus = (faultId: string, nextStatus: VehicleFaultStatus) => {
    if (!faultTarget) return;
    updateVehicleFaultStatus(faultTarget.id, faultId, nextStatus);
    onSuccess(`อัปเดตสถานะงานซ่อมเป็น "${FAULT_STATUS_LABEL[nextStatus]}" แล้ว`);
  };

  const handleDeleteFault = (faultId: string) => {
    if (!faultTarget) return;
    deleteVehicleFault(faultTarget.id, faultId);
    onSuccess('ลบบันทึกอาการเสียแล้ว');
  };

  return (
    <div className="space-y-4">
      {/* Header & KPI Strip */}
      <div className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Car className="w-5 h-5 text-amber-600" />
              <span>จัดการยานพาหนะและรอบเซอร์วิส</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              คำนวณรอบเช็กระยะอัตโนมัติจากวันที่และเลขไมล์ พร้อมบันทึกอาการเสียและสีสถานะ
            </p>
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2.5 rounded-2xl text-sm shadow-sm transition-all active:scale-95 shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            <span>+ เพิ่มยานพาหนะ</span>
          </button>
        </div>

        {/* Status Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => setColorFilter('ALL')}
            className={`text-left p-3.5 rounded-2xl border transition-all ${
              colorFilter === 'ALL'
                ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
            }`}
          >
            <div className="text-xs opacity-75 font-semibold">รถทั้งหมด</div>
            <div className="text-2xl font-extrabold mt-0.5">{counts.ALL} คัน</div>
          </button>

          <button
            type="button"
            onClick={() => setColorFilter('GREEN')}
            className={`text-left p-3.5 rounded-2xl border transition-all ${
              colorFilter === 'GREEN'
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100/70'
            }`}
          >
            <div className="text-xs font-semibold flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${colorFilter === 'GREEN' ? 'bg-white' : 'bg-emerald-500'}`} />
              <span>พร้อมใช้งาน (เขียว)</span>
            </div>
            <div className="text-2xl font-extrabold mt-0.5">{counts.GREEN} คัน</div>
          </button>

          <button
            type="button"
            onClick={() => setColorFilter('YELLOW')}
            className={`text-left p-3.5 rounded-2xl border transition-all ${
              colorFilter === 'YELLOW'
                ? 'bg-amber-400 text-slate-950 border-amber-400 shadow-sm'
                : 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100/70'
            }`}
          >
            <div className="text-xs font-semibold flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${colorFilter === 'YELLOW' ? 'bg-slate-900' : 'bg-amber-400'}`} />
              <span>ใกล้ถึงรอบ / เซอร์วิส (เหลือง)</span>
            </div>
            <div className="text-2xl font-extrabold mt-0.5">{counts.YELLOW} คัน</div>
          </button>

          <button
            type="button"
            onClick={() => setColorFilter('RED')}
            className={`text-left p-3.5 rounded-2xl border transition-all ${
              colorFilter === 'RED'
                ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                : 'bg-rose-50 border-rose-200 text-rose-900 hover:bg-rose-100/70'
            }`}
          >
            <div className="text-xs font-semibold flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${colorFilter === 'RED' ? 'bg-white' : 'bg-rose-500'}`} />
              <span>เกินกำหนด / ชำรุด (แดง)</span>
            </div>
            <div className="text-2xl font-extrabold mt-0.5">{counts.RED} คัน</div>
          </button>
        </div>

        {/* Search */}
        <div className="relative max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="ค้นหาชื่อรถ, ทะเบียน, ยี่ห้อ, ประเภท..."
            className="w-full bg-slate-50 border border-slate-200 rounded-2xl pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:bg-white"
          />
        </div>
      </div>

      {/* Vehicle Cards Grid */}
      {filteredList.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center text-slate-500 space-y-2 shadow-sm">
          <Car className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="font-bold text-slate-700">ไม่พบข้อมูลยานพาหนะที่ตรงกับเงื่อนไข</p>
          <p className="text-xs text-slate-400">กดปุ่ม &quot;+ เพิ่มยานพาหนะ&quot; เพื่อเริ่มต้นบันทึกข้อมูลรถ</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredList.map(({ vehicle: v, eval: ev }) => {
            const theme = STATUS_BADGE_MAP[ev.statusColor];
            const openFaults = (v.faults || []).filter(f => f.status !== 'RESOLVED');

            return (
              <div
                key={v.id}
                className={`bg-white border border-l-[6px] rounded-3xl p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-4 ${theme.border}`}
              >
                <div className="space-y-3.5">
                  {/* Top Row: Name + Plate + Color Status Pill */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-extrabold text-xs px-2.5 py-0.5 rounded-lg bg-slate-900 text-white tracking-wide">
                          {v.plateNumber}
                        </span>
                        <span className="text-xs font-medium text-slate-500">
                          {v.type}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 mt-1.5 leading-snug">
                        {v.name}
                      </h3>
                      {v.department && (
                        <p className="text-xs text-slate-500">{v.department}</p>
                      )}
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold shrink-0 ${theme.badge}`}
                    >
                      <span className={`w-2 h-2 rounded-full ${theme.dot}`} />
                      <span>{ev.statusLabel}</span>
                    </span>
                  </div>

                  {/* Reason summary */}
                  <div className="text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-2xl px-3.5 py-2.5 space-y-1">
                    {ev.reasons.map((r, i) => (
                      <div key={i} className="flex items-start gap-2">
                        {ev.statusColor === 'RED' ? (
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                        ) : ev.statusColor === 'YELLOW' ? (
                          <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        )}
                        <span>{r}</span>
                      </div>
                    ))}
                  </div>

                  {/* Date & Mileage Calculations */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
                      <div className="flex items-center gap-1.5 text-slate-500 font-semibold">
                        <Calendar className="w-3.5 h-3.5 text-amber-600" />
                        <span>รอบวันที่เซอร์วิส</span>
                      </div>
                      <div className="text-slate-600">
                        ล่าสุด: <strong className="text-slate-900">{formatThaiDate(v.lastServiceDate)}</strong>
                      </div>
                      <div className="text-slate-600">
                        ครั้งต่อไป:{' '}
                        <strong
                          className={
                            ev.daysUntilService < 0
                              ? 'text-rose-600'
                              : ev.daysUntilService <= v.reminderDaysBefore
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                          }
                        >
                          {formatThaiDate(ev.nextServiceDate)}
                        </strong>
                      </div>
                      <div className="text-[11px] font-bold text-slate-500">
                        {ev.daysUntilService < 0
                          ? `เกินกำหนด ${Math.abs(ev.daysUntilService)} วัน`
                          : ev.daysUntilService === 0
                          ? 'ครบกำหนดวันนี้'
                          : `เหลืออีก ${ev.daysUntilService} วัน (ทุก ${v.serviceIntervalMonths} เดือน)`}
                      </div>
                    </div>

                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-slate-500 font-semibold">
                        <Gauge className="w-3.5 h-3.5 text-amber-600" />
                        <span>รอบระยะไมล์</span>
                      </div>
                      <div className="text-slate-600">
                        ปัจจุบัน:{' '}
                        <strong className="text-slate-900">
                          {v.currentMileage.toLocaleString('th-TH')} กม.
                        </strong>
                      </div>
                      <div className="text-slate-600">
                        ครบกำหนด:{' '}
                        <strong
                          className={
                            ev.kmUntilService < 0
                              ? 'text-rose-600'
                              : ev.kmUntilService <= v.reminderKmBefore
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                          }
                        >
                          {ev.nextServiceMileage.toLocaleString('th-TH')} กม.
                        </strong>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-2 rounded-full transition-all duration-300 ${theme.bar}`}
                          style={{ width: `${ev.mileageProgressPct}%` }}
                        />
                      </div>
                      <div className="text-[11px] font-bold text-slate-500">
                        {ev.kmUntilService < 0
                          ? `เกินระยะ ${Math.abs(ev.kmUntilService).toLocaleString('th-TH')} กม.`
                          : `เหลือ ${ev.kmUntilService.toLocaleString('th-TH')} กม. (ทุก ${v.serviceIntervalKm.toLocaleString('th-TH')} กม.)`}
                      </div>
                    </div>
                  </div>

                  {/* Reminder config hint + Notes */}
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 flex-wrap">
                    <span className="inline-flex items-center gap-1">
                      <Bell className="w-3 h-3 text-amber-600" />
                      แจ้งเตือนล่วงหน้า: {v.reminderDaysBefore} วัน / {v.reminderKmBefore.toLocaleString('th-TH')} กม.
                    </span>
                    {openFaults.length > 0 && (
                      <span className="inline-flex items-center gap-1 font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
                        <ShieldAlert className="w-3 h-3" />
                        อาการเสียค้างซ่อม {openFaults.length} รายการ
                      </span>
                    )}
                  </div>

                  {v.notes && (
                    <p className="text-xs text-slate-500 bg-amber-50/40 border border-amber-100 rounded-xl px-3 py-2">
                      {v.notes}
                    </p>
                  )}
                </div>

                {/* Action buttons */}
                <div className="pt-3 border-t border-slate-100 flex items-center flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openServiceDoneModal(v)}
                    className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all active:scale-95"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>บันทึกเช็กระยะวันนี้</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFaultTargetId(v.id)}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>แจ้งซ่อม ({v.faults?.length || 0})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditModal(v)}
                    title={`แก้ไข ${v.plateNumber}`}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-amber-100 text-amber-700 transition-colors"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>

                  {pendingDeleteId === v.id ? (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleDeleteVehicle(v)}
                        className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                      >
                        ยืนยันลบ
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(null)}
                        className="px-2 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold"
                      >
                        ยกเลิก
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleDeleteVehicle(v)}
                      title={`ลบ ${v.plateNumber}`}
                      className="p-2 rounded-xl bg-slate-100 hover:bg-rose-100 text-rose-600 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ADD / EDIT VEHICLE MODAL */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                  <Car className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {editingVehicle ? `แก้ไขข้อมูลรถ ${editingVehicle.plateNumber}` : 'เพิ่มยานพาหนะใหม่'}
                  </h3>
                  <p className="text-xs text-slate-500">กำหนดรอบเช็กระยะและเกณฑ์แจ้งเตือนล่วงหน้าได้เอง</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveVehicle} className="p-6 overflow-y-auto space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    ชื่อเรียกยานพาหนะ *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="เช่น รถกระบะบรรทุกอุปกรณ์ 1"
                    value={formState.name}
                    onChange={e => setFormState({ ...formState, name: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    ทะเบียนรถ *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="เช่น กข 1234"
                    value={formState.plateNumber}
                    onChange={e => setFormState({ ...formState, plateNumber: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">ประเภทรถ</label>
                  <input
                    type="text"
                    placeholder="รถกระบะ / รถตู้ / รถกู้ภัย"
                    value={formState.type}
                    onChange={e => setFormState({ ...formState, type: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">ฝ่าย / แผนกที่ดูแล</label>
                  <input
                    type="text"
                    placeholder="เช่น ฝ่ายช่างและบำรุงรักษา"
                    value={formState.department}
                    onChange={e => setFormState({ ...formState, department: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  />
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="text-xs font-bold text-slate-900">
                  ข้อมูลเซอร์วิสและเลขไมล์ (คำนวณวันและระยะครั้งต่อไปอัตโนมัติ)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      วันที่เซอร์วิสครั้งล่าสุด
                    </label>
                    <input
                      type="date"
                      value={formState.lastServiceDate}
                      onChange={e => setFormState({ ...formState, lastServiceDate: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      เลขไมล์เซอร์วิสล่าสุด (กม.)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={formState.lastServiceMileage}
                      onChange={e =>
                        setFormState({ ...formState, lastServiceMileage: Number(e.target.value) })
                      }
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      เลขไมล์ปัจจุบัน (กม.)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={formState.currentMileage}
                      onChange={e =>
                        setFormState({ ...formState, currentMileage: Number(e.target.value) })
                      }
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      รอบเช็ก (เดือน)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={formState.serviceIntervalMonths}
                      onChange={e =>
                        setFormState({ ...formState, serviceIntervalMonths: Number(e.target.value) })
                      }
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      รอบเช็ก (กม.)
                    </label>
                    <input
                      type="number"
                      min={100}
                      step={100}
                      value={formState.serviceIntervalKm}
                      onChange={e =>
                        setFormState({ ...formState, serviceIntervalKm: Number(e.target.value) })
                      }
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      เตือนก่อน (วัน)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={formState.reminderDaysBefore}
                      onChange={e =>
                        setFormState({ ...formState, reminderDaysBefore: Number(e.target.value) })
                      }
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      เตือนก่อน (กม.)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={100}
                      value={formState.reminderKmBefore}
                      onChange={e =>
                        setFormState({ ...formState, reminderKmBefore: Number(e.target.value) })
                      }
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    สถานะการทำงาน
                  </label>
                  <select
                    value={formState.manualStatus}
                    onChange={e =>
                      setFormState({
                        ...formState,
                        manualStatus: e.target.value as VehicleManualStatus,
                      })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none"
                  >
                    {(Object.keys(MANUAL_STATUS_LABEL) as VehicleManualStatus[]).map(st => (
                      <option key={st} value={st}>
                        {MANUAL_STATUS_LABEL[st]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">หมายเหตุ</label>
                  <input
                    type="text"
                    placeholder="เช่น เปลี่ยนน้ำมันเครื่อง + กรองอากาศล่าสุด"
                    value={formState.notes}
                    onChange={e => setFormState({ ...formState, notes: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-sm"
                >
                  <Save className="w-4 h-4" />
                  <span>{editingVehicle ? 'บันทึกการแก้ไข' : 'บันทึกยานพาหนะ'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QUICK RECORD SERVICE DONE MODAL */}
      {serviceTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-emerald-50">
              <div>
                <h3 className="text-base font-bold text-slate-900">บันทึกการเช็กระยะ / เซอร์วิส</h3>
                <p className="text-xs text-slate-600">
                  {serviceTarget.plateNumber} • {serviceTarget.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setServiceTarget(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleConfirmServiceDone} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  วันที่เข้าเซอร์วิส
                </label>
                <input
                  type="date"
                  required
                  value={serviceDate}
                  onChange={e => setServiceDate(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-semibold text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  เลขไมล์ตอนเซอร์วิส (กม.)
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={serviceMileage}
                  onChange={e => setServiceMileage(Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-semibold text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  รายละเอียดการซ่อม/เปลี่ยนอะไหล่
                </label>
                <textarea
                  rows={2}
                  value={serviceNote}
                  onChange={e => setServiceNote(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setServiceTarget(null)}
                  className="px-4 py-2 rounded-xl text-sm text-slate-600 hover:bg-slate-100"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>ยืนยันเซอร์วิสเสร็จสิ้น</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FAULT LOG MODAL */}
      {faultTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-rose-50/70">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-rose-600" />
                  <span>บันทึกอาการเสีย / งานซ่อม</span>
                </h3>
                <p className="text-xs text-slate-600">
                  {faultTarget.plateNumber} • {faultTarget.name} (อาการเสียที่ยังไม่ซ่อมจะแสดงสถานะสีแดง)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFaultTargetId(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {/* Add Fault Form */}
              <form
                onSubmit={handleAddFault}
                className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
              >
                <div className="text-xs font-bold text-slate-900">เพิ่มรายการแจ้งซ่อม / อาการเสียใหม่</div>
                <input
                  type="text"
                  required
                  placeholder="หัวข้ออาการเสีย เช่น ผ้าเบรกหมด, ไฟหน้าไม่ติด, ยางรั่ว"
                  value={faultTitle}
                  onChange={e => setFaultTitle(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/30"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <select
                    value={faultSeverity}
                    onChange={e => setFaultSeverity(e.target.value as VehicleFaultSeverity)}
                    className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900"
                  >
                    <option value="LOW">ความรุนแรง: เล็กน้อย</option>
                    <option value="MEDIUM">ความรุนแรง: ปานกลาง</option>
                    <option value="HIGH">ความรุนแรง: เร่งด่วน/อันตราย</option>
                  </select>
                  <input
                    type="date"
                    value={faultDate}
                    onChange={e => setFaultDate(e.target.value)}
                    className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="รายละเอียดเพิ่มเติม (ไม่บังคับ)"
                  value={faultDesc}
                  onChange={e => setFaultDesc(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>บันทึกอาการเสีย</span>
                  </button>
                </div>
              </form>

              {/* Fault List */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-slate-700">
                  ประวัติอาการเสียทั้งหมด ({faultTarget.faults?.length || 0})
                </div>
                {(!faultTarget.faults || faultTarget.faults.length === 0) ? (
                  <div className="text-center py-6 text-xs text-slate-400 bg-slate-50 rounded-2xl border border-slate-200">
                    ยังไม่มีบันทึกอาการเสียสำหรับรถคันนี้
                  </div>
                ) : (
                  <div className="space-y-2">
                    {faultTarget.faults.map(fault => (
                      <div
                        key={fault.id}
                        className={`p-3.5 rounded-2xl border space-y-2 ${
                          fault.status === 'RESOLVED'
                            ? 'bg-emerald-50/40 border-emerald-200'
                            : 'bg-rose-50/40 border-rose-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-sm font-bold text-slate-900">{fault.title}</span>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600">
                                {FAULT_SEVERITY_LABEL[fault.severity]}
                              </span>
                            </div>
                            {fault.description && (
                              <p className="text-xs text-slate-600 mt-0.5">{fault.description}</p>
                            )}
                            <p className="text-[11px] text-slate-500 mt-1">
                              แจ้งเมื่อ: {formatThaiDate(fault.reportedDate)}
                              {fault.resolvedDate ? ` • ซ่อมเสร็จ: ${formatThaiDate(fault.resolvedDate)}` : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteFault(fault.id)}
                            title="ลบบันทึกอาการเสีย"
                            className="p-1.5 rounded-lg bg-white hover:bg-rose-100 text-rose-600 border border-slate-200 shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          {(['OPEN', 'IN_PROGRESS', 'RESOLVED'] as VehicleFaultStatus[]).map(st => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => handleChangeFaultStatus(fault.id, st)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                                fault.status === st
                                  ? st === 'RESOLVED'
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : st === 'IN_PROGRESS'
                                    ? 'bg-amber-400 text-slate-950 border-amber-400'
                                    : 'bg-rose-600 text-white border-rose-600'
                                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {FAULT_STATUS_LABEL[st]}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState, useRef } from 'react';
import {
  X,
  PlusCircle,
  Edit2,
  Trash2,
  Settings,
  Boxes,
  Save,
  AlertTriangle,
  CheckCircle2,
  ArrowUpDown,
  Search,
  Upload,
  Image as ImageIcon,
  Sparkles,
  Users,
  Check,
  Palette,
  Lock,
  FolderKanban,
  QrCode,
} from 'lucide-react';
import {
  ToolItem,
  CategoryItem,
  AppBranding,
  UserProfile,
  PatientItemType,
} from '../types/inventory';
import { isPatientLoanCategory, getEffectivePatientItemType } from '../utils/patientLoan';
import { BrandingSettingsTab } from './BrandingSettingsTab';
import { CategoryManagerTab } from './CategoryManagerTab';
import {
  addTool,
  updateTool,
  deleteTool,
  getBorrowers,
  addBorrower,
  updateBorrower,
  deleteBorrower,
  getCategories,
  subscribeToStore,
} from '../services/storage';
import { compressAndConvertToBase64, CATEGORY_PRESET_IMAGES } from '../services/imageUtils';

interface BackofficeModalProps {
  isOpen: boolean;
  onClose: () => void;
  tools: ToolItem[];
  categories?: CategoryItem[];
  currentUser: UserProfile;
  branding: AppBranding;
  onOpenAuth: () => void;
  onShowQR?: (tool: ToolItem) => void;
  onSuccess: (message: string) => void;
}

export const BackofficeModal: React.FC<BackofficeModalProps> = ({
  isOpen,
  onClose,
  tools,
  categories: categoriesProp,
  currentUser,
  branding,
  onOpenAuth,
  onShowQR,
  onSuccess,
}) => {
  const [activeTab, setActiveTab] = useState<'list' | 'add' | 'edit' | 'adjust' | 'categories' | 'borrowers' | 'branding'>('list');
  const [fallbackCategories, setFallbackCategories] = useState<CategoryItem[]>(() => getCategories());
  const categories = categoriesProp && categoriesProp.length > 0 ? categoriesProp : fallbackCategories;
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedToolForEdit, setSelectedToolForEdit] = useState<ToolItem | null>(null);
  const [selectedToolForAdjust, setSelectedToolForAdjust] = useState<ToolItem | null>(null);
  const [borrowers, setBorrowers] = useState<string[]>([]);
  const [newBorrowerName, setNewBorrowerName] = useState<string>('');
  const [editingBorrowerOld, setEditingBorrowerOld] = useState<string | null>(null);
  const [editingBorrowerDraft, setEditingBorrowerDraft] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState<boolean>(false);

  // Form states for Add/Edit
  const defaultCat = categories[0];
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    categoryId: defaultCat?.id || '',
    category: defaultCat?.name || '',
    patientItemType: 'RETURNABLE' as PatientItemType,
    brand: '',
    model: '',
    serialNumber: '',
    location: '',
    totalQty: 5,
    minThreshold: 2,
    unit: 'เครื่อง',
    condition: 'พร้อมใช้งานปกติ' as ToolItem['condition'],
    notes: '',
    imageUrl: (defaultCat && CATEGORY_PRESET_IMAGES[defaultCat.name]) || '',
  });

  // Adjust stock states
  const [adjustQty, setAdjustQty] = useState<number>(1);
  const [adjustType, setAdjustType] = useState<'ADD' | 'REMOVE'>('ADD');
  const [adjustReason, setAdjustReason] = useState<string>('รับเข้าสินค้าจากการสั่งซื้อใหม่');
  const [error, setError] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  React.useEffect(() => {
    const syncStore = () => {
      setBorrowers(getBorrowers());
      setFallbackCategories(getCategories());
    };
    syncStore();
    return subscribeToStore(syncStore);
  }, []);

  if (!isOpen) return null;

  const handleAddBorrowerItem = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = addBorrower(newBorrowerName);
    if (res.success) {
      setNewBorrowerName('');
      onSuccess(res.message);
    } else {
      setError(res.message);
    }
  };

  const handleSaveBorrowerEdit = () => {
    if (!editingBorrowerOld) return;
    setError(null);
    const res = updateBorrower(editingBorrowerOld, editingBorrowerDraft);
    if (res.success) {
      setEditingBorrowerOld(null);
      setEditingBorrowerDraft('');
      onSuccess(res.message);
    } else {
      setError(res.message);
    }
  };

  const handleDeleteBorrowerItem = (name: string) => {
    deleteBorrower(name);
    if (editingBorrowerOld === name) {
      setEditingBorrowerOld(null);
      setEditingBorrowerDraft('');
    }
    onSuccess(`ลบรายชื่อผู้ยืม "${name}" เรียบร้อยแล้ว`);
  };

  const resetForm = () => {
    const firstCat = categories[0];
    setFormData({
      code: `TL-${Date.now().toString().slice(-4)}`,
      name: '',
      categoryId: firstCat?.id || '',
      category: firstCat?.name || '',
      patientItemType: 'RETURNABLE',
      brand: '',
      model: '',
      serialNumber: '',
      location: 'ตู้ A / ชั้น 1',
      totalQty: 5,
      minThreshold: 2,
      unit: 'เครื่อง',
      condition: 'ดีเยี่ยม (100%)',
      notes: '',
      imageUrl: (firstCat && CATEGORY_PRESET_IMAGES[firstCat.name]) || '',
    });
    setError(null);
  };

  const handleStartAdd = () => {
    resetForm();
    setActiveTab('add');
  };

  const handleStartEdit = (tool: ToolItem) => {
    setSelectedToolForEdit(tool);
    const matchedCat =
      categories.find(c => c.id === tool.categoryId) ||
      categories.find(c => c.name === tool.category) ||
      categories[0];
    setFormData({
      code: tool.code,
      name: tool.name,
      categoryId: matchedCat?.id || '',
      category: matchedCat?.name || tool.category,
      patientItemType: getEffectivePatientItemType(tool),
      brand: tool.brand,
      model: tool.model,
      serialNumber: tool.serialNumber || '',
      location: tool.location,
      totalQty: tool.totalQty,
      minThreshold: tool.minThreshold,
      unit: tool.unit,
      condition: tool.condition,
      notes: tool.notes || '',
      imageUrl:
        tool.imageUrl ||
        CATEGORY_PRESET_IMAGES[tool.subCategory || tool.category] ||
        '',
    });
    setActiveTab('edit');
    setError(null);
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsProcessingImage(true);
      setError(null);
      const base64 = await compressAndConvertToBase64(file, 600, 600, 0.8);
      setFormData(prev => ({ ...prev, imageUrl: base64 }));
    } catch (err: any) {
      setError('ไม่สามารถประมวลผลรูปภาพได้ โปรดลองใช้ไฟล์รูปภาพอื่น');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleStartAdjust = (tool: ToolItem) => {
    setSelectedToolForAdjust(tool);
    setAdjustQty(1);
    setAdjustType('ADD');
    setAdjustReason('รับเข้าสินค้าจากการจัดซื้อเพิ่มเติม');
    setActiveTab('adjust');
    setError(null);
  };

  const handleSaveAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.code.trim()) {
      setError('กรุณากรอกรหัสและชื่ออุปกรณ์ให้ครบถ้วน');
      return;
    }

    const matchedCat =
      categories.find(c => c.id === formData.categoryId) ||
      categories.find(c => c.name === formData.category) ||
      categories[0];

    const isPatientCat = isPatientLoanCategory({
      categoryId: matchedCat?.id,
      categoryName: matchedCat?.name || formData.category,
      categories,
    });

    const createdTool = addTool({
      code: formData.code.trim().toUpperCase(),
      name: formData.name.trim(),
      categoryId: matchedCat?.id,
      category: matchedCat?.name || formData.category,
      patientItemType: isPatientCat ? formData.patientItemType : undefined,
      brand: formData.brand.trim(),
      model: formData.model.trim(),
      serialNumber: formData.serialNumber.trim(),
      location: formData.location.trim(),
      totalQty: Number(formData.totalQty),
      availableQty: Number(formData.totalQty),
      borrowedQty: 0,
      maintenanceQty: 0,
      minThreshold: Number(formData.minThreshold),
      unit: formData.unit.trim() || 'ชิ้น',
      condition: formData.condition,
      notes: formData.notes.trim(),
      imageUrl:
        formData.imageUrl.trim() ||
        CATEGORY_PRESET_IMAGES[matchedCat?.name || formData.category] ||
        '',
    });

    onSuccess(`เพิ่มอุปกรณ์ ${createdTool.name} และสร้าง QR Code สำเร็จ`);
    setActiveTab('list');
    if (onShowQR) {
      onShowQR(createdTool);
    }
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedToolForEdit) return;

    const matchedCat =
      categories.find(c => c.id === formData.categoryId) ||
      categories.find(c => c.name === formData.category) ||
      categories[0];

    const diff = Number(formData.totalQty) - selectedToolForEdit.totalQty;
    const newAvailable = Math.max(0, selectedToolForEdit.availableQty + diff);

    const isPatientCat = isPatientLoanCategory({
      categoryId: matchedCat?.id,
      categoryName: matchedCat?.name || formData.category,
      categories,
    });

    updateTool({
      ...selectedToolForEdit,
      code: formData.code.trim().toUpperCase(),
      name: formData.name.trim(),
      categoryId: matchedCat?.id,
      category: matchedCat?.name || formData.category,
      patientItemType: isPatientCat ? formData.patientItemType : undefined,
      brand: formData.brand.trim(),
      model: formData.model.trim(),
      serialNumber: formData.serialNumber.trim(),
      location: formData.location.trim(),
      totalQty: Number(formData.totalQty),
      availableQty: newAvailable,
      minThreshold: Number(formData.minThreshold),
      unit: formData.unit.trim() || 'ชิ้น',
      condition: formData.condition,
      notes: formData.notes.trim(),
      imageUrl:
        formData.imageUrl.trim() ||
        CATEGORY_PRESET_IMAGES[selectedToolForEdit.subCategory || matchedCat?.name || formData.category] ||
        '',
      lastUpdated: new Date().toISOString(),
    });

    onSuccess(`แก้ไขข้อมูลอุปกรณ์ ${formData.name} เรียบร้อยแล้ว`);
    setActiveTab('list');
  };

  const handleSaveAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedToolForAdjust) return;

    const delta = adjustType === 'ADD' ? adjustQty : -adjustQty;
    const newTotal = selectedToolForAdjust.totalQty + delta;
    const newAvailable = selectedToolForAdjust.availableQty + delta;

    if (newTotal < 0 || newAvailable < 0) {
      setError('ไม่สามารถลดยอดสต็อกต่ำกว่า 0 ได้');
      return;
    }

    updateTool({
      ...selectedToolForAdjust,
      totalQty: newTotal,
      availableQty: newAvailable,
      lastUpdated: new Date().toISOString(),
      notes: `${selectedToolForAdjust.notes || ''} [ปรับสต็อก ${adjustType === 'ADD' ? '+' : '-'}${adjustQty}: ${adjustReason}]`.trim(),
    });

    onSuccess(
      `ปรับยอดสต็อก ${selectedToolForAdjust.name} เป็น ${newTotal} ${selectedToolForAdjust.unit} (${adjustReason})`
    );
    setActiveTab('list');
  };

  const handleDelete = (tool: ToolItem) => {
    setError(null);
    if (tool.borrowedQty > 0) {
      setError(`ไม่สามารถลบ "${tool.name}" ได้เนื่องจากมีอุปกรณ์กำลังถูกยืมอยู่ ${tool.borrowedQty} ${tool.unit}`);
      return;
    }

    if (pendingDeleteId !== tool.id) {
      setPendingDeleteId(tool.id);
      return;
    }

    deleteTool(tool.id);
    setPendingDeleteId(null);
    onSuccess(`ลบอุปกรณ์ ${tool.name} ออกจากระบบเรียบร้อยแล้ว`);
  };

  const filteredTools = tools.filter(
    t =>
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.subCategory || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 animate-in fade-in duration-150">
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header (Light Theme) */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/80">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                ระบบจัดการหลังบ้าน (Back-Office Warehouse Management)
              </h2>
              <p className="text-xs text-slate-500">
                เพิ่ม แก้ไข ลบ และปรับปรุงยอดสต็อกเครื่องมือช่าง
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="ปิดหน้าต่างจัดการหลังบ้าน"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab navigation */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-4 sm:px-6 pt-2 gap-1 sm:gap-2 text-xs sm:text-sm overflow-x-auto whitespace-nowrap">
          <button
            onClick={() => setActiveTab('list')}
            className={`pb-2.5 px-3 font-bold border-b-2 transition-all flex items-center space-x-2 ${
              activeTab === 'list'
                ? 'border-amber-500 text-amber-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Boxes className="w-4 h-4" />
            <span>จัดการอุปกรณ์ทั้งหมด ({tools.length})</span>
          </button>

          <button
            onClick={handleStartAdd}
            className={`pb-2.5 px-3 font-bold border-b-2 transition-all flex items-center space-x-2 shrink-0 ${
              activeTab === 'add'
                ? 'border-amber-500 text-amber-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            <span>เพิ่มอุปกรณ์ใหม่</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('categories');
              setError(null);
            }}
            className={`pb-2.5 px-3 font-bold border-b-2 transition-all flex items-center space-x-2 shrink-0 ${
              activeTab === 'categories'
                ? 'border-amber-500 text-amber-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FolderKanban className="w-4 h-4" />
            <span>หมวดหมู่ ({categories.length})</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('borrowers');
              setError(null);
            }}
            className={`pb-2.5 px-3 font-bold border-b-2 transition-all flex items-center space-x-2 shrink-0 ${
              activeTab === 'borrowers'
                ? 'border-amber-500 text-amber-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>รายชื่อผู้ยืม ({borrowers.length})</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('branding');
              setError(null);
            }}
            className={`pb-2.5 px-3 font-bold border-b-2 transition-all flex items-center space-x-2 shrink-0 ${
              activeTab === 'branding'
                ? 'border-amber-500 text-amber-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Palette className="w-4 h-4" />
            <span>ชื่อและโลโก้แอป</span>
            {currentUser.role !== 'ADMIN' && <Lock className="w-3.5 h-3.5 text-slate-400" />}
          </button>

          {activeTab === 'edit' && (
            <button
              className="pb-2.5 px-3 font-bold border-b-2 border-amber-500 text-amber-700 flex items-center space-x-2"
            >
              <Edit2 className="w-4 h-4" />
              <span>แก้ไขอุปกรณ์</span>
            </button>
          )}

          {activeTab === 'adjust' && (
            <button
              className="pb-2.5 px-3 font-bold border-b-2 border-amber-500 text-amber-700 flex items-center space-x-2"
            >
              <ArrowUpDown className="w-4 h-4" />
              <span>ปรับยอดสต็อก</span>
            </button>
          )}
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center space-x-2 text-rose-700 text-xs font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          {/* TAB 1: LIST & QUICK ACTIONS (Light Theme) */}
          {activeTab === 'list' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="ค้นหาตามชื่อ, รหัส SKU, ตำแหน่งจัดเก็บ..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:bg-white"
                  />
                </div>
                <button
                  onClick={handleStartAdd}
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2 rounded-xl text-sm transition-all flex items-center justify-center space-x-1.5 shadow-sm"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>+ เพิ่มรายการใหม่</span>
                </button>
              </div>

              {/* Table */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] tracking-wider border-b border-slate-200 font-bold">
                      <tr>
                        <th className="py-3 px-3">รหัส SKU</th>
                        <th className="py-3 px-3">ชื่ออุปกรณ์</th>
                        <th className="py-3 px-3">หมวดหมู่</th>
                        <th className="py-3 px-3">ตำแหน่ง</th>
                        <th className="py-3 px-3 text-center">คงเหลือ / ทั้งหมด</th>
                        <th className="py-3 px-3 text-right">การจัดการ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredTools.map(t => (
                        <tr key={t.id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-2.5 px-3 font-mono font-bold text-amber-700">
                            {t.code}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center space-x-2.5">
                              {t.imageUrl ? (
                                <img
                                  src={t.imageUrl}
                                  alt={t.name}
                                  className="w-8 h-8 rounded-lg object-cover ring-1 ring-slate-200 shrink-0"
                                />
                              ) : (
                                <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-400 flex items-center justify-center shrink-0">
                                  <ImageIcon className="w-4 h-4" />
                                </div>
                              )}
                              <div>
                                <div className="font-bold text-slate-900">{t.name}</div>
                                <div className="text-[11px] text-slate-500">{t.brand} {t.model}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            <div>{t.category.split(' ')[0]}</div>
                            {isPatientLoanCategory({
                              categoryId: t.categoryId,
                              categoryName: t.category,
                              categories,
                            }) && (
                              <span
                                className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                                  getEffectivePatientItemType(t) === 'CONSUMABLE'
                                    ? 'bg-violet-50 text-violet-700 border-violet-200'
                                    : 'bg-sky-50 text-sky-700 border-sky-200'
                                }`}
                              >
                                {getEffectivePatientItemType(t) === 'CONSUMABLE'
                                  ? 'ไม่ต้องคืน'
                                  : 'ต้องคืน'}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 font-medium">{t.location}</td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="font-bold text-emerald-600">{t.availableQty}</span>
                            <span className="text-slate-400"> / {t.totalQty} {t.unit}</span>
                          </td>
                          <td className="py-2.5 px-3 text-right space-x-1 whitespace-nowrap">
                            {onShowQR && (
                              <button
                                onClick={() => onShowQR(t)}
                                title="ดู / พิมพ์ QR Code"
                                className="p-1.5 rounded-lg bg-slate-100 hover:bg-amber-100 text-slate-700 hover:text-amber-800 transition-colors"
                              >
                                <QrCode className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              onClick={() => handleStartAdjust(t)}
                              title="ปรับยอดสต็อก (+ / -)"
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-blue-700 transition-colors"
                            >
                              <ArrowUpDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleStartEdit(t)}
                              title="แก้ไขข้อมูล"
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-amber-700 transition-colors"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            {pendingDeleteId === t.id ? (
                              <span className="inline-flex items-center space-x-1">
                                <button
                                  onClick={() => handleDelete(t)}
                                  className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold"
                                >
                                  ยืนยันลบ
                                </button>
                                <button
                                  onClick={() => setPendingDeleteId(null)}
                                  className="px-1.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-semibold"
                                >
                                  ยกเลิก
                                </button>
                              </span>
                            ) : (
                              <button
                                onClick={() => handleDelete(t)}
                                title="ลบออกจากระบบ"
                                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-rose-600 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2 & 3: ADD / EDIT FORM (Light Theme) */}
          {(activeTab === 'add' || activeTab === 'edit') && (
            <form onSubmit={activeTab === 'add' ? handleSaveAdd : handleSaveEdit} className="space-y-4">
              {/* Tool Profile Picture Upload Section */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <label className="block text-xs font-bold text-slate-900">
                  รูปภาพโปรไฟล์ของเครื่องมือ (Tool Profile Picture)
                </label>
                
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  {/* Photo Preview */}
                  <div className="relative group shrink-0">
                    {formData.imageUrl ? (
                      <img
                        src={formData.imageUrl}
                        alt="Tool preview"
                        className="w-24 h-24 rounded-2xl object-cover border-2 border-amber-400 shadow-sm bg-white"
                      />
                    ) : (
                      <div className="w-24 h-24 rounded-2xl border-2 border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-400 bg-white">
                        <ImageIcon className="w-6 h-6 mb-1 text-slate-400" />
                        <span className="text-[10px]">ไม่มีรูปภาพ</span>
                      </div>
                    )}
                    {isProcessingImage && (
                      <div className="absolute inset-0 bg-white/80 rounded-2xl flex items-center justify-center text-[10px] text-amber-700 font-bold">
                        กำลังย่อขนาด...
                      </div>
                    )}
                  </div>

                  {/* Actions & URL Input */}
                  <div className="flex-1 space-y-2 w-full">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="py-1.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center space-x-1.5 shadow-sm transition-all active:scale-95"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>อัปโหลดรูป / ถ่ายภาพ</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const preset = CATEGORY_PRESET_IMAGES[formData.category];
                          if (preset) setFormData({ ...formData, imageUrl: preset });
                        }}
                        className="py-1.5 px-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold flex items-center space-x-1 transition-colors border border-slate-200"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                        <span>รูปเริ่มต้นตามหมวดหมู่</span>
                      </button>

                      {formData.imageUrl && (
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, imageUrl: '' })}
                          className="py-1.5 px-2.5 rounded-xl bg-white hover:bg-slate-100 text-rose-600 text-xs font-semibold border border-slate-200 transition-colors"
                        >
                          ลบรูป
                        </button>
                      )}
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleImageFileChange}
                      className="hidden"
                    />

                    <div>
                      <input
                        type="text"
                        placeholder="หรือวางลิงก์รูปภาพ (Image URL เช่น https://...)"
                        value={formData.imageUrl}
                        onChange={e => setFormData({ ...formData, imageUrl: e.target.value })}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    รหัสอุปกรณ์ / รหัส QR Code (SKU) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="เช่น TL-EL-105"
                    value={formData.code}
                    onChange={e => setFormData({ ...formData, code: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    หมวดหมู่เครื่องมือ *
                  </label>
                  <select
                    value={formData.categoryId}
                    onChange={e => {
                      const picked = categories.find(c => c.id === e.target.value);
                      if (picked) {
                        setFormData({
                          ...formData,
                          categoryId: picked.id,
                          category: picked.name,
                        });
                      }
                    }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:bg-white"
                  >
                    {categories.map(cat => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {isPatientLoanCategory({
                categoryId: formData.categoryId,
                categoryName: formData.category,
                categories,
              }) && (
                <div className="p-3.5 rounded-2xl bg-sky-50/60 border border-sky-200 space-y-2">
                  <label className="block text-xs font-bold text-slate-900">
                    ประเภทของในหมวด &quot;ป่วยให้ยืม&quot; *
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, patientItemType: 'RETURNABLE' })}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        formData.patientItemType === 'RETURNABLE'
                          ? 'bg-white border-sky-500 ring-2 ring-sky-500/20 shadow-sm'
                          : 'bg-white/70 border-slate-200 hover:bg-white'
                      }`}
                    >
                      <div className="text-xs font-bold text-sky-800">
                        ยืมชั่วคราว (ต้องคืน)
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        เช่น เตียงผู้ป่วย, เครื่องช่วยหายใจ (ไม่ต้องระบุวันคืนได้)
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, patientItemType: 'CONSUMABLE' })}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        formData.patientItemType === 'CONSUMABLE'
                          ? 'bg-white border-violet-500 ring-2 ring-violet-500/20 shadow-sm'
                          : 'bg-white/70 border-slate-200 hover:bg-white'
                      }`}
                    >
                      <div className="text-xs font-bold text-violet-800">
                        ไม่ต้องคืน (ให้เลย/วัสดุสิ้นเปลือง)
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        เช่น ผ้าอ้อมผู้ใหญ่, อาหารแห้ง (ตัดสต็อกถาวร ไม่แจ้งเตือนทวงคืน)
                      </div>
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  ชื่อเครื่องมือ / อุปกรณ์ *
                </label>
                <input
                  type="text"
                  required
                  placeholder="เช่น สว่านกระแทกไร้สาย 18V"
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">ยี่ห้อ (Brand)</label>
                  <input
                    type="text"
                    placeholder="เช่น Bosch, Makita"
                    value={formData.brand}
                    onChange={e => setFormData({ ...formData, brand: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">รุ่น (Model)</label>
                  <input
                    type="text"
                    placeholder="เช่น GSB 185-LI"
                    value={formData.model}
                    onChange={e => setFormData({ ...formData, model: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">หมายเลขเครื่อง (Serial)</label>
                  <input
                    type="text"
                    placeholder="เช่น SN-2026-0091"
                    value={formData.serialNumber}
                    onChange={e => setFormData({ ...formData, serialNumber: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">ตำแหน่งเก็บในคลัง *</label>
                  <input
                    type="text"
                    required
                    placeholder="ตู้ A1 / ชั้น 2"
                    value={formData.location}
                    onChange={e => setFormData({ ...formData, location: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">จำนวนสต็อกรวม *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={formData.totalQty}
                    onChange={e => setFormData({ ...formData, totalQty: Number(e.target.value) })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">เกณฑ์แจ้งเตือนสต็อกต่ำ</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.minThreshold}
                    onChange={e => setFormData({ ...formData, minThreshold: Number(e.target.value) })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">หน่วยนับ</label>
                  <input
                    type="text"
                    value={formData.unit}
                    onChange={e => setFormData({ ...formData, unit: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">หมายเหตุ / อุปกรณ์เสริมที่มาพร้อมกัน</label>
                <textarea
                  rows={2}
                  placeholder="เช่น มาพร้อมแบตเตอรี่ 2 ก้อน แท่นชาร์จเร็ว และกล่องพกพา"
                  value={formData.notes}
                  onChange={e => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:bg-white"
                />
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setActiveTab('list')}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:text-slate-900"
                >
                  ย้อนกลับ
                </button>
                <button
                  type="submit"
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-5 py-2.5 rounded-xl text-sm shadow-md transition-all flex items-center space-x-1.5"
                >
                  <Save className="w-4 h-4" />
                  <span>{activeTab === 'add' ? 'บันทึกอุปกรณ์ใหม่' : 'บันทึกการแก้ไข'}</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 4: ADJUST STOCK (Light Theme) */}
          {activeTab === 'adjust' && selectedToolForAdjust && (
            <form onSubmit={handleSaveAdjust} className="space-y-4 max-w-lg mx-auto">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="font-mono text-xs text-amber-700 font-bold">{selectedToolForAdjust.code}</span>
                <h3 className="font-bold text-slate-900 text-base mt-0.5">{selectedToolForAdjust.name}</h3>
                <p className="text-xs text-slate-500 font-medium">
                  สต็อกปัจจุบัน: {selectedToolForAdjust.availableQty} พร้อมใช้ / {selectedToolForAdjust.totalQty} ทั้งหมด
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setAdjustType('ADD')}
                  className={`py-3 px-4 rounded-2xl font-bold text-sm border flex items-center justify-center space-x-2 transition-all ${
                    adjustType === 'ADD'
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-800 shadow-sm'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span>+ เพิ่มสต็อก (รับเข้า)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustType('REMOVE')}
                  className={`py-3 px-4 rounded-2xl font-bold text-sm border flex items-center justify-center space-x-2 transition-all ${
                    adjustType === 'REMOVE'
                      ? 'bg-rose-50 border-rose-500 text-rose-800 shadow-sm'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span>- ลดสต็อก (ตัดจำหน่าย)</span>
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  จำนวนที่ต้องการปรับปรุง ({selectedToolForAdjust.unit}) *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={adjustQty}
                  onChange={e => setAdjustQty(Math.max(1, Number(e.target.value)))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  เหตุผลในการปรับยอด *
                </label>
                <select
                  value={adjustReason}
                  onChange={e => setAdjustReason(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:bg-white"
                >
                  <option value="รับเข้าสินค้าจากการสั่งซื้อใหม่">รับเข้าสินค้าจากการสั่งซื้อใหม่</option>
                  <option value="ปรับปรุงยอดจากการตรวจนับสต็อกประจำงวด">ปรับปรุงยอดจากการตรวจนับสต็อกประจำงวด</option>
                  <option value="ตัดจำหน่ายเนื่องจากชำรุดไม่สามารถซ่อมได้">ตัดจำหน่ายเนื่องจากชำรุดไม่สามารถซ่อมได้</option>
                  <option value="รับโอนย้ายมาจากคลังสาขาอื่น">รับโอนย้ายมาจากคลังสาขาอื่น</option>
                  <option value="ตัดยอดสูญหายในการปฏิบัติงาน">ตัดยอดสูญหายในการปฏิบัติงาน</option>
                </select>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setActiveTab('list')}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:text-slate-900"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-5 py-2.5 rounded-xl text-sm shadow-md transition-all flex items-center space-x-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>ยืนยันการปรับยอดสต็อก</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 5: SAVED BORROWERS DIRECTORY */}
          {activeTab === 'borrowers' && (
            <div className="space-y-4 max-w-2xl mx-auto">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    จัดการรายชื่อผู้ยืมที่บันทึกไว้
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    รายชื่อเหล่านี้จะแสดงเป็นตัวเลือกในหน้าต่างยืมเครื่องมือด่วน
                  </p>
                </div>
                <form onSubmit={handleAddBorrowerItem} className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="พิมพ์ชื่อผู้ยืมใหม่ เช่น ช่างวิชัย, แผนกไฟฟ้า..."
                    value={newBorrowerName}
                    onChange={e => setNewBorrowerName(e.target.value)}
                    className="flex-1 bg-white border border-slate-200 focus:border-amber-500 rounded-xl px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                  />
                  <button
                    type="submit"
                    className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2 rounded-xl text-sm transition-all flex items-center space-x-1.5 shadow-sm shrink-0"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>เพิ่มรายชื่อ</span>
                  </button>
                </form>
              </div>

              <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-sm">
                {borrowers.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-400">
                    ยังไม่มีรายชื่อผู้ยืมที่บันทึกไว้ เพิ่มรายชื่อด้านบนเพื่อใช้งาน
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {borrowers.map((name, index) => {
                      const isEditing = editingBorrowerOld === name;
                      return (
                        <li
                          key={name}
                          className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 transition-colors"
                        >
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-500 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                              {index + 1}
                            </span>
                            {isEditing ? (
                              <input
                                type="text"
                                autoFocus
                                value={editingBorrowerDraft}
                                onChange={e => setEditingBorrowerDraft(e.target.value)}
                                onKeyDown={e => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleSaveBorrowerEdit();
                                  } else if (e.key === 'Escape') {
                                    setEditingBorrowerOld(null);
                                    setEditingBorrowerDraft('');
                                  }
                                }}
                                className="flex-1 bg-white border-2 border-amber-400 rounded-xl px-3 py-1.5 text-sm font-medium text-slate-900 focus:outline-none"
                              />
                            ) : (
                              <span className="text-sm font-semibold text-slate-900 truncate">
                                {name}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center space-x-1 shrink-0">
                            {isEditing ? (
                              <>
                                <button
                                  type="button"
                                  onClick={handleSaveBorrowerEdit}
                                  title="บันทึกการแก้ไข"
                                  className="p-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white transition-colors"
                                >
                                  <Check className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingBorrowerOld(null);
                                    setEditingBorrowerDraft('');
                                  }}
                                  title="ยกเลิก"
                                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingBorrowerOld(name);
                                    setEditingBorrowerDraft(name);
                                    setError(null);
                                  }}
                                  title="แก้ไขชื่อ"
                                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-amber-100 text-amber-700 transition-colors"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteBorrowerItem(name)}
                                  title="ลบรายชื่อ"
                                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-100 text-rose-600 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* TAB: CATEGORY MANAGER */}
          {activeTab === 'categories' && (
            <CategoryManagerTab
              categories={categories}
              tools={tools}
              onSuccess={onSuccess}
            />
          )}

          {/* TAB 6: ADMIN APP BRANDING SETTINGS */}
          {activeTab === 'branding' && (
            <BrandingSettingsTab
              currentUser={currentUser}
              branding={branding}
              onSuccess={onSuccess}
              onOpenAuth={() => {
                onClose();
                onOpenAuth();
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
};

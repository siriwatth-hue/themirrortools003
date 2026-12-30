import React, { useState } from 'react';
import {
  Search,
  QrCode,
  Wrench,
  CheckCircle2,
  AlertTriangle,
  MapPin,
  Printer,
  X,
  Zap,
  Info,
  Award,
  ShoppingBasket,
  RotateCcw,
  Gift,
} from 'lucide-react';
import { ToolItem, CategoryItem } from '../types/inventory';
import {
  HandoverCartItem,
  getEffectivePatientItemType,
  isPatientLoanCategory,
  summarizeHandoverCart,
} from '../utils/patientLoan';
import { BRAND_FILTERS, BrandFilterValue } from '../data/categories';
import {
  filterInventoryTools,
  countToolsByBrand,
  isSponsorBrand,
} from '../utils/catalogSearch';
import { ToolDetailModal } from './ToolDetailModal';

interface InventoryListProps {
  tools: ToolItem[];
  categories: CategoryItem[];
  onSelectToolForBorrow: (tool: ToolItem) => void;
  onSelectToolForReturn: (tool: ToolItem) => void;
  onSelectToolForQR: (tool: ToolItem) => void;
  statusFilter: string;
  setStatusFilter: (status: string) => void;
  handoverCart?: HandoverCartItem[];
  onAddToCart?: (tool: ToolItem) => void;
  onOpenCart?: () => void;
}

export const InventoryList: React.FC<InventoryListProps> = ({
  tools,
  categories,
  onSelectToolForBorrow,
  onSelectToolForReturn,
  onSelectToolForQR,
  statusFilter,
  setStatusFilter,
  handoverCart = [],
  onAddToCart,
  onOpenCart,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedBrand, setSelectedBrand] = useState<BrandFilterValue>('ALL');
  const [patientTypeFilter, setPatientTypeFilter] = useState<'ALL' | 'RETURNABLE' | 'CONSUMABLE'>('ALL');
  const [previewImage, setPreviewImage] = useState<{ url: string; title: string } | null>(null);
  const [selectedDetailTool, setSelectedDetailTool] = useState<ToolItem | null>(null);

  const brandCounts = countToolsByBrand(tools);

  const categoryFilterOptions = [
    { label: 'ทั้งหมด', value: 'ALL', count: tools.length },
    ...categories.map(c => ({
      label: c.name,
      value: c.id,
      count: tools.filter(t => t.categoryId === c.id || (!t.categoryId && t.category === c.name)).length,
    })),
  ];

  const effectiveSelectedCategory =
    selectedCategory === 'ALL' || categories.some(c => c.id === selectedCategory)
      ? selectedCategory
      : 'ALL';

  const isPatientCategorySelected =
    effectiveSelectedCategory !== 'ALL' &&
    isPatientLoanCategory({ categoryId: effectiveSelectedCategory, categories });

  const baseFilteredTools = filterInventoryTools(tools, {
    searchQuery,
    category: effectiveSelectedCategory,
    brand: selectedBrand,
    status: statusFilter,
  });

  const filteredTools =
    isPatientCategorySelected && patientTypeFilter !== 'ALL'
      ? baseFilteredTools.filter(t => getEffectivePatientItemType(t) === patientTypeFilter)
      : baseFilteredTools;

  const patientReturnableCount = isPatientCategorySelected
    ? baseFilteredTools.filter(t => getEffectivePatientItemType(t) === 'RETURNABLE').length
    : 0;
  const patientConsumableCount = isPatientCategorySelected
    ? baseFilteredTools.filter(t => getEffectivePatientItemType(t) === 'CONSUMABLE').length
    : 0;
  const cartSummary = summarizeHandoverCart(handoverCart);

  return (
    <div className="space-y-4">
      {/* Search and Filters Bar (Light Theme) */}
      <div className="bg-white border border-slate-200 p-4 sm:p-5 rounded-3xl shadow-sm space-y-3.5">
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
          {/* Search Input */}
          <div className="relative w-full sm:max-w-lg">
            <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
            <input
              type="text"
              placeholder="ค้นหาชื่อ, รหัส, ยี่ห้อ Pumpkin/DeWalt/Osuka, ขนาด M4-M12, รายละเอียด..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-2xl pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:bg-white transition-all"
            />
          </div>

          {/* Status quick filters */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto text-xs pb-1 sm:pb-0">
            <button
              onClick={() => setStatusFilter('ALL')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all shrink-0 ${
                statusFilter === 'ALL'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              ทั้งหมด ({tools.length})
            </button>
            <button
              onClick={() => setStatusFilter('AVAILABLE')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all shrink-0 ${
                statusFilter === 'AVAILABLE'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              พร้อมใช้
            </button>
            <button
              onClick={() => setStatusFilter('BORROWED')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all shrink-0 ${
                statusFilter === 'BORROWED'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              กำลังยืม
            </button>
            <button
              onClick={() => setStatusFilter('LOW_STOCK')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all shrink-0 ${
                statusFilter === 'LOW_STOCK'
                  ? 'bg-rose-500 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              สต็อกต่ำ
            </button>
          </div>
        </div>

        {/* Dynamic Category pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto sm:overflow-visible sm:flex-wrap pt-1 pb-1 scrollbar-none text-xs">
          {categoryFilterOptions.map(cat => (
            <button
              key={cat.value}
              onClick={() => setSelectedCategory(cat.value)}
              className={`px-3 py-1.5 rounded-xl font-medium transition-all whitespace-nowrap shrink-0 border ${
                effectiveSelectedCategory === cat.value
                  ? 'bg-amber-500 text-slate-950 border-amber-500 font-bold shadow-sm'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {cat.label} <span className="opacity-70">({cat.count})</span>
            </button>
          ))}
        </div>

        {/* Sub-type filter & Handover Cart button when "ป่วยให้ยืม" is selected */}
        {isPatientCategorySelected && (
          <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-sky-100 bg-sky-50/50 -mx-4 sm:-mx-5 px-4 sm:px-5 py-2.5 text-xs">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-bold text-sky-900 mr-1">ประเภทของป่วยให้ยืม:</span>
              <button
                type="button"
                onClick={() => setPatientTypeFilter('ALL')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all border ${
                  patientTypeFilter === 'ALL'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                ทั้งหมด ({baseFilteredTools.length})
              </button>
              <button
                type="button"
                onClick={() => setPatientTypeFilter('RETURNABLE')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all border inline-flex items-center gap-1 ${
                  patientTypeFilter === 'RETURNABLE'
                    ? 'bg-sky-600 text-white border-sky-600'
                    : 'bg-white text-sky-800 border-sky-200 hover:bg-sky-50'
                }`}
              >
                <RotateCcw className="w-3 h-3" />
                <span>ยืมชั่วคราว / ต้องคืน ({patientReturnableCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setPatientTypeFilter('CONSUMABLE')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all border inline-flex items-center gap-1 ${
                  patientTypeFilter === 'CONSUMABLE'
                    ? 'bg-violet-600 text-white border-violet-600'
                    : 'bg-white text-violet-800 border-violet-200 hover:bg-violet-50'
                }`}
              >
                <Gift className="w-3 h-3" />
                <span>ไม่ต้องคืน / ให้เลย ({patientConsumableCount})</span>
              </button>
            </div>
            {onOpenCart && (
              <button
                type="button"
                onClick={onOpenCart}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold shadow-sm transition-all"
              >
                <ShoppingBasket className="w-3.5 h-3.5" />
                <span>ตะกร้าส่งมอบ ({cartSummary.totalLines})</span>
              </button>
            )}
          </div>
        )}

        {/* Sponsor Brand filter row */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-slate-100 text-xs">
          <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap shrink-0 pr-1 flex items-center gap-1">
            <Award className="w-3.5 h-3.5 text-amber-500" />
            ยี่ห้อ/ผู้สนับสนุน:
          </span>
          {BRAND_FILTERS.map(brand => {
            const count = brandCounts[brand.value];
            const isSelected = selectedBrand === brand.value;
            return (
              <button
                key={brand.value}
                onClick={() => setSelectedBrand(brand.value)}
                className={`px-2.5 py-1 rounded-lg font-semibold transition-all whitespace-nowrap shrink-0 border ${
                  isSelected
                    ? brand.value === 'ALL' || brand.value === 'OTHER'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-amber-100 text-amber-950 border-amber-400 shadow-sm'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {brand.label} <span className="opacity-70">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Results count summary */}
      <div className="flex items-center justify-between px-1 text-xs text-slate-500 font-medium">
        <span>
          แสดง <strong className="text-slate-900">{filteredTools.length}</strong> จาก {tools.length} รายการ
        </span>
        {(searchQuery || selectedCategory !== 'ALL' || selectedBrand !== 'ALL' || statusFilter !== 'ALL') && (
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('ALL');
              setSelectedBrand('ALL');
              setStatusFilter('ALL');
            }}
            className="text-amber-700 font-bold hover:underline"
          >
            ล้างตัวกรอง
          </button>
        )}
      </div>

      {/* Tools Cards Grid (Light Theme) */}
      {filteredTools.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center text-slate-500 space-y-3 shadow-sm">
          <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
          <h3 className="text-base font-bold text-slate-800">ไม่พบรายการเครื่องมือที่ตรงกับเงื่อนไข</h3>
          <p className="text-xs text-slate-400">
            ลองปรับเปลี่ยนคำค้นหา หรือเลือกตัวกรองหมวดหมู่/ยี่ห้ออื่น
          </p>
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('ALL');
              setSelectedBrand('ALL');
              setStatusFilter('ALL');
            }}
            className="text-xs text-amber-600 font-bold hover:underline pt-2 inline-block"
          >
            ล้างตัวกรองทั้งหมด
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTools.map(tool => {
            const isLowStock = tool.availableQty <= tool.minThreshold;
            const isOutOfStock = tool.availableQty === 0;
            const percentAvailable =
              tool.totalQty > 0 ? Math.round((tool.availableQty / tool.totalQty) * 100) : 0;
            const isPatientItem = isPatientLoanCategory({
              categoryId: tool.categoryId,
              categoryName: tool.category,
              categories,
            });
            const patientType = getEffectivePatientItemType(tool);
            const inCartQty = handoverCart.find(c => c.toolId === tool.id)?.qty || 0;

            return (
              <div
                key={tool.id}
                className={`bg-white border rounded-3xl p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between group ${
                  isOutOfStock
                    ? 'border-rose-300 bg-rose-50/20'
                    : isLowStock
                    ? 'border-amber-300 bg-amber-50/10'
                    : 'border-slate-200'
                }`}
              >
                <div>
                  {/* Top SKU Badge & QR Shortcut */}
                  <div className="flex items-center justify-between">
                    <button
                      onClick={() => onSelectToolForQR(tool)}
                      className="flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-amber-100 text-slate-800 hover:text-amber-900 border border-slate-200 transition-all font-mono text-xs font-bold"
                      title="คลิกเพื่อดูและพิมพ์ป้าย QR Code"
                    >
                      <QrCode className="w-3.5 h-3.5 text-amber-600" />
                      <span>{tool.code}</span>
                    </button>

                    <div className="flex items-center space-x-1.5">
                      {isOutOfStock ? (
                        <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold">
                          ถูกยืมหมด
                        </span>
                      ) : isLowStock ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold">
                          สต็อกต่ำ
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                          พร้อมใช้
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Tool Profile Image & Info Header */}
                  <div className="mt-3.5 flex gap-3.5 items-start">
                    {/* Tool Image Avatar with zoom preview */}
                    <div
                      onClick={() => tool.imageUrl && setPreviewImage({ url: tool.imageUrl, title: tool.name })}
                      className={`relative w-20 h-20 rounded-2xl overflow-hidden shrink-0 border border-slate-200 bg-slate-100 shadow-sm ${
                        tool.imageUrl ? 'cursor-pointer hover:ring-2 hover:ring-amber-500/60 transition-all' : ''
                      }`}
                      title={tool.imageUrl ? 'คลิกเพื่อดูรูปขยาย' : ''}
                    >
                      {tool.imageUrl ? (
                        <img
                          src={tool.imageUrl}
                          alt={tool.name}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-slate-400">
                          <Wrench className="w-6 h-6" />
                          <span className="text-[9px] mt-0.5">ไม่มีรูป</span>
                        </div>
                      )}
                      {tool.imageUrl && (
                        <span className="absolute bottom-1 right-1 p-0.5 bg-white/80 rounded text-[9px] shadow-sm">
                          🔍
                        </span>
                      )}
                    </div>

                    {/* Tool Title & Model & Location */}
                    <div className="flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => setSelectedDetailTool(tool)}
                        className="text-left w-full"
                      >
                        <h3 className="text-sm sm:text-base font-bold text-slate-900 group-hover:text-amber-600 transition-colors line-clamp-2 leading-snug">
                          {tool.name}
                        </h3>
                      </button>
                      <div className="flex items-center flex-wrap gap-1.5 mt-1">
                        {isSponsorBrand(tool.brand) && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold">
                            {tool.brand}
                          </span>
                        )}
                        <p className="text-xs text-slate-500 truncate font-medium">
                          {isSponsorBrand(tool.brand) ? tool.model : `${tool.brand} ${tool.model}`}
                        </p>
                      </div>
                      <div className="mt-1.5 flex items-center space-x-1 text-xs text-slate-600 font-medium">
                        <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span className="truncate">{tool.location}</span>
                      </div>
                      <div className="flex items-center flex-wrap gap-1 mt-0.5">
                        <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-md truncate max-w-full">
                          {tool.category}
                        </span>
                        {isPatientItem && (
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border inline-flex items-center gap-0.5 ${
                              patientType === 'CONSUMABLE'
                                ? 'bg-violet-50 text-violet-800 border-violet-200'
                                : 'bg-sky-50 text-sky-800 border-sky-200'
                            }`}
                          >
                            {patientType === 'CONSUMABLE' ? 'ไม่ต้องคืน • ให้เลย' : 'ต้องคืน'}
                          </span>
                        )}
                        {tool.subCategory && tool.subCategory !== tool.category && (
                          <span className="text-[10px] text-slate-500 truncate max-w-full">
                            • {tool.subCategory.split(' (')[0]}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Tool Spec / Notes Preview */}
                  {tool.notes && (
                    <button
                      type="button"
                      onClick={() => setSelectedDetailTool(tool)}
                      className="mt-3 w-full text-left p-2.5 rounded-2xl bg-amber-50/40 hover:bg-amber-50 border border-amber-100 transition-colors group/notes"
                    >
                      <p className="text-[11px] text-slate-700 leading-relaxed line-clamp-2">
                        {tool.notes}
                      </p>
                    </button>
                  )}

                  {/* Real-time Stock Visual Bar */}
                  <div className="mt-3.5 p-3 bg-slate-50 rounded-2xl border border-slate-100">
                    <div className="flex items-baseline justify-between mb-1.5">
                      <span className="text-xs text-slate-500 font-medium">คงเหลือพร้อมใช้งาน:</span>
                      <div className="text-right">
                        <span className="text-base font-extrabold text-emerald-600">
                          {tool.availableQty}
                        </span>
                        <span className="text-xs text-slate-500">
                          {' '}/ {tool.totalQty} {tool.unit}
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden flex">
                      <div
                        className={`h-2 rounded-full transition-all duration-500 ${
                          isOutOfStock
                            ? 'bg-rose-500'
                            : isLowStock
                            ? 'bg-amber-400'
                            : 'bg-emerald-500'
                        }`}
                        style={{ width: `${percentAvailable}%` }}
                      />
                    </div>

                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-200/60 font-medium">
                      <span>กำลังยืม: <strong className="text-amber-700">{tool.borrowedQty}</strong></span>
                      {tool.maintenanceQty > 0 && (
                        <span>ส่งซ่อม: <strong className="text-rose-600">{tool.maintenanceQty}</strong></span>
                      )}
                      <span>เกณฑ์เตือน: {tool.minThreshold}</span>
                    </div>
                  </div>
                </div>

                {/* Bottom Action Buttons: Fast Borrow / Handover Cart / Return / QR */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
                  {isPatientItem && onAddToCart ? (
                    <button
                      type="button"
                      onClick={() => onAddToCart(tool)}
                      disabled={tool.availableQty <= 0 || inCartQty >= tool.availableQty}
                      className={`flex-1 py-2.5 px-3 rounded-2xl font-bold text-xs flex items-center justify-center space-x-1.5 transition-all ${
                        tool.availableQty > 0 && inCartQty < tool.availableQty
                          ? patientType === 'CONSUMABLE'
                            ? 'bg-violet-600 hover:bg-violet-500 text-white shadow-sm active:scale-95'
                            : 'bg-sky-600 hover:bg-sky-500 text-white shadow-sm active:scale-95'
                          : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                      }`}
                    >
                      <ShoppingBasket className="w-3.5 h-3.5" />
                      <span>
                        {inCartQty > 0 ? `ใส่ตะกร้า (${inCartQty})` : '+ ใส่ตะกร้า'}
                      </span>
                    </button>
                  ) : (
                    <button
                      onClick={() => onSelectToolForBorrow(tool)}
                      disabled={tool.availableQty <= 0}
                      className={`flex-1 py-2.5 px-3 rounded-2xl font-bold text-xs flex items-center justify-center space-x-1.5 transition-all ${
                        tool.availableQty > 0
                          ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 shadow-md shadow-orange-500/20 active:scale-95'
                          : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                      }`}
                    >
                      <Zap className="w-3.5 h-3.5 fill-current" />
                      <span>ยืมด่วน</span>
                    </button>
                  )}

                  {isPatientItem && patientType === 'CONSUMABLE' ? (
                    <span className="py-2 px-2.5 rounded-2xl text-[10px] font-bold bg-violet-50 text-violet-700 border border-violet-200 whitespace-nowrap">
                      แจกจ่ายถาวร
                    </span>
                  ) : (
                    <button
                      onClick={() => onSelectToolForReturn(tool)}
                      disabled={tool.borrowedQty <= 0}
                      className={`py-2 px-3 rounded-2xl text-xs font-semibold flex items-center justify-center space-x-1 transition-all ${
                        tool.borrowedQty > 0
                          ? 'bg-slate-100 hover:bg-slate-200 text-emerald-800 border border-slate-200 active:scale-95'
                          : 'bg-slate-50 text-slate-300 border border-slate-100 cursor-not-allowed'
                      }`}
                      title={tool.borrowedQty > 0 ? 'ส่งคืนอุปกรณ์ที่ถูกยืม' : 'ไม่มีของที่ถูกยืม'}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>คืน ({tool.borrowedQty})</span>
                    </button>
                  )}

                  <button
                    onClick={() => setSelectedDetailTool(tool)}
                    className="p-2.5 rounded-2xl bg-slate-100 hover:bg-amber-100 text-slate-700 hover:text-amber-900 border border-slate-200 transition-colors"
                    title="ดูรายละเอียดและสเปกอุปกรณ์"
                    aria-label={`ดูรายละเอียด ${tool.name}`}
                  >
                    <Info className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => onSelectToolForQR(tool)}
                    className="p-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors"
                    title="พิมพ์ป้าย QR Code ติดเครื่องมือ"
                    aria-label={`พิมพ์ป้าย QR Code ${tool.name}`}
                  >
                    <Printer className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Enlarged Image Preview Modal */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl relative"
          >
            <div className="flex items-center justify-between p-4 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900 truncate pr-2">
                {previewImage.title}
              </h3>
              <button
                onClick={() => setPreviewImage(null)}
                className="p-1 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 bg-slate-950 flex items-center justify-center max-h-[70vh]">
              <img
                src={previewImage.url}
                alt={previewImage.title}
                className="max-h-[65vh] w-auto max-w-full object-contain rounded-xl"
              />
            </div>
            <div className="p-3 text-center text-xs text-slate-500 border-t border-slate-100">
              รูปภาพโปรไฟล์ประจำอุปกรณ์ในคลัง
            </div>
          </div>
        </div>
      )}

      {/* Full Tool Detail Modal */}
      <ToolDetailModal
        tool={selectedDetailTool}
        isOpen={Boolean(selectedDetailTool)}
        onClose={() => setSelectedDetailTool(null)}
        onBorrow={onSelectToolForBorrow}
        onReturn={onSelectToolForReturn}
        onOpenQR={onSelectToolForQR}
      />
      {/* Floating Batch Handover Cart Bar */}
      {handoverCart.length > 0 && onOpenCart && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-xl">
          <button
            type="button"
            onClick={onOpenCart}
            className="w-full bg-slate-900 hover:bg-slate-800 text-white px-5 py-3.5 rounded-2xl shadow-2xl border border-slate-700 flex items-center justify-between gap-3 transition-all"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-sky-500 text-white flex items-center justify-center shrink-0">
                <ShoppingBasket className="w-5 h-5" />
              </div>
              <div className="text-left min-w-0">
                <div className="text-sm font-extrabold truncate">
                  ตะกร้าส่งมอบ ({cartSummary.totalLines} รายการ • {cartSummary.totalQty} ชิ้น)
                </div>
                <div className="text-[11px] text-slate-300 truncate">
                  ต้องคืน {cartSummary.returnableLines} • ไม่ต้องคืน {cartSummary.consumableLines}
                </div>
              </div>
            </div>
            <span className="px-3.5 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-extrabold text-xs whitespace-nowrap shrink-0">
              เปิดตะกร้า →
            </span>
          </button>
        </div>
      )}
    </div>
  );
};

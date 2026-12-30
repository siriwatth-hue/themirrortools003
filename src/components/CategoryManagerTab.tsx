import React, { useState } from 'react';
import {
  FolderPlus,
  Edit2,
  Trash2,
  Check,
  X,
  ArrowRightLeft,
  FolderKanban,
  AlertTriangle,
} from 'lucide-react';
import type { CategoryItem, ToolItem } from '../types/inventory';
import {
  addCategory,
  updateCategory,
  deleteCategory,
  moveToolToCategory,
} from '../services/storage';

interface CategoryManagerTabProps {
  categories: CategoryItem[];
  tools: ToolItem[];
  onSuccess: (message: string) => void;
}

export const CategoryManagerTab: React.FC<CategoryManagerTabProps> = ({
  categories,
  tools,
  onSuccess,
}) => {
  const [newName, setNewName] = useState<string>('');
  const [newDesc, setNewDesc] = useState<string>('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState<string>('');
  const [editDesc, setEditDesc] = useState<string>('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [fallbackCatId, setFallbackCatId] = useState<string>('');
  const [moveToolSearch, setMoveToolSearch] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = addCategory({ name: newName, description: newDesc });
    if (!res.success) {
      setError(res.message);
      return;
    }
    setNewName('');
    setNewDesc('');
    onSuccess(res.message);
  };

  const handleStartEdit = (cat: CategoryItem) => {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditDesc(cat.description || '');
    setDeletingId(null);
    setError(null);
  };

  const handleSaveEdit = () => {
    if (!editingId) return;
    setError(null);
    const res = updateCategory({ id: editingId, name: editName, description: editDesc });
    if (!res.success) {
      setError(res.message);
      return;
    }
    setEditingId(null);
    onSuccess(res.message);
  };

  const handleStartDelete = (cat: CategoryItem) => {
    setError(null);
    if (categories.length <= 1) {
      setError('ต้องมีหมวดหมู่อย่างน้อย 1 หมวดหมู่ในระบบ');
      return;
    }
    const firstOther = categories.find(c => c.id !== cat.id);
    setDeletingId(cat.id);
    setFallbackCatId(firstOther?.id || '');
    setEditingId(null);
  };

  const handleConfirmDelete = (catId: string) => {
    setError(null);
    const res = deleteCategory({ id: catId, fallbackCategoryId: fallbackCatId });
    if (!res.success) {
      setError(res.message);
      return;
    }
    setDeletingId(null);
    onSuccess(res.message);
  };

  const handleMoveTool = (toolId: string, nextCategoryId: string) => {
    const res = moveToolToCategory(toolId, nextCategoryId);
    if (res.success) {
      onSuccess(res.message);
    } else {
      setError(res.message);
    }
  };

  const visibleTools = tools.filter(t => {
    const q = moveToolSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      t.code.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-2 text-rose-700 text-xs font-medium">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      {/* Add Category Form */}
      <form
        onSubmit={handleAdd}
        className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200 space-y-3"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <FolderPlus className="w-4 h-4 text-amber-600" />
          <span>เพิ่มหมวดหมู่ใหม่</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            placeholder="ชื่อหมวดหมู่ เช่น ป่วยให้ยืม, ภัยพิบัติ, งานสวน"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
          />
          <input
            type="text"
            placeholder="คำอธิบายสั้นๆ (ไม่บังคับ)"
            value={newDesc}
            onChange={e => setNewDesc(e.target.value)}
            className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!newName.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold text-xs shadow-sm transition-all"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>บันทึกหมวดหมู่</span>
          </button>
        </div>
      </form>

      {/* Category List */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
          <FolderKanban className="w-4 h-4 text-amber-600" />
          <span>หมวดหมู่ทั้งหมด ({categories.length})</span>
        </div>

        <div className="space-y-2">
          {categories.map(cat => {
            const count = tools.filter(
              t => t.categoryId === cat.id || (!t.categoryId && t.category === cat.name)
            ).length;
            const isEditing = editingId === cat.id;
            const isDeleting = deletingId === cat.id;

            return (
              <div
                key={cat.id}
                className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-2.5"
              >
                {isEditing ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={editName}
                        onChange={e => setEditName(e.target.value)}
                        aria-label="แก้ไขชื่อหมวดหมู่"
                        className="bg-slate-50 border border-amber-400 rounded-xl px-3 py-1.5 text-sm font-semibold text-slate-900 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={editDesc}
                        onChange={e => setEditDesc(e.target.value)}
                        placeholder="คำอธิบาย"
                        className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-sm text-slate-900 focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>ยกเลิก</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveEdit}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>บันทึกชื่อใหม่</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-slate-900">{cat.name}</span>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                          {count} รายการ
                        </span>
                      </div>
                      {cat.description && (
                        <p className="text-xs text-slate-500 mt-0.5">{cat.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(cat)}
                        title={`แก้ไข ${cat.name}`}
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-amber-100 text-amber-700 transition-colors"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStartDelete(cat)}
                        title={`ลบ ${cat.name}`}
                        disabled={categories.length <= 1}
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-100 text-rose-600 disabled:opacity-40 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {isDeleting && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="text-xs text-rose-800 space-y-1">
                      <p className="font-bold">ยืนยันลบหมวดหมู่ &quot;{cat.name}&quot;?</p>
                      {count > 0 && (
                        <div className="flex items-center gap-2 flex-wrap">
                          <span>ย้าย {count} รายการไปที่:</span>
                          <select
                            value={fallbackCatId}
                            onChange={e => setFallbackCatId(e.target.value)}
                            className="bg-white border border-rose-300 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800"
                          >
                            {categories
                              .filter(c => c.id !== cat.id)
                              .map(c => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                          </select>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setDeletingId(null)}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-semibold"
                      >
                        ยกเลิก
                      </button>
                      <button
                        type="button"
                        onClick={() => handleConfirmDelete(cat.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                      >
                        ยืนยันลบ
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick Move Items Between Categories */}
      <div className="pt-2 border-t border-slate-200 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <ArrowRightLeft className="w-4 h-4 text-amber-600" />
            <span>ย้ายรายการสิ่งของระหว่างหมวดหมู่</span>
          </div>
          <input
            type="text"
            placeholder="ค้นหาชื่อหรือรหัสเพื่อย้ายหมวด..."
            value={moveToolSearch}
            onChange={e => setMoveToolSearch(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40 sm:w-64"
          />
        </div>

        <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-2xl divide-y divide-slate-100 bg-white">
          {visibleTools.slice(0, 40).map(tool => (
            <div
              key={tool.id}
              className="px-3 py-2 flex items-center justify-between gap-3 text-xs hover:bg-slate-50"
            >
              <div className="min-w-0">
                <span className="font-mono font-bold text-amber-700 mr-2">{tool.code}</span>
                <span className="font-semibold text-slate-900">{tool.name}</span>
              </div>
              <select
                value={tool.categoryId || ''}
                onChange={e => handleMoveTool(tool.id, e.target.value)}
                aria-label={`เลือกหมวดหมู่สำหรับ ${tool.name}`}
                className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-800 focus:outline-none focus:border-amber-500 shrink-0 max-w-[180px]"
              >
                {categories.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

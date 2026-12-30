import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import {
  X,
  Wrench,
  User,
  Zap,
  AlertTriangle,
  Users,
  Plus,
  Pencil,
  Trash2,
  Check,
  BookmarkPlus,
  ChevronDown,
  Calendar,
} from 'lucide-react';
import { ToolItem, UserProfile } from '../types/inventory';
import {
  executeBorrow,
  getBorrowers,
  addBorrower,
  updateBorrower,
  deleteBorrower,
  subscribeToStore,
} from '../services/storage';
import { getTodayDateOnly } from '../utils/vehicleService';

function addDaysToDateStr(dateStr: string, days: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  const base = m
    ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
    : new Date();
  base.setUTCDate(base.getUTCDate() + days);
  const y = base.getUTCFullYear();
  const mo = String(base.getUTCMonth() + 1).padStart(2, '0');
  const d = String(base.getUTCDate()).padStart(2, '0');
  return `${y}-${mo}-${d}`;
}

interface BorrowModalProps {
  tool: ToolItem | null;
  currentUser: UserProfile;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export const BorrowModal: React.FC<BorrowModalProps> = ({
  tool,
  currentUser,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [qty, setQty] = useState<number>(1);
  const [borrowerName, setBorrowerName] = useState<string>('');
  const [borrowDate, setBorrowDate] = useState<string>(() => getTodayDateOnly());
  const [expectedReturnDate, setExpectedReturnDate] = useState<string>(() =>
    addDaysToDateStr(getTodayDateOnly(), 7)
  );
  const [borrowers, setBorrowers] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [listFeedback, setListFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Inline borrower directory manager state
  const [isManagingList, setIsManagingList] = useState<boolean>(false);
  const [newBorrowerInput, setNewBorrowerInput] = useState<string>('');
  const [editingOriginalName, setEditingOriginalName] = useState<string | null>(null);
  const [editingDraftName, setEditingDraftName] = useState<string>('');

  // Load saved borrowers and keep synced with store
  useEffect(() => {
    const syncBorrowers = () => {
      setBorrowers(getBorrowers());
    };
    syncBorrowers();
    return subscribeToStore(syncBorrowers);
  }, []);

  // Reset form state when modal opens for a tool
  useEffect(() => {
    if (isOpen && tool) {
      const today = getTodayDateOnly();
      setQty(1);
      setBorrowDate(today);
      setExpectedReturnDate(addDaysToDateStr(today, 7));
      setError(null);
      setListFeedback(null);
      setIsManagingList(false);
      setEditingOriginalName(null);
      setEditingDraftName('');
      setNewBorrowerInput('');
      setBorrowerName(currentUser.displayName || '');
    }
  }, [isOpen, tool?.id, currentUser.displayName]);

  if (!isOpen || !tool) return null;

  const trimmedName = borrowerName.trim();
  const isNewUnsavedName = trimmedName.length > 0 && !borrowers.includes(trimmedName);

  const flashListFeedback = (type: 'success' | 'error', text: string) => {
    setListFeedback({ type, text });
    setTimeout(() => {
      setListFeedback(prev => (prev?.text === text ? null : prev));
    }, 2500);
  };

  const handleQuickSaveCurrentName = () => {
    const res = addBorrower(borrowerName);
    if (res.success) {
      setBorrowerName(trimmedName);
      flashListFeedback('success', res.message);
    } else {
      flashListFeedback('error', res.message);
    }
  };

  const handleAddBorrower = () => {
    const res = addBorrower(newBorrowerInput);
    if (res.success) {
      const addedName = newBorrowerInput.trim();
      setNewBorrowerInput('');
      setBorrowerName(addedName);
      flashListFeedback('success', res.message);
    } else {
      flashListFeedback('error', res.message);
    }
  };

  const handleStartEdit = (name: string) => {
    setEditingOriginalName(name);
    setEditingDraftName(name);
    setListFeedback(null);
  };

  const handleCancelEdit = () => {
    setEditingOriginalName(null);
    setEditingDraftName('');
  };

  const handleSaveEdit = () => {
    if (!editingOriginalName) return;
    const res = updateBorrower(editingOriginalName, editingDraftName);
    if (res.success) {
      const nextName = editingDraftName.trim();
      if (borrowerName.trim() === editingOriginalName) {
        setBorrowerName(nextName);
      }
      setEditingOriginalName(null);
      setEditingDraftName('');
      flashListFeedback('success', res.message);
    } else {
      flashListFeedback('error', res.message);
    }
  };

  const handleDeleteBorrower = (name: string) => {
    deleteBorrower(name);
    if (editingOriginalName === name) {
      handleCancelEdit();
    }
    if (borrowerName.trim() === name) {
      setBorrowerName('');
    }
    flashListFeedback('success', `ลบรายชื่อ "${name}" แล้ว`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const nameToUse = borrowerName.trim();
    if (!nameToUse) {
      setError('กรุณาเลือกหรือใส่ชื่อคนยืม');
      return;
    }

    if (qty < 1 || qty > tool.availableQty) {
      setError(`จำนวนที่ยืมต้องอยู่ระหว่าง 1 ถึง ${tool.availableQty} ${tool.unit}`);
      return;
    }

    if (borrowDate && expectedReturnDate && expectedReturnDate < borrowDate) {
      setError('วันที่กำหนดคืนต้องไม่ก่อนวันที่เบิกอุปกรณ์');
      return;
    }

    const res = executeBorrow({
      toolId: tool.id,
      qty,
      staffName: nameToUse,
      borrowDate,
      expectedReturnDate,
      adminName: currentUser.displayName,
    });

    if (res.success) {
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.65 },
        });
      } catch {
        // ignore
      }
      onSuccess(res.message);
      onClose();
    } else {
      setError(res.message);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 animate-in fade-in duration-150">
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md max-h-[90vh] shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-amber-50/50 shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shadow-sm">
              <Zap className="w-5 h-5 fill-current" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">ยืมเครื่องมือด่วน (1 ขั้นตอน)</h2>
              <p className="text-xs text-slate-500">เลือกหรือพิมพ์ชื่อคนยืม แล้วกดปุ่มยืมได้เลย</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          {/* Tool Card Snapshot */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center space-x-3.5">
            {tool.imageUrl ? (
              <img
                src={tool.imageUrl}
                alt={tool.name}
                className="w-16 h-16 rounded-xl object-cover ring-1 ring-slate-200 bg-white shrink-0 shadow-sm"
              />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0 text-slate-400">
                <Wrench className="w-6 h-6" />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-center space-x-1.5">
                <span className="px-2 py-0.5 bg-amber-100 text-amber-800 font-mono text-[11px] font-bold rounded-md">
                  {tool.code}
                </span>
                <span className="text-xs text-slate-500 truncate">{tool.location}</span>
              </div>
              <h3 className="text-sm font-bold text-slate-900 mt-0.5 truncate">{tool.name}</h3>
              <p className="text-xs text-slate-500">
                พร้อมให้ยืม:{' '}
                <strong className="text-emerald-600 font-bold">
                  {tool.availableQty} {tool.unit}
                </strong>
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center space-x-2 text-rose-700 text-xs">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          {/* Borrower Selection & Editable Saved List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-sm font-bold text-slate-900">
                ชื่อคนยืม <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setIsManagingList(prev => !prev);
                  setEditingOriginalName(null);
                  setListFeedback(null);
                }}
                className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                  isManagingList
                    ? 'bg-amber-100 text-amber-900 border-amber-300'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>{isManagingList ? 'เสร็จสิ้น' : `แก้ไขรายชื่อ (${borrowers.length})`}</span>
              </button>
            </div>

            {/* Saved Borrowers Dropdown Select */}
            {borrowers.length > 0 && (
              <div className="relative">
                <Users className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <select
                  value={borrowers.includes(trimmedName) ? trimmedName : ''}
                  onChange={e => {
                    if (e.target.value) {
                      setBorrowerName(e.target.value);
                      setError(null);
                    }
                  }}
                  aria-label="เลือกจากรายชื่อผู้ยืมที่บันทึกไว้"
                  className="w-full appearance-none bg-white border border-slate-200 focus:border-amber-500 rounded-xl pl-10 pr-9 py-2.5 text-sm font-medium text-slate-800 focus:outline-none transition-all cursor-pointer"
                >
                  <option value="">-- เลือกจากรายชื่อที่บันทึกไว้ ({borrowers.length} คน) --</option>
                  {borrowers.map(name => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            )}

            {/* Direct Name Input + Quick Save Button */}
            <div className="relative">
              <User className="w-5 h-5 absolute left-3.5 top-3 text-slate-400" />
              <input
                type="text"
                required
                autoFocus
                placeholder="พิมพ์ชื่อคนยืม หรือเลือกจากด้านบน..."
                value={borrowerName}
                onChange={e => {
                  setBorrowerName(e.target.value);
                  if (error) setError(null);
                }}
                className={`w-full bg-slate-50 border-2 border-slate-200 focus:border-amber-500 focus:bg-white rounded-2xl pl-11 ${
                  isNewUnsavedName ? 'pr-28' : 'pr-4'
                } py-3 text-base font-semibold text-slate-900 placeholder-slate-400 focus:outline-none transition-all shadow-sm`}
              />
              {isNewUnsavedName && (
                <button
                  type="button"
                  onClick={handleQuickSaveCurrentName}
                  className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold transition-colors"
                  title="บันทึกชื่อนี้เก็บไว้ในรายการตัวเลือก"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>บันทึกชื่อ</span>
                </button>
              )}
            </div>

            {listFeedback && (
              <div
                className={`px-3 py-1.5 rounded-xl text-xs font-medium border ${
                  listFeedback.type === 'success'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                {listFeedback.text}
              </div>
            )}

            {/* Inline Borrower Directory Editor */}
            {isManagingList ? (
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">
                    จัดการรายชื่อผู้ยืมที่บันทึกไว้
                  </span>
                  <span className="text-[11px] text-slate-400">คลิกชื่อเพื่อเลือกใช้</span>
                </div>

                {/* Add new borrower row */}
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    placeholder="เพิ่มชื่อผู้ยืมใหม่..."
                    value={newBorrowerInput}
                    onChange={e => setNewBorrowerInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddBorrower();
                      }
                    }}
                    className="flex-1 bg-white border border-slate-200 focus:border-amber-500 rounded-xl px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddBorrower}
                    className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>เพิ่ม</span>
                  </button>
                </div>

                {/* Saved names list with Edit / Delete */}
                <div className="max-h-48 overflow-y-auto space-y-1.5 pr-0.5">
                  {borrowers.length === 0 ? (
                    <p className="text-center text-xs text-slate-400 py-3">
                      ยังไม่มีรายชื่อที่บันทึกไว้
                    </p>
                  ) : (
                    borrowers.map(name => {
                      const isEditing = editingOriginalName === name;
                      const isSelected = trimmedName === name;

                      return (
                        <div
                          key={name}
                          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border transition-colors ${
                            isSelected
                              ? 'bg-amber-50 border-amber-300'
                              : 'bg-white border-slate-200'
                          }`}
                        >
                          {isEditing ? (
                            <>
                              <input
                                type="text"
                                autoFocus
                                value={editingDraftName}
                                onChange={e => setEditingDraftName(e.target.value)}
                                onKeyDown={e => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleSaveEdit();
                                  } else if (e.key === 'Escape') {
                                    handleCancelEdit();
                                  }
                                }}
                                className="flex-1 bg-slate-50 border border-amber-400 rounded-lg px-2 py-1 text-xs font-medium text-slate-900 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={handleSaveEdit}
                                className="p-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white transition-colors"
                                title="บันทึกการแก้ไข"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={handleCancelEdit}
                                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                                title="ยกเลิก"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => setBorrowerName(name)}
                                className="flex-1 text-left text-xs font-semibold text-slate-800 hover:text-amber-800 truncate py-0.5"
                              >
                                {name}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStartEdit(name)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-amber-700 hover:bg-amber-50 transition-colors"
                                title={`แก้ไข ${name}`}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteBorrower(name)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                title={`ลบ ${name}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
              /* Quick 1-tap Name Chips */
              borrowers.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-slate-400">เลือกด่วน:</span>
                  {borrowers.map(name => {
                    const isSelected = trimmedName === name;
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => {
                          setBorrowerName(name);
                          if (error) setError(null);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                          isSelected
                            ? 'bg-amber-100 text-amber-900 border-amber-300 font-bold'
                            : 'bg-slate-100 hover:bg-amber-50 text-slate-700 hover:text-amber-900 border-slate-200'
                        }`}
                      >
                        {name}
                      </button>
                    );
                  })}
                </div>
              )
            )}
          </div>

          {/* Quick Quantity (If tool has more than 1 available) */}
          {tool.availableQty > 1 && (
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-semibold text-slate-700">
                จำนวนที่ยืม ({tool.unit}):
              </span>
              <div className="flex items-center border border-slate-200 bg-slate-50 rounded-xl overflow-hidden shadow-sm">
                <button
                  type="button"
                  onClick={() => setQty(Math.max(1, qty - 1))}
                  className="px-3 py-1.5 hover:bg-slate-200 text-slate-700 font-bold transition-colors text-sm"
                >
                  -
                </button>
                <span className="px-4 py-1.5 font-bold text-slate-900 text-sm bg-white">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() => setQty(Math.min(tool.availableQty, qty + 1))}
                  className="px-3 py-1.5 hover:bg-slate-200 text-slate-700 font-bold transition-colors text-sm"
                >
                  +
                </button>
              </div>
            </div>
          )}

          {/* Borrow & Expected Return Dates */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-amber-600" />
                <span>กำหนดระยะเวลาเบิก-คืน</span>
              </span>
              <div className="flex items-center gap-1">
                {[3, 7, 14, 30].map(days => {
                  const presetDate = addDaysToDateStr(borrowDate || getTodayDateOnly(), days);
                  const active = expectedReturnDate === presetDate;
                  return (
                    <button
                      key={days}
                      type="button"
                      onClick={() => {
                        setExpectedReturnDate(presetDate);
                        if (error) setError(null);
                      }}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors ${
                        active
                          ? 'bg-amber-500 text-slate-950 border-amber-500'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-amber-50'
                      }`}
                    >
                      +{days} วัน
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  วันที่เบิก
                </label>
                <input
                  type="date"
                  required
                  value={borrowDate}
                  onChange={e => {
                    const nextBorrow = e.target.value;
                    setBorrowDate(nextBorrow);
                    if (expectedReturnDate && nextBorrow > expectedReturnDate) {
                      setExpectedReturnDate(nextBorrow);
                    }
                    if (error) setError(null);
                  }}
                  className="w-full bg-white border border-slate-200 focus:border-amber-500 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  กำหนดวันคืน
                </label>
                <input
                  type="date"
                  required
                  min={borrowDate}
                  value={expectedReturnDate}
                  onChange={e => {
                    setExpectedReturnDate(e.target.value);
                    if (error) setError(null);
                  }}
                  className="w-full bg-white border border-slate-200 focus:border-amber-500 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-900 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* 1-Click Action Button: ยืมได้เลย */}
          <div className="pt-2">
            <button
              type="submit"
              className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold py-3.5 px-6 rounded-2xl text-base shadow-lg shadow-orange-500/25 transition-all transform active:scale-98 flex items-center justify-center space-x-2"
            >
              <Zap className="w-5 h-5 fill-current" />
              <span>ยืมได้เลย</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

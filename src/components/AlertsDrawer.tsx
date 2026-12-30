import React, { useState } from 'react';
import {
  X,
  Bell,
  CheckCheck,
  AlertTriangle,
  Clock,
  Wrench,
  CheckCircle2,
  Car,
} from 'lucide-react';
import { StockAlert } from '../types/inventory';
import { markAlertAsRead, markAllAlertsAsRead } from '../services/storage';

type AlertFilter = 'ALL' | 'DUE_SOON' | 'OVERDUE' | 'VEHICLE' | 'BORROWED' | 'LOW_STOCK';

interface AlertsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  alerts: StockAlert[];
  onOpenVehicles?: () => void;
  onMarkAllRead?: () => void;
}

export const AlertsDrawer: React.FC<AlertsDrawerProps> = ({
  isOpen,
  onClose,
  alerts,
  onOpenVehicles,
  onMarkAllRead,
}) => {
  const [filterType, setFilterType] = useState<AlertFilter>('ALL');

  if (!isOpen) return null;

  const filteredAlerts = alerts.filter(a => {
    if (filterType === 'ALL') return true;
    return a.type === filterType;
  });

  const unreadCount = alerts.filter(a => !a.read).length;

  const handleMarkAll = () => {
    if (onMarkAllRead) {
      onMarkAllRead();
    } else {
      const derivedIds = alerts.filter(a => a.derived).map(a => a.id);
      markAllAlertsAsRead(derivedIds);
    }
  };

  const handleClickAlert = (alert: StockAlert) => {
    markAlertAsRead(alert.id);
    if (alert.type === 'VEHICLE' && onOpenVehicles) {
      onOpenVehicles();
      onClose();
    }
  };

  const filterTabs: { id: AlertFilter; label: string }[] = [
    { id: 'ALL', label: `ทั้งหมด (${alerts.length})` },
    { id: 'OVERDUE', label: 'เกินกำหนด' },
    { id: 'DUE_SOON', label: 'ใกล้ถึงคืน' },
    { id: 'VEHICLE', label: 'ยานพาหนะ' },
    { id: 'BORROWED', label: 'ถูกเบิก' },
    { id: 'LOW_STOCK', label: 'สต็อกต่ำ' },
  ];

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/50 animate-in fade-in duration-150">
      <div className="absolute inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white border-l border-slate-200 shadow-2xl flex flex-col">
          {/* Drawer Header */}
          <div className="p-5 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="relative p-2 rounded-xl bg-amber-100 text-amber-700">
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white ring-2 ring-white">
                    {unreadCount}
                  </span>
                )}
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">การแจ้งเตือนแบบเรียลไทม์</h2>
                <p className="text-xs text-slate-500">
                  แจ้งเตือนใกล้คืน/เกินกำหนด เซอร์วิสยานพาหนะ และสต็อกต่ำ
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              aria-label="ปิดการแจ้งเตือน"
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Filter Pills & Mark All Read */}
          <div className="px-5 py-3 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between gap-2 text-xs">
            <div className="flex gap-1 overflow-x-auto py-1">
              {filterTabs.map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setFilterType(tab.id)}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all whitespace-nowrap shrink-0 ${
                    filterType === tab.id
                      ? 'bg-amber-500 text-slate-950 shadow-sm'
                      : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {unreadCount > 0 && (
              <button
                onClick={handleMarkAll}
                className="text-[11px] text-amber-700 font-bold hover:text-amber-800 flex items-center space-x-1 shrink-0"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>อ่านทั้งหมด</span>
              </button>
            )}
          </div>

          {/* Alerts List */}
          <div className="p-4 overflow-y-auto flex-1 space-y-3">
            {filteredAlerts.length === 0 ? (
              <div className="text-center py-12 text-slate-400 space-y-2">
                <CheckCircle2 className="w-10 h-10 mx-auto text-slate-300" />
                <p className="text-sm font-medium">ไม่มีรายการแจ้งเตือนในหมวดหมู่นี้</p>
              </div>
            ) : (
              filteredAlerts.map(alert => {
                const isUnread = !alert.read;
                const isDanger = alert.severity === 'danger';
                const iconBoxClass =
                  alert.type === 'LOW_STOCK' || (alert.type === 'OVERDUE' && isDanger) || (alert.type === 'VEHICLE' && isDanger)
                    ? 'bg-rose-100 text-rose-600'
                    : alert.type === 'DUE_SOON' || alert.type === 'VEHICLE' || alert.type === 'OVERDUE'
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-blue-100 text-blue-600';

                return (
                  <div
                    key={alert.id}
                    onClick={() => handleClickAlert(alert)}
                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer relative ${
                      isUnread
                        ? isDanger
                          ? 'bg-rose-50/40 border-rose-300 shadow-sm'
                          : 'bg-amber-50/40 border-amber-300 shadow-sm'
                        : 'bg-slate-50 border-slate-200 opacity-80'
                    }`}
                  >
                    {isUnread && (
                      <span
                        className={`absolute top-3 right-3 w-2 h-2 rounded-full ${
                          isDanger ? 'bg-rose-500' : 'bg-amber-500'
                        }`}
                      />
                    )}

                    <div className="flex items-start space-x-3">
                      <div
                        className={`w-8 h-8 rounded-xl shrink-0 flex items-center justify-center mt-0.5 ${iconBoxClass}`}
                      >
                        {(alert.type === 'LOW_STOCK' || alert.type === 'MAINTENANCE') && (
                          <AlertTriangle className="w-4 h-4" />
                        )}
                        {(alert.type === 'OVERDUE' || alert.type === 'DUE_SOON') && (
                          <Clock className="w-4 h-4" />
                        )}
                        {alert.type === 'BORROWED' && <Wrench className="w-4 h-4" />}
                        {alert.type === 'VEHICLE' && <Car className="w-4 h-4" />}
                      </div>

                      <div className="flex-1 pr-4 min-w-0">
                        <div className="flex items-center space-x-1.5 flex-wrap">
                          <span className="font-mono text-[10px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">
                            {alert.toolCode}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {new Date(alert.timestamp).toLocaleDateString('th-TH', {
                              day: 'numeric',
                              month: 'short',
                            })}
                          </span>
                        </div>

                        <h4 className="text-xs font-bold text-slate-900 mt-1">{alert.title}</h4>
                        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed font-medium">
                          {alert.message}
                        </p>
                        {alert.type === 'VEHICLE' && onOpenVehicles && (
                          <span className="inline-block mt-1 text-[11px] font-bold text-amber-700">
                            คลิกเพื่อเปิดหน้ายานพาหนะ →
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

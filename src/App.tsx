/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Navbar, AppNavTab } from './components/Navbar';
import { DashboardStats } from './components/DashboardStats';
import { InventoryList } from './components/InventoryList';
import { VehiclesView } from './components/VehiclesView';
import { TransactionHistoryView } from './components/TransactionHistoryView';
import { MonthlyAnalyticsView } from './components/MonthlyAnalyticsView';
import { QuickScanModal } from './components/QuickScanModal';
import { BorrowModal } from './components/BorrowModal';
import { ReturnModal } from './components/ReturnModal';
import { QRCodeBadgeModal } from './components/QRCodeBadgeModal';
import { BackofficeModal } from './components/BackofficeModal';
import { GoogleSheetsSyncModal } from './components/GoogleSheetsSyncModal';
import { SecurityAuthModal } from './components/SecurityAuthModal';
import { AlertsDrawer } from './components/AlertsDrawer';
import { AdminLoginGate } from './components/AdminLoginGate';
import { ToolDetailModal } from './components/ToolDetailModal';
import { PatientHandoverCartModal } from './components/PatientHandoverCartModal';
import {
  HandoverCartItem,
  getEffectivePatientItemType,
} from './utils/patientLoan';

import {
  ToolItem,
  CategoryItem,
  Vehicle,
  BorrowTransaction,
  StockAlert,
  UserProfile,
  MonthlyStats,
  AppBranding,
} from './types/inventory';
import {
  getTools,
  getCategories,
  getVehicles,
  getTransactions,
  getAlerts,
  getReadDerivedAlertIds,
  markAllAlertsAsRead,
  getBranding,
  getSeedPayload,
  applyRemoteSnapshot,
  applyRemoteMutation,
  calculateMonthlyStats,
  subscribeToStore,
} from './services/storage';
import { computeDerivedAlerts } from './utils/notifications';
import { DEFAULT_APP_BRANDING, sanitizePageTitle } from './utils/branding';
import {
  applyRemoteAdminProfile,
  getAdminProfile,
  isAdminAuthenticated,
  logoutAdmin,
  subscribeToAdminSession,
  verifyServerSession,
} from './services/auth';
import {
  connectSyncClient,
  disconnectSyncClient,
  getAuthToken,
  seedServerIfNeeded,
} from './services/sync';
import { CheckCircle2 } from 'lucide-react';

export default function App() {
  // Store states
  const [tools, setTools] = useState<ToolItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [transactions, setTransactions] = useState<BorrowTransaction[]>([]);
  const [storedAlerts, setStoredAlerts] = useState<StockAlert[]>([]);
  const [readDerivedIds, setReadDerivedIds] = useState<string[]>([]);
  const [monthlyStats, setMonthlyStats] = useState<MonthlyStats | null>(null);
  const [branding, setBranding] = useState<AppBranding>(DEFAULT_APP_BRANDING);

  // Active navigation tab
  const [currentTab, setCurrentTab] = useState<AppNavTab>('inventory');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Admin-only session gate (locked by default until admin enters passcode)
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => isAdminAuthenticated());
  const [currentUser, setCurrentUser] = useState<UserProfile>(() => getAdminProfile());

  // Modals & Drawers state
  const [isScanOpen, setIsScanOpen] = useState<boolean>(false);
  const [isBorrowOpen, setIsBorrowOpen] = useState<boolean>(false);
  const [isReturnOpen, setIsReturnOpen] = useState<boolean>(false);
  const [isQROpen, setIsQROpen] = useState<boolean>(false);
  const [isBackofficeOpen, setIsBackofficeOpen] = useState<boolean>(false);
  const [isSheetsSyncOpen, setIsSheetsSyncOpen] = useState<boolean>(false);
  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);
  const [isAlertsOpen, setIsAlertsOpen] = useState<boolean>(false);
  const [isHandoverCartOpen, setIsHandoverCartOpen] = useState<boolean>(false);
  const [handoverCart, setHandoverCart] = useState<HandoverCartItem[]>([]);
  const [viewBatchTxs, setViewBatchTxs] = useState<BorrowTransaction[] | null>(null);

  // Selected tool/transaction for actions
  const [selectedTool, setSelectedTool] = useState<ToolItem | null>(null);
  const [deepLinkTool, setDeepLinkTool] = useState<ToolItem | null>(null);
  const [pendingQrCode, setPendingQrCode] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('tool');
    return code && code.trim() ? code.trim() : null;
  });

  // Toast Notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  // Load initial store data and listen to updates
  useEffect(() => {
    const refreshData = () => {
      const currentTools = getTools();
      const currentCategories = getCategories();
      const currentVehicles = getVehicles();
      const currentTxs = getTransactions();
      const currentAlerts = getAlerts();
      setTools(currentTools);
      setCategories(currentCategories);
      setVehicles(currentVehicles);
      setTransactions(currentTxs);
      setStoredAlerts(currentAlerts);
      setReadDerivedIds(getReadDerivedAlertIds());
      setBranding(getBranding());
      setMonthlyStats(calculateMonthlyStats());
    };

    refreshData();
    const unsubscribe = subscribeToStore(refreshData);
    return () => unsubscribe();
  }, []);

  // Auto-open scanned QR deep-link tool (?tool=CODE) once authenticated & loaded
  useEffect(() => {
    if (!isAuthenticated || !pendingQrCode || tools.length === 0) return;
    const lookup = pendingQrCode.toLowerCase();
    const match = tools.find(
      t =>
        t.code.toLowerCase() === lookup ||
        t.id.toLowerCase() === lookup ||
        (t.serialNumber && t.serialNumber.toLowerCase() === lookup)
    );
    if (match) {
      setCurrentTab('inventory');
      setDeepLinkTool(match);
    } else {
      showToast(`ไม่พบอุปกรณ์รหัส "${pendingQrCode}" จากลิงก์ QR Code`);
    }
    setPendingQrCode(null);
    if (typeof window !== 'undefined' && window.location.search) {
      const nextUrl = `${window.location.pathname}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [isAuthenticated, pendingQrCode, tools]);

  // Keep browser tab title and meta tags aligned with admin branding
  useEffect(() => {
    const title = sanitizePageTitle(branding);
    document.title = title;
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) {
      ogTitle.setAttribute('content', title);
    }
  }, [branding]);

  // Verify persisted session token with server and subscribe to session changes
  useEffect(() => {
    const unsubAuth = subscribeToAdminSession(({ authenticated, user }) => {
      setIsAuthenticated(authenticated);
      setCurrentUser(user);
    });
    if (getAuthToken()) {
      void verifyServerSession();
    }
    return () => {
      unsubAuth();
    };
  }, []);

  // Connect real-time multi-device sync while authenticated
  useEffect(() => {
    if (!isAuthenticated) {
      disconnectSyncClient();
      return;
    }

    let cancelled = false;

    const handleUnauthorized = () => {
      if (cancelled) return;
      logoutAdmin();
      setIsAuthOpen(false);
      setIsBackofficeOpen(false);
      setIsSheetsSyncOpen(false);
      setIsAlertsOpen(false);
      setIsScanOpen(false);
      setIsBorrowOpen(false);
      setIsReturnOpen(false);
      setIsQROpen(false);
      showToast('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
    };

    connectSyncClient({
      onSnapshot: data => {
        if (cancelled) return;
        if (!data.seeded) {
          void seedServerIfNeeded({
            ...getSeedPayload(),
            adminProfile: getAdminProfile(),
          }).then(seededData => {
            if (!cancelled && seededData) {
              applyRemoteSnapshot(seededData);
              applyRemoteAdminProfile(seededData.adminProfile);
            }
          });
          return;
        }
        applyRemoteSnapshot(data);
        applyRemoteAdminProfile(data.adminProfile);
      },
      onMutation: (mutation, revision) => {
        if (cancelled) return;
        if (mutation.type === 'adminProfile:set') {
          applyRemoteAdminProfile(mutation.value);
          return;
        }
        applyRemoteMutation(mutation, revision);
      },
      onUnauthorized: handleUnauthorized,
    });

    return () => {
      cancelled = true;
      disconnectSyncClient();
    };
  }, [isAuthenticated]);

  // Handlers for tool selection
  const handleSelectToolForBorrow = (tool: ToolItem) => {
    setSelectedTool(tool);
    setIsBorrowOpen(true);
  };

  const handleSelectToolForReturn = (tool: ToolItem) => {
    setSelectedTool(tool);
    setIsReturnOpen(true);
  };

  const handleSelectToolForQR = (tool: ToolItem) => {
    setSelectedTool(tool);
    setIsQROpen(true);
  };

  const handleTriggerReturnFromHistory = (tx: BorrowTransaction) => {
    const matchingTool = tools.find(t => t.id === tx.toolId) || null;
    setSelectedTool(matchingTool);
    setIsReturnOpen(true);
  };

  // Sync cart maxQty and remove deleted/out-of-stock tools if remote device updates inventory
  const syncedHandoverCart = handoverCart
    .map(item => {
      const liveTool = tools.find(t => t.id === item.toolId);
      if (!liveTool || liveTool.availableQty <= 0) return null;
      return {
        ...item,
        toolCode: liveTool.code,
        toolName: liveTool.name,
        unit: liveTool.unit,
        patientItemType: getEffectivePatientItemType(liveTool),
        maxQty: liveTool.availableQty,
        qty: Math.min(item.qty, liveTool.availableQty),
      };
    })
    .filter((item): item is HandoverCartItem => item !== null);

  const handleAddToHandoverCart = (tool: ToolItem) => {
    if (tool.availableQty <= 0) return;
    setHandoverCart(prev => {
      const existing = prev.find(i => i.toolId === tool.id);
      if (existing) {
        const nextQty = Math.min(tool.availableQty, existing.qty + 1);
        return prev.map(i =>
          i.toolId === tool.id ? { ...i, qty: nextQty, maxQty: tool.availableQty } : i
        );
      }
      return [
        ...prev,
        {
          toolId: tool.id,
          toolCode: tool.code,
          toolName: tool.name,
          unit: tool.unit,
          imageUrl: tool.imageUrl,
          patientItemType: getEffectivePatientItemType(tool),
          qty: 1,
          maxQty: tool.availableQty,
          expectedReturnDate: '',
        },
      ];
    });
    showToast(`เพิ่ม "${tool.name}" ลงตะกร้าส่งมอบแล้ว`);
  };

  const handleUpdateCartQty = (toolId: string, qty: number) => {
    setHandoverCart(prev => prev.map(i => (i.toolId === toolId ? { ...i, qty } : i)));
  };

  const handleUpdateCartReturnDate = (toolId: string, expectedReturnDate: string) => {
    setHandoverCart(prev =>
      prev.map(i => (i.toolId === toolId ? { ...i, expectedReturnDate } : i))
    );
  };

  const handleRemoveFromCart = (toolId: string) => {
    setHandoverCart(prev => prev.filter(i => i.toolId !== toolId));
  };

  const readDerivedSet = new Set(readDerivedIds);
  const derivedAlerts = computeDerivedAlerts({ transactions, vehicles }).map(a => ({
    ...a,
    read: readDerivedSet.has(a.id),
  }));
  const alerts: StockAlert[] = [...derivedAlerts, ...storedAlerts];
  const unreadAlertCount = alerts.filter(a => !a.read).length;
  const vehicleAlertCount = derivedAlerts.filter(a => a.type === 'VEHICLE').length;
  const overdueAlertCount = derivedAlerts.filter(a => a.type === 'OVERDUE').length;
  const dueSoonAlertCount = derivedAlerts.filter(a => a.type === 'DUE_SOON').length;

  // Lock entire system behind admin-only passcode gate when unauthenticated
  if (!isAuthenticated) {
    return (
      <AdminLoginGate
        branding={branding}
        onLoginSuccess={(user, message) => {
          setCurrentUser(user);
          setIsAuthenticated(true);
          showToast(message);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans selection:bg-amber-400 selection:text-slate-950">
      {/* Top Navigation */}
      <Navbar
        user={currentUser}
        branding={branding}
        unreadAlertCount={unreadAlertCount}
        vehicleAlertCount={vehicleAlertCount}
        onOpenScan={() => setIsScanOpen(true)}
        onOpenAlerts={() => setIsAlertsOpen(true)}
        onOpenSheetsSync={() => setIsSheetsSyncOpen(true)}
        onOpenBackoffice={() => setIsBackofficeOpen(true)}
        onOpenAuth={() => setIsAuthOpen(true)}
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        onLogout={() => {
          logoutAdmin();
          setIsAuthOpen(false);
          setIsBackofficeOpen(false);
          setIsSheetsSyncOpen(false);
          setIsAlertsOpen(false);
          setIsScanOpen(false);
          setIsBorrowOpen(false);
          setIsReturnOpen(false);
          setIsQROpen(false);
          setIsHandoverCartOpen(false);
          setViewBatchTxs(null);
          setDeepLinkTool(null);
        }}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Real-time Toast Banner */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-[70] bg-emerald-600 text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center space-x-3 border border-emerald-400/40 animate-in slide-in-from-bottom-5">
            <CheckCircle2 className="w-5 h-5 text-emerald-200 shrink-0" />
            <span className="text-sm font-medium">{toastMessage}</span>
          </div>
        )}

        {/* Dashboard Overview Metrics */}
        <DashboardStats
          tools={tools}
          transactions={transactions}
          categoriesCount={categories.length}
          overdueCount={overdueAlertCount}
          dueSoonCount={dueSoonAlertCount}
          vehicleAlertCount={vehicleAlertCount}
          onOpenScan={() => setIsScanOpen(true)}
          onOpenAddTool={() => setIsBackofficeOpen(true)}
          onFilterStatus={status => {
            setCurrentTab('inventory');
            setStatusFilter(status);
          }}
        />

        {/* Tab 1: Inventory List View */}
        {currentTab === 'inventory' && (
          <InventoryList
            tools={tools}
            categories={categories}
            onSelectToolForBorrow={handleSelectToolForBorrow}
            onSelectToolForReturn={handleSelectToolForReturn}
            onSelectToolForQR={handleSelectToolForQR}
            statusFilter={statusFilter}
            setStatusFilter={setStatusFilter}
            handoverCart={syncedHandoverCart}
            onAddToCart={handleAddToHandoverCart}
            onOpenCart={() => {
              setViewBatchTxs(null);
              setIsHandoverCartOpen(true);
            }}
          />
        )}

        {/* Tab: Vehicles & Service Management */}
        {currentTab === 'vehicles' && (
          <VehiclesView
            vehicles={vehicles}
            onSuccess={showToast}
          />
        )}

        {/* Tab 2: Transaction History View */}
        {currentTab === 'history' && (
          <TransactionHistoryView
            transactions={transactions}
            tools={tools}
            onTriggerReturn={handleTriggerReturnFromHistory}
            onOpenSheetsSync={() => setIsSheetsSyncOpen(true)}
            onViewBatchSummary={batchTxs => {
              setViewBatchTxs(batchTxs);
              setIsHandoverCartOpen(true);
            }}
          />
        )}

        {/* Tab 3: Monthly Graphic Analytics View */}
        {currentTab === 'analytics' && monthlyStats && (
          <MonthlyAnalyticsView
            stats={monthlyStats}
            tools={tools}
            transactions={transactions}
            branding={branding}
            onOpenSheetsSync={() => setIsSheetsSyncOpen(true)}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            {branding.appName} • {branding.subtitle || 'ระบบบริหารคลังอุปกรณ์และเครื่องมือช่างอัจฉริยะ'}
          </span>
          <div className="flex items-center space-x-4">
            <span>สแกน QR Code</span>
            <span>•</span>
            <span>สต็อกเรียลไทม์</span>
            <span>•</span>
            <span>ส่งออก CSV / Sheets</span>
            <span>•</span>
            <span>ระบบบัญชีภายใน</span>
          </div>
        </div>
      </footer>

      {/* Modals & Dialogs */}
      <QuickScanModal
        isOpen={isScanOpen}
        onClose={() => setIsScanOpen(false)}
        tools={tools}
        onSelectToolForBorrow={handleSelectToolForBorrow}
        onSelectToolForReturn={handleSelectToolForReturn}
      />

      <BorrowModal
        tool={selectedTool}
        currentUser={currentUser}
        isOpen={isBorrowOpen}
        onClose={() => setIsBorrowOpen(false)}
        onSuccess={msg => showToast(msg)}
      />

      <ReturnModal
        tool={selectedTool}
        activeTransactions={transactions}
        currentUser={currentUser}
        isOpen={isReturnOpen}
        onClose={() => setIsReturnOpen(false)}
        onSuccess={msg => showToast(msg)}
      />

      <QRCodeBadgeModal
        tool={selectedTool}
        branding={branding}
        isOpen={isQROpen}
        onClose={() => setIsQROpen(false)}
      />

      <BackofficeModal
        isOpen={isBackofficeOpen}
        onClose={() => setIsBackofficeOpen(false)}
        tools={tools}
        categories={categories}
        currentUser={currentUser}
        branding={branding}
        onOpenAuth={() => {
          setIsBackofficeOpen(false);
          setIsAuthOpen(true);
        }}
        onShowQR={tool => {
          setSelectedTool(tool);
          setIsQROpen(true);
        }}
        onSuccess={msg => showToast(msg)}
      />

      <GoogleSheetsSyncModal
        isOpen={isSheetsSyncOpen}
        onClose={() => setIsSheetsSyncOpen(false)}
        tools={tools}
        transactions={transactions}
        currentUser={currentUser}
        onOpenAuth={() => {
          setIsSheetsSyncOpen(false);
          setIsAuthOpen(true);
        }}
        onSuccess={msg => showToast(msg)}
      />

      <SecurityAuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        currentUser={currentUser}
        setCurrentUser={setCurrentUser}
        onSuccess={msg => showToast(msg)}
      />

      <AlertsDrawer
        isOpen={isAlertsOpen}
        onClose={() => setIsAlertsOpen(false)}
        alerts={alerts}
        onOpenVehicles={() => setCurrentTab('vehicles')}
        onMarkAllRead={() => markAllAlertsAsRead(derivedAlerts.map(a => a.id))}
      />

      <ToolDetailModal
        tool={deepLinkTool}
        isOpen={Boolean(deepLinkTool)}
        onClose={() => setDeepLinkTool(null)}
        onBorrow={tool => {
          setDeepLinkTool(null);
          handleSelectToolForBorrow(tool);
        }}
        onReturn={tool => {
          setDeepLinkTool(null);
          handleSelectToolForReturn(tool);
        }}
        onOpenQR={tool => {
          setDeepLinkTool(null);
          handleSelectToolForQR(tool);
        }}
      />

      <PatientHandoverCartModal
        isOpen={isHandoverCartOpen}
        onClose={() => {
          setIsHandoverCartOpen(false);
          setViewBatchTxs(null);
        }}
        items={syncedHandoverCart}
        onUpdateQty={handleUpdateCartQty}
        onUpdateReturnDate={handleUpdateCartReturnDate}
        onRemoveItem={handleRemoveFromCart}
        onClearCart={() => setHandoverCart([])}
        currentUser={currentUser}
        branding={branding}
        onSuccess={showToast}
        viewBatchTransactions={viewBatchTxs}
      />
    </div>
  );
}

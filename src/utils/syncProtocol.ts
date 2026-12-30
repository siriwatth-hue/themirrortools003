import type {
  AppBranding,
  BorrowTransaction,
  CategoryItem,
  StockAlert,
  ToolItem,
  UserProfile,
  Vehicle,
} from '../types/inventory';

export interface SyncStoreData {
  seeded: boolean;
  revision: number;
  tools: ToolItem[];
  categories: CategoryItem[];
  vehicles: Vehicle[];
  transactions: BorrowTransaction[];
  alerts: StockAlert[];
  borrowers: string[];
  branding: AppBranding;
  adminProfile: UserProfile;
  brandingUpdatedAt: string;
  borrowersUpdatedAt: string;
  adminProfileUpdatedAt: string;
}

export type SyncMutationPayload =
  | { type: 'tool:upsert'; item: ToolItem }
  | { type: 'tool:delete'; itemId: string }
  | { type: 'category:upsert'; item: CategoryItem }
  | {
      type: 'category:delete';
      itemId: string;
      fallbackCategoryId: string;
      fallbackCategoryName: string;
    }
  | { type: 'vehicle:upsert'; item: Vehicle }
  | { type: 'vehicle:delete'; itemId: string }
  | { type: 'transaction:upsert'; item: BorrowTransaction }
  | { type: 'alert:upsert'; item: StockAlert }
  | { type: 'alerts:markAllRead' }
  | { type: 'borrowers:set'; items: string[] }
  | { type: 'branding:set'; value: AppBranding }
  | { type: 'adminProfile:set'; value: UserProfile };

export type SyncMutation = SyncMutationPayload & {
  id: string;
  clientId: string;
  timestamp: string;
};

export type SyncServerMessage =
  | { type: 'sync:snapshot'; data: SyncStoreData }
  | { type: 'sync:mutation'; mutation: SyncMutation; revision: number }
  | { type: 'sync:ack'; mutationId: string; revision: number; applied: boolean }
  | { type: 'sync:error'; message: string };

export type SyncClientMessage =
  | { type: 'sync:hello'; token: string; clientId: string; lastRevision: number }
  | { type: 'sync:mutate'; mutation: SyncMutation };

export const MAX_RECENT_MUTATION_IDS = 500;

function parseTimeMs(iso?: string): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

export function createEmptySyncStore(
  defaultBranding: AppBranding,
  defaultAdminProfile: UserProfile,
  defaultCategories: CategoryItem[] = [],
  defaultVehicles: Vehicle[] = []
): SyncStoreData {
  return {
    seeded: false,
    revision: 0,
    tools: [],
    categories: defaultCategories.map(c => ({ ...c })),
    vehicles: defaultVehicles.map(v => ({ ...v, faults: [...(v.faults || [])] })),
    transactions: [],
    alerts: [],
    borrowers: [],
    branding: { ...defaultBranding },
    adminProfile: { ...defaultAdminProfile, role: 'ADMIN' },
    brandingUpdatedAt: '',
    borrowersUpdatedAt: '',
    adminProfileUpdatedAt: '',
  };
}

/**
 * Deduplicate and apply a single idempotent mutation to SyncStoreData.
 * Uses per-record upsert/delete for collections so concurrent edits on different
 * items across Device 1 and Device 2 never overwrite each other.
 */
export function applySyncMutation(
  state: SyncStoreData,
  mutation: SyncMutation,
  recentIds: Set<string>
): { state: SyncStoreData; applied: boolean } {
  if (!mutation || !mutation.id || recentIds.has(mutation.id)) {
    return { state, applied: false };
  }

  let next: SyncStoreData | null = null;

  switch (mutation.type) {
    case 'tool:upsert': {
      const idx = state.tools.findIndex(t => t.id === mutation.item.id);
      if (idx === -1) {
        next = {
          ...state,
          tools: [mutation.item, ...state.tools],
        };
      } else {
        const existing = state.tools[idx];
        const existingTs = parseTimeMs(existing.lastUpdated);
        const incomingTs = parseTimeMs(mutation.item.lastUpdated || mutation.timestamp);
        if (incomingTs > 0 && existingTs > 0 && incomingTs < existingTs) {
          return { state, applied: false };
        }
        const updatedTools = [...state.tools];
        updatedTools[idx] = mutation.item;
        next = { ...state, tools: updatedTools };
      }
      break;
    }

    case 'tool:delete': {
      const filtered = state.tools.filter(t => t.id !== mutation.itemId);
      if (filtered.length === state.tools.length) {
        return { state, applied: false };
      }
      next = { ...state, tools: filtered };
      break;
    }

    case 'category:upsert': {
      const idx = state.categories.findIndex(c => c.id === mutation.item.id);
      let updatedCategories: CategoryItem[];
      if (idx === -1) {
        updatedCategories = [...state.categories, mutation.item].sort(
          (a, b) => a.sortOrder - b.sortOrder
        );
      } else {
        const existing = state.categories[idx];
        const existingTs = parseTimeMs(existing.updatedAt);
        const incomingTs = parseTimeMs(mutation.item.updatedAt || mutation.timestamp);
        if (incomingTs > 0 && existingTs > 0 && incomingTs < existingTs) {
          return { state, applied: false };
        }
        updatedCategories = [...state.categories];
        updatedCategories[idx] = mutation.item;
        updatedCategories.sort((a, b) => a.sortOrder - b.sortOrder);
      }

      // Keep tool.category display name aligned when a category is renamed
      const updatedTools = state.tools.map(t =>
        t.categoryId === mutation.item.id && t.category !== mutation.item.name
          ? { ...t, category: mutation.item.name }
          : t
      );

      next = {
        ...state,
        categories: updatedCategories,
        tools: updatedTools,
      };
      break;
    }

    case 'category:delete': {
      if (state.categories.length <= 1) {
        return { state, applied: false };
      }
      const filteredCats = state.categories.filter(c => c.id !== mutation.itemId);
      if (filteredCats.length === state.categories.length) {
        return { state, applied: false };
      }
      const fallback =
        filteredCats.find(c => c.id === mutation.fallbackCategoryId) || filteredCats[0];
      const fallbackName = fallback ? fallback.name : mutation.fallbackCategoryName;
      const fallbackId = fallback ? fallback.id : mutation.fallbackCategoryId;

      const updatedTools = state.tools.map(t =>
        t.categoryId === mutation.itemId
          ? { ...t, categoryId: fallbackId, category: fallbackName }
          : t
      );

      next = {
        ...state,
        categories: filteredCats,
        tools: updatedTools,
      };
      break;
    }

    case 'vehicle:upsert': {
      const idx = state.vehicles.findIndex(v => v.id === mutation.item.id);
      if (idx === -1) {
        next = {
          ...state,
          vehicles: [mutation.item, ...state.vehicles],
        };
      } else {
        const existing = state.vehicles[idx];
        const existingTs = parseTimeMs(existing.lastUpdated);
        const incomingTs = parseTimeMs(mutation.item.lastUpdated || mutation.timestamp);
        if (incomingTs > 0 && existingTs > 0 && incomingTs < existingTs) {
          return { state, applied: false };
        }
        const updatedVehicles = [...state.vehicles];
        updatedVehicles[idx] = mutation.item;
        next = { ...state, vehicles: updatedVehicles };
      }
      break;
    }

    case 'vehicle:delete': {
      const filtered = state.vehicles.filter(v => v.id !== mutation.itemId);
      if (filtered.length === state.vehicles.length) {
        return { state, applied: false };
      }
      next = { ...state, vehicles: filtered };
      break;
    }

    case 'transaction:upsert': {
      const idx = state.transactions.findIndex(t => t.id === mutation.item.id);
      if (idx === -1) {
        next = {
          ...state,
          transactions: [mutation.item, ...state.transactions],
        };
      } else {
        const updatedTxs = [...state.transactions];
        updatedTxs[idx] = mutation.item;
        next = { ...state, transactions: updatedTxs };
      }
      break;
    }

    case 'alert:upsert': {
      const idx = state.alerts.findIndex(a => a.id === mutation.item.id);
      if (idx === -1) {
        next = {
          ...state,
          alerts: [mutation.item, ...state.alerts],
        };
      } else {
        const updatedAlerts = [...state.alerts];
        updatedAlerts[idx] = mutation.item;
        next = { ...state, alerts: updatedAlerts };
      }
      break;
    }

    case 'alerts:markAllRead': {
      const hasUnread = state.alerts.some(a => !a.read);
      if (!hasUnread) return { state, applied: false };
      next = {
        ...state,
        alerts: state.alerts.map(a => ({ ...a, read: true })),
      };
      break;
    }

    case 'borrowers:set': {
      if (
        parseTimeMs(mutation.timestamp) > 0 &&
        parseTimeMs(state.borrowersUpdatedAt) > 0 &&
        parseTimeMs(mutation.timestamp) < parseTimeMs(state.borrowersUpdatedAt)
      ) {
        return { state, applied: false };
      }
      next = {
        ...state,
        borrowers: [...mutation.items],
        borrowersUpdatedAt: mutation.timestamp,
      };
      break;
    }

    case 'branding:set': {
      if (
        parseTimeMs(mutation.timestamp) > 0 &&
        parseTimeMs(state.brandingUpdatedAt) > 0 &&
        parseTimeMs(mutation.timestamp) < parseTimeMs(state.brandingUpdatedAt)
      ) {
        return { state, applied: false };
      }
      next = {
        ...state,
        branding: { ...mutation.value },
        brandingUpdatedAt: mutation.timestamp,
      };
      break;
    }

    case 'adminProfile:set': {
      if (
        parseTimeMs(mutation.timestamp) > 0 &&
        parseTimeMs(state.adminProfileUpdatedAt) > 0 &&
        parseTimeMs(mutation.timestamp) < parseTimeMs(state.adminProfileUpdatedAt)
      ) {
        return { state, applied: false };
      }
      next = {
        ...state,
        adminProfile: { ...mutation.value, role: 'ADMIN' },
        adminProfileUpdatedAt: mutation.timestamp,
      };
      break;
    }

    default:
      return { state, applied: false };
  }

  if (!next) return { state, applied: false };

  recentIds.add(mutation.id);
  if (recentIds.size > MAX_RECENT_MUTATION_IDS) {
    const oldest = recentIds.values().next().value;
    if (oldest) recentIds.delete(oldest);
  }

  return {
    state: {
      ...next,
      revision: state.revision + 1,
    },
    applied: true,
  };
}

/**
 * Determine whether a remote mutation should be ignored to prevent echo loops.
 */
export function shouldIgnoreRemoteMutation(params: {
  mutation: SyncMutation;
  localClientId: string;
  seenMutationIds: Set<string>;
}): boolean {
  if (!params.mutation || !params.mutation.id) return true;
  if (params.mutation.clientId === params.localClientId) return true;
  if (params.seenMutationIds.has(params.mutation.id)) return true;
  return false;
}

/**
 * Generates a unique mutation ID safe for both browser and Node environments.
 */
export function createMutationId(clientId: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${clientId}-${Date.now()}-${rand}`;
}

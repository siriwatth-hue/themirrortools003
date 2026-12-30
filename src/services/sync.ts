/**
 * Multi-device Real-Time Sync Client
 * Connects to the Express + WebSocket (/ws/sync) server for instant updates across
 * all logged-in devices, with BroadcastChannel same-browser tab sync, HTTP fallback,
 * exponential-backoff reconnect, and multi-layer echo-loop prevention.
 */

import {
  MAX_RECENT_MUTATION_IDS,
  createMutationId,
  shouldIgnoreRemoteMutation,
  type SyncClientMessage,
  type SyncMutation,
  type SyncMutationPayload,
  type SyncServerMessage,
  type SyncStoreData,
} from '../utils/syncProtocol';

const STORAGE_TOKEN_KEY = 'toolvault_admin_token_v1';
const SESSION_CLIENT_ID_KEY = 'toolvault_sync_client_id_v1';
const BROADCAST_CHANNEL_NAME = 'toolvault_sync_v1';

export interface SyncClientHandlers {
  onSnapshot: (data: SyncStoreData) => void;
  onMutation: (mutation: SyncMutation, revision: number) => void;
  onUnauthorized: () => void;
}

function getOrCreateClientId(): string {
  try {
    const existing = sessionStorage.getItem(SESSION_CLIENT_ID_KEY);
    if (existing) return existing;
    const rand = Math.random().toString(36).slice(2, 10);
    const id = `cli-${Date.now().toString(36)}-${rand}`;
    sessionStorage.setItem(SESSION_CLIENT_ID_KEY, id);
    return id;
  } catch {
    return `cli-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

const CLIENT_ID = getOrCreateClientId();
const seenMutationIds = new Set<string>();

let currentRevision = 0;
let isApplyingRemoteDepth = 0;
let activeSocket: WebSocket | null = null;
let broadcastChannel: BroadcastChannel | null = null;
let activeHandlers: SyncClientHandlers | null = null;
let reconnectTimer: number | null = null;
let reconnectAttempt = 0;
let intentionallyDisconnected = true;
let hasReceivedInitialSnapshot = false;
let windowListenersAttached = false;

function rememberMutationId(id: string): void {
  seenMutationIds.add(id);
  if (seenMutationIds.size > MAX_RECENT_MUTATION_IDS) {
    const oldest = seenMutationIds.values().next().value;
    if (oldest) seenMutationIds.delete(oldest);
  }
}

export function getClientId(): string {
  return CLIENT_ID;
}

export function isApplyingRemoteUpdate(): boolean {
  return isApplyingRemoteDepth > 0;
}

/**
 * Wraps remote state writes so local store notifications never re-emit mutations back
 * to the server or BroadcastChannel (prevents infinite echo loops).
 */
export function runAsRemoteUpdate<T>(fn: () => T): T {
  isApplyingRemoteDepth += 1;
  try {
    return fn();
  } finally {
    isApplyingRemoteDepth = Math.max(0, isApplyingRemoteDepth - 1);
  }
}

export function getAuthToken(): string | null {
  try {
    const token = localStorage.getItem(STORAGE_TOKEN_KEY);
    return token && token.trim() ? token.trim() : null;
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token && token.trim()) {
      localStorage.setItem(STORAGE_TOKEN_KEY, token.trim());
    } else {
      localStorage.removeItem(STORAGE_TOKEN_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
}

export function setSyncRevision(revision: number): void {
  if (Number.isFinite(revision) && revision > currentRevision) {
    currentRevision = revision;
  }
}

export function getSyncRevision(): number {
  return currentRevision;
}

function clearReconnectTimer(): void {
  if (reconnectTimer !== null) {
    window.clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function getWebSocketUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws/sync`;
}

function sendHello(ws: WebSocket): void {
  const token = getAuthToken();
  if (!token || ws.readyState !== WebSocket.OPEN) return;
  const msg: SyncClientMessage = {
    type: 'sync:hello',
    token,
    clientId: CLIENT_ID,
    lastRevision: currentRevision,
  };
  ws.send(JSON.stringify(msg));
}

function handleIncomingMutation(mutation: SyncMutation, revision: number): void {
  if (
    shouldIgnoreRemoteMutation({
      mutation,
      localClientId: CLIENT_ID,
      seenMutationIds,
    })
  ) {
    return;
  }
  rememberMutationId(mutation.id);
  if (revision > currentRevision) {
    currentRevision = revision;
  }
  activeHandlers?.onMutation(mutation, revision);
}

async function fetchSnapshotFallback(): Promise<void> {
  const token = getAuthToken();
  if (!token || intentionallyDisconnected) return;
  try {
    const res = await fetch('/api/sync/state', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401) {
      activeHandlers?.onUnauthorized();
      return;
    }
    if (!res.ok) return;
    const json = (await res.json()) as { success?: boolean; data?: SyncStoreData };
    if (json.success && json.data && !intentionallyDisconnected) {
      hasReceivedInitialSnapshot = true;
      currentRevision = json.data.revision;
      activeHandlers?.onSnapshot(json.data);
    }
  } catch {
    // will retry on next reconnect tick
  }
}

function scheduleReconnect(): void {
  if (intentionallyDisconnected || !getAuthToken()) return;
  clearReconnectTimer();
  const delayMs = Math.min(10000, 1000 * Math.pow(2, reconnectAttempt));
  reconnectAttempt = Math.min(reconnectAttempt + 1, 5);
  reconnectTimer = window.setTimeout(() => {
    reconnectTimer = null;
    if (!intentionallyDisconnected && getAuthToken()) {
      openSocket();
    }
  }, delayMs);
}

function openSocket(): void {
  if (intentionallyDisconnected || !getAuthToken()) return;
  if (activeSocket) {
    const prev = activeSocket;
    activeSocket = null;
    try {
      prev.close();
    } catch {
      // ignore
    }
  }

  let ws: WebSocket;
  try {
    ws = new WebSocket(getWebSocketUrl());
  } catch {
    void fetchSnapshotFallback();
    scheduleReconnect();
    return;
  }

  activeSocket = ws;

  ws.addEventListener('open', () => {
    if (activeSocket !== ws) return;
    reconnectAttempt = 0;
    sendHello(ws);
  });

  ws.addEventListener('message', event => {
    if (activeSocket !== ws) return;
    let msg: SyncServerMessage;
    try {
      msg = JSON.parse(String(event.data)) as SyncServerMessage;
    } catch {
      return;
    }

    switch (msg.type) {
      case 'sync:snapshot':
        hasReceivedInitialSnapshot = true;
        currentRevision = msg.data.revision;
        activeHandlers?.onSnapshot(msg.data);
        break;
      case 'sync:mutation':
        handleIncomingMutation(msg.mutation, msg.revision);
        break;
      case 'sync:ack':
        if (msg.revision > currentRevision) {
          currentRevision = msg.revision;
        }
        break;
      case 'sync:error':
        console.warn('[sync] Server message:', msg.message);
        break;
    }
  });

  ws.addEventListener('close', event => {
    if (activeSocket !== ws) return;
    activeSocket = null;
    if (event.code === 4401) {
      intentionallyDisconnected = true;
      clearReconnectTimer();
      activeHandlers?.onUnauthorized();
      return;
    }
    if (!hasReceivedInitialSnapshot && !intentionallyDisconnected) {
      void fetchSnapshotFallback();
    }
    scheduleReconnect();
  });

  ws.addEventListener('error', () => {
    if (activeSocket !== ws) return;
    if (!hasReceivedInitialSnapshot && !intentionallyDisconnected) {
      void fetchSnapshotFallback();
    }
  });
}

function handleOnlineOrVisible(): void {
  if (intentionallyDisconnected || !getAuthToken()) return;
  if (document.visibilityState === 'hidden') return;
  if (activeSocket && activeSocket.readyState === WebSocket.OPEN) {
    sendHello(activeSocket);
  } else {
    reconnectAttempt = 0;
    clearReconnectTimer();
    openSocket();
  }
}

function attachWindowListeners(): void {
  if (windowListenersAttached) return;
  window.addEventListener('online', handleOnlineOrVisible);
  document.addEventListener('visibilitychange', handleOnlineOrVisible);
  windowListenersAttached = true;
}

function detachWindowListeners(): void {
  if (!windowListenersAttached) return;
  window.removeEventListener('online', handleOnlineOrVisible);
  document.removeEventListener('visibilitychange', handleOnlineOrVisible);
  windowListenersAttached = false;
}

function openBroadcastChannel(): void {
  if (typeof BroadcastChannel === 'undefined' || broadcastChannel) return;
  try {
    broadcastChannel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    broadcastChannel.addEventListener('message', event => {
      const data = event.data as { type?: string; mutation?: SyncMutation; revision?: number };
      if (data?.type === 'sync:mutation' && data.mutation) {
        handleIncomingMutation(data.mutation, data.revision ?? currentRevision);
      }
    });
  } catch {
    broadcastChannel = null;
  }
}

export function connectSyncClient(handlers: SyncClientHandlers): void {
  disconnectSyncClient();
  if (!getAuthToken()) return;
  activeHandlers = handlers;
  intentionallyDisconnected = false;
  hasReceivedInitialSnapshot = false;
  reconnectAttempt = 0;
  openBroadcastChannel();
  attachWindowListeners();
  openSocket();
}

export function disconnectSyncClient(): void {
  intentionallyDisconnected = true;
  hasReceivedInitialSnapshot = false;
  activeHandlers = null;
  clearReconnectTimer();
  detachWindowListeners();

  if (activeSocket) {
    const ws = activeSocket;
    activeSocket = null;
    try {
      ws.close();
    } catch {
      // ignore
    }
  }

  if (broadcastChannel) {
    try {
      broadcastChannel.close();
    } catch {
      // ignore
    }
    broadcastChannel = null;
  }
}

async function sendMutationHttpFallback(mutation: SyncMutation): Promise<void> {
  const token = getAuthToken();
  if (!token) return;
  try {
    const res = await fetch('/api/sync/mutate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ mutation }),
    });
    if (res.status === 401) {
      activeHandlers?.onUnauthorized();
      return;
    }
    if (!res.ok) return;
    const json = (await res.json()) as { revision?: number };
    if (typeof json.revision === 'number' && json.revision > currentRevision) {
      currentRevision = json.revision;
    }
  } catch (err) {
    console.warn('[sync] Failed to send mutation over HTTP fallback:', err);
  }
}

/**
 * Emit a granular idempotent mutation to other tabs (BroadcastChannel) and to all
 * other connected devices (WebSocket with HTTP POST fallback).
 */
export function emitMutation(payload: SyncMutationPayload): void {
  if (isApplyingRemoteUpdate()) return;
  const token = getAuthToken();
  if (!token) return;

  const mutation: SyncMutation = {
    ...payload,
    id: createMutationId(CLIENT_ID),
    clientId: CLIENT_ID,
    timestamp: new Date().toISOString(),
  };

  rememberMutationId(mutation.id);

  // Instant same-browser multi-tab sync
  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage({
        type: 'sync:mutation',
        mutation,
        revision: currentRevision,
      });
    } catch {
      // ignore
    }
  }

  // Primary: WebSocket push; Fallback: HTTP POST
  if (activeSocket && activeSocket.readyState === WebSocket.OPEN) {
    try {
      const msg: SyncClientMessage = {
        type: 'sync:mutate',
        mutation,
      };
      activeSocket.send(JSON.stringify(msg));
      return;
    } catch {
      // fall through to HTTP fallback
    }
  }

  void sendMutationHttpFallback(mutation);
}

/**
 * One-time atomic seed when the server store has never been populated yet.
 * If another device seeded first, the server returns the existing authoritative store.
 */
export async function seedServerIfNeeded(
  payload: Pick<
    SyncStoreData,
    'tools' | 'categories' | 'vehicles' | 'transactions' | 'alerts' | 'borrowers' | 'branding' | 'adminProfile'
  >
): Promise<SyncStoreData | null> {
  const token = getAuthToken();
  if (!token) return null;
  try {
    const res = await fetch('/api/sync/seed', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        ...payload,
        clientId: CLIENT_ID,
      }),
    });
    if (res.status === 401) {
      activeHandlers?.onUnauthorized();
      return null;
    }
    if (!res.ok) return null;
    const json = (await res.json()) as { success?: boolean; data?: SyncStoreData };
    if (json.success && json.data) {
      currentRevision = json.data.revision;
      return json.data;
    }
  } catch (err) {
    console.warn('[sync] Failed to seed server state:', err);
  }
  return null;
}

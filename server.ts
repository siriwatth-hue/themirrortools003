import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import {
  applySyncMutation,
  createEmptySyncStore,
  type SyncClientMessage,
  type SyncMutation,
  type SyncServerMessage,
  type SyncStoreData,
} from './src/utils/syncProtocol.ts';
import { DEFAULT_APP_BRANDING } from './src/utils/branding.ts';
import {
  ADMIN_PASSCODE_SALT,
  DEFAULT_ADMIN_PASSCODE,
  DEFAULT_ADMIN_PROFILE,
  normalizeAdminProfile,
  validatePasscodeChange,
} from './src/utils/adminAuth.ts';
import { DEFAULT_CATEGORIES, resolveDefaultCategoryId } from './src/data/categories.ts';
import { INITIAL_VEHICLES } from './src/data/vehicles.ts';

function resolvePort(): number {
  const portArgIdx = process.argv.indexOf('--port');
  if (portArgIdx !== -1 && process.argv[portArgIdx + 1]) {
    const parsed = Number(process.argv[portArgIdx + 1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  const envPort = Number(process.env.PORT);
  return Number.isFinite(envPort) && envPort > 0 ? envPort : 3000;
}

const PORT = resolvePort();
const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(
  process.env.DATA_DIR ||
    process.env.RAILWAY_VOLUME_MOUNT_PATH ||
    path.resolve(ROOT_DIR, 'data')
);
const STATE_FILE = path.join(DATA_DIR, 'warehouse-state.json');

interface PersistedServerFile {
  store: SyncStoreData;
  passcodeHash: string;
  sessions: string[];
}

function hashPasscode(passcode: string): string {
  return crypto
    .createHash('sha256')
    .update(`toolvault-pin:${ADMIN_PASSCODE_SALT}:${passcode.trim()}`)
    .digest('hex');
}

function timingSafeEqualHex(a: string, b: string): boolean {
  try {
    const ba = Buffer.from(a.toLowerCase(), 'hex');
    const bb = Buffer.from(b.toLowerCase(), 'hex');
    if (ba.length !== bb.length) return false;
    return crypto.timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}

let store: SyncStoreData = createEmptySyncStore(
  DEFAULT_APP_BRANDING,
  DEFAULT_ADMIN_PROFILE,
  DEFAULT_CATEGORIES,
  INITIAL_VEHICLES
);
let passcodeHash: string = hashPasscode(DEFAULT_ADMIN_PASSCODE);
const validSessions = new Set<string>();
const recentMutationIds = new Set<string>();

function normalizeStoreCategoriesAndTools(input: SyncStoreData): SyncStoreData {
  const categories =
    Array.isArray(input.categories) && input.categories.length > 0
      ? input.categories
      : DEFAULT_CATEGORIES.map(c => ({ ...c }));
  const catById = new Map(categories.map(c => [c.id, c]));

  const tools = (Array.isArray(input.tools) ? input.tools : []).map(t => {
    const existingCat = t.categoryId ? catById.get(t.categoryId) : undefined;
    if (existingCat) {
      return { ...t, category: existingCat.name };
    }
    const matchedByName = categories.find(c => c.name === t.category);
    if (matchedByName) {
      return { ...t, categoryId: matchedByName.id, category: matchedByName.name };
    }
    const defaultId = resolveDefaultCategoryId(t.category);
    const defaultCat = catById.get(defaultId) || categories[0];
    return {
      ...t,
      subCategory: t.subCategory || t.category,
      categoryId: defaultCat.id,
      category: defaultCat.name,
    };
  });

  const vehicles = Array.isArray(input.vehicles)
    ? input.vehicles
    : INITIAL_VEHICLES.map(v => ({ ...v, faults: [...(v.faults || [])] }));

  return {
    ...input,
    categories,
    tools,
    vehicles,
  };
}

function loadPersistedState(): void {
  try {
    if (!fs.existsSync(STATE_FILE)) return;
    const raw = fs.readFileSync(STATE_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<PersistedServerFile>;
    if (parsed.store && typeof parsed.store.revision === 'number') {
      store = normalizeStoreCategoriesAndTools({
        ...createEmptySyncStore(
          DEFAULT_APP_BRANDING,
          DEFAULT_ADMIN_PROFILE,
          DEFAULT_CATEGORIES,
          INITIAL_VEHICLES
        ),
        ...parsed.store,
      });
    }
    if (typeof parsed.passcodeHash === 'string' && parsed.passcodeHash.length === 64) {
      passcodeHash = parsed.passcodeHash;
    }
    if (Array.isArray(parsed.sessions)) {
      parsed.sessions.slice(-50).forEach(token => {
        if (typeof token === 'string' && token.length >= 32) {
          validSessions.add(token);
        }
      });
    }
  } catch (err) {
    console.error('[sync-server] Failed to load persisted state:', err);
  }
}

let persistTimer: NodeJS.Timeout | null = null;
function schedulePersist(immediate = false): void {
  const writeNow = () => {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const payload: PersistedServerFile = {
        store,
        passcodeHash,
        sessions: Array.from(validSessions).slice(-50),
      };
      const tmpPath = `${STATE_FILE}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(payload), 'utf-8');
      fs.renameSync(tmpPath, STATE_FILE);
    } catch (err) {
      console.error('[sync-server] Failed to persist state:', err);
    }
  };

  if (immediate) {
    if (persistTimer) {
      clearTimeout(persistTimer);
      persistTimer = null;
    }
    writeNow();
    return;
  }

  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    writeNow();
  }, 150);
}

function extractBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice('Bearer '.length).trim() || null;
}

function requireAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const token = extractBearerToken(req);
  if (!token || !validSessions.has(token)) {
    res.status(401).json({ success: false, message: 'กรุณาเข้าสู่ระบบผู้ดูแลคลังก่อนใช้งาน' });
    return;
  }
  next();
}

interface AuthedSocket {
  ws: WebSocket;
  clientId: string;
  authenticated: boolean;
}

const clients = new Set<AuthedSocket>();

function sendJson(ws: WebSocket, msg: SyncServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastMutation(mutation: SyncMutation, revision: number): void {
  const message: SyncServerMessage = {
    type: 'sync:mutation',
    mutation,
    revision,
  };
  const payload = JSON.stringify(message);

  for (const client of clients) {
    if (
      client.authenticated &&
      client.clientId !== mutation.clientId &&
      client.ws.readyState === WebSocket.OPEN
    ) {
      client.ws.send(payload);
    }
  }
}

function broadcastSnapshot(excludeClientId?: string): void {
  const message: SyncServerMessage = {
    type: 'sync:snapshot',
    data: store,
  };
  const payload = JSON.stringify(message);

  for (const client of clients) {
    if (
      client.authenticated &&
      client.clientId !== excludeClientId &&
      client.ws.readyState === WebSocket.OPEN
    ) {
      client.ws.send(payload);
    }
  }
}

function handleMutation(mutation: SyncMutation): { applied: boolean; revision: number } {
  const result = applySyncMutation(store, mutation, recentMutationIds);
  if (result.applied) {
    store = result.state;
    schedulePersist();
    broadcastMutation(mutation, store.revision);
  }
  return { applied: result.applied, revision: store.revision };
}

async function startServer(): Promise<void> {
  loadPersistedState();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, revision: store.revision, seeded: store.seeded });
  });
  app.get('/healthz', (_req, res) => {
    res.json({ ok: true });
  });

  // Admin Login (verifies passcode against server-side salted SHA-256 hash)
  app.post('/api/auth/login', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      res.status(400).json({ success: false, message: 'กรุณากรอกรหัสผ่านผู้ดูแลคลัง' });
      return;
    }

    const candidateHash = hashPasscode(passcode);
    if (!timingSafeEqualHex(candidateHash, passcodeHash)) {
      res.status(401).json({ success: false, message: 'รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง' });
      return;
    }

    const sessionToken = crypto.randomBytes(32).toString('hex');
    validSessions.add(sessionToken);
    schedulePersist(true);

    res.json({
      success: true,
      sessionToken,
      user: store.adminProfile,
      message: `เข้าสู่ระบบสำเร็จ ยินดีต้อนรับ ${store.adminProfile.displayName}`,
    });
  });

  // Verify existing session token (on reload across tabs/devices)
  app.get('/api/auth/session', requireAuth, (_req, res) => {
    res.json({ success: true, user: store.adminProfile });
  });

  // Logout & revoke token
  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      validSessions.delete(token);
      schedulePersist(true);
    }
    res.json({ success: true });
  });

  // Change admin passcode (updates authoritative server hash)
  app.post('/api/auth/passcode', requireAuth, (req, res) => {
    const currentPasscode =
      typeof req.body?.currentPasscode === 'string' ? req.body.currentPasscode.trim() : '';
    const newPasscode =
      typeof req.body?.newPasscode === 'string' ? req.body.newPasscode.trim() : '';
    const confirmPasscode =
      typeof req.body?.confirmPasscode === 'string' ? req.body.confirmPasscode.trim() : '';

    const currentValid = timingSafeEqualHex(hashPasscode(currentPasscode), passcodeHash);
    const check = validatePasscodeChange({ currentValid, newPasscode, confirmPasscode });
    if (!check.valid) {
      res.status(400).json({ success: false, message: check.error || 'ไม่สามารถเปลี่ยนรหัสผ่านได้' });
      return;
    }

    passcodeHash = hashPasscode(newPasscode);
    schedulePersist(true);

    res.json({ success: true, message: 'เปลี่ยนรหัสผ่านผู้ดูแลคลังเรียบร้อยแล้ว' });
  });

  // Full snapshot fetch (for initial load & reconnect fallback)
  app.get('/api/sync/state', requireAuth, (_req, res) => {
    res.json({ success: true, data: store });
  });

  // One-time atomic initial catalog seed (never overwrites existing server state)
  app.post('/api/sync/seed', requireAuth, (req, res) => {
    if (store.seeded) {
      res.json({ success: true, seededNow: false, data: store });
      return;
    }

    const body = req.body as Partial<SyncStoreData>;
    const now = new Date().toISOString();
    store = normalizeStoreCategoriesAndTools({
      seeded: true,
      revision: store.revision + 1,
      tools: Array.isArray(body.tools) ? body.tools : [],
      categories:
        Array.isArray(body.categories) && body.categories.length > 0
          ? body.categories
          : DEFAULT_CATEGORIES.map(c => ({ ...c })),
      vehicles:
        Array.isArray(body.vehicles)
          ? body.vehicles
          : INITIAL_VEHICLES.map(v => ({ ...v, faults: [...(v.faults || [])] })),
      transactions: Array.isArray(body.transactions) ? body.transactions : [],
      alerts: Array.isArray(body.alerts) ? body.alerts : [],
      borrowers: Array.isArray(body.borrowers) ? body.borrowers : [],
      branding: body.branding ? { ...body.branding } : { ...DEFAULT_APP_BRANDING },
      adminProfile: normalizeAdminProfile(body.adminProfile, DEFAULT_ADMIN_PROFILE),
      brandingUpdatedAt: now,
      borrowersUpdatedAt: now,
      adminProfileUpdatedAt: now,
    });
    schedulePersist(true);
    broadcastSnapshot(typeof req.body?.clientId === 'string' ? req.body.clientId : undefined);

    res.json({ success: true, seededNow: true, data: store });
  });

  // HTTP mutation fallback (used if WebSocket is momentarily disconnected)
  app.post('/api/sync/mutate', requireAuth, (req, res) => {
    const mutation = req.body?.mutation as SyncMutation | undefined;
    if (!mutation || !mutation.id || !mutation.type || !mutation.clientId) {
      res.status(400).json({ success: false, message: 'Invalid sync mutation payload' });
      return;
    }

    const result = handleMutation(mutation);
    res.json({ success: true, ...result });
  });

  const server = http.createServer(app);

  // Attach WebSocket server on the SAME HTTP server/port (/ws/sync)
  const wss = new WebSocketServer({
    server,
    path: '/ws/sync',
    maxPayload: 5 * 1024 * 1024,
  });

  wss.on('error', err => {
    console.error('[sync-server] WebSocketServer error:', err);
  });

  wss.on('connection', ws => {
    const client: AuthedSocket = {
      ws,
      clientId: '',
      authenticated: false,
    };
    clients.add(client);

    const heartbeat = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.ping();
      }
    }, 25000);

    ws.on('message', rawData => {
      let msg: SyncClientMessage;
      try {
        msg = JSON.parse(rawData.toString()) as SyncClientMessage;
      } catch {
        sendJson(ws, { type: 'sync:error', message: 'Invalid JSON frame' });
        return;
      }

      if (msg.type === 'sync:hello') {
        if (!msg.token || !validSessions.has(msg.token)) {
          sendJson(ws, { type: 'sync:error', message: 'Unauthorized sync session' });
          ws.close(4401, 'Unauthorized');
          return;
        }
        client.authenticated = true;
        client.clientId = msg.clientId || '';
        // Always send authoritative snapshot on connect/reconnect when behind (or first connect)
        if (typeof msg.lastRevision !== 'number' || msg.lastRevision < store.revision || msg.lastRevision === 0) {
          sendJson(ws, { type: 'sync:snapshot', data: store });
        }
        return;
      }

      if (!client.authenticated) {
        sendJson(ws, { type: 'sync:error', message: 'Not authenticated' });
        return;
      }

      if (msg.type === 'sync:mutate' && msg.mutation) {
        const result = handleMutation(msg.mutation);
        sendJson(ws, {
          type: 'sync:ack',
          mutationId: msg.mutation.id,
          revision: result.revision,
          applied: result.applied,
        });
      }
    });

    ws.on('close', () => {
      clearInterval(heartbeat);
      clients.delete(client);
    });

    ws.on('error', () => {
      clearInterval(heartbeat);
      clients.delete(client);
    });
  });

  // Return JSON 404 for unknown /api routes instead of falling through to SPA HTML
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ success: false, message: 'API route not found' });
  });

  // Serve built dist/ in production (including when started via `node server.ts` after `npm run build`),
  // and mount Vite middleware only when running in dev mode (`tsx server.ts`).
  const distDir = path.resolve(ROOT_DIR, 'dist');
  const distIndexPath = path.join(distDir, 'index.html');
  const hasBuiltDist = fs.existsSync(distIndexPath);
  const isDevTsx =
    process.env.npm_lifecycle_event === 'dev' ||
    process.execArgv.some(arg => arg.includes('tsx'));
  const useProductionStatic =
    process.env.NODE_ENV === 'production' || (hasBuiltDist && !isDevTsx);

  if (useProductionStatic) {
    if (!hasBuiltDist) {
      console.error(`[sync-server] Warning: missing ${distIndexPath}. Run npm run build first.`);
    }
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      if (!hasBuiltDist) {
        res.status(503).send('App build missing. Please run npm run build.');
        return;
      }
      res.sendFile(distIndexPath);
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[sync-server] Running on http://0.0.0.0:${PORT} (mode=${useProductionStatic ? 'production' : 'dev'}, data=${DATA_DIR}, WebSocket /ws/sync)`
    );
  });

  const shutdown = () => {
    schedulePersist(true);
    wss.close();
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  process.on('unhandledRejection', err => {
    console.error('[sync-server] Unhandled promise rejection:', err);
  });
}

startServer().catch(err => {
  console.error('[sync-server] Fatal startup error:', err);
  process.exit(1);
});

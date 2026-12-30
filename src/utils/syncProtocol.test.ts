import assert from 'node:assert/strict';
import test from 'node:test';
import type { ToolItem } from '../types/inventory';
import {
  applySyncMutation,
  createEmptySyncStore,
  shouldIgnoreRemoteMutation,
} from './syncProtocol';

function makeTool(id: string, name: string, lastUpdated: string): ToolItem {
  return {
    id,
    code: `TL-${id}`,
    name,
    category: 'เครื่องมืองานช่างทั่วไป (Hand Tools)',
    brand: 'Pumpkin',
    model: 'M1',
    location: 'A1',
    totalQty: 5,
    availableQty: 5,
    borrowedQty: 0,
    maintenanceQty: 0,
    minThreshold: 1,
    unit: 'ชิ้น',
    condition: 'ดีเยี่ยม (100%)',
    lastUpdated,
  };
}

function makeBaseState() {
  return createEmptySyncStore(
    { appName: 'ToolVault Pro', badgeText: 'คลังช่าง', subtitle: 'ทดสอบ', logoUrl: '' },
    {
      uid: 'admin-1',
      email: 'admin@internal.local',
      displayName: 'ผู้ดูแลคลัง',
      role: 'ADMIN',
      department: 'คลัง',
    }
  );
}

test('applySyncMutation merges concurrent tool edits on different items without overwriting', () => {
  const seen = new Set<string>();
  let state = makeBaseState();

  const r1 = applySyncMutation(
    state,
    {
      id: 'm1',
      clientId: 'dev-1',
      timestamp: '2026-12-28T10:00:00.000Z',
      type: 'tool:upsert',
      item: makeTool('t1', 'ค้อนหงอน', '2026-12-28T10:00:00.000Z'),
    },
    seen
  );
  state = r1.state;

  const r2 = applySyncMutation(
    state,
    {
      id: 'm2',
      clientId: 'dev-2',
      timestamp: '2026-12-28T10:00:01.000Z',
      type: 'tool:upsert',
      item: makeTool('t2', 'ประแจเลื่อน', '2026-12-28T10:00:01.000Z'),
    },
    seen
  );
  state = r2.state;

  assert.equal(state.tools.length, 2);
  assert.equal(state.revision, 2);
  assert.ok(state.tools.some(t => t.id === 't1' && t.name === 'ค้อนหงอน'));
  assert.ok(state.tools.some(t => t.id === 't2' && t.name === 'ประแจเลื่อน'));
});

test('applySyncMutation is idempotent for duplicate mutation IDs and stale timestamps', () => {
  const seen = new Set<string>();
  let state = makeBaseState();

  const fresh = applySyncMutation(
    state,
    {
      id: 'm-fresh',
      clientId: 'dev-1',
      timestamp: '2026-12-28T10:05:00.000Z',
      type: 'tool:upsert',
      item: makeTool('t1', 'ชื่อใหม่ล่าสุด', '2026-12-28T10:05:00.000Z'),
    },
    seen
  );
  state = fresh.state;
  assert.equal(fresh.applied, true);

  // Duplicate mutation ID must be ignored
  const dup = applySyncMutation(
    state,
    {
      id: 'm-fresh',
      clientId: 'dev-1',
      timestamp: '2026-12-28T10:05:00.000Z',
      type: 'tool:upsert',
      item: makeTool('t1', 'ชื่อซ้ำ', '2026-12-28T10:05:00.000Z'),
    },
    seen
  );
  assert.equal(dup.applied, false);
  assert.equal(dup.state.revision, 1);

  // Older timestamp must NOT overwrite newer record
  const stale = applySyncMutation(
    state,
    {
      id: 'm-stale',
      clientId: 'dev-2',
      timestamp: '2026-12-28T10:01:00.000Z',
      type: 'tool:upsert',
      item: makeTool('t1', 'ชื่อเก่ากว่า', '2026-12-28T10:01:00.000Z'),
    },
    seen
  );
  assert.equal(stale.applied, false);
  assert.equal(stale.state.tools[0].name, 'ชื่อใหม่ล่าสุด');
});

test('applySyncMutation deletes tools idempotently', () => {
  const seen = new Set<string>();
  let state = makeBaseState();
  state = applySyncMutation(
    state,
    {
      id: 'm1',
      clientId: 'dev-1',
      timestamp: '2026-12-28T10:00:00.000Z',
      type: 'tool:upsert',
      item: makeTool('t1', 'สว่าน', '2026-12-28T10:00:00.000Z'),
    },
    seen
  ).state;

  const del1 = applySyncMutation(
    state,
    { id: 'm2', clientId: 'dev-1', timestamp: '2026-12-28T10:02:00.000Z', type: 'tool:delete', itemId: 't1' },
    seen
  );
  assert.equal(del1.applied, true);
  assert.equal(del1.state.tools.length, 0);

  const del2 = applySyncMutation(
    del1.state,
    { id: 'm3', clientId: 'dev-2', timestamp: '2026-12-28T10:02:05.000Z', type: 'tool:delete', itemId: 't1' },
    seen
  );
  assert.equal(del2.applied, false);
});

test('shouldIgnoreRemoteMutation prevents echo loops from same client or already-seen IDs', () => {
  const seen = new Set<string>(['already-seen']);
  const selfMut = {
    id: 'm-self',
    clientId: 'client-A',
    timestamp: '2026-12-28T10:00:00.000Z',
    type: 'alerts:markAllRead' as const,
  };
  const dupMut = {
    id: 'already-seen',
    clientId: 'client-B',
    timestamp: '2026-12-28T10:00:00.000Z',
    type: 'alerts:markAllRead' as const,
  };
  const validRemote = {
    id: 'm-remote',
    clientId: 'client-B',
    timestamp: '2026-12-28T10:00:00.000Z',
    type: 'alerts:markAllRead' as const,
  };

  assert.equal(shouldIgnoreRemoteMutation({ mutation: selfMut, localClientId: 'client-A', seenMutationIds: seen }), true);
  assert.equal(shouldIgnoreRemoteMutation({ mutation: dupMut, localClientId: 'client-A', seenMutationIds: seen }), true);
  assert.equal(shouldIgnoreRemoteMutation({ mutation: validRemote, localClientId: 'client-A', seenMutationIds: seen }), false);
});

test('applySyncMutation enforces ADMIN role for adminProfile:set and protects branding order', () => {
  const seen = new Set<string>();
  let state = makeBaseState();

  const resProfile = applySyncMutation(
    state,
    {
      id: 'mp-1',
      clientId: 'dev-1',
      timestamp: '2026-12-28T11:00:00.000Z',
      type: 'adminProfile:set',
      value: {
        uid: 'admin-1',
        email: 'admin@internal.local',
        displayName: 'หัวหน้าคลัง ก.',
        role: 'STAFF', // Attempted downgrade must be normalized back to ADMIN
        department: 'คลัง 1',
      },
    },
    seen
  );
  state = resProfile.state;
  assert.equal(state.adminProfile.role, 'ADMIN');
  assert.equal(state.adminProfile.displayName, 'หัวหน้าคลัง ก.');

  const brandNew = applySyncMutation(
    state,
    {
      id: 'mb-new',
      clientId: 'dev-1',
      timestamp: '2026-12-28T11:05:00.000Z',
      type: 'branding:set',
      value: { appName: 'New Name', badgeText: 'NEW', subtitle: '', logoUrl: '' },
    },
    seen
  );
  state = brandNew.state;

  const brandOld = applySyncMutation(
    state,
    {
      id: 'mb-old',
      clientId: 'dev-2',
      timestamp: '2026-12-28T11:02:00.000Z',
      type: 'branding:set',
      value: { appName: 'Old Name', badgeText: 'OLD', subtitle: '', logoUrl: '' },
    },
    seen
  );
  assert.equal(brandOld.applied, false);
  assert.equal(brandOld.state.branding.appName, 'New Name');
});

test('applySyncMutation handles category rename propagation and atomic delete reassignment', () => {
  const seen = new Set<string>();
  let state = createEmptySyncStore(
    { appName: 'ToolVault Pro', badgeText: 'คลังช่าง', subtitle: 'ทดสอบ', logoUrl: '' },
    {
      uid: 'admin-1',
      email: 'admin@internal.local',
      displayName: 'ผู้ดูแลคลัง',
      role: 'ADMIN',
      department: 'คลัง',
    },
    [
      {
        id: 'cat-1',
        name: 'ป่วยให้ยืม',
        description: '',
        sortOrder: 1,
        createdAt: '2026-12-28T09:00:00.000Z',
        updatedAt: '2026-12-28T09:00:00.000Z',
      },
      {
        id: 'cat-2',
        name: 'ภัยพิบัติ',
        description: '',
        sortOrder: 2,
        createdAt: '2026-12-28T09:00:00.000Z',
        updatedAt: '2026-12-28T09:00:00.000Z',
      },
    ]
  );

  // Add a tool inside cat-1
  state = applySyncMutation(
    state,
    {
      id: 'mt-1',
      clientId: 'dev-1',
      timestamp: '2026-12-28T10:00:00.000Z',
      type: 'tool:upsert',
      item: {
        ...makeTool('t-patient', 'รถเข็นผู้ป่วย', '2026-12-28T10:00:00.000Z'),
        categoryId: 'cat-1',
        category: 'ป่วยให้ยืม',
      },
    },
    seen
  ).state;

  // Rename cat-1 -> tool.category updates automatically
  state = applySyncMutation(
    state,
    {
      id: 'mc-rename',
      clientId: 'dev-2',
      timestamp: '2026-12-28T10:05:00.000Z',
      type: 'category:upsert',
      item: {
        id: 'cat-1',
        name: 'อุปกรณ์ผู้ป่วย',
        description: 'อัปเดต',
        sortOrder: 1,
        createdAt: '2026-12-28T09:00:00.000Z',
        updatedAt: '2026-12-28T10:05:00.000Z',
      },
    },
    seen
  ).state;
  assert.equal(state.tools[0].category, 'อุปกรณ์ผู้ป่วย');

  // Delete cat-1 -> reassigns tool atomically to cat-2
  const delRes = applySyncMutation(
    state,
    {
      id: 'mc-del',
      clientId: 'dev-1',
      timestamp: '2026-12-28T10:10:00.000Z',
      type: 'category:delete',
      itemId: 'cat-1',
      fallbackCategoryId: 'cat-2',
      fallbackCategoryName: 'ภัยพิบัติ',
    },
    seen
  );
  assert.equal(delRes.applied, true);
  assert.equal(delRes.state.categories.length, 1);
  assert.equal(delRes.state.tools[0].categoryId, 'cat-2');
  assert.equal(delRes.state.tools[0].category, 'ภัยพิบัติ');

  // Cannot delete the last remaining category
  const delLast = applySyncMutation(
    delRes.state,
    {
      id: 'mc-del-last',
      clientId: 'dev-1',
      timestamp: '2026-12-28T10:11:00.000Z',
      type: 'category:delete',
      itemId: 'cat-2',
      fallbackCategoryId: 'cat-1',
      fallbackCategoryName: 'ไม่ควรย้าย',
    },
    seen
  );
  assert.equal(delLast.applied, false);
  assert.equal(delLast.state.categories.length, 1);
});

test('applySyncMutation upserts and deletes vehicles idempotently', () => {
  const seen = new Set<string>();
  let state = makeBaseState();

  const v1 = {
    id: 'veh-1',
    name: 'รถกระบะ 1',
    plateNumber: 'กข 1234',
    type: 'กระบะ',
    department: 'ฝ่ายช่าง',
    lastServiceDate: '2026-12-01',
    lastServiceMileage: 10000,
    currentMileage: 12000,
    serviceIntervalMonths: 6,
    serviceIntervalKm: 10000,
    reminderDaysBefore: 7,
    reminderKmBefore: 1000,
    manualStatus: 'AUTO' as const,
    faults: [],
    lastUpdated: '2026-12-28T10:00:00.000Z',
  };

  state = applySyncMutation(
    state,
    { id: 'mv-1', clientId: 'dev-1', timestamp: '2026-12-28T10:00:00.000Z', type: 'vehicle:upsert', item: v1 },
    seen
  ).state;
  assert.equal(state.vehicles.length, 1);

  // Stale update ignored
  const stale = applySyncMutation(
    state,
    {
      id: 'mv-stale',
      clientId: 'dev-2',
      timestamp: '2026-12-28T09:00:00.000Z',
      type: 'vehicle:upsert',
      item: { ...v1, currentMileage: 5000, lastUpdated: '2026-12-28T09:00:00.000Z' },
    },
    seen
  );
  assert.equal(stale.applied, false);
  assert.equal(stale.state.vehicles[0].currentMileage, 12000);

  // Delete vehicle
  const del = applySyncMutation(
    state,
    { id: 'mv-del', clientId: 'dev-2', timestamp: '2026-12-28T10:05:00.000Z', type: 'vehicle:delete', itemId: 'veh-1' },
    seen
  );
  assert.equal(del.applied, true);
  assert.equal(del.state.vehicles.length, 0);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { buildToolQrValue, extractToolCodeFromQr } from './qrPayload';

test('buildToolQrValue encodes deep-link URL when origin is provided and falls back to plain code', () => {
  assert.equal(buildToolQrValue('PW-DW-101'), 'PW-DW-101');
  assert.equal(
    buildToolQrValue('PW-DW-101', 'https://warehouse.example.com/'),
    'https://warehouse.example.com/?tool=PW-DW-101'
  );
  assert.equal(
    buildToolQrValue('TL A/1', 'http://localhost:3000'),
    'http://localhost:3000/?tool=TL%20A%2F1'
  );
  assert.equal(buildToolQrValue('   ', 'http://localhost:3000'), '');
});

test('extractToolCodeFromQr extracts SKU from full URL, relative query, or plain code', () => {
  assert.equal(
    extractToolCodeFromQr('https://warehouse.example.com/?tool=PW-DW-101'),
    'PW-DW-101'
  );
  assert.equal(
    extractToolCodeFromQr('http://localhost:3000/?tool=TL%20A%2F1'),
    'TL A/1'
  );
  assert.equal(extractToolCodeFromQr('/?tool=HD-900'), 'HD-900');
  assert.equal(extractToolCodeFromQr('  PW-OS-202  '), 'PW-OS-202');
  assert.equal(extractToolCodeFromQr(''), '');
});

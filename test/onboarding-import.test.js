import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { test } from 'node:test';
import {
  entriesFromZipBuffer,
  formatImportSummary,
  normalizeImportPath,
  shouldImportPath,
  stripSharedRoot,
  summarizeImportEntries,
} from '../app/js/onboarding-import.js';

function zipStore(files) {
  // Minimal ZIP writer: stored entries only.
  const parts = [];
  const central = [];
  let offset = 0;
  const enc = new TextEncoder();
  for (const [name, text] of Object.entries(files)) {
    const nameBytes = enc.encode(name);
    const data = typeof text === 'string' ? enc.encode(text) : new Uint8Array(text);
    const local = new Uint8Array(30 + nameBytes.length + data.length);
    const view = new DataView(local.buffer);
    view.setUint32(0, 0x04034b50, true);
    view.setUint16(8, 0, true); // method store
    view.setUint32(18, data.length, true);
    view.setUint32(22, data.length, true);
    view.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    local.set(data, 30 + nameBytes.length);
    parts.push(local);
    const cen = new Uint8Array(46 + nameBytes.length);
    const cview = new DataView(cen.buffer);
    cview.setUint32(0, 0x02014b50, true);
    cview.setUint16(10, 0, true);
    cview.setUint32(20, data.length, true);
    cview.setUint32(24, data.length, true);
    cview.setUint16(28, nameBytes.length, true);
    cview.setUint32(42, offset, true);
    cen.set(nameBytes, 46);
    central.push(cen);
    offset += local.length;
  }
  const centralStart = offset;
  for (const chunk of central) {
    parts.push(chunk);
    offset += chunk.length;
  }
  const eocd = new Uint8Array(22);
  const eview = new DataView(eocd.buffer);
  eview.setUint32(0, 0x06054b50, true);
  eview.setUint16(8, central.length, true);
  eview.setUint16(10, central.length, true);
  eview.setUint32(12, offset - centralStart, true);
  eview.setUint32(16, centralStart, true);
  parts.push(eocd);
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out.buffer;
}

function zipDeflate(files) {
  const parts = [];
  const central = [];
  let offset = 0;
  const enc = new TextEncoder();
  for (const [name, text] of Object.entries(files)) {
    const nameBytes = enc.encode(name);
    const raw = enc.encode(text);
    const data = deflateRawSync(Buffer.from(raw));
    const local = new Uint8Array(30 + nameBytes.length + data.length);
    const view = new DataView(local.buffer);
    view.setUint32(0, 0x04034b50, true);
    view.setUint16(8, 8, true);
    view.setUint32(18, data.length, true);
    view.setUint32(22, raw.length, true);
    view.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    local.set(data, 30 + nameBytes.length);
    parts.push(local);
    const cen = new Uint8Array(46 + nameBytes.length);
    const cview = new DataView(cen.buffer);
    cview.setUint32(0, 0x02014b50, true);
    cview.setUint16(10, 8, true);
    cview.setUint32(20, data.length, true);
    cview.setUint32(24, raw.length, true);
    cview.setUint16(28, nameBytes.length, true);
    cview.setUint32(42, offset, true);
    cen.set(nameBytes, 46);
    central.push(cen);
    offset += local.length;
  }
  const centralStart = offset;
  for (const chunk of central) {
    parts.push(chunk);
    offset += chunk.length;
  }
  const eocd = new Uint8Array(22);
  const eview = new DataView(eocd.buffer);
  eview.setUint32(0, 0x06054b50, true);
  eview.setUint16(8, central.length, true);
  eview.setUint16(10, central.length, true);
  eview.setUint32(12, offset - centralStart, true);
  eview.setUint32(16, centralStart, true);
  parts.push(eocd);
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out.buffer;
}

test('ignores obsidian git and trash paths', () => {
  assert.equal(shouldImportPath('.obsidian/app.json'), false);
  assert.equal(shouldImportPath('folder/.trash/note.md'), false);
  assert.equal(shouldImportPath('.git/config'), false);
  assert.equal(shouldImportPath('Notes/Hello.md'), true);
  assert.equal(normalizeImportPath('\\Notes\\Hello.md'), 'Notes/Hello.md');
});

test('strips a shared zip root folder', () => {
  const stripped = stripSharedRoot(['Vault/Welcome.md', 'Vault/assets/a.png', 'Vault/Daily.md']);
  assert.equal(stripped.root, 'Vault');
  assert.deepEqual(stripped.paths, ['Welcome.md', 'assets/a.png', 'Daily.md']);
});

test('summarizes notes and images', () => {
  const summary = summarizeImportEntries([
    { path: 'A.md' },
    { path: 'B.md' },
    { path: 'pic.png' },
    { path: 'data.csv' },
  ]);
  assert.deepEqual(summary, { notes: 2, images: 1, other: 1, total: 4 });
  assert.equal(formatImportSummary(summary), '2 notes, 1 image, 1 other file');
});

test('reads a stored zip and skips ignored internals', async () => {
  const buffer = zipStore({
    'MyVault/Welcome.md': '# Hi\n',
    'MyVault/assets/shot.png': 'PNGDATA',
    'MyVault/.obsidian/app.json': '{}',
    'MyVault/.trash/old.md': '# gone\n',
  });
  const entries = await entriesFromZipBuffer(buffer);
  assert.deepEqual(entries.map((item) => item.path), ['assets/shot.png', 'Welcome.md']);
  const welcome = entries.find((item) => item.path === 'Welcome.md');
  const shot = entries.find((item) => item.path === 'assets/shot.png');
  assert.equal(welcome.text, '# Hi\n');
  assert.ok(shot.bytes);
});

test('reads a deflated zip entry', async () => {
  const buffer = zipDeflate({
    'notes/Hello.md': '# Deflated\n',
    'notes/Other.md': '# Other\n',
  });
  const entries = await entriesFromZipBuffer(buffer);
  assert.equal(entries.length, 2);
  assert.deepEqual(entries.map((item) => item.path), ['Hello.md', 'Other.md']);
  assert.equal(entries[0].text, '# Deflated\n');
});

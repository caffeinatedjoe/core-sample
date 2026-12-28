// Folder and zip vault import. No DOM. Ignores Obsidian/Git internals.

import { isIgnoredPath } from './vault-paths.js';

const TEXT_EXT = new Set(['.md', '.txt', '.csv', '.json', '.svg', '.html', '.css', '.js', '.xml', '.yaml', '.yml']);
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.svg', '.heic', '.avif']);

export function extensionOf(path) {
  const base = String(path || '').split('/').pop() || '';
  const dot = base.lastIndexOf('.');
  if (dot < 0) return '';
  return base.slice(dot).toLowerCase();
}

export function isImagePath(path) {
  return IMAGE_EXT.has(extensionOf(path));
}

export function isMarkdownImportPath(path) {
  return extensionOf(path) === '.md';
}

export function shouldImportPath(path) {
  const clean = normalizeImportPath(path);
  if (!clean) return false;
  if (isIgnoredPath(clean)) return false;
  return true;
}

export function normalizeImportPath(path) {
  return String(path || '')
    .replace(/\\/g, '/')
    .replace(/^\.\/+/, '')
    .replace(/^\/+/, '')
    .split('/')
    .filter((part) => part && part !== '.')
    .join('/');
}

// Strip a shared top-level folder when every entry lives under one directory
// (common for zip downloads of a vault folder).
export function stripSharedRoot(paths) {
  const list = (paths || []).map(normalizeImportPath).filter(Boolean);
  if (list.length < 2) return { root: '', paths: list };
  const first = list[0].split('/');
  if (first.length < 2) return { root: '', paths: list };
  const candidate = first[0];
  if (!candidate || candidate.startsWith('.')) return { root: '', paths: list };
  if (!list.every((path) => path === candidate || path.startsWith(`${candidate}/`))) {
    return { root: '', paths: list };
  }
  return {
    root: candidate,
    paths: list.map((path) => (path === candidate ? '' : path.slice(candidate.length + 1))).filter(Boolean),
  };
}

export function summarizeImportEntries(entries) {
  let notes = 0;
  let images = 0;
  let other = 0;
  for (const entry of entries || []) {
    if (!entry || !entry.path) continue;
    if (isMarkdownImportPath(entry.path)) notes += 1;
    else if (isImagePath(entry.path)) images += 1;
    else other += 1;
  }
  return { notes, images, other, total: notes + images + other };
}

export function formatImportSummary(summary) {
  const parts = [];
  const notes = Number(summary?.notes) || 0;
  const images = Number(summary?.images) || 0;
  const other = Number(summary?.other) || 0;
  if (notes) parts.push(`${notes} note${notes === 1 ? '' : 's'}`);
  if (images) parts.push(`${images} image${images === 1 ? '' : 's'}`);
  if (other) parts.push(`${other} other file${other === 1 ? '' : 's'}`);
  if (!parts.length) return 'No notes found';
  return parts.join(', ');
}

function mimeForPath(path) {
  const ext = extensionOf(path);
  if (ext === '.png') return 'image/png';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.gif') return 'image/gif';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.svg') return 'image/svg+xml';
  if (ext === '.md') return 'text/markdown';
  return 'application/octet-stream';
}

export function fileFromImportEntry(entry, now = Date.now()) {
  const path = normalizeImportPath(entry.path);
  if (isMarkdownImportPath(path) || TEXT_EXT.has(extensionOf(path))) {
    return {
      path,
      content: typeof entry.text === 'string' ? entry.text : '',
      kind: isMarkdownImportPath(path) ? 'markdown' : 'text',
      encoding: 'utf-8',
      createdAt: now,
      updatedAt: now,
      origin: 'user',
      dirty: true,
    };
  }
  return {
    path,
    content: '',
    kind: 'binary',
    encoding: 'binary',
    bytes: entry.bytes instanceof ArrayBuffer ? entry.bytes.byteLength : (entry.bytes?.byteLength || 0),
    createdAt: now,
    updatedAt: now,
    origin: 'user',
    dirty: true,
    data: entry.bytes || null,
    type: entry.type || mimeForPath(path),
  };
}

export async function entriesFromFileList(fileList, { readAs = 'auto' } = {}) {
  const files = [...(fileList || [])];
  const raw = [];
  for (const file of files) {
    const relative = file.webkitRelativePath || file.name;
    const path = normalizeImportPath(relative);
    if (!shouldImportPath(path)) continue;
    raw.push({ file, path });
  }
  const stripped = stripSharedRoot(raw.map((item) => item.path));
  const remap = new Map();
  for (let i = 0; i < raw.length; i += 1) {
    const original = raw[i].path;
    let next = original;
    if (stripped.root && (original === stripped.root || original.startsWith(`${stripped.root}/`))) {
      next = original === stripped.root ? '' : original.slice(stripped.root.length + 1);
    }
    if (next) remap.set(original, next);
  }
  const entries = [];
  for (const item of raw) {
    const path = remap.get(item.path);
    if (!path || !shouldImportPath(path)) continue;
    const asText = readAs === 'text' || (readAs === 'auto' && (isMarkdownImportPath(path) || TEXT_EXT.has(extensionOf(path))));
    if (asText) {
      const text = await item.file.text();
      entries.push({ path, text, bytes: null, type: item.file.type || mimeForPath(path) });
    } else {
      const bytes = await item.file.arrayBuffer();
      entries.push({ path, text: null, bytes, type: item.file.type || mimeForPath(path) });
    }
  }
  entries.sort((a, b) => a.path.localeCompare(b.path));
  return entries;
}

function u16(view, offset) {
  return view.getUint16(offset, true);
}

function u32(view, offset) {
  return view.getUint32(offset, true);
}

function findEndOfCentralDirectory(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = bytes.byteLength - 22; i >= 0; i -= 1) {
    if (u32(view, i) === 0x06054b50) return i;
  }
  throw new Error('That zip file looks incomplete.');
}

async function inflateRaw(bytes) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This browser cannot unpack compressed zip entries.');
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const buffer = await new Response(stream).arrayBuffer();
  return new Uint8Array(buffer);
}

export async function entriesFromZipBuffer(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer || []);
  if (bytes.byteLength < 22) throw new Error('That zip file is empty.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocd = findEndOfCentralDirectory(bytes);
  const count = u16(view, eocd + 10);
  let offset = u32(view, eocd + 16);
  const rawPaths = [];
  const records = [];
  for (let i = 0; i < count; i += 1) {
    if (u32(view, offset) !== 0x02014b50) throw new Error('That zip file is damaged.');
    const method = u16(view, offset + 10);
    const compSize = u32(view, offset + 20);
    const nameLen = u16(view, offset + 28);
    const extraLen = u16(view, offset + 30);
    const commentLen = u16(view, offset + 32);
    const localOffset = u32(view, offset + 42);
    const nameBytes = bytes.subarray(offset + 46, offset + 46 + nameLen);
    const name = new TextDecoder().decode(nameBytes);
    offset += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith('/')) continue;
    const path = normalizeImportPath(name);
    if (!shouldImportPath(path)) continue;
    rawPaths.push(path);
    records.push({ path, method, compSize, localOffset });
  }
  const stripped = stripSharedRoot(rawPaths);
  const entries = [];
  for (const record of records) {
    let path = record.path;
    if (stripped.root && (path === stripped.root || path.startsWith(`${stripped.root}/`))) {
      path = path === stripped.root ? '' : path.slice(stripped.root.length + 1);
    }
    if (!path || !shouldImportPath(path)) continue;
    if (u32(view, record.localOffset) !== 0x04034b50) throw new Error('That zip file is damaged.');
    const localNameLen = u16(view, record.localOffset + 26);
    const localExtraLen = u16(view, record.localOffset + 28);
    const dataStart = record.localOffset + 30 + localNameLen + localExtraLen;
    const compressed = bytes.subarray(dataStart, dataStart + record.compSize);
    let payload;
    if (record.method === 0) payload = compressed;
    else if (record.method === 8) payload = await inflateRaw(compressed);
    else throw new Error('That zip uses a compression type this app cannot read.');
    if (isMarkdownImportPath(path) || TEXT_EXT.has(extensionOf(path))) {
      entries.push({
        path,
        text: new TextDecoder().decode(payload),
        bytes: null,
        type: mimeForPath(path),
      });
    } else {
      const copy = payload.buffer.slice(payload.byteOffset, payload.byteOffset + payload.byteLength);
      entries.push({ path, text: null, bytes: copy, type: mimeForPath(path) });
    }
  }
  entries.sort((a, b) => a.path.localeCompare(b.path));
  return entries;
}

export async function entriesFromZipFile(file) {
  const buffer = await file.arrayBuffer();
  return entriesFromZipBuffer(buffer);
}

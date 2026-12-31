import { getOwn } from '@weasel-js/registry';
import { decodeName, isWide, type NameRecord, nameRecords } from '../container/nameTable';
import { readInstances } from './coordinates';
import type { FontInstance } from './fontInstance';

const viewOf = (bytes: Uint8Array): DataView => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
const RECORD_BYTES = 12;
const HEADER = 6;
const LEGACY_STYLES = new Set(['Regular', 'Bold', 'Italic', 'Bold Italic']);

type Locale = Map<number, NameRecord>;
type OutputName = Pick<NameRecord, 'id' | 'platform' | 'encoding' | 'language'> & { offset: number; length: number };

export function settleNames(tables: Map<string, Uint8Array>, fvar: DataView | null, instance: FontInstance): void {
  const bytes = tables.get('name');
  if (!bytes || bytes.length < HEADER) return;
  const v = viewOf(bytes);
  const storage = v.getUint16(4);
  const end = HEADER + v.getUint16(2) * RECORD_BYTES;
  if (end > storage || storage > bytes.length || v.getUint16(0) > 1) return;
  const id = instance.subfamilyNameID ?? (fvar && readInstances(fvar).find(({ coordinates }) =>
    Object.entries(coordinates).every(([tag, value]) => getOwn(instance.coordinates, tag) === value))?.subfamilyNameID);
  const locales = new Map<string, Locale>();
  for (const record of nameRecords(v)) {
    const key = `${record.platform}:${record.encoding}:${record.language}`;
    let locale = locales.get(key);
    if (!locale) locales.set(key, locale = new Map());
    locale.set(record.id, record);
  }
  const style = instanceStyle(v, locales, id);
  const legacy = LEGACY_STYLES.has(style);
  const italic = instance.coordinates.ital === undefined ? /\bItalic$/.test(style) : instance.coordinates.ital >= 0.5;
  const names: OutputName[] = [];
  const added = new Map<string, { offset: number; bytes: Uint8Array }>();
  let next = bytes.length - storage;
  let styled = false;
  for (const locale of locales.values()) {
    const values = id == null ? null : styleNames(v, locale, id, instance.postScriptName, legacy, italic);
    const first = locale.values().next().value!;
    const edits = values ?? new Map<number, string>();
    if (values) styled = true;
    if (/^[\x21-\x7e]+$/.test(instance.postScriptName)) edits.set(6, instance.postScriptName);
    for (const record of locale.values()) {
      if (!edits.has(record.id) && !(values && legacy && (record.id === 16 || record.id === 17))) {
        names.push({ ...record, offset: record.at - storage });
      }
    }
    for (const [newID, value] of edits) {
      const wide = isWide(first);
      const key = `${wide}:${value}`;
      let text = added.get(key);
      if (!text) {
        const data = encode(value, wide);
        if (next > 0xffff || data.length > 0xffff) return;
        added.set(key, text = { offset: next, bytes: data });
        next += data.length;
      }
      names.push({ ...first, id: newID, offset: text.offset, length: text.bytes.length });
    }
  }
  const rebuilt = writeNames(bytes, names, [...added.values()], end, storage, next);
  if (!rebuilt) return;
  tables.set('name', rebuilt);
  if (styled) setStyleFlags(tables, legacy && /\bBold\b/.test(style), italic);
}

function instanceStyle(v: DataView, locales: ReadonlyMap<string, Locale>, id: number | null | undefined): string {
  if (id == null) return '';
  let fallback = '';
  for (const locale of locales.values()) {
    const record = locale.get(id);
    if (!record) continue;
    const text = decodeName(v, record).trim();
    if (record.platform === 3 && record.language === 0x409 && text) return text;
    if (!fallback || LEGACY_STYLES.has(text)) fallback = text;
  }
  return fallback;
}

function styleNames(
  v: DataView, locale: Locale, id: number, postScriptName: string, legacy: boolean, italic: boolean,
): Map<number, string> | null {
  const familyRecord = locale.get(16) ?? locale.get(1);
  const styleRecord = locale.get(id);
  if (!familyRecord || !styleRecord) return null;
  if (!decodeName(v, familyRecord).trim() || !decodeName(v, styleRecord).trim()) return null;
  const family = storedName(v, familyRecord);
  const style = storedName(v, styleRecord);
  if (!family || !style) return null;
  const full = `${family} ${style}`;
  const unique = locale.get(3);
  const identifier = unique && storedName(v, unique);
  const upright = style.replace(/(?:^|[ \t])(?:Italic|Oblique)(?=[ \t]|$)/gi, '').replace(/^[ \t]+|[ \t]+$/g, '');
  const result = new Map<number, string>([
    [1, legacy || !upright ? family : `${family} ${upright}`],
    [2, legacy ? style : italic ? 'Italic' : 'Regular'],
    [3, identifier ? `${identifier};${postScriptName}` : postScriptName],
    [4, full],
  ]);
  if (!legacy) {
    result.set(16, family);
    result.set(17, style);
  }
  return result;
}

// Keep legacy name bytes in their original encoding while adding ASCII separators and style words.
function storedName(v: DataView, record: NameRecord): string {
  if (isWide(record)) return decodeName(v, record).trim();
  let bytes = '';
  for (let i = 0; i < record.length; i++) bytes += String.fromCharCode(v.getUint8(record.at + i));
  return bytes.replace(/^[ \t]+|[ \t]+$/g, '');
}

function encode(text: string, wide: boolean): Uint8Array {
  const bytes = new Uint8Array(text.length * (wide ? 2 : 1));
  const v = viewOf(bytes);
  for (let i = 0; i < text.length; i++) {
    if (wide) v.setUint16(i * 2, text.charCodeAt(i));
    else v.setUint8(i, text.charCodeAt(i));
  }
  return bytes;
}

function writeNames(
  base: Uint8Array, names: OutputName[], added: readonly { offset: number; bytes: Uint8Array }[],
  end: number, storage: number, size: number,
): Uint8Array | null {
  const recordsEnd = HEADER + names.length * RECORD_BYTES;
  const newStorage = recordsEnd + storage - end;
  if (newStorage > 0xffff) return null;
  const bytes = new Uint8Array(newStorage + size);
  const v = viewOf(bytes);
  v.setUint16(0, viewOf(base).getUint16(0));
  v.setUint16(2, names.length);
  v.setUint16(4, newStorage);
  names.sort((a, b) => a.platform - b.platform || a.encoding - b.encoding || a.language - b.language || a.id - b.id);
  names.forEach(({ platform, encoding, language, id, length, offset }, i) => {
    const at = HEADER + i * RECORD_BYTES;
    [platform, encoding, language, id, length, offset].forEach((value, field) => v.setUint16(at + field * 2, value));
  });
  bytes.set(base.subarray(end), recordsEnd);
  for (const text of added) bytes.set(text.bytes, newStorage + text.offset);
  return bytes;
}

function setStyleFlags(tables: ReadonlyMap<string, Uint8Array>, bold: boolean, italic: boolean): void {
  const head = tables.get('head');
  if (head && head.length >= 46) {
    const v = viewOf(head);
    v.setUint16(44, (v.getUint16(44) & ~3) | Number(bold) | (italic ? 2 : 0));
  }
  const os2 = tables.get('OS/2');
  if (os2 && os2.length >= 64) {
    const v = viewOf(os2);
    const flags = v.getUint16(62);
    const regular = !bold && !italic && !(flags & 0x200);
    v.setUint16(62, (flags & ~0x61) | (bold ? 0x20 : 0) | (regular ? 0x40 : 0) | Number(italic));
  }
}

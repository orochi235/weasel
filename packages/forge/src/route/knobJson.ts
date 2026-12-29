import { isPlainObject } from '@weasel-js/core';
import { getOwn, setOwn } from '@weasel-js/registry';

const TAGGED = '~';
export const isArrayIndex = (key: string): boolean => /^(0|[1-9]\d*)$/.test(key) && Number(key) < 0xffffffff;
const tag = (type: string, value: unknown) => ({ $type: type, value });

/** `value` as JSON, after a `~` where a part of it needed a tag, or always where `marked`. */
export function encodeJson(value: unknown, marked = false): string | undefined {
  const open = new Set<object>();
  let tagged = false;
  const visit = (member: unknown): unknown => {
    if (member === undefined || (typeof member === 'number' && !Number.isFinite(member))) {
      tagged = true;
      return member === undefined ? tag('undefined', null) : tag('number', String(member));
    }
    if (member === null || ['boolean', 'number', 'string'].includes(typeof member)) return member;
    if ((!Array.isArray(member) && !isPlainObject(member)) || open.has(member)) {
      throw new TypeError('Unsupported JSON knob value');
    }
    open.add(member);
    const packFields = (entries: [string, unknown][]) =>
      Object.fromEntries(entries.map(([key, value]) => [key, visit(value)]));
    try {
      if (Array.isArray(member)) {
        const items = Array.from(member, visit);
        const named = Object.entries(member).filter(([key]) => !isArrayIndex(key));
        if (named.length === 0) return items;
        tagged = true;
        return tag('array', { items, fields: packFields(named) });
      }
      const fields = packFields(Object.entries(member));
      return Object.hasOwn(member, '$type') ? tag('object', fields) : fields;
    } finally {
      open.delete(member);
    }
  };
  try {
    const packed = visit(value);
    return tagged || marked ? TAGGED + JSON.stringify(packed) : JSON.stringify(value);
  } catch {
    return undefined;
  }
}

function unpackObject(value: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(value).map(([key, member]) => [key, unpack(member)]));
}

function unpack(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(unpack);
  if (!isPlainObject(value)) return value;
  const member = getOwn(value, 'value');
  switch (getOwn(value, '$type')) {
    case 'undefined':
      if (member === null) return undefined;
      break;
    case 'number':
      if (member === 'NaN' || member === 'Infinity' || member === '-Infinity') return Number(member);
      break;
    case 'array': {
      if (!isPlainObject(member)) break;
      const items = getOwn(member, 'items');
      const fields = getOwn(member, 'fields');
      if (!Array.isArray(items) || !isPlainObject(fields)) break;
      const array = items.map(unpack);
      for (const [key, value] of Object.entries(fields)) {
        if (key === 'length' || isArrayIndex(key)) throw new TypeError('Invalid named array field');
        setOwn(array as unknown as Record<string, unknown>, key, unpack(value));
      }
      return array;
    }
    case 'object':
      if (isPlainObject(member)) return unpackObject(member);
      break;
    default:
      return unpackObject(value);
  }
  throw new TypeError('Invalid JSON knob tag');
}

/** Whether `raw` is JSON written with its `~`. */
export const isMarkedJson = (raw: string): boolean => raw.startsWith(TAGGED);

export function decodeJson(raw: string): unknown {
  return isMarkedJson(raw) ? unpack(JSON.parse(raw.slice(TAGGED.length))) : JSON.parse(raw);
}

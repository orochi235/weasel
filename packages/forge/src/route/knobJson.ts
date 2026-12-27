import { isPlainObject } from '@weasel-js/core';
import { getOwn } from '@weasel-js/registry';

const TAGGED = '~';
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
    const result = Array.isArray(member)
      ? Array.from(member, visit)
      : Object.fromEntries(Object.entries(member).map(([key, value]) => [key, visit(value)]));
    open.delete(member);
    return !Array.isArray(member) && Object.hasOwn(member, '$type') ? tag('object', result) : result;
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

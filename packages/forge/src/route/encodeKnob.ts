import { isPlainObject } from '@weasel-js/core';

/** A value as one param. Undefined for a value no param can carry, such as a function, or a list or object that JSON
 *  cannot write, such as one holding itself or a BigInt. */
export function encodeJson(value: unknown): string | undefined {
  try {
    return JSON.stringify(value);
  } catch {
    return undefined;
  }
}

export function encodeKnob(value: unknown): string | undefined {
  switch (typeof value) {
    case 'string':
      return value;
    case 'number':
    case 'boolean':
      return String(value);
    case 'object':
      if (value === null) return 'null';
      if (!Array.isArray(value) && !isPlainObject(value)) return undefined;
      return encodeJson(value);
    default:
      return undefined;
  }
}


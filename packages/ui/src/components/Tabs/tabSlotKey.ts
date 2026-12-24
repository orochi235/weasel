import type { Key } from 'react-aria-components';

/** Keeps numeric and string IDs distinct across the run's string-valued DOM attribute. */
export function tabSlotKey(key: Key): string {
  if (typeof key === 'number') return `:${key}`;
  return key.startsWith(':') ? `:${key}` : key;
}

/**
 * Thrown, or rejected with, by an adapter whose storage does not exist here: `localStorage` in a server render, no
 * `indexedDB`, no window for the URL fragment. A record cache tries no failed read or rejected write of it again on its
 * own, since no wait brings it into being; an explicit `read()` or `flush()` still tries. A store that exists and
 * refused this once (a `SecurityError`, a full quota) is not absent, and is tried again on the backoff.
 */
export class StorageAbsentError extends Error {
  override name = 'StorageAbsentError';
}

/** Whether `error` says the storage does not exist here: a {@link StorageAbsentError}, from this copy of the package
 *  or another, or from another realm, such as an iframe's, told by its name. */
export function isStorageAbsent(error: unknown): boolean {
  if (error instanceof StorageAbsentError) return true;
  return typeof error === 'object' && error !== null && 'name' in error && error.name === 'StorageAbsentError';
}

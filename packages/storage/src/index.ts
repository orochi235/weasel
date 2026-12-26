export { createDefaultStorage, defaultStorage, fallbackStorage } from './defaultStorage';
export { type IndexedDbAdapterOptions, createIndexedDbAdapter, indexedDbAdapter } from './indexedDb';
export { createMemoryAdapter, noneAdapter } from './memory';
export { urlHashAdapter } from './urlHashAdapter';
export { localStorageAdapter, readLocal, sessionStorageAdapter, type StorageArea, writeLocal } from './webStorage';
export {
  createRecordCache,
  openRecords,
  openRecordsSync,
  openRecordsUnread,
  type CreateRecordCacheOptions,
  type OwnedRecordCache,
  type RecordCache,
  type RecordCacheOptions,
  type RecordChange,
} from './records';
export type { StorageAdapter, StorageChange, SyncStorageAdapter } from './types';
export { isStorageAbsent, StorageAbsentError } from './absent';
export { decodeUrlHash, encodeUrlHash } from './urlHash';
export { onLeave, type OnLeaveOptions } from './onLeave';
export { downloadBlob, pickFile } from './fileIO';
export { sameStored, toJson } from './json';
export { cloneEqual, cloneEqualNow } from './cloneEqual';

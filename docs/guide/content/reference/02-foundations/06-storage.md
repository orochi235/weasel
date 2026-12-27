---
packages: [storage]
---

# 2.6 Storage

`@weasel-js/storage` is keyed storage behind one asynchronous interface, with adapters for IndexedDB,
`localStorage`, `sessionStorage`, the URL hash, and memory, and a record cache that reads from memory and
writes behind. It has one entry point and no React.

A prefs store keeps its values through a record cache ([§12.2](../12-settings/02-stores.md)), and a
document is kept the same way ([§9.1](../09-data-in-and-out/01-documents-in-storage.md)). What a saved scene
holds is [§3.19](../03-the-scene/19-saving-and-loading.md). The guide meets storage in
[Chapter 11](../../11-saving-and-loading.md).

## The adapter interface

A `StorageAdapter` stores structured-clone values under string keys.

| Member | Required | Meaning |
|---|---|---|
| `get(key)` | Yes | The value, or `undefined` when the key is absent. |
| `list(prefix)` | Yes | Every `[key, value]` under a prefix. |
| `set(key, value)` | Yes | Rejects when the value did not land. Setting `undefined` deletes the key. |
| `delete(key)` | Yes | Rejects when the delete did not land. |
| `listSync(prefix)` | | `list` without waiting, for a substrate that can answer synchronously. An adapter that has it is a `SyncStorageAdapter`. |
| `sameStored(written, read)` | | Whether `read`, read back from this store, is what writing `written` stored. Omitted for a store that keeps structured clones; one that keeps JSON answers with the exported `sameStored`. |
| `subscribe(prefix, on)` | | Reports writes under a prefix made by anyone but this adapter, as `StorageChange[]` (`[key, value]`, with `undefined` for a delete). Omitted when the substrate cannot tell. |

**Writes must land in the order they were made**, sets and deletes alike, though the caller does not wait
for one before making the next. A record cache flushing for a page that is going away sends its newest
writes beside a batch still on its way, so a server-backed adapter serializes its requests.

## Adapters

| Adapter | Keeps | Reads synchronously | Hears other writers |
|---|---|---|---|
| `indexedDbAdapter`, `createIndexedDbAdapter(options?)` | Structured clones: typed arrays, `Map`s, and `Blob`s natively, and far more than `localStorage` holds. | No | Other tabs, through a `BroadcastChannel`, each change read back from the database as it arrives. |
| `localStorageAdapter` | One JSON value per record. Survives a reload. | Yes | Other tabs, through the `storage` event. |
| `sessionStorageAdapter` | JSON. Survives a reload but not a new tab. | Yes | Same-origin frames in the tab. |
| `urlHashAdapter` | JSON in the URL fragment, so the page's link carries its state. | No | Changes made elsewhere (a pasted link, back and forward) through `hashchange`. |
| `createMemoryAdapter(backing?)` | Copies of values in a `Map`, discarded on reload. | Yes | Adapters built over one shared `backing`. |
| `noneAdapter` | Nothing: it persists nothing and reads back nothing. | Yes | |

- **`createIndexedDbAdapter`** takes `database` (default `'weasel'`) and `store` (default `'records'`). The
  database opens on first use. A database that exists without the store gets it by an upgrade, which waits
  on other connections to it closing. What it returns, an `IndexedDbAdapter`, adds `close()`, which closes the
  adapter's connection to the database. Whoever created the adapter calls it, once every cache over it has closed; the
  adapter opens a new connection if it is used again.
- **`urlHashAdapter`** keeps the last records held by the fragment while it shows an anchor or
  another feature's JSON. An empty fragment clears the records. `encodeUrlHash(value)` and `decodeUrlHash(hash)` are its encoding;
  `decodeUrlHash` answers `null` for a malformed fragment.
- **The JSON adapters warn about loss.** A key whose value JSON would change is warned about once.

### The page's default

| Function | What it answers |
|---|---|
| `defaultStorage()` | IndexedDB under the default database, or `localStorage` where it will not open. Resolved once per page. |
| `fallbackStorage(preferred, fallback = localStorageAdapter, label?, waitMs = 5000)` | `preferred` if it opens within `waitMs`, otherwise `fallback`, with a warning. An IndexedDB open blocked by another tab's connection can wait for as long as that tab stays open, so the wait is bounded. |
| `createDefaultStorage(preferred, label?)` | A page-wide default of the caller's own: `{ defaultStorage, resetDefaultStorage }`, chosen on first call and kept. |

### Reading and writing `localStorage` now

`readLocal(key, area?)` is the value `localStorageAdapter` holds under a key, read without waiting, for a
setting a first render needs. It answers `undefined` when there is none or where the browser refuses
storage. `writeLocal(key, value, area?)` writes one the same way, `undefined` removing it, and answers
false where the browser refuses: a private window, a full quota, or site data blocked. `area` is any
`StorageArea`, a store shaped like `localStorage`.

Text stored as plain text reads back as itself, unless it is also JSON text: plain `2`, `false`, or `null`
reads as that number, boolean, or `null`.

## A record cache

A `RecordCache` holds every record under one prefix in memory, and is the only thing that talks to a
`StorageAdapter`. Names are keys with the prefix removed.

| Function | What it does |
|---|---|
| `openRecords(options)` | Reads every record under `prefix` and resolves with the cache holding them. |
| `openRecordsSync(options)` | The same for a `SyncStorageAdapter`: the cache is ready on return. |
| `createRecordCache(options)` | A cache holding `initial`, with nothing read from storage. `writable: false` opens it with writing off for good. |

Each returns an `OwnedRecordCache`. `RecordCacheOptions`:

| Option | Default | Meaning |
|---|---|---|
| `storage` | | The adapter. |
| `prefix` | | The key prefix the cache owns. |
| `debounceMs` | `300` | The trailing debounce on writes. |
| `maxWaitMs` | `1000` | The longest a write waits under continuous change. |
| `retryMs` | `1000` | The wait before a failed first read, or a write storage rejected, is tried again, doubling after each failure. `false` never retries on its own. |
| `retryMaxMs` | `30000` | The longest wait between those tries. |

| `RecordCache` member | What it does |
|---|---|
| `prefix` | The prefix. |
| `writable` | False while writing is off. |
| `has(name)`, `get(name)`, `entries(namePrefix?)` | Synchronous reads from memory. |
| `set(name, value)`, `delete(name)` | Land in memory at once and reach storage on the debounce. Setting `undefined` deletes. |
| `sameStored(a, b)` | Whether two values are the same as storage keeps them: the adapter's own `sameStored`, else structured-clone equality. Compare a stored value with this, not with JSON. |
| `subscribe(listener)` | Hears `RecordChange[]`: `{ name, value, origin }`, where `origin` is `'local'` for a change made through this cache and `'remote'` for another writer's. |
| `flush()` | Sends queued writes now. Resolves true when every queued write landed or none was queued. |
| `pending(name)` | Whether a write to the record is queued or on its way. |
| `read()` | Tries a failed first read again now. Resolves whether the records have been read. |
| `whenRead()` | Resolves once the records have been read. Never resolves for a cache closed or stopped before that. |
| `close()` | Sends the writes queued when it is called, then stops hearing other writers and stops retrying. |

An `OwnedRecordCache` adds what only the opener uses: `revision` changes whenever a record held does, before any
listener hears of it, `seed(entries)` holds records without writing them
back, `onOverruled(listener)` hears another writer's changes this cache did not take, `stopWriting()`
turns writing off for good, and `detached()` is a closed copy of what the cache holds now, whose `read()` and
`whenRead()` answer as the cache's own would had it closed then.

The rules:

- **The newest write to a record wins.** Another writer's change to a record with a write still queued
  here is ignored, since that write lands after it. One heard while a write is already on its way may have
  landed either side of it, so once the write lands the record is read back from storage.
- **A failed first read opens the cache empty with writing off**, so it never overwrites what it could not
  read, and tries again on a backoff. When a read lands, the cache holds it, reports it as remote changes,
  and starts writing, sending first whatever was written meanwhile.
- **A write storage rejects stays queued** and is sent again on a backoff.
- **A write made after `close()` changes memory only** and is never sent. `flush()` then resolves false.

`onLeave(fn, options?)` runs `fn` whenever the page goes away or turns hidden, when a write still waiting
on a timer is due. Hidden counts because it is the last event a mobile browser, or a background tab the
browser later discards, is sure to send. `fn` may run twice for one leave, so it writes only what is still
pending. `capture` runs it ahead of other flushes on the same event.

## Comparing stored values

| Function | What it answers |
|---|---|
| `sameStored(a, b)` | Whether a store keeping what JSON keeps holds the two alike: the same JSON text, keys in the order written. |
| `cloneEqual(a, b)` | Whether `b` is what a structured clone of `a` could read back as, `Map`s, `Set`s, `Date`s, buffers, typed arrays, and `Blob`s included. Asynchronous, because it may read a `Blob`'s bytes. |
| `cloneEqualNow(a, b)` | The same without waiting: false where it would have to read a `Blob`'s bytes to tell. |

Identity is part of a cloned value: two references to one object match only two references to one object,
and a cycle in both matches itself.

## Files

| Function | What it does |
|---|---|
| `downloadBlob(blob, filename)` | Triggers a browser download. Each character a file system would refuse is replaced by `-`, so every browser saves the same name. |
| `pickFile(accept)` | Pops a hidden file input and resolves with the chosen `File`, or `null` if the user canceled. Called without a user gesture, which opens no picker, it resolves `null` at once, with a warning. |

## Read from

`packages/storage/src/index.ts`, `types.ts`, and the exported signatures and doc comments of
`defaultStorage.ts`, `indexedDb.ts`, `memory.ts`, `urlHashAdapter.ts`, `urlHash.ts`, `webStorage.ts`,
`records.ts`, `onLeave.ts`, `fileIO.ts`, `json.ts`, and `cloneEqual.ts`; and the package's `README.md`
(2026-12-12).

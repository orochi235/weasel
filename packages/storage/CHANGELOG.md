# @weasel-js/storage

## 2.1.0

### Minor Changes

- 5d68cc5: `RecordCache.sameStored(a, b)` answers whether two values are the same as the cache's storage keeps them: the adapter's own `sameStored`, else structured-clone equality.
  
  <!-- entry: api -->
- 8fe12a2: `setInstruments` keeps a replaced instrument's config migration that changes only a `Map`, a `Set`, or another value JSON writes as `{}`.
  
  `@weasel-js/storage` exports `cloneEqualNow(a, b)`, `cloneEqual` without waiting: false where it would have to read a `Blob`'s bytes to tell.
  
  <!-- entry: fix api -->
- 2245b01: `defaultStorage()` falls back to localStorage when IndexedDB has not opened within five seconds, rather than waiting forever.
  
  `fallbackStorage` takes the wait as a fourth argument, `waitMs` (default 5000; `Infinity` waits as long as it takes).
  
  <!-- entry: fix api -->
- 706f336: A record cache over localStorage or the URL hash no longer takes the JSON form of its own write as another tab's change.
  
  A `StorageAdapter` that stores JSON can say so with the new optional `sameStored(written, read)`, which the record cache uses to compare a record it reads back with what it wrote. `localStorageAdapter`, `sessionStorageAdapter` and `urlHashAdapter` answer with the package's `sameStored`; an adapter without it is compared by structured-clone equality.
  
  <!-- entry: fix api -->
- 7d19fee: A lab folded from an older IndexedDB document keeps persisting when a trial's state holds a cycle or a `Map`.
  
  `@weasel-js/storage` exports `cloneEqual(a, b)`, which resolves whether `b` is what a structured clone of `a` could read back as.
  
  <!-- entry: fix api -->

### Patch Changes

- 6093170: `StorageAdapter`'s documentation now states that writes must land in the order they were made, though the caller does not wait for each, and the adapter contract suite checks it; a server-backed adapter serializes its requests to meet it.
  
  <!-- entry: fix -->
- 1abd98f: `cloneEqual` compares an array's named properties as well as its elements, so a record cache hears a foreign write that only changes one.
  
  <!-- entry: fix -->
- 31622d6: `cloneEqual` tells two references to one object apart from two equal objects, as a structured clone does, so a record cache hears a foreign write that only splits a shared reference.
  
  <!-- entry: fix -->
- 8d0251e: `cloneEqual` compares a typed array or `DataView` by its whole buffer and its offset in it, as a structured clone keeps them, so a record cache hears a foreign write that moves a view.
  
  <!-- entry: fix -->
- e62c51b: Closing a record cache, or stopping its writing, cancels any read-back of a record still waiting to try again after storage failed it.
  
  <!-- entry: fix -->
- 53db744: A record cache's `close` sends a write made while it is closing, and resolves once that write has landed.
  
  <!-- entry: fix behavior -->
- 70b76c4: A closed record cache holds no write made after it closed, so a cache kept in use after `close` stops growing.
  
  Its `flush` and `close` resolve false once such a write was made.
  
  <!-- entry: fix -->
- 6160fe4: `downloadBlob` works from a script that runs before the document has a body, and always revokes the object URL it makes, so a failed download no longer keeps its `Blob` alive for the life of the page.
  
  <!-- entry: fix -->
- efdac76: A record cache closed or stopped while its first read waits on a slow `list` stops hearing other writers at once.
  
  <!-- entry: fix -->
- 37168d5: A record cache opens holding what storage holds for a record another writer changed while it was being read, rather than that writer's possibly older value.
  
  <!-- entry: fix -->
- 9d0c695: A record cache whose adapter throws while it starts hearing other writers keeps its first read pending and tries it again, rather than reporting its records read when they never landed.
  
  <!-- entry: fix -->
- 8e17160: A record cache or prefs store flushed after it closed sends nothing to storage and resolves false, so a write made after close stays in the session.
  
  <!-- entry: fix -->
- b945413: An IndexedDB adapter closes its `BroadcastChannel` when its last subscriber stops, and a write made with no subscriber closes the channel it announces on, so an adapter nothing listens to holds no channel open.
  
  <!-- entry: fix -->
- a8c1959: IndexedDB adapters whose database and store names run together, such as database `work:archive` with store `records` and database `work` with store `archive:records`, no longer hear each other's writes.
  
  <!-- entry: fix -->
- f392237: An IndexedDB adapter's subscriber hears what the database holds for each record another tab announces, so a late announcement of an older write no longer hands it a stale value.
  
  <!-- entry: fix -->
- ac954b7: The localStorage, sessionStorage, and URL fragment adapters forget a record's data-loss warning once it is deleted or holds a value JSON keeps, so deleted records no longer use memory; a later lossy value warns again.
  
  <!-- entry: fix -->
- 4e843fa: A memory adapter's subscriber that throws no longer keeps the subscribers after it from hearing a write; its error is reported on its own, as a throwing event listener's is.
  
  <!-- entry: fix -->
- 698ce97: `onLeave` called twice with the same function runs it for each registration on `pagehide`, and stopping one leaves the other listening.
  
  <!-- entry: fix -->
- d5d807c: A record cache no longer reads a record back from storage again after a failed read-back that a later one already answered.
  
  <!-- entry: fix -->
- 0989468: A record cache keeps its own newer write to a record when a read-back of that record, started for another writer's change, finishes after it.
  
  <!-- entry: fix -->
- 030bd6b: A record cache's `close` sends only the writes queued when it is called, whether or not a batch is already on its way; from then on `writable` reads false, and a write made while it closes changes memory but is never sent.
  
  <!-- entry: fix behavior -->
- 6514501: A long-running record cache no longer keeps the name of every record it has ever written: it forgets one `retryMaxMs` (30 seconds by default) after its last write to it lands, and takes another writer's change to it as heard from then on.
  
  <!-- entry: fix perf -->
- 021ae9b: `sessionStorageAdapter` hears writes from same-origin frames in the same tab, so a record cache over it in a page and its iframe stays in step.
  
  <!-- entry: fix -->
- 47135f3: A record cache whose writing has stopped for good holds no later write, so a read-only lab's memory stops growing.
  
  Its `flush` and `close` resolve false once such a write was made.
  
  <!-- entry: fix -->
- 30c4951: A record holding a `Blob`, `File`, `Error`, boxed primitive or class instance no longer reads back as changed by another tab.
  
  <!-- entry: fix -->
- 30c4951: A record cache reading back a record that holds a cycle compares it without overflowing the stack.
  
  <!-- entry: fix -->
- 30c4951: A record cache takes another tab's value for an array slot it held as a hole, when it reads the record back after its own write.
  
  <!-- entry: fix -->
- 230c984: A closed record cache reports `writable` as false.
  
  <!-- entry: fix -->
- a6b9240: `downloadBlob` saves a file under the same name in every browser. Each `/`, `\`, `:`, `*`, `?`, `"`, `<`, `>`, `|` or control character in the name becomes `-`.
  
  <!-- entry: fix -->
- f740312: A record cache reports no remote change for a record another writer, or a late first read, leaves as it was.
  
  <!-- entry: fix -->
- 0eda978: The IndexedDB adapter stores, and tells other tabs, a value as it was when `set` was called.
  
  <!-- entry: fix -->
- a6452a4: A record cache keeps its own newer write when another tab's older change to the same record reaches it late.
  
  A change heard for a record the cache has written is now read back from storage before it is taken.
  
  <!-- entry: fix -->
- 23c4a9e: A record cache sends its newest writes at once when the page hides, even while an earlier batch is still on its way.
  
  <!-- entry: fix -->
- ac4ccd2: A record cache opening over the memory adapter no longer misses a peer's write that lands while it reads.
  
  The adapter delivers each change to whoever is listening when it arrives.
  
  <!-- entry: fix -->
- 65c5b02: `pickFile` resolves null at once, with a warning, when called without a user gesture rather than waiting for a picker the browser never opens.
  
  <!-- entry: fix -->
- 15bd2dd: `pickFile` resolves a file that arrives more than half a second after the picker closes, in a browser that fires `cancel`.
  
  Such a browser is recognized from the first pick it cancels; until then, the window regaining focus with no file still counts as a cancel.
  
  <!-- entry: fix -->
- a8f184b: A long-lived record cache no longer keeps a counter for every record name another writer has ever touched.
  
  <!-- entry: fix -->
- 73ad869: A record cache that stops writing removes its `pagehide` and `visibilitychange` listeners.
  
  <!-- entry: fix -->
- 6e1bef2: `urlHashAdapter` keeps its records when the fragment changes to an ordinary anchor.
  
  Subscribers hear no deletes, and the next write puts the records back beside its own.
  
  <!-- entry: fix -->
- 22000fd: Deleting the last record `urlHashAdapter` holds removes the fragment from the URL, rather than leaving an empty one in the link.
  
  <!-- entry: fix -->
- 273db61: The URL fragment adapter leaves its records alone when the fragment turns to another feature's JSON object, such as `{"page":2}`, rather than reporting every record deleted.
  
  <!-- entry: fix -->
- e5a5f35: Saving a record in the URL fragment keeps the page's path on a page with a `<base>` element.
  
  <!-- entry: fix -->
- 08dced1: A URL fragment subscriber still hears a change someone else made to the fragment when a record is saved before that change's `hashchange` arrives.
  
  <!-- entry: fix -->
- 670774a: `decodeUrlHash` reads an empty fragment as the empty string, so `encodeUrlHash('')` round-trips instead of reading back as `null`.
  
  <!-- entry: fix -->
- 06064a4: `writeLocal` with an area of its own writes to that area where the browser blocks site data, rather than returning false.
  
  <!-- entry: fix -->
- cb5af28: `localStorageAdapter` subscribers hear a key written by `writeLocal(key, value, localStorage)` go when another tab clears storage.
  
  <!-- entry: fix -->
- Updated dependencies [bee2a8d]
- Updated dependencies [3e8ec2e]
- Updated dependencies [d8b07af]
- Updated dependencies [da389a7]
- Updated dependencies [461c521]
- Updated dependencies [c6fba43]
- Updated dependencies [be089d3]
- Updated dependencies [e9d713f]
- Updated dependencies [de074ec]
- Updated dependencies [33a1476]
- Updated dependencies [b01dabf]
- Updated dependencies [5829b22]
- Updated dependencies [9a35b0f]
- Updated dependencies [0ac2d74]
- Updated dependencies [76886ea]
- Updated dependencies [86f1d48]
- Updated dependencies [c95ec35]
- Updated dependencies [c95ec35]
- Updated dependencies [c95ec35]
- Updated dependencies [d6d27f0]
- Updated dependencies [9aeda6d]
- Updated dependencies [247b809]
- Updated dependencies [864aa4c]
- Updated dependencies [3e5c8b8]
- Updated dependencies [2793449]
- Updated dependencies [537cbea]
- Updated dependencies [1638775]
- Updated dependencies [5587230]
- Updated dependencies [9dae067]
- Updated dependencies [10fcf1f]
- Updated dependencies [989d863]
- Updated dependencies [b35b43b]
- Updated dependencies [7d85f6f]
- Updated dependencies [5138c12]
- Updated dependencies [47a2b8e]
- Updated dependencies [51936dd]
- Updated dependencies [313bad9]
- Updated dependencies [bc6125c]
- Updated dependencies [b9beb68]
- Updated dependencies [f1a31e9]
- Updated dependencies [115e03f]
- Updated dependencies [1ad64bc]
- Updated dependencies [ddbbc6c]
  - @weasel-js/registry@2.1.0

## 2.0.0

### Minor Changes

- 70e7b25: `RecordCache.pending(name)` says whether a record's write is still queued or on its way, so a caller can tell which writes failed.
  
  <!-- entry: api -->
- 4f23eaa: `downloadBlob` and `pickFile` are exported from `@weasel-js/storage`, so code that does not take the editor can save and open files.
  
  `@weasel-js/editor` still exports both, as the same functions.
  
  <!-- entry: api -->
- e45a847: `readLocal` and `writeLocal` read and write one `localStorage` value now, for a setting a first render needs.
  
  They encode a value as `localStorageAdapter` does, and never throw: where the browser refuses storage, `readLocal` answers `undefined` and `writeLocal` answers `false`. `writeLocal(key, undefined)` removes the key, and both take another store shaped like `localStorage` (`getItem`, `setItem`, `removeItem`) as a last argument.
  
  <!-- entry: api new -->
- ea981c8: `sameStored(a, b)` says whether a store keeping what JSON keeps holds two values alike.
  
  Key order counts, a `bigint` reads as the digits it is stored as, and a value JSON cannot write is alike only to itself, never a throw.
  
  <!-- entry: api -->

### Patch Changes

- b9006ad: A record cache holds writes for the whole of a `debounceMs` and `maxWaitMs` past 2³¹ − 1 ms, and an infinite pair sends only on `flush`.
  
  <!-- entry: fix -->
- b9006ad: A record cache's retry backoff waits out a `retryMs` or `retryMaxMs` past 2³¹ − 1 ms instead of retrying at once.
  
  <!-- entry: fix -->
- 3381131: A record cache over `localStorageAdapter` opens empty and read-only where the browser blocks site data, and keeps retrying its read.
  
  `openRecords` resolves rather than rejecting, `createRecordCache` no longer throws, and `openRecordsSync` keeps trying on its backoff. The same holds for any adapter whose `subscribe` throws.
  
  <!-- entry: fix -->
- 817c4a0: A record another writer deletes during a cache's read-back after a contested write stays deleted.
  
  <!-- entry: fix -->
- f822a1d: An IndexedDB adapter call whose request fails rejects with that request's error, such as a `ConstraintError`, rather than `null`.
  
  <!-- entry: fix -->
- 99ca079: The Web Storage and URL fragment adapters warn on a value with a symbol or non-enumerable key, which JSON drops.
  
  <!-- entry: fix -->
- 55af93c: `pickFile` resolves `null` and removes its input when the user dismisses the dialog in a browser that fires no `cancel` event on file inputs.
  
  <!-- entry: fix -->
- c438a4b: A record cache reads back an unchanged `Map`, `Set`, `Date`, or typed array after a contested write without reporting a remote change.
  
  <!-- entry: fix -->
- da233f8: A record cache whose read-back of a contested record fails tries again on its retry backoff.
  
  <!-- entry: fix -->
- 3637a58: `urlHashAdapter` and `decodeUrlHash` read a fragment that a link rewriter percent-encoded, rather than reading it as empty.
  
  <!-- entry: fix -->
- Updated dependencies [84028cb]
- Updated dependencies [27eb7f9]
- Updated dependencies [754e0c6]
- Updated dependencies [aedb49f]
- Updated dependencies [2338cee]
- Updated dependencies [8882b53]
- Updated dependencies [174d6ef]
- Updated dependencies [e6871f1]
- Updated dependencies [73f549e]
- Updated dependencies [73f549e]
- Updated dependencies [a13982c]
- Updated dependencies [52ee422]
- Updated dependencies [73f549e]
- Updated dependencies [4bcea5f]
- Updated dependencies [eb8fe62]
- Updated dependencies [e9613f8]
- Updated dependencies [f004638]
- Updated dependencies [52d9d64]
- Updated dependencies [e3c67e9]
- Updated dependencies [34090f0]
- Updated dependencies [03b9392]
- Updated dependencies [15e923d]
- Updated dependencies [5962dc2]
- Updated dependencies [5dae54d]
- Updated dependencies [0208a3b]
- Updated dependencies [bb7bb11]
- Updated dependencies [ee1de44]
- Updated dependencies [5202a9f]
  - @weasel-js/registry@2.0.0

## 1.19.1

### Minor Changes

- a4ef496: `onLeave(fn)` runs a flush when the page goes away or turns hidden, the moment a record cache already flushes its writes.
  
  ```ts
  import { onLeave } from '@weasel-js/storage';
  
  const stop = onLeave(() => saveNow(), { capture: true });
  ```
  
  `capture` runs it ahead of other flushes on the same event. It may run twice for one leave, so `fn` writes only what is still pending.
  
  <!-- entry: api -->

### Patch Changes

- f265a52: An IndexedDB adapter warns when its upgrade waits on another tab. Its reads and writes stay pending until that tab closes the database.
  
  <!-- entry: fix -->
- Updated dependencies [8562ebe]
  - @weasel-js/registry@1.19.1

## 1.19.0

### Patch Changes

- 0f8e7cc: Deleting a record again while its first delete is still waiting to be written does nothing.
  
  <!-- entry: rank=-5 fix -->
- 1077865: `isPlainObject` and `isPlainPrototype` no longer take an object whose prototype is a bare `Object.create(null)` for another realm's plain object. `deepEqual` and everything else that asks follow, and `@weasel-js/storage`'s JSON adapters no longer warn about a foreign object carrying `Symbol.toStringTag`.
  
  <!-- entry: rank=-5 fix -->
- 851bf17: The JSON storage adapters write a `bigint` as its decimal digits, with a warning, rather than rejecting the write.
  
  That is `localStorageAdapter`, `sessionStorageAdapter` and `urlHashAdapter`.
  
  <!-- entry: fix -->
- 851bf17: The JSON storage adapters no longer warn about a plain object from another realm, such as an iframe's or one `structuredClone` built.
  
  `localStorageAdapter`, `sessionStorageAdapter` and `urlHashAdapter` now warn about an array whose hole sits beside an extra key, which JSON changes.
  
  <!-- entry: fix -->
- 623c0b8: A record cache rereads a record that another writer changed during the cache's own write, so cache and storage cannot disagree for good.
  
  Such a change still reaches `onOverruled` when heard; a different value read back reaches listeners as a remote change.
  
  <!-- entry: fix -->
- 2c6c317: `urlHashAdapter.delete` of a key the fragment does not hold leaves the fragment, such as a page anchor, alone.
  
  <!-- entry: rank=-5 fix -->
- 7ca4c3d: `encodeUrlHash` writes a lone surrogate as U+FFFD, with a warning, instead of throwing a `URIError`.
  
  <!-- entry: rank=-5 fix -->
- Updated dependencies [b1309b2]
- Updated dependencies [1077865]
- Updated dependencies [b1309b2]
- Updated dependencies [b1309b2]
- Updated dependencies [1077865]
- Updated dependencies [1077865]
- Updated dependencies [2bf3397]
- Updated dependencies [1077865]
- Updated dependencies [1077865]
- Updated dependencies [b1309b2]
  - @weasel-js/registry@1.19.0

## 1.18.2

### Patch Changes

- Updated dependencies [b188aea]
  - @weasel-js/registry@1.18.2

## 1.18.1

### Patch Changes

- 21957cc: Fixes from a bug audit of the storage, loupe, P-touch, hud and labkit packages.
  
  - `createIndexedDbAdapter` now creates its `store` in a database that already exists without it, by upgrading the database one version, so two adapters can keep separate stores in one database (the default `'weasel'` included). It also opens a database some other code has taken past version 1, which used to fail with a `VersionError` and leave every read and write rejected. The upgrade waits, as any IndexedDB upgrade does, until other connections to the database close; this adapter's own connections close for it.
  - A captured `CanvasSource` read after its canvas grew answers `null` for a point past the last captured frame, instead of the pixel the previous read left behind.
  - `writeLbx` and `sceneToLbx` place `lbxObjects` inside a rect clip whose width or height is negative, which they used to skip as cut by the clip.
  - A loupe aimed where nothing is drawn now reports no color: `color` becomes `null` and `onColorChange` is called with `null`, where it used to keep showing the last color it read. Its readout then matches what an eyedropper click there takes, which is nothing. Breaking for TypeScript callers: `onColorChange` is typed `(hex: string | null) => void` on `createLoupeModel`, hud's `createLoupe` and `LoupeEvents`, and labkit's loupe options, so a handler typed for `string` alone needs widening.
- @weasel-js/registry@1.18.1

## 1.18.0

### Patch Changes

- bf2e0c3: Fix teardown gaps in storage and audio.
  
  - `createMemoryAdapter` no longer reports a change to a subscriber that unsubscribed while the change was on its way.
  - A record cache no longer sends a write made while its `close()` was still flushing.
  - `engine.analyser()` throws once the audio engine is disposed, as `engine.graph()` does, instead of handing out a tap nothing tracks.
  - The audio engine stops listening for unlock gestures once its context closes, rather than calling `resume()` on a closed context at every press.
- Updated dependencies [b93c1dd]
  - @weasel-js/registry@1.18.0

## 1.17.3

### Patch Changes

- @weasel-js/registry@1.17.3

## 1.17.2

### Patch Changes

- 548a4a0: The IndexedDB adapter's `list` finds every key under its prefix. It used to miss a key whose text after the prefix began with `￿` and went on past it.
- 959ac9b: The localStorage, sessionStorage and URL-hash adapters warn about a value holding `-0` or an array with holes, which JSON reads back as `0` and `null`.
- 9298f90: `RecordCache.close()` resolves whether every queued write landed, as `flush()` does, since a write still queued once it closes is never sent. `PrefsStore.close()` and the lab store's `close()` pass that answer on. All three used to resolve `void`, so a failed final write went unreported. This breaks code that implements one of these interfaces with a `close` resolving `void`: it now has to resolve a boolean.
- ab39d07: Every adapter deletes a key set to `undefined`, as a record cache already did. localStorage and sessionStorage used to store the text `undefined` and read it back as that string, and the memory and IndexedDB adapters kept the key, listing it with no value.
- eb24621: `urlHashAdapter` warns once per key about a value JSON cannot keep exactly, as the localStorage and sessionStorage adapters do. A `Date`, `Set` or `Map` stored in the fragment used to change shape with no warning.
- @weasel-js/registry@1.17.2

## 1.17.1

### Patch Changes

- @weasel-js/registry@1.17.1

## 1.17.0

### Patch Changes

- @weasel-js/registry@1.17.0

## 1.16.2

### Patch Changes

- @weasel-js/registry@1.16.2

## 1.16.1

### Patch Changes

- Updated dependencies [25a1ff7]
  - @weasel-js/registry@1.16.1

## 1.16.0

### Patch Changes

- @weasel-js/registry@1.16.0

## 1.15.2

### Patch Changes

- Updated dependencies [f1906a8]
  - @weasel-js/registry@1.15.2

## 1.15.1

### Patch Changes

- @weasel-js/registry@1.15.1

## 1.15.0

### Patch Changes

- @weasel-js/registry@1.15.0

## 1.14.2

### Patch Changes

- Updated dependencies [4bba14d]
  - @weasel-js/registry@1.14.2

## 1.14.1

### Patch Changes

- @weasel-js/registry@1.14.1

## 1.14.0

### Patch Changes

- @weasel-js/registry@1.14.0

## 1.13.0

### Patch Changes

- @weasel-js/registry@1.13.0

## 1.13.0-rc.0

### Patch Changes

- @weasel-js/registry@1.13.0-rc.0

## 1.12.0

### Patch Changes

- 91a1d84: `useVisibleRaf`, `defaultStorage` and the deprecated `cornerPoint` now carry a description, which
  editors show on hover and the package pages show beside the name.
- @weasel-js/registry@1.12.0

## 1.11.1

### Patch Changes

- @weasel-js/registry@1.11.1

## 1.11.0

### Patch Changes

- Updated dependencies [304f53a]
- Updated dependencies [63b310c]
- Updated dependencies [1be2ea9]
  - @weasel-js/registry@1.11.0

## 1.10.1

### Patch Changes

- b8bfb2d: History and its journals, `createSelectionStore`, a record cache's `subscribe` and `onOverruled`, `createPaintedCursorState`, and `useFrameClock` notify through `createEmitter()` from `@weasel-js/registry`, as every other store in the kit does. Each of these packages now depends on `@weasel-js/registry`.
  
  What changes for a consumer: a listener that throws no longer throws into whatever caused the notify, such as `applyOps`, `setSelection`, `set`, or a frame of the clock. The error goes to `console.error`, and the listeners after it still run. A notify also walks the listeners held when it began, so one added during a pass waits for the next.
- Updated dependencies [886380f]
  - @weasel-js/registry@1.10.1

## 1.10.0

### Patch Changes

- 09755da: Adds API: the `CreateRecordCacheOptions` type, what `createRecordCache` takes: `RecordCacheOptions` plus `initial`, the records the cache opens holding, and `writable`, which opens it with writing off when false.

## 1.9.4

### Patch Changes

- e437227: `createIndexedDbAdapter` opens its database again after losing it. One failed or blocked open used to be kept for the life of the page, so every later read and write failed the same way and a record cache's retries could never land; the same held once the browser closed the connection. The adapter now opens a new connection on the next call. It also closes its connection when another tab asks to delete or upgrade the database, which used to stay blocked for as long as this tab was open.
- c19221d: `localStorageAdapter` reports another tab's `localStorage.clear()`. A clear arrives as one `storage` event naming no key, which the adapter ignored, so a record cache in this tab went on holding values storage no longer had. For a prefs store with migrations, the next single write then left storage with one record and no `$version`, and the following load ran every migration over a value already in the current shape. Subscribers now hear a delete for each record under their prefix that the clear removed, and the prefs version watch writes `$version` back.
- 2cc1b5a: Prefs migrate records that arrive after the open. When another writer leaves an older `$version`, as an older build open in a second tab does, the store runs its migrations from that version over the records other writers changed and persists the result; before, it ran on the older-shape records for the rest of the session. Records a failed first read delivers late are migrated the same way, and a value set before they arrived is left as it was set. `runPrefsMigrations` takes a third argument, the names to migrate, for that. Another writer deleting `$version` is read as a cleared store, and migrates nothing.
  
  Breaking for a caller of `watchPrefsVersion`: it takes the migrations, `watchPrefsVersion(cache, migrations)`, where it took their count.
  
  `OwnedRecordCache` gains `onOverruled(listener)`, which reports another writer's changes the cache did not take because its own write to the record was queued or on its way. The prefs version watch listens there too, so a newer build's `$version` still stops this build persisting when it lands during this build's own write of that record.
- 812118e: New `@weasel-js/storage` package: the storage adapters and `RecordCache` that lived in labkit, split into one module per adapter. localStorage, sessionStorage, memory, and the no-op adapter gain `listSync`, and `openRecordsSync` opens a record cache over them without awaiting. `fallbackStorage(preferred, fallback, label)` wraps an adapter with a fallback for when it is unavailable, and `createDefaultStorage(preferred, label)` builds a page-wide default from one: `preferred`, or localStorage where it will not open, chosen once. Storage's own `indexedDbAdapter` and `defaultStorage` use the IndexedDB database `'weasel'`. `RecordCache.flush()` now resolves `true` when every queued write landed and `false` otherwise; it used to resolve to nothing. labkit re-exports the adapters, and its `indexedDbAdapter` and default storage stay on the database `'labkit'`, where every existing lab's records are.
  
  New `@weasel-js/prefs` package: the preferences schema, moved out of core, and a store for it. `openPrefs` and `openPrefsSync` keep one record per leaf and repair values against the schema on read. `store.stored()` returns the raw stored records as a tree, orphans included, and `usePrefsValues` returns it as `stored`. Versioned migrations run on open: a malformed `$version` opens the store read-only, and a newer `$version` written by another writer stops this store from persisting. `Infinity` and `-Infinity` on number leaves are stored as the strings `'Infinity'` and `'-Infinity'`. `PrefsStore.flush()` resolves a boolean, with the same meaning as `RecordCache.flush()`. The `usePref` and `usePrefsValues` hooks, imported from `@weasel-js/prefs/react`, produce the values `PrefsForm` takes; the main entry loads no React.
  
  Breaking: the schema types are renamed from `ToolPref*` to `Pref*` (`ToolPref` itself is `BuiltinPref`, `TOOL_PREF_KINDS` is `PREF_KINDS`, `isBuiltinToolPref` is `isBuiltinPref`) and are imported from `@weasel-js/prefs`. Neither core, ui, nor `@weasel-js/labkit/weasel-ui` re-exports them, nor ui's `isPrefLeaf`, `prefValueAtPath`, `visiblePrefSubtree`, `filterPrefSubtree`, or `prefDisplayBounds`. labkit's cross-tab BroadcastChannel is renamed, so tabs on an older and a newer labkit stop hearing each other until both reload.
- d113843: A record cache sends one batch of writes at a time. Two flushes close together (the debounce and a `pagehide`, or an explicit `flush()`) used to send two overlapping batches, with two consequences. A write storage rejected was queued again even when a newer write to the same record had already landed, so the retry put the older value back in storage while memory kept the newer one. And `flush()` resolved true, and `close()` returned, while an earlier batch was still on its way and could yet fail. `flush()` now resolves once everything queued before it has landed or been refused.
- 9de4985: A record cache whose first read fails now recovers. This changes behavior: `openRecords` and `openRecordsSync` used to answer a failed read with a cache that stayed empty and read-only until the page reloaded. It now reads again on a backoff, starting at `retryMs` (default 1000 ms) and doubling to `retryMaxMs` (default 30000 ms), and `cache.read()` tries at once. When a read lands, the cache holds the records, reports them to listeners as one batch of `remote` changes, hears other writers, and turns `writable` on. Records set or deleted while it waited win over what was read and are then written, and a delete made while unread is now queued even though the cache holds no such record. `retryMs: false` keeps the old behavior, and a cache its opener stopped with `stopWriting()` stays read-only and stops retrying. `RecordCache` gains the `read()` method, which anything implementing the interface by hand must add.
  
  A prefs store opened while its storage was away therefore shows the stored values and starts persisting once the read lands. `PrefsStore` gains `read()` to try at once, `writable` turns true when it does, and a store with migrations now also stops persisting when the records that arrive late carry a version newer than the build knows. Migrations are not rerun over records that arrive late.
  
  labkit's lab store opens its records with `retryMs: false`, so a lab whose storage could not be read stays empty and unsaved for the session, as before. `<Persistence>` uses the default and recovers.
- b23225f: A record cache no longer loses a write its adapter rejects. The write stays queued and is sent again on a backoff (`retryMs`, doubling to `retryMaxMs`, the options a failed first read already used), unless a newer write to the same record has been queued since. `flush()` resolves false until it lands, where the flush after a rejected write used to resolve true with storage never having taken the value. With `retryMs: false` a rejected write waits for the next flush. The warning is logged once per outage, and now reads `could not write "<key>"; trying again`.
  
  A cache also keeps its own write over another writer's change that arrives while that write is on its way to storage. Before, only a write still waiting on the debounce was protected, so a tab could show the other writer's value while storage held its own.
- 72a40c5: Setting a record to `undefined` deletes it. `RecordCache.set(name, undefined)` used to hold the record as present while telling listeners it was deleted, and each adapter then did something different: localStorage stored the text `undefined`, which read back as a string, and IndexedDB stored a record other tabs heard as a delete. Through `PrefsStore.set`, clearing a clearable enum in a prefs form left the leaf counted as set, with that stray record behind it. It now unsets the leaf.
- a66fcf5: `RecordCache.whenRead()` and `PrefsStore.whenRead()` resolve once storage has been read: at once for one that opened with its records, and when a later read lands for one whose first read failed. Work an opener does once at open can rerun there.
  
  Prefs use it to record `$version` when a late first read finds nothing stored; before, values set while storage was away were persisted with no version, and the next open migrated them from 0. A `$version` another writer deletes, as clearing the store does, is written back for the same reason.
- b18c036: `urlHashAdapter` survives a fragment that is not its own. A fragment decoding to JSON other than an object of strings (`null`, a number, an array) made every `get`, `list`, and `set` reject and the `hashchange` handler throw; it now reads as holding no records. Writes also keep `history.state` instead of replacing it with `null`, so a router's state survives a save.

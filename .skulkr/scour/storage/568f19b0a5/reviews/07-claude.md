## pickFile reports a chosen file as a cancel when `change` arrives more than 500 ms after focus returns
- where: packages/storage/src/fileIO.ts:45 (pickFile, onFocus)
- scenario: the user picks a file the OS takes a while to hand over (a large file, one on a network or cloud-synced volume, Chrome on macOS/Windows resolving it), so the window's `focus` fires and `change` lands later than `PICK_SETTLE_MS` → the timer settles with `input.files?.[0] ?? null` = null, removes the input, and the later `change` is dropped by `done`; the caller sees a cancel for a real pick. The fallback is needed only where no `cancel` event fires, but it runs in every browser, including those that do fire `cancel` and so never need to guess.
- evidence: read
- severity: low
- fix: packages/storage/src/fileIO.ts
- size: function
- cause: focus fallback armed even where `cancel` is supported
- confidence: likely

## Contested-record reconcile compares with structured-clone equality on JSON substrates, so an equal read-back is taken as a remote change
- where: packages/storage/src/remote.ts:79 (reconcile)
- scenario: a cache over `localStorageAdapter` or `urlHashAdapter` holds `{ a: 1, b: undefined }` (or a `Date`, or a Blob on IndexedDB); another tab writes the record while our write is on its way; ours lands last, so storage holds our value as JSON (`{ a: 1 }`). `reconcile` reads it and `cloneEqual(held, read)` is false (key counts differ / Date vs string / Blob only equals itself) → `apply` replaces the in-memory value and emits a spurious `origin: 'remote'` change for a record nobody else won. The package already has `sameStored` for "alike as a JSON store holds them"; the equality used here does not depend on the substrate, so the same question is answered two ways.
- evidence: read
- severity: low
- fix: packages/storage/src/remote.ts, packages/storage/src/records.ts
- size: function
- cause: substrate-blind equality in reconcile
- confidence: likely

## A URL-hash cache drops every record when the fragment becomes an ordinary anchor
- where: packages/storage/src/urlHashAdapter.ts:66 (subscribe handler), packages/storage/src/urlHashAdapter.ts:9 (readHashMap)
- scenario: a page persisting through `urlHashAdapter` has an in-page link `<a href="#section">`; clicking it fires `hashchange`, `readHashMap` reads the non-record fragment as an empty map, and the handler reports every subscribed key as deleted → the record cache deletes all its records as remote changes, and the next `set` writes a fragment holding only that one record. `delete` already treats a foreign fragment ("an anchor say") as something to leave alone; the subscription instead reads it as "everything was deleted".
- evidence: read
- severity: low
- fix: packages/storage/src/urlHashAdapter.ts
- size: function
- cause: unparseable fragment read as empty record map
- confidence: sure

## `stopWriting` leaves the cache's page-leave listeners attached
- where: packages/storage/src/records.ts:236 (stopWriting)
- scenario: an opener marks a cache read-only with `stopWriting()` (writing off "for good") and drops it without `close()` → the `pagehide` / `visibilitychange` listeners from `onLeave` stay on `window`/`document` for the page's life, each firing a no-op flush, one pair per such cache. `stopWriting` already unsubscribes from storage and stops retries; only `stopFlushingOnLeave` is left out.
- evidence: read
- severity: low
- fix: packages/storage/src/records.ts
- size: line
- cause: teardown step missing from stopWriting
- confidence: sure

## Files read
packages/storage/src/adapterContract.ts
packages/storage/src/cloneEqual.ts
packages/storage/src/defaultStorage.ts
packages/storage/src/fileIO.ts
packages/storage/src/firstRead.ts
packages/storage/src/index.ts
packages/storage/src/indexedDb.ts
packages/storage/src/json.ts
packages/storage/src/memory.ts
packages/storage/src/onLeave.ts
packages/storage/src/pbt.fixture.ts
packages/storage/src/records.ts
packages/storage/src/remote.ts
packages/storage/src/types.ts
packages/storage/src/urlHash.ts
packages/storage/src/urlHashAdapter.ts
packages/storage/src/webStorage.ts
packages/storage/src/writeQueue.ts

<!-- done: 4 findings, files read: 18 -->

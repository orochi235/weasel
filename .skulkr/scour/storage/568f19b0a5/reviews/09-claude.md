# storage — blind review findings

## pickFile reports a cancel when the chosen file's `change` arrives more than 500 ms after the window regains focus
- where: packages/storage/src/fileIO.ts:46 (pickFile, onFocus)
- scenario: a user picks a file that takes the OS a while to hand over (an iCloud/Drive placeholder on macOS, a network share, a large file Chrome stats before firing `change`). Focus returns to the window first, the 500 ms timer fires with `input.files` still empty, and the promise resolves `null` and removes the input; the `change` that arrives a second later is ignored. The user chose a file and the app reads it as a cancel. The fallback runs even in browsers that fire `cancel` (Chrome 113+, Safari 16.4+, Firefox 91+), where it isn't needed, so a real pick can be lost in every current browser.
- evidence: read
- severity: medium
- size: function
- cause: focus-plus-timeout used as a cancel signal unconditionally
- confidence: likely

## fallbackStorage hangs forever when the IndexedDB open is blocked, so defaultStorage never resolves
- where: packages/storage/src/defaultStorage.ts:12 (fallbackStorage)
- fix: packages/storage/src/defaultStorage.ts, packages/storage/src/indexedDb.ts
- scenario: the 'weasel' database exists without the `records` store (an older build, or another app's store), and another tab holds a connection that does not close on `versionchange` (an older build of the page, or a tab the browser froze). `openWithStore` upgrades it, the open fires `onblocked` and stays pending, so `preferred.list(' ')` never settles. `fallbackStorage` neither returns the preferred adapter nor falls back, and every `defaultStorage()` caller (and every `openRecords` on it) waits forever, with only a console warning. The function's job is to fall back where IndexedDB "would not open"; a blocked open is one, but it is never treated as one.
- evidence: read
- severity: low
- size: function
- cause: probe has no timeout or blocked handling
- confidence: likely

## A remote change whose broadcast arrives after our own later write lands is taken, so the cache holds a value storage does not
- where: packages/storage/src/remote.ts:45 (createRemote, apply)
- scenario: tab B writes X=F to IndexedDB, and its transaction completes. Tab A's queued write X=A leaves right after and lands second, so storage holds A. B's broadcast of F reaches A only after A's write has settled. A no longer owns X, so `apply` takes F into `values`. B in turn hears A's broadcast and takes A. Result: A shows F, while storage and B hold A, until something else writes X. `contested` read-back only covers a change heard while our write is in flight, not one heard just after it lands, so an announcement that trails the write it reports is never checked.
- evidence: read
- severity: low
- size: design
- cause: no read-back for a change heard just after our write settled
- confidence: likely

## cloneEqual never finds a Blob or File equal to its clone, so reconcile re-emits an unchanged record as a remote change
- where: packages/storage/src/cloneEqual.ts:31 (cloneEqual)
- fix: packages/storage/src/cloneEqual.ts
- scenario: a record in IndexedDB holds a `Blob`, or an object with one inside, which the IndexedDB adapter documents as supported. Another writer's change to it is heard while our write is in flight, so after our write lands `reconcile` reads the record back. The read returns a new Blob, `cloneEqual(held, read)` falls through to "equals only itself" and returns false, and `apply` replaces the record and emits a `remote` change even though nothing differs. The same goes for boxed primitives and `Error`s, which structured clone also keeps. A Blob's bytes can't be compared synchronously, but size, type and (for File) name/lastModified could be.
- evidence: read
- severity: low
- size: function
- cause: structured-clone types missing from the equality table
- confidence: likely

## cloneEqual reads an array hole and `undefined` as equal, though structured clone keeps the difference
- where: packages/storage/src/cloneEqual.ts:36 (listEqual)
- scenario: `cloneEqual([, 1], [undefined, 1])` returns true. `Array.prototype.every` skips holes in `a`, so index 0 is never compared. IndexedDB keeps holes, so a remote value that differs only there counts as unchanged in `reconcile`, and the cache keeps the old shape.
- evidence: read
- severity: low
- size: line
- cause: `every` skips holes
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

<!-- done: 5 findings, files read: 18 -->

# storage — blind review findings

## A record read back after a contested write is compared by structured-clone equality even on JSON substrates, so it reports a remote change nobody made
- where: packages/storage/src/remote.ts:79 (reconcile)
- scenario: a cache over `localStorageAdapter` (or `urlHashAdapter`) holds `{ a: 1, b: undefined }`, or a value with a `Date`, or `-0`. Another tab writes the record while our write is on its way, so the name is contested; once ours lands, `reconcile` reads storage back, gets the JSON form (`{ a: 1 }`, an ISO string, `0`), and `cloneEqual` calls it different. The cache replaces its value with the lossy read and emits a `remote` change, though storage holds exactly what this cache wrote. The package already answers "is this what a JSON store keeps" with `sameStored` (json.ts); remote answers it a second way with `cloneEqual` whatever the substrate.
- evidence: read
- severity: low
- fix: packages/storage/src/remote.ts, packages/storage/src/records.ts, packages/storage/src/types.ts
- size: function
- cause: one equality for every substrate
- confidence: likely

## `cloneEqual` calls every Blob, File, boxed primitive or Error unequal to its own clone
- where: packages/storage/src/cloneEqual.ts:31 (cloneEqual)
- scenario: the IndexedDB adapter advertises storing `Blob`s. A record holding a `Blob` (or `{ file: File }`) that becomes contested is read back after our write lands; the tag matches but `isPlainObject` fails, so `cloneEqual` returns false, and `reconcile` emits a spurious `remote` change and swaps the value for a new object with the same bytes. Should either compare these types or treat an unknown type as "cannot tell" rather than "different".
- evidence: read
- severity: low
- fix: packages/storage/src/cloneEqual.ts
- size: function
- cause: unhandled clonable types fall to identity
- confidence: likely

## `cloneEqual` skips holes in the first array, so a sparse held array equals a filled read
- where: packages/storage/src/cloneEqual.ts:36 (listEqual)
- scenario: `cloneEqual([, 1], [2, 1])` — `Array.prototype.every` never visits the hole at index 0, so it returns true. structuredClone keeps holes, so a held sparse array read back after another writer filled the slot is judged equal and `reconcile` drops the other writer's value. Should compare by index (`for` loop) so a hole reads as `undefined` versus `2`, and a hole versus `undefined` by `in`.
- evidence: read
- severity: low
- size: line
- cause: `every` skips holes
- confidence: sure

## `pickFile` never settles, and leaves its input in the page, when the dialog does not open
- where: packages/storage/src/fileIO.ts:52 (pickFile)
- scenario: a caller awaits something (a confirm dialog, a fetch) and then calls `pickFile`, so `input.click()` runs without transient user activation. The browser opens no picker, fires no `change` or `cancel`, and the window never loses or regains focus, so the promise hangs forever, the hidden `<input>` stays in `document.body`, and the `focus` listener stays on `window` until the user next refocuses it (when it then resolves null long after). Should detect the no-open case (e.g. `navigator.userActivation?.isActive === false`, or `showPicker()` throwing `NotAllowedError`) and settle null.
- evidence: read
- severity: low
- size: function
- cause: no settle path when the picker never opens
- confidence: likely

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

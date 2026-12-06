## Integer keys ignore a stored group order
- where: packages/prefs/src/order.ts:48 (orderPrefGroup)
- scenario: A group with children keyed `1` and `2` receives root order `['2', '1']`. The function inserts them in that order, but consumers enumerating the returned children still see `1` first because JavaScript enumerates integer index properties in numeric order. The requested order should put `2` first.
- evidence: read
- severity: low
- fix: apps/draw/src/surfaces/SchemaSurfaces.tsx, packages/ui/src/components/PrefsBar/PrefsBar.tsx
- size: design
- cause: insertion order cannot order integer index properties
- confidence: sure

## A unit offset canceled by its scope survives conversion
- where: packages/prefs/src/scopedUnit.ts:25 (unitScopedPrefUnit)
- scenario: A display unit with factor 1 and offset 10 is used under a scope with factor 1 and offset −10. Its composed conversion should map displayed zero to world zero. The computed offset is zero, so the conditional spread omits it and the preceding spread retains the original offset of 10.
- evidence: read
- severity: low
- fix:
- size: line
- cause: zero offset fails to override the original offset
- confidence: sure

## A selector that used to be scoped stops selecting its displayed option
- where: packages/prefs/src/snapshot.ts:132 (createSnapshots)
- scenario: A saved enum `style` is scoped by `mode`. A schema update removes that declaration, keeps `mode` in use as a selector elsewhere, and adds a pref scoped by `style`. The old `style` scope still reads as a valid enum option in `get('style')`, but the snapshot uses the scope object itself as the selected option. The dependent pref reads its fallback and ordinary writes can target an invalid `[object Object]` option. It should follow the option that `style` displays.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: selection is built from held values before resolving legacy scopes
- confidence: sure

## Direct AUTO writes bypass the values source's eligibility check
- where: packages/prefs/src/sources/valuesSource.ts:49 (createValuesSource)
- scenario: A host supplies `onAutoChange` and excludes a leaf with `canAuto: () => false`. Calling `source.setAuto(path, true)` leaves it pinned, but `source.write(path, AUTO)` invokes the host's unpin callback for the same leaf, even though `autoAt(path)` cannot report it as auto. Both entry points should respect eligibility.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: AUTO sentinel dispatch skips autoAt's eligibility guard
- confidence: sure

## Selection updates omit the target's sibling fields
- where: packages/prefs/src/sources/selectionSource.ts:45 (createSelectionSource)
- scenario: A panel edits the dash preset on two strokes of different widths. A source update that derives the stored dash from each target's width receives undefined for siblings on both targets. The selection adapter should supply each target's own siblings so the preset scales to its width.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/panelSource.ts
- size: design
- cause: selection write callback forwards only the prior value
- confidence: likely

## Overlapping reset paths repeat writes to the same leaf
- where: packages/prefs/src/sources/policy.ts:17 (sourceResetPlan)
- scenario: A form with modified `view.grid` calls `reset(['view', 'view.grid'])`. Both plans read the pre-reset value and emit the same reset, so the values source invokes its setter or onReset twice. The union of requested targets should reset that leaf once.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reset plans are concatenated without deduplicating leaf paths
- confidence: sure

## A failed store open leaves the cache subscribed
- where: packages/prefs/src/open.ts:38 (openPrefs)
- scenario: Opening with a schema from an editor that contains a dotted group key throws during leaf enumeration. The cache has already subscribed to the adapter, the version watch is active, and migrations may already have persisted. The caller never gets a store to close. The synchronous opener has the same ordering.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resource acquisition has no cleanup on store construction failure
- confidence: sure

## Toggle and choice bindings bypass the leaf's stored-value encoding
- where: packages/prefs/src/prefBindings.ts:33 (usePrefToggle), packages/prefs/src/prefBindings.ts:46 (usePrefChoice)
- scenario: A boolean pref encodes Italic as the stored string `'italic'` and Off as absence. The binding exposes the raw string as `isSelected` and stores a literal boolean on change. The same mismatch affects an encoded enum such as a dash preset backed by an array. The controls should receive the decoded selection and persist the encoding's output.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: store values are cast to control types without applying read/write encoding
- confidence: sure

## An auto pref without an auto value makes a binding uncontrolled
- where: packages/prefs/src/prefBindings.ts:33 (usePrefToggle), packages/prefs/src/prefBindings.ts:45 (usePrefChoice)
- scenario: A boolean pref declares default true and starts auto with no auto value. The hook supplies undefined to a Checkbox's `isSelected` despite promising a boolean. The control starts uncontrolled and sees a defined selection only after the first write pins it. The binding needs a defined control value for the unset auto state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: auto state can return undefined despite the leaf's static value type
- confidence: sure

## Pinning an auto paint replaces its no-paint value with the default
- where: packages/prefs/src/store.ts:184 (createPrefsStore.setAuto)
- scenario: A paint pref has a colored default and an auto value of null, the valid no-paint value. Calling `setAuto(path, false)` makes the paint colored because the nullish fallback substitutes the default. Pinning should preserve the painted field's current no-paint state.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: nullish fallback treats null paint as absent
- confidence: sure

## A closed store can persist a later write through flush
- where: packages/prefs/src/store.ts:221 (createPrefsStore.flush)
- scenario: Open directly with `openPrefsSync`, await `close()`, write a different value, and then call `flush()`. The write enters the owned cache's queue and the explicit flush can send it because the cache's send check ignores closed state. The post-close value should affect this store's reads only.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts
- size: function
- cause: the closed cache still queues writes and allows explicit sends
- confidence: sure

## Whole-scope writes retain undefined members that JSON storage drops
- where: packages/prefs/src/storeWrites.ts:91 (prefWrites.set)
- scenario: A clearable scoped enum receives a whole scope with shared value `'sub'` and own option `dark: undefined`. It reads cleared under dark in memory, but a JSON-backed adapter omits that member and the reopened store reads `'sub'`. Whole-scope writes should normalize cleared members consistently with single-member writes so the value is stable across a reopen.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: whole-scope replacement bypasses cleared-member normalization
- confidence: sure

## Reopening a shared prefix can miss writes queued behind a flush
- where: packages/prefs/src/usePrefsStore.ts:69 (closeUnheldSoon)
- scenario: A store begins a flush, queues a second write, and unmounts. Its cleanup removes the shared entry immediately, but close's flush waits for the already-sending batch before capturing the second write. A mount in the next microtask can open a new cache while that write is still queued, so its first render shows stale values even with synchronous storage.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: shared cache ownership ends before the close flush has sent all queued writes
- confidence: sure

## Failed schema builds leave dependencies unwatched
- where: packages/prefs/src/vite.ts:72 (weaselPrefsCss.load)
- scenario: The virtual CSS is first requested while a schema's imported module has a typo that throws at evaluation. The failed build never registers its schema or dependencies as watch files. Fixing the imported module cannot trigger this virtual module's ordinary watch-based update. The dev server should track the inputs of a failed build so correcting one can refresh the stylesheet.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: watch registration happens only after successful schema evaluation
- confidence: likely

## Dots in option names create ambiguous animator axes
- where: packages/prefs/src/weightAxes.ts:22 (createWeightAxes)
- scenario: An external selector `style` has two options named `draft` and `draft.v2`. The generated axes let an animation named `style.draft` match one exact axis and the prefix of another, so the animator throws. The option name should identify one axis even when it contains a dot.
- evidence: read
- severity: low
- fix:
- size: function
- cause: axis names flatten options into path segments without explicit path boundaries
- confidence: sure

## A retained enum stops interpreting old scope records when its last declaration goes away
- where: packages/prefs/src/splitCheck.ts:34 (prefSelectors), packages/prefs/src/snapshot.ts:55 (readStored)
- scenario: `mode` is an eligible dark/light enum and `gap` is the only pref scoped by it. A user has stored both gap values. The app removes gap's scopes but retains mode. After reopening, gap reads its default in both modes because the selector table omits mode entirely. The documented legacy-scope read should preserve the old values until gap is written.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: legacy read eligibility depends on current references to the selector
- confidence: sure

## Integer option names change the order of equally weighted alternatives
- where: packages/prefs/src/snapshot.ts:173 (weightsUnder)
- scenario: An enum declares options `'2'` then `'1'`. Both options receive weight 1 for a scoped string pref. The string blend chooses the first heaviest member, but the object built by weightsUnder enumerates `'1'` first. It should pass the members in the enum's declared order and choose the value for `'2'`.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/scope.ts
- size: design
- cause: object enumeration reorders integer index keys
- confidence: sure

## Record markers collide with unstamped application objects
- where: packages/prefs/src/stamp.ts:20 (isStampedRecord), packages/prefs/src/stamp.ts:39 (isAutoRecord)
- scenario: A pref from an older build has an ordinary unstamped object `{ $at: 2026, value: 'draft' }`. Opening it interprets 2026 as the schema version and can leave the entire store read-only. An unstamped `{ $at: 0, $auto: true }` likewise disappears or reads as auto. Legacy application objects should retain their values.
- evidence: read
- severity: low
- fix: packages/prefs/src/migrate.ts, packages/prefs/src/snapshot.ts, packages/prefs/src/storeWrites.ts
- size: design
- cause: marker detection has no format discriminator beyond the application object's own keys
- confidence: sure

## Files read

packages/prefs/src/open.ts
packages/prefs/src/order.ts
packages/prefs/src/pair.ts
packages/prefs/src/prefBindings.ts
packages/prefs/src/react.ts
packages/prefs/src/scopedUnit.ts
packages/prefs/src/snapshot.ts
packages/prefs/src/sources/policy.ts
packages/prefs/src/sources/prefsSource.ts
packages/prefs/src/sources/selectionSource.ts
packages/prefs/src/sources/valuesSource.ts
packages/prefs/src/splitCheck.ts
packages/prefs/src/stamp.ts
packages/prefs/src/store.ts
packages/prefs/src/storeWrites.ts
packages/prefs/src/tabRuns.ts
packages/prefs/src/tags.ts
packages/prefs/src/testing/editAssetSet.ts
packages/prefs/src/type.ts
packages/prefs/src/usePrefsStore.ts
packages/prefs/src/vite.ts
packages/prefs/src/weightAxes.ts

<!-- done: 18 findings, files read: 22 -->

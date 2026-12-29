## A retained useArgs callback can lose a frame-local write after a panel edit
- where: packages/forge/src/csf/shims/preview-api.ts:26 (useArgs)
- scenario: A story subscribes once to an event source with a handler that calls updateArgs({ onAction: callback }) over a controlled onAction arg. The panel picks a different onAction option and React commits it. When the original handler fires, cover records the old config and no writes are pending. appliedLocal rejects the overlay against the current config, so even though the update ran, the story keeps the panel's option.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: overlay covers read a captured config snapshot
- confidence: sure

## Escaping a reserved key breaks aliases to safe objects shared across projection branches
- where: packages/forge/src/csf/unsentMark.ts:34 (escaped)
- scenario: A story arg contains { a: shared, b: { shared, $unsent: 'text' }, onClick } where shared is a plain data object and onClick is a function. project splits the outer object, sends a as shared and copies b and its descendants to escape the key. The MessagePort receives distinct objects for a and b.shared, and restoration leaves them distinct. A story depending on reference equality sees different data after the config round trip.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/portSafe.ts
- size: function
- cause: selective escaping bypasses the shared copy map
- confidence: sure

## Reset-all from a retained useArgs callback leaves newer args in config
- where: packages/forge/src/csf/shims/preview-api.ts:49 (useArgs)
- scenario: A story registers a reset-all keyboard handler on mount, then adds an undeclared data arg with updateArgs({ extra: 'value' }). Once the config echo settles, the original handler cannot enumerate extra in its captured args or config, and pending no longer contains it. Reset clears local state but leaves extra in config, so the story still renders it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reset enumerates captured state
- confidence: sure

## A useArgs update in an effect can keep the story rendering indefinitely
- where: packages/forge/src/csf/shims/preview-api.ts:37 (useArgs)
- scenario: A story synchronizes a derived label with useEffect(() => updateArgs({ label: derived }), [derived, updateArgs]). Even after config holds derived, each effect writes a fresh local state object, causing another render and a new updateArgs identity. The effect runs again on every commit instead of settling after the update.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unstable updater identity and unconditional local writes
- confidence: sure

## Moving a cyclic row before its referent reconnects it to stale original data
- where: packages/forge/src/csf/portSafe.ts:170 (restoring)
- scenario: Two callback-bearing list rows A and B link to each other through peer. Project [A, B], then move B first and edit A's label while keeping the projected references and marks. B's omitted peer is restored before A is rebuilt, so it falls back to original A. When A is later rebuilt, B is reused from the memo and its peer still points to original A with the old label.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: omitted links resolve before target allocation
- confidence: sure

## Restoring a marked row breaks object identity between records and Maps
- where: packages/forge/src/csf/portSafe.ts:172 (restoring)
- scenario: An arg contains { row, byId: new Map([['a', row]]), actions: [{ onClick }] } with row a plain data object and onClick a function. Projection preserves the alias between row and the Map entry. The action's mark makes reserved true for the entire restore, so restore copies row while keeping byId untouched. The story sees byId.get('a') !== row after the port round trip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: restoration copies across only some container types
- confidence: sure

## A live comparison can accumulate pending writes that its config writer drops
- where: packages/forge/src/csf/shims/preview-api.ts:33 (useArgs)
- scenario: A Live lens pins a counter arg while a CSF story's timer continues to update that arg in the copy. LiveCopies.useCopyConfig drops writes to comparison-owned keys. Each distinct value is still appended to pending, and Scoped never receives an echo or a changed config value for that key. The copy retains every attempted value until it unmounts.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/LiveCopies.tsx, packages/forge/src/csf/loadCsfModule.tsx
- size: design
- cause: pending writes assume acceptance by a void writer
- confidence: sure

## Files read

packages/forge/src/csf/loadCsfModule.tsx
packages/forge/src/csf/playSteps.ts
packages/forge/src/csf/portSafe.ts
packages/forge/src/csf/propArgTypes.ts
packages/forge/src/csf/reservedExports.ts
packages/forge/src/csf/shims/preview-api.ts
packages/forge/src/csf/types.ts
packages/forge/src/csf/unsentMark.ts

<!-- done: 7 findings, files read: 8 -->

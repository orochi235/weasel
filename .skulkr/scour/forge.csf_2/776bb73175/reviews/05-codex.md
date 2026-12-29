## A no-op write from a retained useArgs callback leaves a pending echo
- where: packages/forge/src/csf/shims/preview-api.ts:33 (useArgs/send)
- scenario: Retain an updateArgs callback when a control holds A, move the control to B, then call the retained callback with B. The trial ignores the same-value write, but send queues B because the stale snapshot still holds A. The key is now tracked as awaiting acknowledgment for as long as the config stays at B, including in resetArgs, which treats it as an in-flight write.
- evidence: read
- severity: low
- fix: packages/forge/src/csf/loadCsfModule.tsx
- size: function
- cause: either config snapshot can trigger a pending write
- confidence: sure

## Escaping a reserved key can break shared object identity
- where: packages/forge/src/csf/unsentMark.ts:37 (escaped)
- scenario: Give a story an object arg containing an onClick callback, a field `a: { $unsent: 'data', shared }`, and a field `b: shared`, where shared is a plain record. The callback makes the outer arg split. Escaping a copies shared, but escaping b returns the original shared record. The panel round trip leaves `arg.a.shared !== arg.b` even without a separating edit.
- evidence: read
- severity: low
- fix: packages/forge/src/csf/portSafe.ts
- size: function
- cause: per-branch escape fast path bypasses the shared copy map
- confidence: sure

## A retained updateArgs callback silently loses frame-local writes after a panel edit
- where: packages/forge/src/csf/shims/preview-api.ts:26 (useArgs/cover)
- scenario: A story retains updateArgs in a timer or event subscription when its label is "A". After the panel changes the label to "B" and that config commits, the callback calls `updateArgs({ label: undefined })` to clear the label. The overlay only covers "A", so the render keeps "B". The clear should apply to the currently committed value.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/loadCsfModule.tsx
- size: function
- cause: overlay snapshots use the callback's captured config
- confidence: sure

## Batched writes back to the current value accumulate pending echoes
- where: packages/forge/src/csf/loadCsfModule.tsx:172 (Scoped)
- scenario: In the in-document workshop, a story with a numeric arg set to 1 synchronously calls updateArgs with 2 and then 1 in one event handler. The trial can commit only the final value and StoryTrial reuses its previous story config object. Scoped's reconciliation effect does not run when its local state alone changes, leaving both writes queued. Repeating the event appends two more entries each time until a config change triggers reconciliation.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/shims/preview-api.ts
- size: function
- cause: echo reconciliation depends on a changed config object
- confidence: likely

## A project-wide CSF isolate reason is ignored by the workshop's embedding decision
- where: packages/forge/src/csf/loadCsfModule.tsx:315 (loadCsfModule)
- scenario: Set `parameters.forge.isolate` in the documented project frameConfig for stories that need their own document. The loader merges it in and runStory refuses to run the resulting isolated story. indexProgram only reads meta and story isolation, and the in-document workshop's rendersInDocument uses that index entry, so the same story opens in the shared workshop document.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/indexFile.ts, packages/forge/src/shell/instrumentCache.ts
- size: design
- cause: runtime and index resolve isolation from different parameter sources
- confidence: sure

## Reordering cyclic rows can leave a link pointing into the pre-edit arg
- where: packages/forge/src/csf/portSafe.ts:170 (restoring)
- scenario: An array has two records A and B with callbacks and reciprocal peer references. Projection reaches B through A first, omitting B.peer as a back edge. Move B to the first row and edit A's label. B is restored first, so its omitted peer falls back to the original A before the edited A is rebuilt. B.peer still exposes A's old label and is a different object from the restored A row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: omitted links are resolved before all restored objects are registered
- confidence: sure

## A typed CSF render can receive none of its required args
- where: packages/forge/src/csf/types.ts:51 (CsfShared)
- scenario: Declare a story with `satisfies StoryObj<{ label: string }>` and `render: ({ label }) => label.toUpperCase()`, leaving args unset in both the story and its meta. The declaration typechecks because args is optional and partial, while render receives a statically required label. The loader calls render with no label and it throws. Required args may come from meta or story, so the type needs to account for both or expose possibly missing args.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/loadCsfModule.tsx
- size: design
- cause: render's required keys are independent of supplied args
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

## A callback kept across renders can silently lose a local arg update
- where: packages/forge/src/csf/shims/preview-api.ts:26 (useArgs)
- scenario: A component registers a mount-time event handler that calls updateArgs with a callback or React element for a controlled arg. After the panel changes its config value from A to B, the retained handler still records A as the overlay's cover. The next render and prune compare against B, so the requested local value never takes effect. The overlay should cover the current committed config.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/shims/preview-api.ts
- size: line
- cause: stale config captured by the overlay writer
- confidence: sure

## A retained reset handler can leave an arg introduced after mount in config
- where: packages/forge/src/csf/shims/preview-api.ts:49 (useArgs)
- scenario: A component saves resetArgs on mount for a Reset button. Later updateArgs sends a serializable arg with no initial value or schema leaf and the trial echoes it. Calling the saved resetArgs() misses the new key because its captured args and config predate the write and pending no longer contains it. Even resetArgs(['key']) skips sending the deletion because its captured config has no value for that key.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/shims/preview-api.ts
- size: function
- cause: reset enumeration and presence check use stale render snapshots
- confidence: sure

## A row containing only a callback becomes null in the panel's data projection
- where: packages/forge/src/csf/portSafe.ts:175 (restoring)
- scenario: Project [{ onClick: handler }] with sentPart. The row is split and its cloneable fields form an empty object, so its wire representation is just the omission marker. unmarked cannot distinguish it from a wholly omitted function row and reports null. portSafePart of the same input reports [{}]. Removing markers should preserve the empty record and use null only for a wholly omitted row.
- evidence: read
- severity: low
- fix: packages/forge/src/csf/portSafe.ts, packages/forge/src/csf/unsentMark.ts
- size: design
- cause: split empty record and omitted row share a wire representation
- confidence: sure

## Escaping a reserved key can sever a shared reference
- where: packages/forge/src/csf/unsentMark.ts:37 (escaped)
- scenario: A mixed arg contains a top-level function, { flagged: { $unsent: 'data', shared }, direct: shared }, and shared is an ordinary record. In the split projection flagged is copied recursively, but direct takes the early return because shared contains no reserved key. After sentPart and withUnsent, flagged.shared and direct are distinct records even though they were the same object in the input.
- evidence: read
- severity: low
- fix: packages/forge/src/csf/portSafe.ts, packages/forge/src/csf/unsentMark.ts
- size: design
- cause: reserved-key copying is decided independently for each whole subtree
- confidence: sure

## Batching writes that return to the original value leaves every write pending
- where: packages/forge/src/csf/loadCsfModule.tsx:172 (Scoped)
- scenario: A document story with count initially 0 calls updateArgs({ count: 1 }) and updateArgs({ count: 0 }) in one event. StoryTrial's storyConfig reuses the previous config object when the batched result has the same entries. Scoped rerenders for the local update, but the reconciliation effect's dependencies have not changed. Both writes stay pending through every repetition of the event and the queue grows while the story is mounted.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/loadCsfModule.tsx, packages/forge/src/csf/shims/preview-api.ts
- size: design
- cause: pending writes are reconciled only when the config object's identity changes
- confidence: sure

## Project-wide CSF isolation disagrees with the workshop's routing
- where: packages/forge/src/csf/loadCsfModule.tsx:314 (loadCsfModule)
- scenario: Set parameters.forge.isolate to a reason in defineFrameConfig and leave the story and meta without an isolation declaration. The loader marks the story isolated, so runStory rejects it and component index cells can show an isolation reason. The static index has no isolation reason for that story, so the workshop routes it into its own document. All paths should use the same isolation decision.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/loadCsfModule.tsx, packages/forge/src/shell/instrumentCache.ts, packages/forge/src/vite/indexFile.ts
- size: design
- cause: isolation uses merged runtime parameters on one path and source annotations on another
- confidence: sure

## A typed render can receive missing props declared required
- where: packages/forge/src/csf/types.ts:57 (CsfShared)
- scenario: A story annotated StoryObj<{ label: string }> defines render: ({ label }) => label.toUpperCase() and supplies no args. This typechecks because args is optional and partial, while render receives a full props type. With no meta default, the loader passes an empty object and the story throws on its initial render.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/types.ts
- size: design
- cause: render argument type promises required values that the declarations need never supply
- confidence: sure

## The public decorator type rejects direct Story calls supported by the loader
- where: packages/forge/src/csf/types.ts:47 (CsfDecorator)
- scenario: In a typed CSF meta, write decorators: [(Story) => <section>{Story()}</section>]. The loader's direct-call test uses this pattern successfully, but the public decorator type rejects it because ComponentType includes class components that have no call signature.
- evidence: read
- severity: low
- fix: packages/forge/src/csf/types.ts
- size: line
- cause: wrapper argument is typed as a component union although the runtime always supplies a callable function
- confidence: sure

## A link to edited nested array rows loses the callbacks on reload
- where: packages/forge/src/csf/portSafe.ts:113 (project)
- scenario: A JSON arg contains tuple rows [['Open', onOpen], ['Close', onClose]]. Move or edit a row and copy the resulting route. Each tuple's origin is stored as a named property on the array, which the knob JSON codec drops when it writes array elements. Reloading the link keeps the edited strings and replaces the callbacks with null because the restored tuples carry no origin.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/portSafe.ts, packages/forge/src/csf/unsentMark.ts, packages/forge/src/route/knobJson.ts
- size: design
- cause: origin metadata uses an array expando the route wire format cannot carry
- confidence: sure

## A restored Map can point back to the pre-edit argument
- where: packages/forge/src/csf/portSafe.ts:170 (restoring)
- scenario: A settings arg has a label, a callback and a Map whose 'owner' entry points back to the settings record. The Map stays in the frame because it reaches the callback. After the panel edits the label, restoration puts the original Map directly into the rebuilt settings. Reading settings.map.get('owner') returns the old settings and old label, while a direct cycle through a plain record would point to the rebuilt settings.
- evidence: read
- severity: low
- fix: packages/forge/src/csf/portSafe.ts
- size: design
- cause: restoration only redirects omitted references when the omitted value itself is a rebuilt node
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

<!-- done: 10 findings, files read: 8 -->

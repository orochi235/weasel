## A retained updateArgs callback drops frame-local writes after a panel edit
- where: packages/forge/src/csf/shims/preview-api.ts:26 (useArgs)
- scenario: A story registers its updateArgs callback on mount. After the panel edits an arg, the callback clears that arg with undefined or replaces it with a React element. The overlay covers the mount-time config, so the current render ignores the write and the scope prunes it. The write should apply over the config current when the callback runs.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/argsContext.ts, packages/forge/src/csf/loadCsfModule.tsx
- size: function
- cause: overlay coverage is derived from a render-time snapshot
- confidence: sure

## A retained resetArgs callback can skip an arg written after mount
- where: packages/forge/src/csf/shims/preview-api.ts:49 (useArgs)
- scenario: A story with an original onClick function retains resetArgs on mount, then writes a serializable substitute for onClick. After the config echo settles, calling the old resetArgs(['onClick']) clears the local entry but skips the config write because the initial config lacked the key and there is no pending write. The substitute stays active instead of resetting to the original function.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/argsContext.ts
- size: function
- cause: reset checks whether a key is set against stale config
- confidence: sure

## Escaping a reserved key can break sharing between projected branches
- where: packages/forge/src/csf/unsentMark.ts:37 (escaped)
- scenario: A story supplies a shared record as arg.selected and arg.group.selected, where arg.group also has a literal $unsent field and arg has a callback. Projection splits arg. It sends selected directly, but copies group and the same selected record when escaping the key. After the port clone and restoration, arg.selected and arg.group.selected are different objects. A render checking which item is selected by identity gets the wrong answer.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/portSafe.ts
- size: design
- cause: independently escaped subgraphs mix original objects with copies
- confidence: sure

## A repeated intermediate config value can retire writes that have not arrived
- where: packages/forge/src/csf/loadCsfModule.tsx:177 (Scoped)
- scenario: On the async host, a story writes 2, 1, and 2 to the same arg, then replaces it with a frame-local function before the echoes land. The first echo of 2 matches the last queued 2 and retires the queue. The middle echo of 1 then prunes the overlay. When the final 2 lands, the story shows 2 and loses the newer function.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/shims/preview-api.ts, packages/forge/src/story/types.ts, packages/forge/src/shell/StoryTrial.tsx, packages/forge/src/frame/storySession.tsx
- size: design
- cause: an echo's value cannot identify which write it answers
- confidence: sure

## A batch that returns config to its starting value can mask a later panel edit
- where: packages/forge/src/csf/loadCsfModule.tsx:200 (Scoped)
- scenario: With config at 1, a story writes 2, then 1, then a frame-local function in one batched update. A host that coalesces the writes into its unchanged value leaves 2 in the overlay's covers. On a later panel edit to 2, the overlay still displays the function instead of yielding to the panel's value.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/shims/preview-api.ts, packages/forge/src/story/types.ts, packages/forge/src/shell/StoryTrial.tsx, packages/forge/src/frame/storySession.tsx
- size: design
- cause: an unchanged config cannot acknowledge a completed batch
- confidence: sure

## A null replacement for an opaque arg reverts on remount
- where: packages/forge/src/csf/portSafe.ts:157 (withUnsent)
- scenario: A CSF story defaults icon to a React element, then clears it with updateArgs({ icon: null }) without a choice control. The shim sends null and its local base makes the live render show null. Remount the story with that config and the local base is gone. Restoration interprets the stored null as an omission and renders the original icon again.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/shims/preview-api.ts, packages/forge/src/csf/choiceArgs.ts
- size: function
- cause: explicit null and the whole-value omission sentinel are indistinguishable
- confidence: sure

## Prop controls disappear when a parameterless render reads args through useArgs
- where: packages/forge/src/csf/loadCsfModule.tsx:249 (loadCsfModule)
- scenario: A CSF file declares a meta component with inferred prop controls and a zero-parameter render that calls useArgs and passes the returned args to that component. Props absent from explicit args and argTypes lose their inferred controls, even though the render uses their values. Declaring an unused render parameter makes the controls appear.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: render parameter count is used to decide whether the render consumes args
- confidence: sure

## Typed CSF renders can receive missing required args
- where: packages/forge/src/csf/types.ts:57 (CsfShared)
- scenario: A StoryObj<{ label: string }> declares render: ({ label }) => label.toUpperCase() and supplies no label in the story or meta. The object typechecks with optional args, but the loader passes a record without label and render throws. The contract needs to account for missing args or require a source for every required arg.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/loadCsfModule.tsx
- size: design
- cause: the render signature promises complete props while annotations allow them to be absent
- confidence: sure

## Restoring an opaque lookup can leave it pointing at the pre-edit row
- where: packages/forge/src/csf/portSafe.ts:170 (restoring)
- scenario: An object arg contains rows with labels and callbacks, plus a Map that indexes the same row objects by id. Editing a row label produces an edited row with its callback restored, but the map is returned whole from the original. The story can read two different labels for the same row depending on whether it iterates the list or looks up the id.
- evidence: read
- severity: low
- fix:
- size: design
- cause: omitted containers are reused without reconnecting their references to rebuilt objects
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

<!-- done: 9 findings, files read: 8 -->

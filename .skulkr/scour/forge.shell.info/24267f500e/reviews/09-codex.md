## Get Info shows the default for an auto arg the story receives as undefined
- where: packages/forge/src/shell/info/dossier.ts:103 (storyDossier)
- scenario: Declare a number arg with a default of 1 and `.auto()` without a resolver or auto value, as in Forge's schema tests, and unpin it. Labkit removes that path so the story can compute its own value from undefined. Get Info sees the missing path and prints 1 in the Value column.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/info/dossier.ts
- size: function
- cause: an intentionally absent auto value is treated as a missing stored value
- confidence: sure

## Get Info uses pinned values to decide which auto-dependent rows appear
- where: packages/forge/src/shell/info/dossier.ts:97 (storyDossier)
- scenario: Declare Width, Columns with an auto resolver that derives its value from Width, and Gap with a showIf that requires at least two Columns. Leave Columns unpinned with a stored value of one, then widen the trial until the resolver returns two. The control panel shows Gap using the resolved config. Get Info still hides it using the stored config.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/info/dossier.ts
- size: line
- cause: visibility is evaluated against the raw config after the effective config has been computed
- confidence: sure

## Get Info leaves the Kind column blank for inferred fields
- where: packages/forge/src/shell/info/dossier.ts:101 (storyDossier)
- scenario: Declare a native story arg with `f.value(1)`. Labkit resolves it to a number control and the story is ready, but Get Info prints a dash in Kind because the original node's kind is null.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/info/dossier.ts
- size: function
- cause: reads the unresolved node kind instead of the resolved leaf kind
- confidence: sure

## CSS variable reports can stay stale after a stylesheet-only global change
- where: packages/forge/src/shell/hostConditions.ts:75 (useHostConditions)
- scenario: Apply light and dark token values using the documented `target.style` API, with a mounted story whose DOM remains unchanged. Switch the global mode while the CSS variables panel is open. The CSS changes in the document head, but the watcher observes the host subtree, and the globals effect never requests a scan. The panel retains the old values until a later observed event.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/hostConditions.ts, packages/forge/src/shell/TrialHost.tsx
- size: function
- cause: stylesheet updates occur outside the CSS variable watcher's observation scope
- confidence: sure

## Files read

packages/forge/src/shell/globals.ts
packages/forge/src/shell/globalsMenu.tsx
packages/forge/src/shell/hostConditions.ts
packages/forge/src/shell/inViewMargin.ts
packages/forge/src/shell/index.ts
packages/forge/src/shell/info/StoryDossier.tsx
packages/forge/src/shell/info/StoryInfoDialog.tsx
packages/forge/src/shell/info/dossier.ts
packages/forge/src/shell/info/infoItem.ts
packages/forge/src/shell/instrumentCache.ts

<!-- done: 4 findings, files read: 10 -->

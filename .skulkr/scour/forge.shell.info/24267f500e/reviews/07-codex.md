## Removing the last Forge-only config key changes the story config identity
- where: packages/forge/src/shell/globals.ts:164 (storyConfig)
- scenario: A trial clears its last globals pin by removing the reserved group, leaving the same story-owned entries in a new config object. The early return skips comparison with the previous projected config and gives the story a new object for a Forge-only change.
- evidence: read
- severity: low
- size: function
- cause: early return bypasses equality check
- confidence: sure

## Get Info evaluates visibility against the stored value of an auto arg
- where: packages/forge/src/shell/info/dossier.ts:97 (storyDossier)
- scenario: A document story has an unpinned auto layout that resolves from the stored "compact" to "wide", and a second arg shown only in wide layout. The control panel evaluates visibility against the resolved config and shows the second arg. Get Info prints "wide" for layout but omits the second arg because it asks visibility against the stored config.
- evidence: read
- severity: medium
- size: line
- cause: visibility uses the pre-resolution config
- confidence: sure

## A replacement frame can inherit the previous frame's arg answers
- where: packages/forge/src/shell/instrumentCache.ts:110 (buildInstruments)
- scenario: Change the frame URL or reload an isolated story whose frame hid an arg for the focused trial. The instrument rebuilds, but its answer book still has the old hidden, disabled, and resolved values for that trial and config. When the replacement reports its schema, that schema can consult the old answers before the replacement reports its own.
- evidence: read
- severity: low
- size: function
- cause: answer book keyed only by entry id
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

<!-- done: 3 findings, files read: 10 -->

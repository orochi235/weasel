## A global option named lab cannot be pinned
- where: packages/forge/src/shell/globals.ts:153 (effectiveGlobals)
- scenario: Declare an environment global with values `lab` and `production`, with production selected in the toolbar. The trial control offers both the Lab sentinel and the author's lab option with the same value. Selecting the author's option still gives the story production. The declaration type accepts this option without reserving or escaping its value.
- evidence: read
- severity: low
- fix:
- size: design
- cause: pin sentinel shares the option value namespace
- confidence: sure

## An explicit app option is replaced by the chrome value
- where: packages/forge/src/shell/globals.ts:90 (followApp)
- scenario: A global that follows chrome also offers an explicit `app` mode. The lab control lists the generated App choice and the authored choice with the same value, and selecting the authored choice sends the chrome mode instead of `app`.
- evidence: read
- severity: low
- fix:
- size: design
- cause: chrome sentinel shares the option value namespace
- confidence: sure

## Get Info evaluates visibility against the unresolved automatic value
- where: packages/forge/src/shell/info/dossier.ts:97 (storyDossier)
- scenario: A story has an automatic gap stored as 16 that resolves to 2 in tight mode, and a second control whose showIf tests whether gap is greater than 8. Labkit hides the second control using the resolved gap. Get Info lists it beside the resolved gap of 2 because it tests visibility using 16.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: visibility reads stored config
- confidence: sure

## Get Info lists an alias whose target is hidden
- where: packages/forge/src/shell/info/dossier.ts:70 (shownAt)
- scenario: An in-document story config gives a conditional control an alias elsewhere in the panel. When the target's showIf fails, Labkit hides the alias too. Get Info still lists the alias because the node-only visibility check never visits the target.
- evidence: read
- severity: low
- fix:
- size: function
- cause: visibility check skips alias targets
- confidence: sure

## Closing Get Info leaves its schema evaluation and answer subscription active
- where: packages/forge/src/shell/info/StoryInfoDialog.tsx:39 (StoryInfoDialog)
- scenario: Close Get Info on a framed story, then edit its config or change its frame answers. The closed dialog still subscribes to the answer book, resolves the schema again, and evaluates the focused trial's automatic values and visibility. The same work occurs before the user has ever opened Info.
- evidence: read
- severity: low
- fix:
- size: function
- cause: dossier computation and subscription ignore open state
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
<!-- done: 5 findings, files read: 10 -->

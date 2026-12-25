## Get Info hides arguments that the trial controls show after auto resolution
- where: packages/forge/src/shell/info/dossier.ts:97 (storyDossier)
- scenario: An unpinned layout resolves to wide while the saved layout is compact. An argument with showIf testing for wide appears in the trial controls, which evaluate visibility against the resolved config. Get Info evaluates visibility against the saved config and omits the argument even though it prints wide for layout.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: visibility reads the unresolved config
- confidence: sure

## A trial keeps using a pinned option after the workshop disables it
- where: packages/forge/src/shell/globals.ts:152 (effectiveGlobals)
- scenario: Pin a palette, then update the declarations so that palette is disabled while still listed. The lab selection falls back and the pin control forbids choosing the palette, but the stored pin still sends that palette to the story. The disabled pin should follow the lab.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pin validation checks membership only
- confidence: sure

## A global can settle on a value the toolbar hides despite an enabled fallback
- where: packages/forge/src/shell/globals.ts:122 (labGlobals)
- scenario: Declare light and dark with light as the default. Let shows always admit dark and admit light only while the effective mode is dark. Starting at light, the first pass falls back to dark. The next pass retries light from the original offered value. The two-pass cap returns light, which the toolbar hides under the final globals. Keeping dark would yield an enabled selection.
- evidence: read
- severity: low
- fix:
- size: function
- cause: every pass reintroduces the original candidate
- confidence: sure

## Get Info reports encoded enum strings as the story's argument values
- where: packages/forge/src/shell/info/dossier.ts:104 (storyDossier)
- scenario: A CSF story declares a numeric select with options 1 and 2. Labkit stores a string for the selected option, and the CSF renderer restores the number through restoreArg. Get Info takes the stored enum string and its encoded default directly from the schema. Both cells should reflect the corresponding numeric arguments.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/loadCsfModule.tsx, packages/forge/src/protocol/schema.ts
- size: design
- cause: the dossier has no access to the story's argument decoding
- confidence: sure

## Get Info prints populated maps and sets as empty objects
- where: packages/forge/src/shell/info/StoryDossier.tsx:13 (printed)
- scenario: A story declares a native custom-config default containing a populated Map or Set. Forge can carry the collection through its schema, but JSON.stringify succeeds with {} for both populated and empty collections, so the dossier conceals their contents.
- evidence: read
- severity: low
- fix:
- size: function
- cause: structured formatting runs only when JSON serialization throws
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

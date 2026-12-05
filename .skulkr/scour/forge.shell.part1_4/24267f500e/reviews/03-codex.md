## The global controls can hide the lab's effective selection
- where: packages/forge/src/shell/globalsMenu.tsx:24 (globalsMenu)
- scenario: Declare font options Oswald and Inter, hide Inter with one predicate, and offer an OLED screen only when the font is Inter. With persisted Inter and OLED, resolution checks both predicates against the original values and returns Oswald and OLED. The menu and toolbar then check the screen predicate against Oswald, hiding the selected OLED even though stories still receive it. Both controls should use the same option availability as the resolver.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/globals.ts, packages/forge/src/shell/GlobalsToolbar.tsx
- size: design
- cause: availability recomputed against fallback values
- confidence: sure

## A global continues using an unavailable choice when App is the only enabled choice
- where: packages/forge/src/shell/globals.ts:121 (labGlobals)
- scenario: A chrome-following declaration offers App and a disabled Dark option. If Dark was persisted before it was disabled, the resolver returns Dark because its filtered list is empty, even though the controls still offer App as an enabled choice. The lab should fall back to App and resolve it against the chrome.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback candidates exclude App
- confidence: sure

## Story config reuse can keep a removed key and discard an added one
- where: packages/forge/src/shell/globals.ts:148 (storyConfig)
- scenario: Switch a trial from a config with optional key a explicitly set to undefined to one with optional key b explicitly set to undefined, with the same globals pins. The key counts and b's looked-up value match, so the story gets the previous config with a still present and b absent. The stripped config should preserve the new own-key set.
- evidence: read
- severity: low
- fix:
- size: line
- cause: equality check conflates missing keys with undefined values
- confidence: sure

## Enabling globals drops the story schema's over and admits declarations
- where: packages/forge/src/shell/globals.ts:165 (withGlobals)
- scenario: Give an in-document story a schema with an alias into its declared over schema, then enable any workshop global. Rebuilding from nodes alone loses over, so the control can no longer resolve its alias. The same rebuild loses admitted selectors used by scoped fields. Adding the pins should preserve the original schema metadata and defaults.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: schema wrapper rebuilds only the nodes
- confidence: sure

## Global styles written through the host element survive a setup change
- where: packages/forge/src/shell/hostConditions.ts:15 (applyGlobalsTo)
- scenario: A setup applies dark mode by setting a theme attribute on target.root, as the Forge app does. Replace it with a setup that omits applyGlobals while the story host stays mounted. Cleanup removes the generated style sheet but leaves the theme attribute controlling the host, so the old setup's styling persists.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/globalsTarget.ts, packages/forge/src/frame/FrameController.tsx, apps/forge/forge.frame.tsx, apps/forge/mode.ts
- size: design
- cause: globals cleanup has no lifecycle for host mutations
- confidence: sure

## Get Info displays the default for an explicitly cleared arg
- where: packages/forge/src/shell/info/dossier.ts:75 (storyDossier)
- scenario: Clear a clearable enum or number with a defined default, then open Get Info. Labkit and Forge's route code distinguish an own undefined value from an absent key, but the dossier prints the initial value in both columns. The current column should show the cleared value.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: default fallback conflates a cleared value with an absent key
- confidence: sure

## Get Info includes args hidden by their showIf conditions
- where: packages/forge/src/shell/info/dossier.ts:46 (leaves)
- scenario: A story has an Advanced toggle and a Details group whose showIf depends on it. With Advanced off, the configuration panel hides Details, yet the dossier's visible-leaf walk still prints every child of Details. It should respect the current trial's conditional visibility for both groups and individual args.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/info/StoryInfoDialog.tsx
- size: function
- cause: visibility walk uses only the static leaf flag
- confidence: sure

## Get Info crashes when an object arg contains a bigint or cycle
- where: packages/forge/src/shell/info/StoryDossier.tsx:10 (printed)
- scenario: An in-document story uses a custom config value such as an object with a bigint ID or a reference to itself. Opening Get Info sends that value or its default through JSON.stringify, which throws during render. The dossier should display a printable representation and remain open.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unchecked JSON serialization during render
- confidence: sure

## A restored trial pin can keep using a removed global option
- where: packages/forge/src/shell/globals.ts:135 (effectiveGlobals)
- scenario: Pin a trial to a font, save the lab, remove that font from the declaration, and reopen the lab. The old pin still overrides the lab's valid font because the resolver only checks whether the global key exists and the pin differs from Lab. A pin whose value is no longer offered should follow the lab.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/TrialHost.tsx, packages/forge/src/shell/FrameView.tsx, packages/forge/src/shell/loupe/LiveCopies.tsx, packages/forge/src/shell/loupe/conditions.ts, packages/forge/src/shell/loupe/capturePayload.ts, packages/forge/src/shell/cssVars/CssVarsPanel.tsx, packages/forge/src/shell/issues/TrackedIssues.tsx
- size: design
- cause: pin resolution has no option validation
- confidence: likely

## Get Info shows the stored value of an auto arg instead of the value in use
- where: packages/forge/src/shell/info/StoryInfoDialog.tsx:38 (StoryInfoDialog)
- scenario: A gap arg is unpinned and resolves from the current layout mode. Changing the mode causes Labkit to pass the new computed gap to the story while retaining the raw gap in the trial record. Get Info reads that raw record and displays the stale gap as the current value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dossier receives the raw trial record instead of resolved config
- confidence: sure

## One invalid issue timestamp prevents the entire Issues panel from rendering
- where: packages/forge/src/shell/issues/IssuesPanel.tsx:49 (IssueList)
- scenario: The tracker returns an otherwise usable issue whose opened string is empty or invalid. The dev server's structural check accepts string timestamps, but Intl.DateTimeFormat.format throws on the resulting invalid Date. The issue title and link should remain available even if its date cannot be displayed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: timestamp formatted without checking that it parses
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
packages/forge/src/shell/issues/IssuesPanel.tsx

<!-- done: 11 findings, files read: 11 -->

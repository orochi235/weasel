## A global fallback can disagree with the toolbar and menu about which options are visible
- where: packages/forge/src/shell/globals.ts:115 (labGlobals)
- scenario: Store option A in one global, then change another global so A falls back to B. If a third global offers X only while the first global is A and Y only while it is B, labGlobals resolves the third global to X using the stored A. The toolbar and menu check against the normalized B and show only Y, leaving X active in stories with no matching visible selection. Both paths should evaluate shows against the same pre-fallback snapshot.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/GlobalsToolbar.tsx, packages/forge/src/shell/globalsMenu.tsx
- size: design
- cause: different inputs to shows during normalization and rendering
- confidence: sure

## Story config deduplication drops a changed key when both values are undefined
- where: packages/forge/src/shell/globals.ts:148 (storyConfig)
- scenario: A trial with $globals replaces its story config { old: undefined } with { next: undefined }. The sizes match and getOwn returns undefined for the absent next key in the previous config, so the story keeps the old key. The sanitized config should have the new own key.
- evidence: read
- severity: low
- size: line
- cause: value comparison without own-key comparison
- confidence: sure

## Host globals leave their stylesheet attached when the setup callback throws
- where: packages/forge/src/shell/hostConditions.ts:14 (applyGlobalsTo)
- scenario: A custom applyGlobals callback adds a rule through target.style and then throws while applying a second setting. The layout effect never receives its cleanup and the style element remains in the workshop document after the trial is removed. Dispose the target on the failing path as well.
- evidence: read
- severity: low
- size: function
- cause: cleanup assigned only after fallible setup
- confidence: sure

## A NaN argument can put a document story into a render loop
- where: packages/forge/src/shell/globals.ts:148 (storyConfig)
- scenario: An in-document story with Forge globals declares a custom numeric argument defaulting to NaN, for example to represent missing sample data. Every render allocates a fresh sanitized config because NaN fails the strict equality check against the previous config. StoryTrial updates heldConfig during render on every pass until React throws. The same comparator suppresses changes between 0 and -0, which a story can distinguish.
- evidence: read
- severity: medium
- size: line
- cause: strict equality used for config identity
- confidence: sure

## Get Info can crash when displaying a custom argument with a non-JSON value
- where: packages/forge/src/shell/info/StoryDossier.tsx:10 (printed)
- scenario: An in-document story has a custom argument defaulting to an object with a bigint field, such as { offset: 0n }. The raw schema value reaches the dossier, and opening Get Info throws during JSON.stringify. The same crash occurs with a cyclic argument object. The dossier should render a safe representation and stay open.
- evidence: read
- severity: medium
- size: function
- cause: unguarded serialization of arbitrary argument values
- confidence: sure

## Dossier reports the default for an explicitly cleared argument
- where: packages/forge/src/shell/info/dossier.ts:75 (storyDossier)
- scenario: Clear a clearable field that defaults to 12. The trial can hold an own field whose value is undefined, but Get Info shows 12 in both Value and Default. Check path presence so an explicitly cleared value can display as empty.
- evidence: read
- severity: medium
- size: line
- cause: missing and explicitly undefined values conflated
- confidence: sure

## A report draft can be submitted with a link to a different trial
- where: packages/forge/src/shell/issues/IssuesPanel.tsx:76 (ReportForm)
- scenario: Open two trials of the same story with different configs, start a report and mark up the first trial, then focus the second. The Issues section keeps the form mounted because both trials have the same story ID. Submitting the retained draft calls the current report callback, which builds the reproduction link from the second trial. Associate the draft with its originating trial or reset it when the focused trial changes.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/issues/issuesSection.tsx, packages/forge/src/shell/issues/TrackedIssues.tsx
- size: function
- cause: draft lifetime keyed by story rather than trial
- confidence: sure

## Get Info shows the saved manual value while a trial uses its automatic value
- where: packages/forge/src/shell/info/StoryInfoDialog.tsx:38 (StoryInfoDialog)
- scenario: Set a knob to 12, then put it in Auto so its resolver computes 20. Labkit keeps 12 in the raw trial record and passes 20 to the story. The dialog reads the raw record and shows 12 in the Value column. Use the effective trial config for the display.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/info/dossier.ts
- size: function
- cause: raw config passed in place of resolved config
- confidence: sure

## A stored disabled selection wins when App is the only enabled choice
- where: packages/forge/src/shell/globals.ts:121 (labGlobals)
- scenario: A global follows the app and its only explicit option is later disabled. An existing session that stored that option still applies it because the fallback list has no enabled explicit entries. The toolbar offers App as an enabled choice, so the lab should fall back to it.
- evidence: read
- severity: low
- size: function
- cause: App omitted from the fallback candidates
- confidence: sure

## A saved pin can keep applying a removed option
- where: packages/forge/src/shell/globals.ts:135 (effectiveGlobals)
- scenario: Pin one trial to a font called Compact, then remove Compact from the declaration and reopen the saved trial. Labkit retains the stored value and the pin merge applies Compact over the lab's valid font even though the pin control has no Compact option. Pins that the current declaration no longer offers should follow the lab until replaced.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/TrialHost.tsx, packages/forge/src/shell/FrameView.tsx, packages/forge/src/shell/loupe/conditions.ts, packages/forge/src/shell/loupe/capturePayload.ts, packages/forge/src/shell/loupe/LiveCopies.tsx, packages/forge/src/shell/issues/TrackedIssues.tsx, packages/forge/src/shell/cssVars/CssVarsPanel.tsx
- size: design
- cause: pin merge checks declaration key but has no option list
- confidence: sure

## A replacement frame inherits the previous frame's reported schema
- where: packages/forge/src/shell/instrumentCache.ts:92 (buildEntry)
- scenario: Rerender a Workshop with a new frameUrl serving a different revision under the same story ID. Its new instrument starts with the old frame's schema and viewport because the cached ready report is keyed only by ID. Old controls remain actionable while the new frame starts, and stay visible if that frame faults before reporting ready. Ready state and answers should be scoped to the frame source.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/useStoryRegistry.ts
- size: design
- cause: readiness outlives the frame source that reported it
- confidence: sure

## Disposing a host globals target leaves the OS appearance subscription active
- where: packages/forge/src/shell/hostConditions.ts:15 (applyGlobalsTo)
- scenario: Close a workshop's final in-document trial while using the bundled Forge appearance setup. Cleanup removes the stylesheet, but followScheme keeps the target and its detached host in a map and leaves its OS media query listener installed until another apply or OS scheme change. The host cleanup should release the per-target subscription immediately.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/FrameController.tsx, apps/forge/mode.ts
- size: design
- cause: setup has no per-target teardown contract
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

<!-- done: 12 findings, files read: 11 -->

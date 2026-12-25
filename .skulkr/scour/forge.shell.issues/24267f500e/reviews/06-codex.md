## Reporting can use the checkout that the refresh was meant to replace
- where: packages/forge/src/shell/issues/TrackedIssues.tsx:51 (TrackedIssues)
- scenario: List issues on branch A, switch to branch B, open Report and submit while the refresh is pending → the body still names branch A and its commit. Report should wait for the checkout lookup triggered by opening the form.
- evidence: read
- severity: medium
- size: function
- cause: answer identity omits refresh generation
- confidence: sure

## The fallback GitHub link submits an earlier draft after edits
- where: packages/forge/src/shell/issues/IssuesPanel.tsx:121 (ReportForm)
- scenario: Block the new tab, change the title or description and click the displayed GitHub link → GitHub receives the previous draft. The link should track the current draft or be invalidated by editing.
- evidence: read
- severity: medium
- size: line
- cause: fallback URL retained across edits
- confidence: sure

## An inline HTML comment can hide the report's reopen link
- where: packages/forge/src/shell/issues/tracker.ts:76 (closeBlocks)
- scenario: Write a description ending in a paragraph such as `Steps: <!-- notes` → the scanner misses the inline opener and GitHub treats the story, reopen link and checkout as part of the comment up to the screenshot placeholder's closing delimiter.
- evidence: read
- severity: low
- size: function
- cause: only line-leading comment openers are recognized
- confidence: sure

## Keys drops alternate keycaps from ordinary bindings
- where: packages/forge/src/shell/keys/keyRows.ts:86 (RowChips.addSpec)
- scenario: The editing Delete action in packages/editing/src/actions/delete/delete.ts binds both Delete and Backspace on one spec → Keys shows only Delete for the direct binding, although either key works. The keymap path already emits a chip per keycap.
- evidence: read
- severity: medium
- size: function
- cause: single-key formatter used for a multi-key spec
- confidence: sure

## Keys advertises a held Escape binding that cannot run inside a keymap
- where: packages/forge/src/shell/keys/keyRows.ts:72 (keymapChips)
- scenario: Install a keymap with the held Escape binding shape exercised in packages/routing/src/keymaps/createKeymapContribution.test.tsx → Keys advertises the hold as an action trigger, while plain Escape is reserved for closing the keymap. The gesture labels should use the same runnable bindings as the shortcut labels.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/describeKeymap.ts
- size: function
- cause: fallback chips bypass reserved-key filtering
- confidence: sure

## The shared file load can reuse outcomes after an entry changes export
- where: packages/forge/src/shell/storyFileLoads.ts:20 (FileLoad)
- scenario: Supply a new index for the same file and explicit story ID with a different export name, keeping the importer and setup stable → sourceKeys drops the old result, but requestFile in storyLoads.ts rejoins the shared load keyed only by the unchanged ID list. The cached outcome contains the ID so it reports no fault, and its previous publication never repeats. The trial stays pending instead of loading the new export.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts
- size: function
- cause: shared preparation identity omits story source fields
- confidence: sure

## Invisible pending stories can still take keyboard focus
- where: packages/forge/src/shell/shell.css:43 (.fg-story[data-pending])
- scenario: Tab through the workshop while an in-document trial with a button is mounted and awaiting readiness → its opacity is zero and pointer events are disabled, yet Tab can land on the invisible button and Enter can activate it. Pending controls need to stay out of keyboard interaction while preserving the visibility check required at mount.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/TrialHost.tsx
- size: function
- cause: visual and pointer hiding leaves sequential keyboard focus enabled
- confidence: sure

## Files read

packages/forge/src/shell/issues/IssuesPanel.tsx
packages/forge/src/shell/issues/TrackedIssues.tsx
packages/forge/src/shell/issues/issues.css
packages/forge/src/shell/issues/issuesSection.tsx
packages/forge/src/shell/issues/tracker.ts
packages/forge/src/shell/keptFrame.ts
packages/forge/src/shell/keys/KeysPanel.tsx
packages/forge/src/shell/keys/keyRows.ts
packages/forge/src/shell/keys/keys.css
packages/forge/src/shell/keys/keysChrome.ts
packages/forge/src/shell/labDensity.ts
packages/forge/src/shell/labHarness.ts
packages/forge/src/shell/mountWorkshop.tsx
packages/forge/src/shell/readyKey.ts
packages/forge/src/shell/revealTrial.ts
packages/forge/src/shell/routedTrial.ts
packages/forge/src/shell/shell.css
packages/forge/src/shell/storyChanges.ts
packages/forge/src/shell/storyFileLoads.ts
packages/forge/src/shell/storyHosts.ts
packages/forge/src/shell/storyInstrument.tsx
packages/forge/src/shell/storyLoadStates.ts

<!-- done: 7 findings, files read: 22 -->

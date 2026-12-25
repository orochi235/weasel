## Reporting can use the previous checkout while a refresh is pending
- where: packages/forge/src/shell/issues/TrackedIssues.tsx:52 (TrackedIssues)
- scenario: Switch branches with the workshop open and start a report. Opening the form requests fresh checkout data, but submitting before the request resolves still uses the previous branch and commit because the saved answer is keyed only by base and component.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/issues/TrackedIssues.tsx
- size: function
- cause: answer identity omits refresh generation
- confidence: sure

## The popup fallback opens an older draft after edits
- where: packages/forge/src/shell/issues/IssuesPanel.tsx:121 (ReportForm)
- scenario: Submit with popups blocked, then correct the title or description and click Open the report on GitHub. The link opens the draft from the failed submit, although the form displays the corrected text.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/issues/IssuesPanel.tsx
- size: function
- cause: cached fallback URL survives edits
- confidence: sure

## An unfinished HTML block can hide the report's reopen link
- where: packages/forge/src/shell/issues/tracker.ts:61 (closeBlocks)
- scenario: Paste a reproduction snippet starting with a line containing <pre> and omit its closing tag. GitHub Markdown keeps the appended Story and Reopen lines inside the raw HTML block, so the Reopen line does not become a clickable Markdown link.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/issues/tracker.ts
- size: function
- cause: block termination handles fences and comments only
- confidence: likely

## The Keys panel treats a hold instruction as a keycap chip
- where: packages/forge/src/shell/keys/keyRows.ts:84 (RowChips.addSpec)
- scenario: Open Keys with labkit's snapshot chord registered. The binding's Hold instruction goes into the keycap list because keySpecShortcut accepts keyHeld. The same hold gesture goes into the gesture list when installed through a keymap, so moving the binding changes how its instruction is categorized.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/keys/keyRows.ts
- size: line
- cause: key chip classification ignores gesture kind
- confidence: sure

## Renaming a component with a stable meta ID can leave its story stuck loading
- where: packages/forge/src/shell/storyFileLoads.ts:16 (FileLoad)
- scenario: Load a story whose component has an explicit meta ID, then replace the index with the same file, ID and export under a different title via MountedWorkshop.setIndex. sourceKeys invalidates the loaded story because its title changed, but requestFile reuses the old FileLoad because its key only includes sibling IDs. Since the reused result contains the ID, the missing-export path does nothing, and publishEach never runs again to settle the cleared state.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts
- size: function
- cause: cached file preparation omits source metadata
- confidence: sure

## A report for a trial without annotations still enables the lab's marks
- where: packages/forge/src/shell/issues/IssuesPanel.tsx:87 (ReportForm)
- scenario: Open a report on an isolated story without marks in a lab that also has annotatable trials. The form tells the user to take a screenshot without drawing, but it forces the lab-wide marks on and exposes mark overlays on the other trials until the form closes.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/issues/IssuesPanel.tsx
- size: line
- cause: marks hold ignores the trial capability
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

<!-- done: 6 findings, files read: 22 -->

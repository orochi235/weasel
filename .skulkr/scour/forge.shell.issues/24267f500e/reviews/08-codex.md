## Opening a report can submit with stale checkout details
- where: packages/forge/src/shell/issues/TrackedIssues.tsx:60 (TrackedIssues)
- scenario: Switch branches while the workshop is open and open a report. While the fresh tracker request is pending, the old answer still enables submission and supplies the previous branch and commit to GitHub.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: answer identity omits refresh generation
- confidence: sure

## A blocked popup fallback opens an earlier draft after edits
- where: packages/forge/src/shell/issues/IssuesPanel.tsx:97 (ReportForm)
- scenario: Submit with popups blocked, correct the title or description, then click the visible GitHub fallback. It opens the prefilled report from before the correction.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: fallback URL survives draft changes
- confidence: sure

## An HTML comment following text can hide the report metadata
- where: packages/forge/src/shell/issues/tracker.ts:76 (closeBlocks)
- scenario: End a report with `Observed on reload. <!--`. The inline comment opener is ignored, so GitHub consumes the following metadata and reopen link through the screenshot placeholder's closing delimiter.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: comment detection requires a line-start opener
- confidence: likely

## The Keys panel drops additional keycaps for ordinary bindings
- where: packages/forge/src/shell/keys/keyRows.ts:87 (RowChips.addSpec)
- scenario: Install the bone tool's `bone.remove` binding from `packages/rig/src/bone/useBoneTool.ts`. Both Delete and Backspace trigger it, but only Delete appears. This path takes the first shortcut while keymap rows enumerate all keycaps.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: singular shortcut conversion for a multi-key binding
- confidence: sure

## File load reuse can leave a re-indexed story permanently pending
- where: packages/forge/src/shell/storyFileLoads.ts:21 (FileLoad)
- scenario: Call MountedWorkshop.setIndex to point an existing entry id at another export already present in the same module. sourceKeys drops the old story, but requestFile joins the old file result because the sibling ids are unchanged. The old result contains the id, so the request neither publishes the new story nor reports a missing export. The trial stays pending until a separate invalidation replaces the shared load.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts
- size: function
- cause: file cache identity tracks ids instead of sources
- confidence: sure

## Ready keys collapse distinct cyclic schema defaults
- where: packages/forge/src/shell/readyKey.ts:12 (orderedKey)
- scenario: Start with the cyclic list-item default exercised in packages/forge/src/protocol/schema.test.ts, where the second link points back to the item. Change that link to point to the links array itself. Both back edges become the same cycle tag, so the ready comparison treats the changed schema like the existing one even though consumers following the second link get a different object.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cycle marker does not encode its target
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

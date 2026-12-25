## A failed report popup leaves a fallback link to an obsolete draft
- where: packages/forge/src/shell/issues/IssuesPanel.tsx:97 (ReportForm)
- scenario: Block popups, submit a title, correct it in the still-open form, then click the fallback. GitHub receives the original title and body. The fallback should reflect the current draft or disappear when the draft changes.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: fallback URL survives draft edits
- confidence: sure

## Reporting remains enabled with the previous checkout while refreshing
- where: packages/forge/src/shell/issues/TrackedIssues.tsx:52 (TrackedIssues)
- scenario: Switch branches while the workshop is open, return to the page, open Report and submit before the issues request finishes. The form files against the old branch and commit even though the refresh exists to capture the current checkout.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: refresh leaves cached report context active
- confidence: sure

## Two HTML comments on one report line can hide the reopening link
- where: packages/forge/src/shell/issues/tracker.ts:76 (closeBlocks)
- scenario: Enter a description with a closed HTML comment followed by an unclosed one on its own later line, starting that later line with a finished comment and then another opener. The scanner sees the first closer and misses the second opener. The appended reopening link can land inside the comment.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: block handling covers only fences and standalone comments
- confidence: likely

## Direct and ambient shortcuts show only the first keycap
- where: packages/forge/src/shell/keys/keyRows.ts:86 (RowChips.addSpec)
- scenario: A registered delete action accepts Delete and Backspace, as in packages/editing/src/actions/delete/delete.ts. Its Keys row shows only Delete. The same pair in a keymap displays both keys through keymapShortcuts.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: single-chip conversion for an any-of binding
- confidence: sure

## A same-ID source change can reuse a stale prepared file
- where: packages/forge/src/shell/storyFileLoads.ts:21 (FileLoad)
- scenario: An index update changes a story file's title while retaining its explicit meta ID and export names. sourceKeys detects the title change and drops the loaded story, but requestFile finds the same import, sibling IDs, setup and loader, so it skips publishing the cached outcome again. The pending trial can stay pending until a file reload, and a load already in flight can also be rejected by the source guard.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts
- size: function
- cause: prepared file cache identity omits source metadata
- confidence: sure

## Existing index pages retain an obsolete page directory
- where: packages/forge/src/shell/storyFileLoads.ts:89 (sourceKeys)
- scenario: Add or rename an ordinary component without an explicit meta ID while a different component page is loaded. Its IndexBundle pages map keeps the old directory, because sourceKeys only incorporates non-default page IDs and the open page's own members. The existing page should receive the current directory for cross-component links.
- evidence: read
- severity: low
- fix:
- size: line
- cause: invalidation omits default page mappings
- confidence: sure

## Shelving a second frame under the same key strands the first iframe
- where: packages/forge/src/shell/keptFrame.ts:72 (shelve)
- scenario: Two workshop mounts restore the same trial ID and display the same story URL and generation. Unmount both under a shared React root in one commit in a browser supporting frame moves. The second cleanup overwrites the first shelf entry. The first microtask returns without removing its iframe or closing its channel, leaving a live iframe in the shelf.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/FrameView.tsx
- size: design
- cause: module-wide slot keyed by workshop-local trial identity
- confidence: sure

## Ready keys equate shared and independent custom defaults
- where: packages/forge/src/shell/readyKey.ts:28 (readyKey)
- scenario: A custom control's default contains two fields pointing at one shared object. Edit it so the fields point at separate objects with equal contents. The ready key expands both fields independently in either case, so useStoryRegistry retains the old schema and the exposed default can preserve the old aliasing even after the new frame reports.
- evidence: read
- severity: low
- fix:
- size: function
- cause: graph identity discarded by ordered serialization
- confidence: likely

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
<!-- done: 8 findings, files read: 22 -->

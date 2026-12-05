## A story whose export is missing either faults every sibling in its file or ends with no load and no fault
- where: packages/forge/src/shell/storyLoads.ts:137 (useStoryLoads → request)
- scenario: a file indexes stories A and B, and B's export is gone (renamed while the workshop runs). Both requests share one `shared.result`, whose map holds A only. B's `.then` throws and `fail(ids, …)` faults *every* sibling, A included; A's `.then` calls `settle(ids, result)`, which clears the fault of *every* sibling, B included. Whichever lands last wins: if A was requested first, A ends both loaded and faulted (shows an error over a working story); if B was requested first, A's settle wipes B's fault and B has neither a load nor a fault, so it stays pending forever instead of showing "has no story export". Should be: a missing export faults only its own entry, and a settle clears faults only for the ids its result holds.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts
- size: function
- cause: fail/settle scoped to the whole file's ids rather than the entries the result answers
- confidence: sure

## A load started under an old setup or loader can land after, and overwrite, the one started under the new
- where: packages/forge/src/shell/storyLoads.ts:121 (useStoryLoads → request)
- scenario: the frame `setup` (or `load`) changes identity while a file's load is in flight; the next request makes a new `FileLoad` for the same module. `reads.latest()` checks only that the file's import is unchanged, which it is, so whichever of the two results resolves last is settled — an old one (prepared with the old `setup.prepare`/parameters) that resolves after the new one replaces the fresh stories in `loaded`. Should be: a result whose `FileLoad` is no longer `fileLoads.current.get(file)` is dropped, as a stale import already is.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/storyLoads.ts
- size: line
- cause: staleness check covers the import, not the rest of the FileLoad key
- confidence: likely

## Imports and file loads of files that leave the index are never released
- where: packages/forge/src/shell/storyLoads.ts:170 (useStoryLoads → prune)
- scenario: `prune` drops `loaded`/`faults` for ids the index no longer holds, but `imports.current`, `fileLoads.current` (each holding the module and its prepared stories) and `missing.current` keep every file ever asked for. A long session where story files are renamed or deleted under HMR keeps each old module and its prepared stories alive for the life of the workshop. Should be: prune drops the files no remaining entry names.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/storyLoads.ts
- size: function
- cause: per-file caches not pruned with the index
- confidence: sure

## An audit from a replaced connection writes its outcome onto the newer connection
- where: packages/forge/src/shell/trialFrames.ts:56 (createTrialFrames → reportA11y)
- scenario: TrialHost's `audit` calls `frames.reportA11y(trialId, outcome)` when its axe run finishes. If the trial's host changes mid-audit (the effect reruns and `connect` replaces the frame entry), the old audit's outcome is patched onto the new connection's entry, so `a11y` reports a result for a host it never audited, contradicting "null until one has run against the connected frame". `connect`'s disconnect already guards by identity; `report`/`reportA11y` take no connection identity and cannot.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/trialFrames.ts, packages/forge/src/shell/TrialHost.tsx
- size: function
- cause: report calls not tied to the connection that made them
- confidence: likely

## `librariesIn` calls `Libraries.of` unbound
- where: packages/forge/src/shell/tree/buildComponents.ts:170 (librariesIn)
- scenario: `index.map(libraries.of)` detaches the method and passes `(entry, i, array)`. `Libraries.of` is declared with method syntax, so a consumer's `ShellConfig.libraries` implemented as a class (or any object whose `of` reads `this`) throws here, while every other caller (`buildComponents`, `useSidebarViews`) calls `libraries.of(entry)` bound and works. Should be `index.map((entry) => libraries.of(entry))`.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/tree/buildComponents.ts
- size: line
- cause: method passed as a bare callback
- confidence: sure

## Files read
packages/forge/src/shell/storyLoads.ts
packages/forge/src/shell/storyMarks.ts
packages/forge/src/shell/storyShow.ts
packages/forge/src/shell/tree/StoryTree.tsx
packages/forge/src/shell/tree/buildComponents.ts
packages/forge/src/shell/tree/buildTree.ts
packages/forge/src/shell/tree/folderReveal.ts
packages/forge/src/shell/tree/openStory.ts
packages/forge/src/shell/tree/sidebarViews.ts
packages/forge/src/shell/tree/treeRows.tsx
packages/forge/src/shell/treeReveal.ts
packages/forge/src/shell/trialFrames.ts
packages/forge/src/shell/useOverflowing.ts
packages/forge/src/shell/useRoute.ts
packages/forge/src/shell/useStoryRegistry.ts

<!-- done: 5 findings, files read: 15 -->

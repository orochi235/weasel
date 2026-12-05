## A story entry whose export is missing marks every sibling story of its file as failed
- where: packages/forge/src/shell/storyLoads.ts:141 (useStoryLoads → request)
- scenario: file `Button.stories.tsx` exports `Primary` and `Secondary`; the index still lists a stale `Tertiary` (export renamed or removed, index not yet regenerated). Requesting `Tertiary` joins the shared file load, `result.has(entry.id)` is false, the `.then` throws, and the `.catch` calls `fail(ids, …)` with `ids` = every sibling of the file. `Primary` and `Secondary`, which loaded fine and sit in `loaded`, now also carry the fault "has no story export \"Tertiary\"". Only the entry asked for should fail; its siblings should keep their clean state.
- evidence: read
- severity: medium
- size: line
- cause: missing-export error reported against the whole file's id list instead of `[entry.id]`
- confidence: sure

## A canvas in a story captures blank in an annotation export
- where: packages/forge/src/shell/storyMarks.ts:56 (captureHost)
- scenario: a story rendering into a `<canvas>` (most weasel stories: SceneCanvas, charts, minimap) is exported with marks. `host.cloneNode(true)` copies the `<canvas>` element but not its bitmap, so the `<foreignObject>` picture shows an empty box where the drawing was, with the marks drawn over nothing. The copy should carry each canvas's pixels, e.g. by swapping each cloned canvas for an `<img>` of `toDataURL()` from its source counterpart.
- evidence: read (cloneNode semantics for canvas are platform behavior; nothing in captureHost compensates)
- severity: medium
- size: function
- cause: DOM clone drops canvas bitmaps
- confidence: likely

## An audit still running when a trial's story changes records its outcome against the new story
- where: packages/forge/src/shell/trialFrames.ts:52 (createTrialFrames → reportA11y / report)
- fix: packages/forge/src/shell/trialFrames.ts, packages/forge/src/shell/TrialHost.tsx, packages/forge/src/shell/frameLink.ts
- scenario: in TrialHost, the user runs an audit on story A (`audit` awaits `show()` and then `auditElement`). Before it finishes, the trial swaps to story B: the layout effect disconnects A's connection and B connects under the same trial id. A's audit then resolves and calls `frames.reportA11y(trialId, outcome)`, which patches whatever entry holds that trial id, so B's frame shows A's a11y result as `a11y`. `report`/`reportA11y` are keyed only by trial id, while `connect`'s disconnect is guarded by connection identity; reports need the same guard (e.g. return report functions from `connect`, or ignore a report from a connection that is no longer current).
- evidence: read
- severity: low
- size: function
- cause: reports not scoped to the connection that made them
- confidence: likely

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

<!-- done: 3 findings, files read: 15 -->

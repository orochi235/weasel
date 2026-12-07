## Reading options for transient tool IDs retains old prefs snapshots
- where: packages/routing/src/tools/toolOptionPrefs.ts:208 (prefsToolOptionValues)
- scenario: A persistent editor opens documents with different namespaced tool IDs and reads each one's options. Every ID stays in the cache after its document closes, including IDs with no prefs. Each cache entry can also keep the entire prefs snapshot from when that ID was last read.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded owner cache holding whole snapshots
- confidence: sure

## Shift-wheel bursts interfere across canvases that share an option store
- where: packages/routing/src/tools/toolOptionSteps.ts:115 (wheelSizeAction)
- scenario: Mount two canvases with the same tool and prefs-backed ToolOptionValues. Use a Shift-wheel notch in the first, then one in the same direction in the second within 150 ms. If the second notch is below 60 px, it makes no change because it is counted as continuation of the first canvas's burst. Each canvas's first notch should step immediately.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/tuneToolOptions.ts
- size: design
- cause: burst identity is the option store rather than the canvas
- confidence: sure

## Tool options ignore bounds derived from sibling options
- where: packages/routing/src/tools/toolOptions.ts:155 (readHeld)
- scenario: Declare a numeric width whose maxAt reads another option called limit. Lower limit from 100 to 40 while width is 60. The action still gets 60, since repairPrefValue uses only static min and max. The size or strength step can also write values above 40, since it uses the raw leaf.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/toolOptionSteps.ts
- size: function
- cause: dynamic bounds never resolved against the option holder
- confidence: sure

## Removing the mode registry leaves the old mode's default tool active
- where: packages/routing/src/tools/useModeDefaultTool.ts:31 (useModeDefaultTool)
- scenario: Enter a mode that replaces Select with Pen, then rerender the same canvas without its optional modes prop. The subscription is removed, but Pen stays selected even though the canvas has left the mode. Select should be restored as it is on a transition to a mode without a default.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: absent registry bypasses mode exit
- confidence: sure

## Two mode transitions before a React commit can lose restoration
- where: packages/routing/src/tools/useModeDefaultTool.ts:36 (useModeDefaultTool)
- scenario: Start on Select, enter a mode with default Pen, and synchronously leave it before React commits. The first notification writes Pen. The second sees Select in the last committed tools ref and skips writing the saved Select back, leaving Pen active in the original mode.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/useTools.ts
- size: function
- cause: store write compared against the last committed render
- confidence: sure

## Recursive tool sets throw a stack overflow
- where: packages/routing/src/tools/toolSet.ts:48 (toolIdsOf)
- scenario: Build reusable sets from mutable member arrays, then append a set that already contains the set being extended. Both arrays satisfy the public type. Expanding the palette recurses until a RangeError, as do withoutTools and toolStacksOf. A circular declaration should be rejected explicitly or traversed without following the back edge.
- evidence: read
- severity: low
- fix:
- size: design
- cause: recursive walks lack cycle detection
- confidence: sure

## Reordering the same tool objects leaves the old routing order in effect
- where: packages/routing/src/tools/useTools.ts:113 (sameRecord)
- scenario: Put two tools with overlapping equal-specificity bindings into a registry and rerender with the same objects in the opposite declaration order. The content comparison accepts the old registry, so contribution assembly still routes in the previous order even though declaration order breaks ties.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: an order-sensitive registry is compared as unordered
- confidence: sure

## Options in a nested prefs group never reach the action
- where: packages/routing/src/tools/toolOptions.ts:161 (optionKeys)
- scenario: Put a width leaf under a stroke group in ToolOptionsSpec.prefs. ActiveToolOptionsBar draws the field and sends stroke.width to setToolOption, and toolOptionsPrefs includes the nested schema. toolOptionParams and heldToolOptions skip the entire group, so the action never receives the configured stroke.width.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/toolOptionPrefs.ts
- size: design
- cause: runtime reads only top-level leaves
- confidence: sure

## A group option can swallow a tool's dotted prefs namespace
- where: packages/routing/src/tools/toolOptionPrefs.ts:112 (placeToolGroup)
- scenario: Give tool brush a nested tip option group and register a tool named brush.tip. With brush first, the second tool's prefs merge into the option group, even though both claim the same namespace. Reverse registration order and schema generation throws for the same collision.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: option groups are indistinguishable from namespace groups
- confidence: sure

## Shared numeric defaults can pass validation outside every tool's range
- where: packages/routing/src/tools/toolOptionPrefs.ts:168 (toolOptionsPrefs)
- scenario: Share a size option across tools accepting 1–10 and 20–30 and provide 15 as the host default. The widened schema accepts 15, although one tool reads 10 and the other reads 20. The documented host-default check should reject a default outside every declaring tool's range.
- evidence: read
- severity: low
- fix:
- size: function
- cause: validation against convex hull of tool ranges
- confidence: sure

## Shared object and list options can silently change another tool's values on read
- where: packages/routing/src/tools/toolOptionPrefs.ts:71 (repairShape)
- scenario: Two tools share an object option with an enum field that has the same choices but different defaults. A previously stored value for a removed choice is repaired by the shared store to the first tool's field default. The second tool gets that valid choice instead of repairing the obsolete value to its own default. The same loss occurs for invalid list items.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recursive equivalence strips defaults used by nested repair
- confidence: sure

## Clearing a last-operation tool option leaves its old value in the option store
- where: packages/routing/src/tools/toolOptions.ts:209 (keepToolOptions)
- scenario: Draw with a clearable width of 20 and clear width in the last-operation panel. The replay receives the cleared value, but keepToolOptions skips undefined, so the options bar and the next gesture still read 20.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: explicit clear and invalid value collapse to the same result
- confidence: sure

## A command that commits nothing can redirect another operation's settings
- where: packages/routing/src/tools/tuneToolOptions.ts:49 (tuneToolOptions)
- scenario: With tool A live, run an undoable command that uses its width option. Switch to tool B, which tunes the same command, and invoke it where it passes or makes no history entry. The first command's panel remains held, but the second invocation's form lookup records B. Adjusting the first command's width now writes to B's options.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/lastOperation.ts, packages/routing/src/interactions/actions/tuning.ts
- size: design
- cause: panel owner captured on form lookup instead of committed operation
- confidence: sure

## A missing active tool can cancel gestures when the shared focus changes
- where: packages/routing/src/tools/useToolLifecycle.ts:45 (useToolLifecycle)
- scenario: Two canvases share focus and one canvas has only ambient contributions for the current tool ID. Start an ambient drag there, then move the shared focus between two tools absent from that canvas's entries. The hook calls onSwitch and ends the drag, although this canvas had no outgoing active tool.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: switch detection compares raw slot IDs without checking the outgoing entry
- confidence: sure

## Files read

packages/routing/src/tools/toolOptionPrefs.ts
packages/routing/src/tools/toolOptionSteps.ts
packages/routing/src/tools/toolOptions.ts
packages/routing/src/tools/toolSet.ts
packages/routing/src/tools/toolShortcuts.ts
packages/routing/src/tools/toolsScope.tsx
packages/routing/src/tools/tuneToolOptions.ts
packages/routing/src/tools/types.ts
packages/routing/src/tools/useModeDefaultTool.ts
packages/routing/src/tools/useToolLifecycle.ts
packages/routing/src/tools/useToolOptionValues.ts
packages/routing/src/tools/useToolShortcuts.ts
packages/routing/src/tools/useTools.ts

<!-- done: 14 findings, files read: 13 -->

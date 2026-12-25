## A fragment can open an activation above its own top edge
- where: packages/diagram/src/sequence/rows.ts:209 (RowWalk.fragment)
- scenario: Put an A-to-B message immediately before a fragment whose first step activates B. The fragment advances past its header but leaves the previous message in `last`. The activation starts at that earlier message, outside the fragment, instead of in its first section. Later sections clear the previous message before walking their steps.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: previous row carries into first section
- confidence: sure

## Tall note text is measured against a larger space than it receives
- where: packages/diagram/src/sequence/rows.ts:162 (RowWalk.note)
- scenario: Edit a note into several lines. Once the folded corner is taller than the 12 units added around the measured text, the content box used by `noteSpecs` is shorter than the measured lines. The note needs to reserve the fold as well as its text space.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: note sizing omits the outline's content inset
- confidence: sure

## An activation started at a self-message's receiving end also moves its sending end
- where: packages/diagram/src/sequence/rows.ts:124 (RowWalk.message)
- scenario: Draw a self-call on an already active participant with `activate: 'to'`. The nested bar starts at the outbound segment and both ends attach to its right edge. The outbound segment should leave the existing activation, and the return segment should reach the nested bar where the receive-side activation starts.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/specs.ts, packages/diagram/src/sequence/layout.ts, packages/diagram/src/sequence/layer.ts
- size: design
- cause: self-loop shares the post-activation endpoint
- confidence: sure

## A creation placed after existing traffic leaves earlier messages attached to empty space
- where: packages/diagram/src/sequence/rows.ts:52 (RowWalk.constructor)
- scenario: Draw a message to B and then use the Mark tool to insert a creation of B below it. The tool accepts the edit. The constructor suppresses B's original head and lifeline while the message walker still draws the earlier arrow to B's column. The edit needs to preserve a participant at the earlier endpoint or reject the creation at that slot.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/authorSteps.ts
- size: function
- cause: creation placement ignores earlier participant references
- confidence: sure

## A fragment fill override leaves its tab in the theme color
- where: packages/diagram/src/sequence/specs.ts:199 (fragmentSpecs)
- scenario: Set an alt fragment's `colors.fill` to a custom color. The frame uses that fill and the tab still uses the theme's container fill, even though the fragment's stroke and text overrides reach the tab.
- evidence: read
- severity: low
- fix:
- size: line
- cause: tab bypasses the fragment's color resolution
- confidence: sure

## Files read
packages/diagram/src/sequence/rows.ts
packages/diagram/src/sequence/select.ts
packages/diagram/src/sequence/selected.ts
packages/diagram/src/sequence/specs.ts
packages/diagram/src/sequence/textEdit.ts
packages/diagram/src/sequence/toolOptions.ts
packages/diagram/src/sequence/tools.ts
packages/diagram/src/sequence/trait.ts
packages/diagram/src/sequence/types.ts

<!-- done: 5 findings, files read: 9 -->

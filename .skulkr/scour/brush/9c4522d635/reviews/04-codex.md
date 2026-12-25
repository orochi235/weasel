## Nested brush sizes silently keep separate values
- where: packages/brush/src/brushSize.ts:45 (shareBrushSize)
- scenario: Two custom brush tools declare a numeric size at `tip.radius` using the dotted option path supported by `ToolOptionStep`. Passing the returned map to `shareToolOptions` puts the share under `tip.radius`, but `toolOptionSlot` only looks for a share under `tip`. Stepping one brush leaves the other brush's size unchanged. Sharing that size while keeping sibling options private needs a leaf-level share.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/toolOptions.ts
- size: design
- cause: dotted leaf shares are emitted into a top-level-only share model
- confidence: sure

## Nested sizes bypass screen-pixel validation
- where: packages/brush/src/brushSize.ts:39 (shareBrushSize)
- scenario: A brush declares `size.option: 'tip.radius'` and puts a numeric radius with `measure: 'length'` inside the `tip` prefs group. Calling `shareBrushSize` with the default key succeeds because it looks for the literal root child `tip.radius`. The reserved key should reject this declared world-unit size just as it rejects the same leaf at the root.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: literal child lookup for a dotted option path
- confidence: sure

## Deleted custom brushes leave permanent cache entries
- where: packages/brush/src/brushSize.ts:45 (shareBrushSize)
- scenario: An editor gives each document's custom brush group its own share key using the document ID, so two open documents can maintain independent sizes. Repeatedly opening and closing documents with distinct IDs adds a frozen map and its string key on each open. Closing a document releases its tools but the module map retains every entry for the session. Render-time identity only requires reuse while a caller still holds the returned map.
- evidence: read
- severity: low
- fix:
- size: function
- cause: process-wide strong cache for caller-defined keys
- confidence: sure

## Files read

packages/brush/src/brushSize.ts
packages/brush/src/index.ts

<!-- done: 3 findings, files read: 2 -->

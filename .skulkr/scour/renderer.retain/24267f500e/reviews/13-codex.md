## Registering a lazy paint loader can leave a retained group blank indefinitely
- where: packages/renderer/src/retain/retainStamp.ts:15 (retainStampFor)
- scenario: Render a retained group whose custom paint kind has no draw entry yet, then install its loader with registerPaintDrawKindLoader and render the same group again. Registering the first loader changes the loader registry only. The retained lookup keeps the blank pixels, so paintBind never calls getPaintDrawKind to start the load. Drawing the group directly would start the load on the next frame.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintKinds.ts
- size: function
- cause: missing lazy paint loader registry version
- confidence: sure

## Changing the default open-fill rule leaves retained fills and clips stale
- where: packages/renderer/src/retain/retainStamp.ts:15 (retainStampFor)
- scenario: Render a retained group containing a filled path built from `M0 0 L100 0 L100 100`, with no explicit `openFill`. Call `setDefaultOpenFill('none')` and render the same commands again. The mesh cache honors the new rule for direct draws, but the retained surface still composites the original filled triangle because the rule contributes nothing to its stamp. The same dependency applies to open clip paths.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing default open-fill rule in stamp
- confidence: sure

## Files read

packages/renderer/src/retain/RetainedSurfaces.ts
packages/renderer/src/retain/TileTextures.ts
packages/renderer/src/retain/bakeTile.ts
packages/renderer/src/retain/contentBounds.ts
packages/renderer/src/retain/movesWithView.ts
packages/renderer/src/retain/retainScratches.ts
packages/renderer/src/retain/retainStamp.ts
packages/renderer/src/retain/retainedKey.ts

<!-- done: 2 findings, files read: 8 -->

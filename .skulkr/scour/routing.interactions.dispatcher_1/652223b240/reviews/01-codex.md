## Releasing over a nested surface restores the parent's hover cursor
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:218 (listenHover)
- scenario: Mount a hover-only parent with `hover: true` and an idle cursor binding around a nested dispatcher. Move the mouse into the nested surface, then click there. The parent's move listener treats the nested surface as a leave, but its document-level release listener passes the child's pointerup straight to `hover.released`. The release is in the parent's composed path, so it schedules a cursor refresh at the child's coordinates. Only `hover: 'through'` should let the parent show its hover cursor there.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: nested-surface check missing on release
- confidence: sure

## Pointer capture makes over-only shortcuts use the capture target's surface
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:282 (trackPointerOver)
- scenario: Begin a captured drag on the outer dispatcher surface, then move the pointer over an inner dispatcher surface within the outer bounds and press an over-only shortcut such as the loupe's peek key. The move is delivered to the outer captor, so `landedNestedIn` sees the outer surface and `capturedMoveOf` sees a point inside its bounds. The outer dispatcher still considers the pointer over itself and can take the shortcut. The nested surface should own pointer-over reach at that point.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/dispatchCore.ts
- size: design
- cause: capture retargeting used as a hit test
- confidence: sure

## Dispatch records erase ranking passes with no survivors
- where: packages/routing/src/interactions/dispatcher/buildDispatchRecord.ts:63 (buildDispatchRecord)
- scenario: Open a cascading keymap that does not bind the key being pressed, and press a key with a matching ambient action. The dispatcher walks an empty keymap pass and then fires the ambient action in an outside pass. The record contains only the outside pass, exactly as if routing had bypassed the keymap walk, because pass identity exists only on rows. A trace of the walks should preserve the empty keymap pass so the fallthrough diagram can show that it ran and found nothing.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/dispatchRecord.ts, packages/devtools/src/views/FallthroughDiagram.tsx
- size: design
- cause: pass identity stored only on candidate rows
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/attachInput.ts
packages/routing/src/interactions/dispatcher/buildDispatchRecord.ts

<!-- done: 3 findings, files read: 2 -->

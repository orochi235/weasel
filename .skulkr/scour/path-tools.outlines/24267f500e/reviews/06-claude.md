# Findings: path-tools.part2_1

## Overlay toggles read a hidden overlay as shown when its rule is a plain `NEVER` rule rather than the `never` Condition object
- where: packages/path-tools/src/overlays/showOverlay.ts:18 (overlayShown)
- scenario: `ChromeRulesDep.get` returns a `VisibilityRule`, which is `Condition | Rule` (`packages/core/src/domains/chrome-caps/types.ts:64`). A host that sources `chromeRules` from preferences (the dep's doc invites this), or passes `chromeVisibility={{ [PATH_COMB_CHROME_ID]: NEVER }}` / `{ any: [] }`, or any rule that evaluates false (`never.and(x)`, a deserialized copy), holds a rule that is not `===` the `never` singleton. `overlayShown` then answers `true`: the toggle shows as active while the overlay is hidden, and the first press sets `never` again, so it does nothing visible; only the second press shows it. Should compare by the rule's meaning (e.g. its `.rule` / the plain `NEVER` shape, or evaluate it), not by identity.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/overlays/showOverlay.ts
- size: function
- cause: identity comparison against one Condition instance
- confidence: likely

## Simplify drops a path's per-anchor widths and colors instead of carrying them through, unlike Join and Cut at Crossings
- where: packages/path-tools/src/pathCommands/simplifyOffset.ts:68 (simplifyPathAction commit)
- scenario: a variable-width stroke (a brush stroke with `stroke.vertexWidths`, or a path with `vertexColors`) is simplified. `reshapeOps(node, path, 'Simplify')` passes no anchor data; `withPath` → `withAnchorDataFitting` drops every per-anchor array whose length no longer matches the reduced anchor count, so the stroke falls back to its uniform width and colors are lost — in both the live preview and the commit. Join (`joinedAnchorData`) and Cut at Crossings (`pathCopy(..., pieceOrigins(node.path, p))`) carry the same channels through their edits; simplify's anchors lie on the original (corners and run ends are kept), so `pieceOrigins(node.path, path)` + `anchorDataPatch` would remap them the same way.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathCommands/simplifyOffset.ts
- size: function
- cause: anchor data not remapped through the refit
- confidence: likely

## Outline Stroke is enabled for a stroked node the adapter has no world path for, then does nothing
- where: packages/path-tools/src/outlines/outlineStrokeAction.tsx:40 (enabled)
- scenario: `enabled` counts a node as applicable when `getPaint(id).stroke` has a stroke, but `applyOutlineStroke` → `paintedPaths` only uses the paint when `getWorldPath(id)` also answers; an adapter whose `getPaint` answers for a node `getWorldPath` does not (a non-path shape, or an adapter without `getWorldPath`) shows the command enabled and it silently returns `noop`. The predicate and the apply answer "is this outlinable" two ways.
- evidence: read
- severity: low
- fix: packages/path-tools/src/outlines/outlineStrokeAction.tsx
- size: line
- cause: enabled predicate diverges from paintedPaths
- confidence: likely

## Files read
packages/path-tools/src/knead/useKneadTool.ts
packages/path-tools/src/outlines/createOutlines.ts
packages/path-tools/src/outlines/createOutlinesAction.tsx
packages/path-tools/src/outlines/outlineStroke.ts
packages/path-tools/src/outlines/outlineStrokeAction.tsx
packages/path-tools/src/outlines/replaceWithPaths.ts
packages/path-tools/src/outlines/useCreateOutlinesAdapter.ts
packages/path-tools/src/overlays/showOverlay.ts
packages/path-tools/src/pathCommands/cutJoin.ts
packages/path-tools/src/pathCommands/joinAnchorData.ts
packages/path-tools/src/pathCommands/livePathEdit.ts
packages/path-tools/src/pathCommands/pieceOrigins.ts
packages/path-tools/src/pathCommands/simplifyOffset.ts
packages/path-tools/src/pathEffects/actions.ts
packages/path-tools/src/pathEffects/effectForms.ts
packages/path-tools/src/pathEffects/hiding.ts
packages/path-tools/src/pathEffects/params.ts

<!-- done: 3 findings, files read: 17 -->

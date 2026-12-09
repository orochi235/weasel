# Findings: path-tools.part2_1

## A tween switched to "Space by: Distance" shows Distance 10 but keeps spacing by count
- where: packages/path-tools/src/pathEffects/effectForms.ts:22 (PATH_EFFECT_PARAMS.tween.distance)
- scenario: Select two shapes, Alt+Shift+B (Tween): the effect is made from `EFFECT_DEFAULTS.tween` = `{ kind: 'tween', steps: 4 }`, so `distance` is unset. In the Edit Path Effect form, flip "Space by" to Distance. `pathEffectSettingsParams` sends only `{ spaceBy: 'distance', kind }`, so the effect becomes `{ steps: 4, spaceBy: 'distance' }`. The form (`readPathEffectSettings`, falling back to `effectSettingDefaults`) shows Distance = 10, but `tweenStations` (packages/core/src/core/scene/pathEffects/tween.ts:61) only spaces by distance when `effect.distance !== undefined`, so it falls through to the 4 count-spaced steps. The form shows a default the effect does not paint with, which settingsForm.ts:25 says must never happen and effectForms.ts's header says is ruled out. Expected: 10-unit spacing. The same happens when the tween is made with `spaceBy: 'distance'` in its params and no `distance`.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathEffects/params.ts (or packages/core/src/core/scene/pathEffects/tween.ts)
- size: line
- cause: unset `distance` is read as 10 by the form and as "count" by the painter
- confidence: sure

## Outline Stroke flattens a stroke's per-anchor colors to its solid paint
- where: packages/path-tools/src/outlines/outlineStroke.ts:66 (applyOutlineStroke)
- scenario: A path whose stroke carries `vertexColors` (a color ramp along the line) → Outline Stroke → the replacement is `{ path: outline, fill: { paint: painted.paint } }`, so the ramp is lost and the region fills in the stroke's base paint. The look changes on a command whose only job is to keep it. Per-anchor widths survive, because `strokeToPath` reads them; the colors have nowhere to go. Expected: the color carried over (for example, as a mesh or gradient fill), or the node left unconverted with a notice.
- evidence: read
- severity: low
- size: function
- cause: only `paint` is copied from the stroke into the new fill
- confidence: likely

## Set Path/Set Spine onto a source that was already hidden loses the old source's `foundHidden` record on undo
- where: packages/path-tools/src/pathEffects/hiding.ts:52 (takenOps)
- scenario: An effect that hides its sources has old source S1 in `foundHidden`, because S1 was hidden before the effect was made. Retarget it (setEffectPathAction or Set Spine) to S2, which is also already hidden on its own. Ops: `setDependsOn` first, which runs `foundHiddenRetargeted` and drops S1's entry, then `takenOps`' `setData` with `from: effect.data`, a snapshot taken before the retarget that still holds S1's entry. Forward, the result is right. On undo, setData restores that snapshot (`foundHidden` = [S1's slot]), then setDependsOn's undo retargets from [.., S2] to [.., S1]: the slot reads as S2, which is not in the old list, so the entry is dropped. After undo the effect has no `foundHidden`, so releasing or expanding it later shows S1, which the user had hidden.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pathEffects/retarget.ts, packages/path-tools/src/pathEffects/spine.ts
- size: function
- cause: setData's `from` snapshot is stale once the preceding setDependsOn rewrites `data`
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

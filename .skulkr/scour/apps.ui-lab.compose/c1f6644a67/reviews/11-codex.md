## Undo can reopen an effect card that was closed by a stack change
- where: apps/ui-lab/src/badge/compose/EffectsRow.tsx:77 (EffectsEditor)
- scenario: Open a card, then undo the addition or type change that created the current stack shape. The editor hides the card while the shape differs, but retains its selection. Redo restores the shape and opens the card without a selection action. An external replacement with the same IDs and types also leaves the card open despite the editor's stated reset behavior.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shape comparison masks stale selection instead of invalidating it
- confidence: sure

## A read-only spline editor still blocks touch scrolling
- where: apps/ui-lab/src/badge/compose/OctantSplineEditor.module.css:8 (.host)
- scenario: In a scrollable controls panel, start a touch swipe over a disabled spline preview. Its host still has touch-action: none, so the browser cannot scroll the panel from that region even though the preview takes no edits.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional touch gesture suppression
- confidence: sure

## Spline anchors cannot be edited with a keyboard
- where: apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx:43 (Dispatch)
- scenario: Tab through the spline controls and try to adjust an anchor's position or weight. Focus can reach the anchor count, but every anchor is a non-focusable SVG circle and the editor exposes its position, weight, insertion and deletion only through pointer gestures.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: pointer-only anchor controls
- confidence: sure

## Two differently named pairs of presets load identical badges
- where: apps/ui-lab/src/badge/compose/presets.ts:122 (LAB_PRESETS)
- scenario: Load “chevron banner”, then “arrow ←”. Both use the exact same five polygon vertices in the same order and no effects. “> sign >” likewise duplicates “arrow →”. The choices advertised as distinct outlines produce identical shapes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: duplicated polygon vertex lists
- confidence: sure

## Copied JSX loses the stage label's inline-block layout
- where: apps/ui-lab/src/badge/compose/snippet.ts:37 (composeSnippet)
- scenario: Set the label to a long multiword string and leave Label X and Label Y at zero. The stage always wraps the label in an inline-block span. The snippet emits bare text, or an inline span if a type setting is active. In a constrained layout the copied badge can lay out or fragment its label differently from the preview.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/compose/compose.test.ts
- size: line
- cause: exporter treats display as conditional on translation
- confidence: likely

## Canceling an anchor-count drag can permanently move existing anchors
- where: apps/ui-lab/src/badge/compose/SplineRow.tsx:40 (SplineRow)
- scenario: Move an interior anchor off its evenly spaced position, drag the Anchors slider to a different count, then press Escape. InlineRange sends the original count back through onInput. SplineRow reconstructs evenly spaced slots from the latest curve again, so the count returns but the original anchor positions are lost. Dragging back to the original count before release has the same problem.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a destructive curve draft is reversed using only a scalar count
- confidence: sure

## The interpolating spline offers endpoint weight edits that do not affect its curve
- where: apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx:164 (OctantSplineEditor)
- scenario: In octant-spline, scroll over either pinned endpoint. Its weight label and dot size change and the lab records a config edit, but the editor curve and stage badge remain identical. The interpolating spline re-solves both endpoint derivatives without using their weights. The approximating octant-bspline does use endpoint weights, so the editor needs to distinguish the two bases.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/compose/SplineRow.tsx, apps/ui-lab/src/badge/compose/splineActions.ts
- size: function
- cause: shared weight controls ignore the interpolator's endpoint semantics
- confidence: sure

## Moving a spline anchor outward clips its coordinate and weight readout
- where: apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx:102 (AnchorDot)
- scenario: Drag the cardinal anchor to radius 71, within the editor's allowed range. Its label begins at x=73.5 and extends past x=82, the SVG viewBox's right edge. The text clips while the dot is still fully inside the editor, obscuring the values needed to read the edit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: label placement always extends right in a fixed viewBox
- confidence: sure

## Small caps has no effect on the composer label
- where: apps/ui-lab/src/badge/compose/composeConfig.ts:115 (composedLabelStyle)
- scenario: Type a mixed-case label such as “New Badge” and select small-caps. Badge applies text-transform: uppercase, so the lowercase letters become full-size capitals before font-variant-caps can render them as small capitals. The setting produces the same label as normal.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inherited uppercase transform defeats small caps
- confidence: sure

## Files read

apps/ui-lab/src/App.tsx
apps/ui-lab/src/app.css
apps/ui-lab/src/badge/baseParams.ts
apps/ui-lab/src/badge/compose/Compose.module.css
apps/ui-lab/src/badge/compose/ComposeInstrument.tsx
apps/ui-lab/src/badge/compose/EffectsRow.tsx
apps/ui-lab/src/badge/compose/OctantSplineEditor.module.css
apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx
apps/ui-lab/src/badge/compose/PresetsPanel.tsx
apps/ui-lab/src/badge/compose/SplineRow.tsx
apps/ui-lab/src/badge/compose/composeConfig.ts
apps/ui-lab/src/badge/compose/presets.ts
apps/ui-lab/src/badge/compose/snippet.ts
<!-- done: 9 findings, files read: 13 -->

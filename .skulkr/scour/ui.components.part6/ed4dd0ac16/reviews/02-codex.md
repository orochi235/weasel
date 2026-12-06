## Translucent paint swatches lose the transparency checker
- where: packages/ui/src/components/PaintField/PaintField.tsx:95 (PaintField)
- scenario: Display a solid red paint at 50% opacity → the inline background replaces the swatch background and shows the paint over the surrounding surface. The checker should remain visible through the paint. The inherited swatch has the same problem.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PaintField/PaintField.module.css, packages/ui/src/components/PaintInput/PaintInput.tsx, packages/ui/src/components/PaintInput/PaintInput.module.css
- size: function
- cause: checker layer is only painted for empty swatches
- confidence: sure

## Restricting a paint family can still restore an excluded kind
- where: packages/ui/src/components/PaintInput/PaintInput.tsx:183 (PaintInput)
- scenario: Open an image pattern with a kind list allowing solid and hatch but excluding image, switch to Solid, then choose Pattern → the family memory restores the image, even though hatch is the only allowed member and should seed the segment.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: remembered family member bypasses the current kind filter
- confidence: sure

## Switching into a gradient family drops the source stops
- where: packages/ui/src/components/PaintInput/PaintInput.tsx:188 (PaintInput)
- scenario: Register a gradient in a family whose ID differs from its members' IDs, then switch from a two-color linear gradient to that family for the first time → conversion looks up the family ID as a kind and falls back to seeding from one color. The selected member's stop conversion should carry the source stops.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: family segment ID passed to a kind lookup
- confidence: sure

## Picking another pattern drops its origin and coordinate units
- where: packages/ui/src/components/PatternPicker/PatternPicker.tsx:114 (carried)
- scenario: Edit a world-aligned hatch with a nonzero origin and choose dots or upload an image → the result jumps to bounds units and loses its origin. The picker has no placement controls, so changing the pattern should preserve its coordinate system and anchor alongside the transform.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: partial placement copy on replacement
- confidence: sure

## Image swatch crops wide and tall images
- where: packages/ui/src/components/PatternPicker/PatternPicker.module.css:43 (.imageSwatch)
- scenario: Upload a wide panorama → the square swatch crops away both ends even though it is intended to show the whole image.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cover sizing on a square preview
- confidence: sure

## Resizing an image pattern can turn it into a square
- where: packages/ui/src/components/PatternPicker/PatternPicker.tsx:256 (imageSize)
- scenario: Edit an image paint supplied as {kind: 'image', src} that decodes to 400×200, then choose L → the picker writes 128×128. The renderer uses the image's natural dimensions for omitted sides, so the size edit should yield 128×64.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: square fallback conflicts with renderer dimension defaults
- confidence: sure

## Plot pointer coordinates are wrong under CSS rotation or nonuniform scaling
- where: packages/ui/src/components/Plot2D/Plot2D.tsx:160 (Plot2D)
- scenario: Apply style={{transform: 'scaleX(2)'}} to a 400×200 plot and press on a mark at (100, 50) → the bounds-based map returns (0, 50), so interactions act 100 units away. Inverting the SVG's actual screen transform would recover the mark's coordinates.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Plot2D/geometry.ts
- size: function
- cause: axis-aligned uniform-fit approximation of SVG screen transform
- confidence: sure

## Constant-valued plot ranges produce invalid mark positions
- where: packages/ui/src/components/Plot2D/geometry.ts:38 (modelToPlot)
- scenario: Use the min and max of a constant data series as its y range, such as [10, 10] → mapping every sample at 10 divides zero by zero and gives an invalid SVG position. The constant axis needs a defined position.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unguarded division by a zero range
- confidence: sure

## Infinite grid divisions lock the render
- where: packages/ui/src/components/Plot2D/PlotFrame.tsx:12 (PlotGrid)
- scenario: Compute the grid division count from width divided by a configurable spacing of zero → Infinity enters the loop and the plot never finishes rendering. A nonfinite division count should be handled before generating lines.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unchecked loop bound
- confidence: sure

## Descending explicit ticks report a negative distance to formatters
- where: packages/ui/src/components/Plot2D/PlotTicks.tsx:36 (resolveTicks)
- scenario: Supply xRange={[20, 0]} and values [20, 10, 0] with a formatter that abbreviates labels when the step is at least 10 → the formatter receives -10 and uses the wrong label format. The distance between the ticks is 10.
- evidence: read
- severity: low
- fix:
- size: line
- cause: signed difference used as tick distance
- confidence: sure

## Inside y tick labels stay aligned to their old widths after a theme change
- where: packages/ui/src/components/Plot2D/PlotTicks.tsx:71 (useLabelWidth)
- scenario: Increase the theme's tick font size after a plot is visible, keeping tick text the same → the right anchor still uses the old widest-label width and the widest labels can cross the left edge. The column should be anchored using the current measured width.
- evidence: read
- severity: low
- fix:
- size: function
- cause: measurement only tracks label text and initial font readiness
- confidence: sure

## A discarded Popover render can leave an overlay frame in the DOM
- where: packages/ui/src/components/Popover/Popover.tsx:38 (Popover)
- scenario: Render a Popover with an existing positioned portal container in a transition whose subtree suspends and is abandoned → mountOverlayFrame has already appended a frame to the live container even though the Popover never commits. Frame attachment needs to happen after commit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: DOM attachment during render
- confidence: sure

## A custom Powerline segment with an inline edge profile can cause an update loop
- where: packages/ui/src/components/Powerline/slot.ts:43 (usePowerlineSegment)
- scenario: A custom segment calls usePowerlineSegment((t, d) => t * d) → each layout effect reports a new function, setting row state and changing context, so the segment renders and creates another function. The row should settle with a stable cap when the segment's inputs have not changed.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Powerline/Powerline.tsx
- size: design
- cause: cap function identity feeds updates back into its producer
- confidence: sure

## A Powerline retains its largest-ever cap array after segments leave
- where: packages/ui/src/components/Powerline/Powerline.tsx:52 (Powerline)
- scenario: Show a long generated chain then reduce it to a single badge → cleanup overwrites each old cap with undefined but leaves all old slots allocated and copied on subsequent cap changes. The cap state should shrink with the row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: withdrawal clears entries without trimming storage
- confidence: sure

## PrefsBar can display a different value from the one used by conditions
- where: packages/ui/src/components/PrefsBar/PrefsBar.tsx:173 (leafCell)
- scenario: Render an alias to pose.x with values {pose: {x: 20}} and a default x of 5 → the alias control shows 5 while barReader and ctx.source.valueAt see 20, so a condition linked to that control follows 20. The cell should use the same path lookup.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cell uses exact-key lookup while the reader also walks nested values
- confidence: sure

## Editing a mixed object field in PrefsBar can overwrite its sibling fields
- where: packages/ui/src/components/PrefsBar/PrefsBar.tsx:174 (leafCell)
- scenario: Mark an object preference such as pose mixed across targets, then edit its x field → objectFieldContext receives no setValueAt and writes a reconstructed whole object based on defaults, replacing other fields on the targets. It should emit the field-path edit so each target keeps its own siblings.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bar leaf context omits the mixed-field and path-write hooks
- confidence: sure

## PrefsBar fuses paired aliases even when the alias has a custom renderer
- where: packages/ui/src/components/PrefsBar/barCells.tsx:42 (barCells)
- scenario: An alias to a paired toggle has a custom renderer registered under the alias's own path → PrefsBar's leaf renderer would use it, but renderCells checks the target path when deciding whether to fuse the flag and skips the custom render. The alias should keep its custom control.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PrefsBar/PrefsBar.tsx, packages/ui/src/components/PanelCells/cells.tsx
- size: function
- cause: renderer lookup uses different paths for fusion and drawing
- confidence: sure

## PrefsBar menu edits bypass a disabled group
- where: packages/ui/src/components/PrefsBar/barNodes.tsx:122 (barNodeChildren)
- scenario: Put a checkbox in a menu group whose enableIf fails, or put the menu under a disabled section → the bar computes disabled paths but the menu button still opens an editable checkbox. barMenuRoot strips the menu group's condition and synthesizes ancestors without their conditions, so the menu resolver cannot recover the disabled state.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PrefsBar/PrefsBar.tsx, packages/ui/src/components/Bar/barMenuRoot.ts
- size: function
- cause: disabled state lost when projecting the schema into a menu
- confidence: sure

## Clicking an already-selected tile resets its custom design
- where: packages/ui/src/components/PatternPicker/PatternPicker.tsx:150 (pick)
- scenario: Display a hatch with a custom line width and background, then click the pressed Hatch swatch → the handler re-seeds hatch and drops both settings. Selecting the current kind should keep that paint.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: selected tile goes through the replacement path
- confidence: sure

## A disabled PaintField can be announced as enabled
- where: packages/ui/src/components/PaintField/PaintField.tsx:88 (PaintField)
- scenario: Render a PaintField with disabled and a reason so it stays keyboard reachable → the trigger is visually dimmed and its popover cannot open, but the button has no disabled accessibility state. A screen reader user hears an actionable button which does nothing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: reachable disabled state is only expressed as a styling attribute
- confidence: sure

## The all-caps Powerline story omits concave chevron
- where: packages/ui/src/components/Powerline/Powerline.stories.tsx:42 (EveryCapInOneRow)
- scenario: Open EveryCapInOneRow → it shows the first seven caps and an end badge but never shows concave-chevron, the last defined cap. The end badge already follows the mapped caps, so the last cap has a place to meet it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: slice drops the last cap before rendering
- confidence: sure

## Files read

packages/ui/src/components/PaintField/PaintEditorPopover.tsx
packages/ui/src/components/PaintField/PaintField.module.css
packages/ui/src/components/PaintField/PaintField.stories.module.css
packages/ui/src/components/PaintField/PaintField.stories.tsx
packages/ui/src/components/PaintField/PaintField.tsx
packages/ui/src/components/PaintField/index.ts
packages/ui/src/components/PaintInput/PaintInput.module.css
packages/ui/src/components/PaintInput/PaintInput.stories.tsx
packages/ui/src/components/PaintInput/PaintInput.tsx
packages/ui/src/components/PaintInput/index.ts
packages/ui/src/components/PaintInput/paintKindEditor.tsx
packages/ui/src/components/PatternPicker/PatternPicker.module.css
packages/ui/src/components/PatternPicker/PatternPicker.stories.tsx
packages/ui/src/components/PatternPicker/PatternPicker.tsx
packages/ui/src/components/PatternPicker/index.ts
packages/ui/src/components/PatternPicker/readImageFile.ts
packages/ui/src/components/Plot2D/Plot2D.module.css
packages/ui/src/components/Plot2D/Plot2D.stories.tsx
packages/ui/src/components/Plot2D/Plot2D.tsx
packages/ui/src/components/Plot2D/PlotFrame.tsx
packages/ui/src/components/Plot2D/PlotTicks.tsx
packages/ui/src/components/Plot2D/geometry.ts
packages/ui/src/components/Plot2D/index.ts
packages/ui/src/components/Popover/Popover.module.css
packages/ui/src/components/Popover/Popover.stories.module.css
packages/ui/src/components/Popover/Popover.stories.tsx
packages/ui/src/components/Popover/Popover.tsx
packages/ui/src/components/Popover/PopoverDialog.tsx
packages/ui/src/components/Popover/index.ts
packages/ui/src/components/Powerline/Powerline.module.css
packages/ui/src/components/Powerline/Powerline.stories.tsx
packages/ui/src/components/Powerline/Powerline.tsx
packages/ui/src/components/Powerline/index.ts
packages/ui/src/components/Powerline/slot.ts
packages/ui/src/components/PrefsBar/PrefsBar.stories.module.css
packages/ui/src/components/PrefsBar/PrefsBar.stories.tsx
packages/ui/src/components/PrefsBar/PrefsBar.tsx
packages/ui/src/components/PrefsBar/barCells.tsx
packages/ui/src/components/PrefsBar/barNodes.tsx
packages/ui/src/components/PrefsBar/index.ts
packages/ui/src/components/PrefsSource/PrefsSource.tsx
packages/ui/src/components/PrefsSource/hooks.ts
packages/ui/src/components/PrefsSource/index.ts
packages/ui/src/components/PrefsSource/leafContext.ts
packages/ui/src/components/PrefsSource/rendererOf.ts
packages/ui/src/components/PrefsSource/types.ts

<!-- done: 21 findings, files read: 46 -->

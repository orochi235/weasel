## Translucent paint covers the swatch without a checker behind it
- where: packages/ui/src/components/PaintField/PaintField.tsx:95 (PaintField)
- scenario: Show a fully transparent solid or gradient. The inline background replaces the entire CSS background, and the checker is only used for empty or mixed values. The transparent paint blends into the surrounding control instead of revealing the checker. The inherited swatch uses the same inline shorthand.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PaintField/PaintField.module.css, packages/ui/src/components/PaintInput/PaintInput.tsx, packages/ui/src/components/PaintInput/PaintInput.module.css
- size: function
- cause: preview replaces the background layers
- confidence: sure

## Solid recoloring and cancellation round the starting opacity
- where: packages/ui/src/components/PaintInput/PaintInput.tsx:33 (solidFromField)
- scenario: Edit the RGB of a solid at opacity 0.375, or abandon an opacity drag on that solid. ColorField emits the old alpha with the new RGB or the rollback color, but PaintInput rounds it to 0.38 on both paths. A color-only edit should preserve opacity, and cancellation should restore the starting paint.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ColorField/ColorField.tsx
- size: function
- cause: slider quantization applied to every color event
- confidence: sure

## Tile and image picks discard the existing pattern origin and units
- where: packages/ui/src/components/PatternPicker/PatternPicker.tsx:114 (carried)
- scenario: Change a world-aligned hatch with an explicit origin to dots, or replace it with an uploaded image. The new pattern is seeded in bounds units and drops the origin. The pattern jumps and loses alignment even though the picker has no control for either placement property.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: incomplete placement carryover
- confidence: sure

## Clicking the selected tile resets its custom parameters
- where: packages/ui/src/components/PatternPicker/PatternPicker.tsx:148 (pick)
- scenario: Click the already selected hatch on a paint with a custom line width. The button reseeds the hatch and commits it with the default width. The active tile choice should leave the existing hatch unchanged.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: active item is reseeded on click
- confidence: sure

## Resizing an image pattern with an omitted extent can stretch it into a square
- where: packages/ui/src/components/PatternPicker/PatternPicker.tsx:256 (imageSize)
- scenario: Open an image paint with neither width nor height and a 200 by 100 source. The paint uses the source dimensions, but the picker displays L as if the extent were 128 by 128. Picking M writes 64 by 64 instead of 64 by 32.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: square fallback replaces intrinsic dimensions
- confidence: sure

## A pending image upload can apply to a different selected object
- where: packages/ui/src/components/PatternPicker/PatternPicker.tsx:159 (PatternPicker)
- scenario: Start uploading an image on object A, then select object B while keeping the same pattern editor mounted. The completion reads B's value and callback from latest and overwrites B's pattern. PaintInput can reset its memory on a subject change, but it keeps the PatternPicker instance and its in-flight reads.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PaintInput/PaintInput.tsx
- size: function
- cause: asynchronous upload tracks the latest render without tracking edit identity
- confidence: sure

## Plot pointer coordinates drift under CSS transforms and borders
- where: packages/ui/src/components/Plot2D/Plot2D.tsx:159 (Plot2D)
- scenario: Give a 200 by 100 plot `style={{ transform: 'scaleX(2)' }}`, then click a mark at SVG coordinate (20, 50). The painted mark is 40 px from the left, but the rect-based conversion assumes uniform scaling and subtracts a 100 px letterbox offset, returning x = -60. A CSS border likewise shifts the rect origin away from the SVG content origin.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Plot2D/geometry.ts
- size: function
- cause: bounding box used in place of the SVG screen transform
- confidence: sure

## A constant data domain produces invalid SVG mark coordinates
- where: packages/ui/src/components/Plot2D/geometry.ts:37 (modelToPlot)
- scenario: Derive a y range from the minimum and maximum of an all-5 series and use modelToPlot to place the marks. Every y coordinate is NaN from 0/0, so the marks fail to plot at a meaningful position. A constant domain needs a finite position for its only value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero span used as divisor
- confidence: sure

## Unbounded grid divisions can hang plot render
- where: packages/ui/src/components/Plot2D/PlotFrame.tsx:12 (PlotGrid)
- scenario: Derive divisions from a span divided by a user-entered step and receive Infinity when the step is zero. Render keeps pushing fractions until the tab runs out of memory or the array overflows. Large finite counts also block or exhaust the tab.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unchecked count drives synchronous allocation
- confidence: sure

## Inside y-axis labels lose alignment when font size changes
- where: packages/ui/src/components/Plot2D/PlotTicks.tsx:53 (useLabelWidth)
- scenario: Change the plot's font size through its style or an ancestor theme after the initial fonts have loaded, while keeping the same tick text. The right-aligned labels still use the old widest width. Growing the font moves the widest label past its left gap, potentially outside the plot.
- evidence: read
- severity: low
- fix:
- size: function
- cause: width measurement depends on text changes alone after initial font load
- confidence: sure

## Replacing an active portal frame leaves the popover targeting a detached node
- where: packages/ui/src/components/Popover/Popover.tsx:38 (Popover)
- scenario: Render into a positioned portal container and let its owner clear auxiliary DOM children when refreshing the host, keeping the container element and Popover mounted. mountOverlayFrame can reattach a removed frame when called, but Popover only calls it on container identity changes. Reopening keeps using the detached frame and produces an invisible popover.
- evidence: read
- severity: low
- fix:
- size: function
- cause: frame attachment memoized by container identity
- confidence: sure

## A custom segment's inline cap can trigger a render loop
- where: packages/ui/src/components/Powerline/slot.ts:41 (usePowerlineSegment)
- scenario: Implement a custom segment using `usePowerlineSegment((t, depth) => t * depth)`. The layout effect writes the fresh function into row state, the context update renders the segment again, and the fresh function triggers another write until React hits its update limit.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Powerline/Powerline.tsx
- size: design
- cause: context feedback loop compares cap functions by identity
- confidence: sure

## PrefsBar menu rows stay editable when their group is disabled
- where: packages/ui/src/components/PrefsBar/barNodes.tsx:122 (barNodeChildren)
- scenario: Put a Grid toggle in an `as: 'menu'` group enabled only while an Editing flag is true. Turn Editing off and open the menu. PrefsBar computes the disabled group and child paths, but doesn't pass that state to the menu, and barMenuRoot removes the group's enableIf. Clicking Grid still writes the preference.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PrefsBar/PrefsBar.tsx, packages/ui/src/components/Bar/barMenuRoot.ts
- size: function
- cause: menu construction discards the conditioned group's enabled state
- confidence: sure

## A null preference displays its default while conditions still see null
- where: packages/ui/src/components/PrefsBar/PrefsBar.tsx:134 (barReader)
- scenario: Give a boolean with default true a stored value of null and make a neighboring control depend on that boolean. The main cell uses prefValueOrDefault and displays true. The condition and source readers skip the default for null, so the neighbor stays disabled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source and cell disagree on absent values
- confidence: sure

## A direct cell ignores values that the bar's source reads from a parent entry
- where: packages/ui/src/components/PrefsBar/PrefsBar.tsx:173 (leafCell)
- scenario: Supply values containing `{ view: { grid: false } }` for a `view.grid` checkbox whose default is true. The supported parent-entry lookup used by conditions and ctx.source sees false, but the cell uses an exact dotted-key lookup and shows true. An alias to a field of an object preference has the same mismatch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cell bypasses the bar's path reader
- confidence: sure

## PrefsBar writes a whole mixed object when editing one field
- where: packages/ui/src/components/PrefsBar/PrefsBar.tsx:177 (leafCell)
- scenario: Mark an object preference such as `stroke` mixed, then edit `stroke.width` in the bar's editor. The bar supplies no setValueAt, so objectFieldContext derives a whole object from the absent common value and writes it at `stroke`. Existing per-target settings such as join and dash can be overwritten. A mixed flag for only `stroke.width` is also ignored because the context lacks mixedAt.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mixed-object context omits field-level reads and writes
- confidence: sure

## An alias-path renderer is skipped when paired flags fuse
- where: packages/ui/src/components/PrefsBar/barCells.tsx:42 (barCells)
- scenario: Make `toolbar.bold` an alias into a paired toggle run, and supply a custom renderer keyed by `toolbar.bold`. The cell's render callback checks the alias path, but renderCells checks the target path before deciding to fuse flags. The built-in segmented control takes over and the custom renderer never runs.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/cells.tsx
- size: function
- cause: fusion and rendering consult different override keys
- confidence: sure

## The bar's source permits custom resets of disabled settings
- where: packages/ui/src/components/PrefsBar/PrefsBar.tsx:158 (barSource)
- scenario: Use a custom reset control that calls ctx.source.reset for a group containing an edited, conditionally disabled preference. The reset planner checks source.stateAt before writing. The bar reports every path enabled, so the reset overwrites even the disabled preference.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source exposes unconditional status despite computed conditions
- confidence: sure

## Nested action buttons ignore a field's activeIf
- where: packages/ui/src/components/PrefsBar/PrefsBar.tsx:190 (leafCell)
- scenario: Put an action field with activeIf inside an object preference and open that preference from the bar. Even when the condition holds, the field's context has no active state because objectFieldContext consults activeAt, which the bar omitted.
- evidence: read
- severity: low
- fix:
- size: line
- cause: computed action state passed only for top-level leaves
- confidence: sure

## Recent colors omit opacity from the solid paint actually applied
- where: packages/ui/src/components/PaintInput/PaintInput.tsx:242 (appliedColor)
- scenario: Have onChange return the applied solid `{ color: '#ff0000', opacity: 0.5 }` after clamping a color pick. The recent-colors store receives opaque red because appliedColor extracts only the color string. Selecting the recent swatch then uses a different alpha from the applied paint.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stored paint opacity omitted when reporting the applied color
- confidence: sure

## Built-in tile paints have no preview in the closed paint field
- where: packages/ui/src/components/PaintField/PaintField.tsx:77 (PaintField)
- scenario: Set a field to a blue hatch or dots paint. Its text names the tile, but paintPreviewCss returns undefined for built-in tiles, so the swatch uses the same empty checker as no paint and never shows the color or pattern. An inherited tile has the same problem in the editor.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PaintInput/PaintInput.tsx
- size: function
- cause: preview path has no built-in tile renderer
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

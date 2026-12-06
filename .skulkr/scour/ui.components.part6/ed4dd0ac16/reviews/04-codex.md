## Pattern choices bypass the paint kind allowlist
- where: packages/ui/src/components/PaintInput/PaintInput.tsx:305 (PaintBody)
- scenario: Open a PaintInput with kinds=['solid','dots'] and select Pattern. The editor offers every tile and image upload, and choosing Hatch emits a hatch paint outside the configured kinds. If the allowlist changes from hatch to dots while a hatch is remembered, the Pattern segment can also restore the excluded hatch.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PatternPicker/PatternPicker.tsx
- size: design
- cause: family children and remembered paints bypass the allowlist
- confidence: sure

## Pattern uploads can overwrite a different selected object's paint
- where: packages/ui/src/components/PatternPicker/PatternPicker.tsx:159 (PatternPicker)
- scenario: Start a slow image upload while editing one patterned object, then select a second patterned object without remounting the editor. The read remains current and invokes the second object's callback with the first object's upload.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PaintInput/PaintInput.tsx
- size: function
- cause: asynchronous file reads lack subject identity
- confidence: sure

## Changing tile designs resets world anchoring
- where: packages/ui/src/components/PatternPicker/PatternPicker.tsx:114 (carried)
- scenario: Edit a world-anchored hatch and select dots. The new paint uses the seed's bounds anchoring, so the texture moves with the object even though the picker only changed the tile design.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: replacement carries transform and opacity but drops units
- confidence: sure

## An unbounded grid division count freezes plot rendering
- where: packages/ui/src/components/Plot2D/PlotFrame.tsx:12 (PlotGrid)
- scenario: Pass divisions=Infinity, for example when a caller computes the number of grid lines from a zero interval. Rendering keeps filling the fractions array until it exhausts memory. The plot should reject or bound the count.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unvalidated loop bound
- confidence: sure

## Plot events map to the wrong point on a rotated SVG
- where: packages/ui/src/components/Plot2D/Plot2D.tsx:159 (Plot2D)
- scenario: Apply transform: rotate(180deg) through style. A pointer over a mark at plot (20, 30) in a 400 by 200 view reports (380, 170), so a caller using the supplied coordinates acts on the opposite side of the plot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: coordinate conversion uses the bounding box instead of the SVG screen transform
- confidence: sure

## Popover can leave an overlay frame after an uncommitted render
- where: packages/ui/src/components/Popover/Popover.tsx:38 (Popover)
- scenario: Render a popover into a positioned persistent container in a concurrent subtree that suspends and is discarded. The memo appends the frame during render, so the host gains a DOM child even though the popover never commits.
- evidence: read
- severity: low
- fix:
- size: function
- cause: DOM mutation in render
- confidence: sure

## An inline cap function can send Powerline into a render loop
- where: packages/ui/src/components/Powerline/slot.ts:45 (usePowerlineSegment)
- scenario: A custom segment calls usePowerlineSegment with an inline edge-profile function. After each render its layout effect reports a new function, the row updates state and republishes context, and the segment creates another function. React eventually throws a maximum update depth error.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Powerline/Powerline.tsx
- size: design
- cause: context feedback depends on function identity
- confidence: sure

## PrefsBar conditions can read a different value from the visible control
- where: packages/ui/src/components/PrefsBar/PrefsBar.tsx:173 (leafCell)
- scenario: With a number leaf at view.spacing defaulting to 8, pass {view: {spacing: 16}}. The bar's condition reader and the renderer's source return 16, but the cell shows 8 and its update callback derives from 8.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cell reads only exact keys while the bar reader also resolves nested values
- confidence: sure

## Disabled PrefsBar menu groups still offer editable items
- where: packages/ui/src/components/PrefsBar/barNodes.tsx:122 (barNodeChildren)
- scenario: Put a boolean inside an as:'menu' group with enableIf tied to an off setting. The condition pass marks the group and child disabled. The bar does not pass that status to the menu and barMenuRoot strips the group's enableIf, so the user can open the menu and change the boolean.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PrefsBar/PrefsBar.tsx
- size: function
- cause: menu rendering drops inherited enable status
- confidence: sure

## Mixed preference paths become concrete values in menus
- where: packages/ui/src/components/PrefsBar/PrefsBar.tsx:72 (PrefsBar)
- scenario: A bar's menu contains a Grid boolean whose path is in mixed and whose representative value is true. A normal bar cell reports the disagreement. The menu receives true through its reader, marks Grid checked, and the next click derives from that representative value.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarMenu.tsx, packages/routing/src/menus/resolveMenu.ts
- size: design
- cause: menu sources omit mixed readings
- confidence: sure

## Translucent PaintField previews hide the transparency checker
- where: packages/ui/src/components/PaintField/PaintField.tsx:93 (PaintField)
- scenario: Display a semi-transparent solid. Its inline background shorthand replaces the stylesheet background, and the checker class only declares a custom property. The chip shows the paint composited over the trigger background instead of a checker.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PaintField/PaintField.module.css
- size: function
- cause: preview and checker are drawn as mutually exclusive backgrounds
- confidence: sure

## Editing a solid's hue rounds its original opacity
- where: packages/ui/src/components/PaintInput/PaintInput.tsx:33 (solidFromField)
- scenario: Set a solid with opacity 0.333 and change only the RGB color. ColorField preserves the displayed alpha byte, but the paint conversion rounds it to 0.33 and commits that opacity too. Precise opacity already present on the paint should survive the RGB-only edit.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ColorField/ColorField.tsx
- size: function
- cause: percent rounding shared by color and opacity edits
- confidence: sure

## Descending explicit ticks give formatters a negative distance
- where: packages/ui/src/components/Plot2D/PlotTicks.tsx:36 (resolveTicks)
- scenario: Give a reversed axis explicit tick values [100, 50, 0]. A formatter receives ctx.step=-50 although its contract is a distance and generated ticks on the same axis report a positive step.
- evidence: read
- severity: low
- fix:
- size: line
- cause: signed difference used as spacing
- confidence: sure

## Inside y tick labels keep their old alignment after a font-size change
- where: packages/ui/src/components/Plot2D/PlotTicks.tsx:57 (useLabelWidth)
- scenario: Increase the plot's font size through a theme or class change after fonts are ready, keeping the tick text unchanged. The cached width is still that of the smaller text, so the widest right-aligned label can extend past the left edge despite inside placement.
- evidence: read
- severity: low
- fix:
- size: function
- cause: text measurement invalidates on label text only
- confidence: sure

## PrefsSource leaf contexts omit the unset flag for missing values
- where: packages/ui/src/components/PrefsSource/leafContext.ts:13 (sourceLeafContext)
- scenario: Use loneLeafContext with an undefined number and a schema default of 12. Its record source reports an agreed missing value, but the returned context omits unset, leaving a renderer that relies on that flag free to show 12 as though it were held.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unset is never derived from the reading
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

<!-- done: 15 findings, files read: 46 -->

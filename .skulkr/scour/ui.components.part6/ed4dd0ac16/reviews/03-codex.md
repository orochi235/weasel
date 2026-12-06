## Translucent paints cover the checker with a transparent background
- where: packages/ui/src/components/PaintField/PaintField.tsx:95 (PaintField)
- scenario: Show a 50% opaque red fill in a property row → the swatch blends into the surrounding surface because its inline background replaces the checker. The inherited swatch does the same. Both should show the checker through the paint.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PaintField/PaintField.module.css, packages/ui/src/components/PaintInput/PaintInput.tsx, packages/ui/src/components/PaintInput/PaintInput.module.css
- size: function
- cause: paint and checker use mutually exclusive backgrounds
- confidence: sure

## Subject NaN puts PaintInput in a render loop
- where: packages/ui/src/components/PaintInput/PaintInput.tsx:148 (PaintInput)
- scenario: Pass a numeric subject derived from parsing an empty identifier → NaN compares unequal to the subject just stored, so every render calls setHeld until React throws. A stable subject value should stabilize the editor.
- evidence: read
- severity: low
- fix:
- size: line
- cause: non-reflexive equality in a render-phase state update
- confidence: sure

## A family switch can discard gradient stops even when its target supports them
- where: packages/ui/src/components/PaintInput/PaintInput.tsx:188 (PaintInput)
- scenario: Register a gradient kind with fromStops and a family whose ID differs from its member IDs, then switch to its segment from a linear gradient → withPaintKind looks up the family ID, fails to find a kind, and the seed path drops the original stops and opacity. The selected family's first allowed kind should receive the conversion.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: family ID passed to a kind lookup
- confidence: sure

## A Pattern segment can write kinds excluded by the kinds filter
- where: packages/ui/src/components/PaintInput/PaintInput.tsx:305 (PaintBody)
- scenario: Use kinds={['solid', 'dots']} and choose Pattern, then Hatch or upload an image → the body still offers all tile kinds and image upload, and commits the excluded kind. Restricting the registered kinds offered for editing should also constrain choices inside their shared segment.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PatternPicker/PatternPicker.tsx
- size: design
- cause: kind filtering stops at the family segment
- confidence: sure

## An outstanding image upload can overwrite another subject's paint
- where: packages/ui/src/components/PatternPicker/PatternPicker.tsx:161 (upload)
- scenario: Start an asynchronous upload on one shape, then select another shape that also has a pattern while the same PaintInput remains mounted with a new subject → the upload resolves into the second shape using its latest callback and transform. The outstanding upload should be retired on subject changes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PaintInput/PaintInput.tsx
- size: function
- cause: subject invalidates kind memory alone
- confidence: sure

## Resizing a source-sized rectangular image makes its tile square
- where: packages/ui/src/components/PatternPicker/PatternPicker.tsx:256 (imageSize)
- scenario: Edit an existing 400×200 image paint with neither extent specified, then select M → the picker writes 64×64 even though the prior tile uses the source's 2:1 proportions and size changes are proportional for uploads. The missing extents should resolve against the source dimensions.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: square fallback replaces intrinsic dimensions
- confidence: sure

## Picking a new tile changes its placement as well as its texture
- where: packages/ui/src/components/PatternPicker/PatternPicker.tsx:114 (carried)
- scenario: Change a local hatch at an explicit origin to dots → the new tile loses that origin and uses bounds units, so the texture jumps relative to the shape even though the tile controls never edit placement.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: replacement preserves transform and opacity but drops origin and units
- confidence: sure

## An unbounded grid division count freezes rendering
- where: packages/ui/src/components/Plot2D/PlotFrame.tsx:12 (PlotGrid)
- scenario: Derive divisions from a user-entered interval as Math.floor(span / interval) and enter zero → Infinity drives an unbounded synchronous loop allocating fractions. Invalid or impractically large counts should be rejected or bounded before iteration.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unchecked prop used as allocation loop bound
- confidence: sure

## Plot2D reports incorrect pointer coordinates with CSS borders
- where: packages/ui/src/components/Plot2D/Plot2D.tsx:160 (Plot2D)
- scenario: Style a 200×100 plot with a 4px border. A pointer at the actual drawing area's upper-left corner maps to a nonzero SVG x because the bounding client rect includes the border and the inferred viewBox scale uses that larger rectangle. Mapping should follow the actual SVG screen transform.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Plot2D/geometry.ts
- size: function
- cause: border-box dimensions treated as the SVG viewport
- confidence: sure

## Plot2D forwards inert as a boolean that React 18 drops
- where: packages/ui/src/components/Plot2D/Plot2D.tsx:130 (Plot2D)
- scenario: Mount a plot with inert and a focusable mark in an app on React 18, which the UI package supports → React drops the unrecognized boolean attribute and the mark remains tabbable. The DOM subtree should become inert.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: boolean DOM attribute used before React supports it
- confidence: sure

## A hidden plot can keep an unmeasured y-label column after it becomes visible
- where: packages/ui/src/components/Plot2D/PlotTicks.tsx:56 (useLabelWidth)
- scenario: Mount an inside-labeled plot in a CSS-hidden tab, then reveal it after fonts are ready without changing tick strings → the hidden SVG initially measures zero, and the effect does not run again. Labels of different widths remain left-aligned instead of sharing the promised right edge.
- evidence: read
- severity: low
- fix:
- size: function
- cause: measurement invalidation omits visibility and layout changes
- confidence: sure

## A caller boundary and a positioned popover frame use different coordinate spaces
- where: packages/ui/src/components/Popover/Popover.tsx:56 (Popover)
- scenario: Open a popover inside a portal host drawn at 2× and pass a boundaryElement inside that host → the trigger uses frame-local coordinates while the boundary retains its client-space rect, so flipping or clipping can be computed against the wrong edge. Both measurements should use the frame's coordinate system.
- evidence: read
- severity: medium
- fix: packages/ui/src/overlays/overlayFrame.ts
- size: design
- cause: custom boundary bypasses frame conversion
- confidence: likely

## A custom Powerline segment can drive an infinite layout update cycle
- where: packages/ui/src/components/Powerline/slot.ts:46 (usePowerlineSegment)
- scenario: In a custom segment, call usePowerlineSegment with an inline edge-profile function → the layout effect reports a new function identity, the row rerenders all consumers, and the custom segment generates another identity until React throws for maximum update depth. A supported custom profile should settle without requiring undocumented memoization.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Powerline/Powerline.tsx
- size: design
- cause: render-created cap identity is fed back into ancestor state
- confidence: sure

## PrefsBar can display a default while conditions and the source read a stored value
- where: packages/ui/src/components/PrefsBar/PrefsBar.tsx:173 (leafCell)
- scenario: Pass values={ { view: { grid: false } } } with a view.grid leaf defaulting to true. The condition reader explicitly supports reading that parent entry, so conditions and ctx.source report false, but the Grid control shows true and its updater starts from true. These paths should use the same stored reading.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: direct flat lookup bypasses the bar's shared fallback reader
- confidence: sure

## A cleared value can drive a different condition result from the displayed control
- where: packages/ui/src/components/PrefsBar/PrefsBar.tsx:134 (barReader)
- scenario: Set a non-paint boolean with default true to null. The field displays true through prefValueOrDefault but a condition requiring true sees null. Conversely, a missing clearable leaf can feed its schema default to a condition while its control displays no value. The condition reader should share the leaf's absence rules.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback tests only undefined and uses a reader with different clearable semantics
- confidence: sure

## A disabled menu group can still edit its preferences
- where: packages/ui/src/components/PrefsBar/barNodes.tsx:121 (barNodeChildren)
- scenario: Show an as: 'menu' group whose enableIf fails, containing a Grid flag with no condition of its own. PrefsBar computes disabled paths, but BarMenu gets none of them and barMenuRoot removes the group's enableIf. The menu opens with a live Grid row that can write through the failed condition.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PrefsBar/PrefsBar.tsx, packages/ui/src/components/Bar/barMenuRoot.ts
- size: design
- cause: menu subtree reconstruction drops inherited enablement
- confidence: sure

## A mixed flag in a PrefsBar menu is shown as checked or unchecked
- where: packages/ui/src/components/PrefsBar/PrefsBar.tsx:72 (PrefsBar)
- scenario: Put a true/false setting shared by several selected shapes under an as: 'menu' group and mark its path mixed. An inline control shows the disagreement, but the menu reads the representative value or default and shows one ordinary check state. Opening the menu should preserve the mixed state.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarMenu.tsx, packages/routing/src/menus/resolveMenu.ts, packages/routing/src/menus/valueRows.ts
- size: design
- cause: menu source drops mixed paths
- confidence: sure

## A renderer keyed by a paired alias path is skipped
- where: packages/ui/src/components/PrefsBar/barCells.tsx:41 (barCells)
- scenario: Pair two toggle leaves whose underlying paths differ from their bar alias paths, and provide a custom renderer keyed by one displayed alias path. leafCell would call the override using that key, but renderCells classifies the aliased toggle using ctx.path, the target path, so it fuses the control and never invokes the override.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/cells.tsx, packages/ui/src/components/PrefsBar/PrefsBar.tsx
- size: function
- cause: fusion and rendering look up overrides under different keys
- confidence: sure

## PrefsBar's source permits resets that the bar conditions disable
- where: packages/ui/src/components/PrefsBar/PrefsBar.tsx:158 (barSource)
- scenario: In a custom cell, call ctx.source.reset on a modified setting currently disabled by enableIf. The reset planner consults stateAt to skip disabled paths, but the bar says every path is enabled and writes the default. A reset should honor the same hold as the field.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source replaces computed conditions with unconditional free status
- confidence: sure

## Changing only solid RGB can round its existing opacity to zero
- where: packages/ui/src/components/PaintInput/PaintInput.tsx:320 (PaintBody)
- scenario: Open a solid whose opacity is one alpha byte (1/255), then choose a different RGB color without touching the opacity slider. ColorField preserves the alpha byte, but PaintInput applies whole-percent rounding to the color commit, writes opacity 0, and the fill disappears. RGB edits should retain the prior opacity.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ColorField/ColorField.tsx
- size: function
- cause: slider quantization also applied to RGB edits
- confidence: sure

## Clicking the already selected tile discards its custom parameters
- where: packages/ui/src/components/PatternPicker/PatternPicker.tsx:148 (pick)
- scenario: Edit a hatch with lineWidth: 3 and click the highlighted Hatch again. The picker rebuilds it from a generic seed without lineWidth, changing the appearance even though the selected tile kind stayed the same.
- evidence: read
- severity: low
- fix:
- size: line
- cause: current tile is reseeded on re-selection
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

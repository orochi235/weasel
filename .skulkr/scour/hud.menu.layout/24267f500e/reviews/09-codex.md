## An open panel keeps measurements from the previous text engine
- where: packages/hud/src/menu/placePanels.ts:63 (createPlacer)
- scenario: Open a menu before registering a shaper that changes its label advances, then redraw with the same entries, font, theme and canvas. The text width cache invalidates on textEngineGeneration(), but the placer still returns the original column widths and rect. The panel should measure again against the engine that draws its text.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/menuWidget.ts
- size: line
- cause: placement cache ignores text engine generation
- confidence: sure

## Trailing spaces can move the edit caret outside the panel
- where: packages/hud/src/menu/valueRows.ts:147 (fieldLine)
- scenario: In a left-to-right HUD text row, type several spaces at the end of “Hello”. typedLine puts trailing spaces past the right-aligned ink. The computed caret crosses the panel's right edge, but fieldLine only slides right when the caret crosses the left edge. The clip then hides the caret while the user is still typing. The field should scroll to keep the caret visible at either edge.
- evidence: read
- severity: medium
- size: function
- cause: horizontal scrolling checks only the edge next to the label
- confidence: sure

## Locale overrides affect number drawing but not value-cell sizing
- where: packages/hud/src/menu/valueRows.ts:31 (numberCell)
- scenario: Give a HUD menu an explicit locale different from the browser's and a number row with a display that produces a wider localized value, such as a grouped number with an additional grouping separator. The cell and panel are sized with the default locale, while numberCommands formats with the override and can ellipsize the initial value or a finite endpoint the cell was meant to fit.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/placePanels.ts, packages/hud/src/menu/panelCommands.ts, packages/hud/src/menu/menuWidget.ts, packages/hud/src/menu/chipRepeat.ts
- size: design
- cause: locale stops at drawing instead of reaching shared number measurement
- confidence: sure

## A wide HUD menu can put its value controls outside the canvas
- where: packages/hud/src/menu/placePanels.ts:85 (createPlacer)
- scenario: Open a menu with a number row after narrowing the canvas below the menu's intrinsic width, for example when the same menu has a long layer name in another row. The unbounded measurement still sets the panel width. Placement can put its left edge at zero but cannot bring its far edge inside the canvas, so the right-aligned step chips can be unreachable. The layout and controls should fit the available width.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/panelCommands.ts, packages/hud/src/menu/valueRows.ts, packages/hud/src/menu/chipRepeat.ts
- size: design
- cause: constrains panel height only
- confidence: sure

## A resize or font load resets the scroll of every open level
- where: packages/hud/src/menu/placePanels.ts:66 (createPlacer)
- scenario: Scroll a long menu to a lower row and open its submenu, then resize the canvas slightly or let a font face finish loading. The open stack stays intact but all placed levels are discarded and rebuilt at scroll zero. The parent row can disappear while its submenu remains open. Preserve the scroll of surviving levels, clamping it to their new ranges.
- evidence: read
- severity: medium
- size: function
- cause: the same cached record owns both layout and scroll
- confidence: sure

## Selection collapse loses the visual side of a mixed-direction anchor
- where: packages/hud/src/menu/textEdit.ts:174 (moveFor)
- scenario: In the existing bidi fixture's “abשם”, click the right end (offset 2 with onNext), then press Shift+Left to select ש. Right should collapse to the original right end. The edit keeps only anchor offset 2, whose default side is after b on the left of the Hebrew run, so Right collapses to the current caret in the middle instead.
- evidence: read
- severity: medium
- size: design
- cause: the caret retains bidi affinity but the selection anchor loses it
- confidence: sure

## Disabling a text row mid-edit leaves a live editor that discards its draft
- where: packages/hud/src/menu/textEdit.ts:298 (createTextEditor.follow)
- scenario: Start editing a text row and redraw the open menu with that same row disabled. follow attaches the draft to the disabled entry, which leaveHidden still recognizes as visible. The disabled row keeps displaying the active caret and taking keys. Enter ends the edit but the controller rejects the write. The edit should end when the replacement disables the row.
- evidence: read
- severity: medium
- size: function
- cause: edit migration checks entry kind but ignores disabled state
- confidence: sure

## Number truncation switches away from the supplied text measurement
- where: packages/hud/src/menu/valueRows.ts:96 (numberCommands)
- scenario: A menu supplies its own TextMeasure that gives a long stepped value a width larger than the cell. numberCommands detects overflow with that measure, but ellipsize can return the full string because the built-in font measure estimates it smaller. The overflow branch should choose a prefix using the same measurement that found the overflow.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/textWidth.ts
- size: function
- cause: fit check and truncation use different measurement functions
- confidence: sure

## Files read

packages/hud/src/menu/placePanels.ts
packages/hud/src/menu/segments.ts
packages/hud/src/menu/textEdit.ts
packages/hud/src/menu/textWidth.ts
packages/hud/src/menu/typedLine.ts
packages/hud/src/menu/valueRows.ts

<!-- done: 8 findings, files read: 6 -->

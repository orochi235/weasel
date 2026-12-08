## Adding a sheet header action remounts its inline control
- where: packages/ui/src/components/MotifFrame/motifs/sheet.tsx:27 (sheet)
- scenario: Render a titled sheet with a focused uncontrolled inline input, then supply a Save action when the form becomes dirty. The heading moves under a new wrapper, so React remounts the input, losing focus and the draft value. The existing control should retain its state when a sibling slot changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: conditional heading reparenting
- confidence: sure

## A rule with only a disclosure control reserves almost no heading height
- where: packages/ui/src/components/MotifFrame/motifs/rule.tsx:24 (rule)
- scenario: Supply a normal disclosure button in twisty with no title or inline content. The central span contains only the absolutely positioned twisty, so only the one-pixel rules size the heading row. The button overhangs the frame and can overlap the first body control instead of getting its own row.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/rule.module.css
- size: function
- cause: out-of-flow control with no in-flow height
- confidence: sure

## Stereo applies label clearance even when the label bar is absent
- where: packages/ui/src/components/MotifFrame/motifs/stereo.module.css:111 (side-specific body rules)
- scenario: Use an untitled stereo frame with no heading controls. The renderer omits the bar, but data-side still adds a transparent border on that side of the body, making its contents shift as side changes despite there being no bar to clear.
- evidence: read
- severity: low
- fix:
- size: line
- cause: clearance keyed only to side
- confidence: sure

## Long unbroken tab titles escape the colored tab
- where: packages/ui/src/components/MotifFrame/motifs/tab.module.css:42 (.text)
- scenario: Put a long asset filename without spaces in the tab title of a narrow inspector. The tab's outer width is capped, but its flex title child keeps its min-content width, so the visible text runs past the colored background and can overflow the inspector.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: uncapped flex child min-content width
- confidence: sure

## A tinted Platinum titlebar retains the old label background
- where: packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:55 (.label)
- scenario: In dark Platinum, give a titlebar frame a light tint such as white. The strip switches to white with black text, but the title itself is painted over Platinum's unchanged #2c2c2c patch. The black title has very low contrast against the patch instead of the contrast computed for the tint.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: tint override omits label patch
- confidence: sure

## Gradient titlebars drop their muted foreground color
- where: packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:26 (.strip)
- scenario: Use Platinum's gradient titlebar with a frame-level low emphasis and a ghost Button action. The muted foreground mixes the ink with a gradient, which is invalid as a color. The button's color declaration becomes invalid at computed-value time and inherits the regular ink instead of rendering muted.
- evidence: read
- severity: low
- fix:
- size: line
- cause: gradient substituted into color-mix
- confidence: sure

## Tab and stereo heading actions can inherit foregrounds that disappear against the tint
- where: packages/ui/src/components/MotifFrame/motifs/tab.module.css:33 (.label)
- scenario: On a light theme, place a ghost Button action on a black-tinted tab or stereo bar. The title inherits the calculated white ink, but the button explicitly reads --wzl-fg and stays nearly black on the black background. A heading action should be legible on the same surface as the title.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/stereo.module.css
- size: line
- cause: bar ink does not reach foreground tokens
- confidence: sure

## Updating a rule's actions can reset a mounted heading control
- where: packages/ui/src/components/MotifFrame/motifs/rule.tsx:38 (rule)
- scenario: With a titled rule and an uncontrolled inline input, add an action after the user edits the input. React replaces the direct heading with a headRow containing a new heading, so the input remounts and loses its text and focus. Adding an action should leave the input mounted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: conditional heading reparenting
- confidence: sure

## Rule headings expose decorative lines as separators
- where: packages/ui/src/components/MotifFrame/motifs/rule.tsx:26 (rule)
- scenario: Navigate a stack of default groups with a screen reader in browse mode. Each heading inserts two semantic separators around its title even though both lines ornament the same heading and mark no thematic breaks.
- evidence: read
- severity: low
- fix:
- size: line
- cause: decorative rules use exposed hr semantics
- confidence: sure

## Stereo swaps physical edges under CSS direction overrides
- where: packages/ui/src/components/MotifFrame/motifs/stereo.module.css:20 (RTL side rules)
- scenario: Put stereo({ side: 'left' }) inside an LTR document's inspector styled with direction: rtl. The flex row follows computed RTL, while :dir(rtl) follows document directionality and does not match. The bar appears on the right and its extra body inset is still on the left.
- evidence: read
- severity: low
- fix:
- size: function
- cause: semantic direction differs from computed CSS direction
- confidence: sure

## Horizontal stereo bars let long localized titles escape the frame
- where: packages/ui/src/components/MotifFrame/motifs/stereo.module.css:48 (.bar)
- scenario: Render a top stereo bar in a 200px inspector with a title such as “Audio output and monitoring configuration” and a trailing action. The non-wrapping title keeps its full intrinsic width and pushes the action past the frame. The heading should fit its owning frame and keep its action available.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: non-wrapping label keeps its automatic minimum width
- confidence: sure

## A well's inline control sits beside the title instead of at the heading's far end
- where: packages/ui/src/components/MotifFrame/motifs/well.module.css:40 (.title)
- scenario: Render a wide settings well with a short title and an inline switch. The title element grows to fill the row, but its children are packed at the start. The switch sits immediately after the short title instead of at the far end as described by the stylesheet, so switches in neighboring wells shift with title length.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/well.tsx
- size: function
- cause: growing wrapper leaves its children start-aligned
- confidence: sure

## The disabled prop documentation promises an input block the frame does not apply
- where: packages/ui/src/components/MotifFrame/types.ts:105 (MotifFrameProps)
- scenario: Use a native body button inside a disabled MotifFrame based on the documented “takes no input” behavior. The frame only adds a data attribute and dims the title, so the button remains focusable and its handler still runs. The prop documentation should describe the actual scope and say who disables the body.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: documentation conflates disabled styling with input suppression
- confidence: sure

## Empty React child lists create phantom titles and heading rows
- where: packages/ui/src/components/MotifFrame/root.ts:21 (drawn)
- scenario: Pass title={selected.map(renderLabel)} when no items are selected. React paints no title content, but drawn([]) is true, so MotifFrame assigns a group with an empty name and the motif draws an empty title wrapper. An empty mapped actions list likewise reserves a heading row in an otherwise untitled frame.
- evidence: read
- severity: low
- fix:
- size: function
- cause: empty arrays classified as visible content
- confidence: sure

## Files read

packages/ui/src/components/MotifFrame/motifs/rule.tsx
packages/ui/src/components/MotifFrame/motifs/sheet.module.css
packages/ui/src/components/MotifFrame/motifs/sheet.tsx
packages/ui/src/components/MotifFrame/motifs/stereo.module.css
packages/ui/src/components/MotifFrame/motifs/stereo.tsx
packages/ui/src/components/MotifFrame/motifs/tab.module.css
packages/ui/src/components/MotifFrame/motifs/tab.tsx
packages/ui/src/components/MotifFrame/motifs/titlebar.module.css
packages/ui/src/components/MotifFrame/motifs/titlebar.tsx
packages/ui/src/components/MotifFrame/motifs/well.module.css
packages/ui/src/components/MotifFrame/motifs/well.tsx
packages/ui/src/components/MotifFrame/root.ts
packages/ui/src/components/MotifFrame/types.ts

<!-- done: 14 findings, files read: 13 -->

## Empty React child arrays create headings and nameless groups
- where: packages/ui/src/components/MotifFrame/root.ts:21 (drawn)
- scenario: Pass `title={items.map(renderTitle)}` with no items. React renders no title text, but the frame gains a group or landmark with an empty accessible name and draws the motif's title chrome. An empty mapped `actions` array alone also produces an empty heading row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Any React child array is treated as visible content.
- confidence: sure

## Adding a sheet header action resets the inline control
- where: packages/ui/src/components/MotifFrame/motifs/sheet.tsx:27 (sheet)
- scenario: Type into an uncontrolled inline input next to a sheet title, then show a Reset action when the input becomes dirty. The title and input move from a direct child of the frame into a new header wrapper, so React remounts the input and discards its value and focus.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/sheet.module.css
- size: function
- cause: Optional header controls change the title's parent element.
- confidence: sure

## Adding a rule header action resets the inline control
- where: packages/ui/src/components/MotifFrame/motifs/rule.tsx:38 (rule)
- scenario: Type into an uncontrolled inline input on a rule heading, then show a Reset action when the input becomes dirty. The heading moves from a direct child of the frame into a new header wrapper. React replaces the input and loses its value and focus.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/rule.module.css
- size: function
- cause: Optional header controls change the title's parent element.
- confidence: sure

## Long stereo titles overflow the frame along the bar
- where: packages/ui/src/components/MotifFrame/motifs/stereo.module.css:48 (.bar)
- scenario: Give a 240px-wide frame a top stereo bar with a multiword title longer than 240px. The label forbids wrapping and has no clipping or truncation, so the text paints beyond the border and can cause horizontal scrolling.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Unbounded nowrap text inside a constrained bar.
- confidence: sure

## An untitled stereo frame reserves padding for a missing bar
- where: packages/ui/src/components/MotifFrame/motifs/stereo.module.css:111 (.stereo side-specific body borders)
- scenario: Remove the title from a left-side stereo frame with no heading controls. The bar disappears, but the body still has the extra transparent left border intended to separate content from the bar. The same extra inset persists on the selected edge for all four sides.
- evidence: read
- severity: low
- fix:
- size: line
- cause: The bar-side inset depends on the configured side alone.
- confidence: sure

## Long unbroken tab titles spill past the colored tab
- where: packages/ui/src/components/MotifFrame/motifs/tab.module.css:41 (.text)
- scenario: Use a long filename without spaces as the title in a narrow inspector. The tab respects its width cap, but the text flex item retains its min-content width and overflows the colored background and frame.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: The title's automatic minimum width preserves unbreakable text.
- confidence: sure

## Gradient titlebars break the muted foreground color
- where: packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:26 (.strip)
- scenario: Use the Win9x theme's gradient titlebar and give the frame low emphasis. `emphasisStyle` resolves low emphasis to `--wzl-fg-muted`, which supplies a gradient as an argument to `color-mix()`. A header control using that emphasis gets an invalid color value and falls back through the cascade instead of receiving the strip's muted ink.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: A background hook that accepts images is reused as a color operand.
- confidence: sure

## A tint can make Platinum titlebar text disappear against its label patch
- where: packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:55 (.label)
- scenario: Use light Platinum with a dark navy tint on a titlebar frame. The tint switches the title ink to white, but the label keeps Platinum's light surface patch behind the letters. The title loses contrast even though the strip is painted navy.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: The tinted strip overrides the ink and strip fill without adjusting the label's background.
- confidence: sure

## A well's inline control stays next to short titles instead of reaching the far end
- where: packages/ui/src/components/MotifFrame/motifs/well.module.css:41 (.title)
- scenario: Put an inline checkbox next to a short title in a wide well. The heading flex item expands, but its two children still pack at the start with a fixed gap. The checkbox sits immediately after the label, contrary to the stylesheet's far-end placement.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/well.tsx
- size: line
- cause: The inline control has no wrapper or flex alignment to absorb the heading's spare width.
- confidence: sure

## A long rule title can push the fold control outside the frame
- where: packages/ui/src/components/MotifFrame/motifs/rule.tsx:28 (rule)
- scenario: Render a collapsible rule frame with a width-filling title in a narrow sidebar. The title occupies the center grid track and the leading rule track can shrink below the fold control's width. The absolutely positioned control still hangs to the left of the title and can land outside the frame or be clipped by the sidebar.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/rule.module.css
- size: function
- cause: The out-of-flow control has no reserved track width.
- confidence: likely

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

<!-- done: 10 findings, files read: 13 -->

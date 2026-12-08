## Adding a sheet header action resets the inline control
- where: packages/ui/src/components/MotifFrame/motifs/sheet.tsx:27 (sheet)
- scenario: A titled sheet has an uncontrolled search input in `inline` and adds a clear button in `actions` when results arrive. The heading moves from a direct child of the frame to a child of the new header wrapper. React remounts the input, clearing its value and focus. Adding an action should preserve the existing input.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/sheet.module.css
- size: function
- cause: conditional heading reparenting
- confidence: sure

## Adding a rule header action resets the inline control
- where: packages/ui/src/components/MotifFrame/motifs/rule.tsx:38 (rule)
- scenario: A titled rule frame has an inline search input and conditionally adds a header action when an item is selected. The heading switches from a direct child to a child of `headRow`, remounting the input and losing its focus and uncontrolled value. The existing input should survive the action changing.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/rule.module.css
- size: function
- cause: conditional heading reparenting
- confidence: sure

## An untitled stereo frame keeps the extra gutter for its absent bar
- where: packages/ui/src/components/MotifFrame/motifs/stereo.module.css:111 (.stereo side gutter rules)
- scenario: An untitled stereo frame without header controls skips the bar, but its content still gets extra padding on the configured bar side through a transparent border. Changing the side moves that extra space even though there is no bar to separate the content from.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: gutter keyed to side alone
- confidence: sure

## A long unbroken title spills out of its folder tab
- where: packages/ui/src/components/MotifFrame/motifs/tab.module.css:41 (.text)
- scenario: A narrow inspector displays a folder tab titled with a long filename with no spaces. The outer label is capped at the row width, but the inner title flex item keeps its min-content width. The text paints beyond the colored tab and over the surrounding UI instead of wrapping or fitting inside the tab.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: automatic flex minimum on title text
- confidence: sure

## A tinted Platinum titlebar keeps the untinted title patch
- where: packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:55 (.label)
- scenario: Under light Platinum, a navy tint switches the title to white but leaves the theme's light-gray label patch behind the letters. The title has very low contrast even though the frame selected white ink to read against navy.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: label patch bypasses tint override
- confidence: sure

## The Win9x titlebar erases the fold mark's plus and minus
- where: packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:22 (.strip)
- scenario: A collapsible PropertyGroup draws in the titlebar motif under Win9x. The strip sets the disclosure lozenge fill to the title ink, which is white. The disclosure sign keeps the theme's white on-accent stroke, so the open and closed marks both look like the same white square.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Disclosure/Disclosure.module.css
- size: line
- cause: disclosure fill overridden without its sign color
- confidence: sure

## Gradient titlebars invalidate the text color of low-emphasis controls
- where: packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:26 (.strip)
- scenario: A Win9x titlebar frame with low emphasis has a link-variant action button. The motif reapplies the low emphasis as `var(--wzl-fg-muted)`, but computes that value by passing the theme's gradient to `color-mix()`. The link color becomes invalid at computed-value time and falls back to inherited color instead of producing muted strip ink.
- evidence: read
- severity: low
- fix:
- size: line
- cause: gradient used as a color-mix operand
- confidence: sure

## A wide inline control can cover a titlebar action
- where: packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:41 (.mid)
- scenario: A narrow inspector titlebar has a wide native select in `inline` and a compact close button in `actions`. The middle flex item can shrink below the select's width, while the select's wrapper cannot shrink and the middle allows visible overflow. Even after the title has clipped to zero, the select extends into the close button's space instead of the controls laying out without overlap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shrinking middle region with inflexible inline content
- confidence: sure

## Empty mapped title content produces a nameless heading and region
- where: packages/ui/src/components/MotifFrame/root.ts:21 (drawn)
- scenario: A caller uses a list of selected item names as the title and sets `role="region"`. When selection clears, the title becomes an empty array. React paints no title content, but `drawn([])` makes the frame emit the region and a heading with an empty title ID target. An empty array should behave like an absent title.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: renderability check ignores empty child collections
- confidence: sure

## An unbroken well title overlaps trailing controls
- where: packages/ui/src/components/MotifFrame/motifs/well.module.css:41 (.title)
- scenario: A narrow settings well uses a long unbroken identifier as the title and has a trailing remove button. The heading can shrink, but its inner title span retains its min-content width and can paint over the remove button. The title should fit or wrap within the space left by the controls.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/well.tsx
- size: line
- cause: unconstrained text flex item inside shrinkable heading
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

<!-- done: 10 findings, files read: 13 -->

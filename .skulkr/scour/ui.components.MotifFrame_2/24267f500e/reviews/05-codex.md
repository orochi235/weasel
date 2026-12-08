## Sheet remounts the title and inline controls when row controls appear or disappear
- where: packages/ui/src/components/MotifFrame/motifs/sheet.tsx:27 (sheet)
- scenario: Focus the uncontrolled input in `inline` on a titled sheet, then show an `actions` button when an asynchronous operation finishes. The heading moves from a direct child to the inside of a new div, so React replaces the input and loses its focus and typed value. Adding a neighboring action should preserve the input.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: conditional heading parent
- confidence: sure

## Decorative rules are exposed as separators and as invalid heading children
- where: packages/ui/src/components/MotifFrame/motifs/rule.tsx:26 (rule)
- scenario: Render a default titled PropertyGroup and navigate its contents with assistive technology. The title's two decorative lines are semantic horizontal rules, which introduce separators inside the heading. The lines should be visual decoration without separator semantics, and heading children should be phrasing content.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/rule.module.css
- size: function
- cause: semantic hr used for decoration
- confidence: sure

## Empty React node collections create phantom titled frames
- where: packages/ui/src/components/MotifFrame/root.ts:21 (drawn)
- scenario: A caller supplies `title={selectedItems.map(item => item.name)}` with nothing selected, or supplies only an empty mapped `actions` list. React draws no title or actions, but the helper treats the arrays as present. An empty title emits an empty heading and a group labelled by an empty span, and an empty actions list by itself emits an empty heading row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: presence check ignores React node collections
- confidence: sure

## Rule remounts the heading and its controls when a leading or trailing slot changes
- where: packages/ui/src/components/MotifFrame/motifs/rule.tsx:38 (rule)
- scenario: Focus a collapsible PropertyGroup's disclosure, then let an asynchronous update add its first `actions` control. Inserting `headRow` changes the heading's parent, so React destroys the focused disclosure and keyboard focus is lost. The disclosure should remain focused when its neighbor appears.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/rule.module.css
- size: function
- cause: conditional heading parent
- confidence: sure

## Tinted stereo and tab headers paint the disclosure glyph in the header's own background color
- where: packages/ui/src/components/MotifFrame/motifs/stereo.module.css:35 (.bar), packages/ui/src/components/MotifFrame/motifs/tab.module.css:26 (.label)
- scenario: Give a collapsible PropertyGroup a saturated tint and `stereo()` or `tab()`. The header background takes the tint via `--_edge`, and the Disclosure glyph falls back to `--wzl-accent`, which MotifFrame also sets to that tint. The resting glyph disappears into the header even though the title has contrasting ink. The glyph should remain visible against the header.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: accent-filled header does not set its disclosure ink
- confidence: sure

## Stereo reverses physical left and right if direction comes from CSS
- where: packages/ui/src/components/MotifFrame/motifs/stereo.module.css:19 (.stereo[data-side='left']:dir(rtl))
- scenario: Under an ancestor with CSS `direction: rtl` and no HTML `dir`, a left stereo bar lands on the right and a right bar lands on the left. The flex row follows CSS direction, but `:dir(rtl)` follows HTML directionality. The side options name physical edges, regardless of how RTL was set.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: selector and layout use different direction sources
- confidence: sure

## The documented start of an RTL stereo side bar is reversed
- where: packages/ui/src/components/MotifFrame/motifs/stereo.tsx:10 (StereoParams)
- scenario: Under `dir="rtl"`, request `stereo({ side: 'left', labelAlign: 'start' })` based on the documented bottom position. The sideways-lr flex axis reverses with RTL, so the label starts at the top. The right side similarly starts at the bottom. The public documentation should state that those physical positions describe LTR.
- evidence: read
- severity: low
- fix:
- size: line
- cause: LTR-specific coordinates documented as unconditional
- confidence: sure

## Horizontal stereo headers let ordinary long titles spill out of narrow panels
- where: packages/ui/src/components/MotifFrame/motifs/stereo.module.css:48 (.bar)
- scenario: Put a top stereo bar titled “Advanced audio output configuration” in a 180px sidebar. The bar prevents wrapping and the label keeps its min-content width, so the text extends past the border. The title should fit by wrapping or clipping within the bar.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: nowrap without an overflow strategy
- confidence: sure

## A long unbreakable tab title spills out of its colored tab
- where: packages/ui/src/components/MotifFrame/motifs/tab.module.css:41 (.text)
- scenario: A 180px panel uses a generated identifier or filename as its tab title. The colored label is capped at the row width, but the text flex item keeps its minimum content width and spills past the tab, where its ink might be unreadable. The tab should contain or truncate its text.
- evidence: read
- severity: low
- fix:
- size: line
- cause: text flex item cannot shrink below an unbroken word
- confidence: sure

## Gradient and striped titlebars invalidate their muted foreground
- where: packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:26 (.strip)
- scenario: Put a control using `color: var(--wzl-fg-muted)`, such as a ResetControl, in a titlebar under the Win9x theme. Its strip is a linear gradient, so the substituted color-mix contains an image where a color is required and the control loses its muted foreground declaration. A supported gradient or stripe should still produce valid strip ink for muted controls.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: background image token reused as a color-mix operand
- confidence: sure

## A centered titlebar title moves off center when controls are present
- where: packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:47 (.mid)
- scenario: In the Platinum theme, add a trailing Close action to a titlebar with no leading control. The title is centered in the remaining middle area and shifts left by half the space consumed by the action and gap. A titlebar configured to center its title should keep it centered along the strip while space permits.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/titlebar.tsx
- size: design
- cause: center alignment is relative to the leftover flex column
- confidence: sure

## The keyboard-only panel disclosure detaches from a titlebar header
- where: packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:19 (.strip)
- scenario: Render a PropertyPanel with `motif={titlebar()}` and `twisty="folded"`, then tab to the disclosure while the panel is open. The quiet trailing disclosure is absolutely positioned, but the strip establishes no containing block. It becomes visible at the end and vertical center of a positioned ancestor or of the initial containing block. It should appear at the end of its own header, as it does in a sheet.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/stereo.module.css, packages/ui/src/components/MotifFrame/motifs/tab.module.css, packages/ui/src/components/MotifFrame/motifs/well.module.css
- size: line
- cause: alternative heading containers omit the disclosure's positioning anchor
- confidence: sure

## A well's inline control hugs the title instead of sitting at the far end
- where: packages/ui/src/components/MotifFrame/motifs/well.module.css:41 (.title)
- scenario: Put a checkbox in the inline slot of a wide well with a short title, as a Preferences group can do. The title box expands, but its children are packed at the start with a fixed gap, leaving the checkbox directly beside the title. The stylesheet describes the inline control as sitting at the far end of the heading.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/well.tsx
- size: function
- cause: flex growth assigned to the heading but no alignment assigned to its inline slot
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

<!-- done: 13 findings, files read: 13 -->

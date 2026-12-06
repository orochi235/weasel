## Adding or removing named motifs remounts every descendant
- where: packages/ui/src/components/MotifFrame/MotifFrame.tsx:46 (DefaultMotif)
- scenario: Render a frame with a stateful input under DefaultMotif and then supply a named motif map after loading theme settings → the input loses its local state and focus even if its frame never requests a named motif. The same subtree should stay mounted as context values change.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: conditional provider changes the element tree
- confidence: sure

## A disabled standalone frame still accepts input in its body
- where: packages/ui/src/components/MotifFrame/MotifFrame.tsx:106 (MotifFrame)
- scenario: Render MotifFrame with disabled, a text input in children, and a re-enable button in actions → the text input can still receive focus and edits. The disabled contract holds the body while leaving the heading controls usable. PropertyGroup supplies its own holdScope, but a standalone frame passes children straight through.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: disabled only changes title and root presentation
- confidence: sure

## Edge ink can resolve to nearly the same gray as the fill
- where: packages/ui/src/components/MotifFrame/MotifFrame.module.css:17 (:where(.frame))
- scenario: Render a 100% plaque with a tint of oklch(56.35% 0 0) → the title gets oklch(50% 0 0) and contrast is about 1.31:1. The declaration promises a black-or-white choice with 4.5:1 contrast. Even outside the gray transition, a saturated tint such as #008f00 selects white at about 4.3:1 although black clears 4.5:1.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: continuous OKLCH lightness ramp substitutes for a relative-luminance contrast decision
- confidence: sure

## Translucent fills also make the plaque's text translucent
- where: packages/ui/src/components/MotifFrame/MotifFrame.module.css:17 (:where(.frame))
- scenario: Render a plaque with its default mix and a transparent CSS tint → the fill is transparent and the title vanishes because the relative oklch() inherits the source alpha when none is specified. The foreground should remain visible over the surface showing through the fill.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/plaque.module.css
- size: design
- cause: relative foreground color inherits fill alpha and ignores the backdrop
- confidence: sure

## An empty list of title fragments creates an unnamed group
- where: packages/ui/src/components/MotifFrame/MotifFrame.tsx:100 (MotifFrame)
- scenario: Pass title={labels.map(...)} after filtering the labels down to an empty array → the default rule draws an empty heading and the frame acquires a group role pointing at an empty title span. An untitled frame should omit both the heading and its group labelling.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/root.ts
- size: function
- cause: drawable-content check treats empty arrays as visible title content
- confidence: sure

## The divider ignores tint on both its title and rule
- where: packages/ui/src/components/MotifFrame/motifs/divider.module.css:8 (.title)
- scenario: Give two default Subpanels distinct explicit tints → the headings and rules remain the same color even though Subpanel documents that tint colors both. The title and rule read only --_s-title-color and --_s-border-color, neither of which the tint rule sets.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: divider paint bypasses the resolved tint
- confidence: sure

## A long divider title pushes its actions outside a narrow panel
- where: packages/ui/src/components/MotifFrame/motifs/divider.module.css:19 (.heading)
- scenario: Put a divider titled "Advanced rendering and performance settings" with a Reset action in a 240px sidebar → the heading retains its full intrinsic width and the rule shrinks before the action overflows. The title should wrap in the available space and leave the action accessible.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: divider heading is a non-shrinking flex item
- confidence: sure

## The divider announces its decorative line between a heading and its actions
- where: packages/ui/src/components/MotifFrame/motifs/divider.tsx:32 (divider)
- scenario: Navigate a divider frame with a title and a Clear action using a screen reader → a separator appears between these parts of the same header. The painted line visually extends the heading and should not announce a separate content boundary.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: decorative stroke uses a semantic separator
- confidence: sure

## A custom rule twisty can overlap the rule and leading control
- where: packages/ui/src/components/MotifFrame/motifs/rule.module.css:78 (.twisty)
- scenario: Pass a 64px-wide disclosure button labelled "Expand" as the twisty, with a 24px disclosure target token → the leading rule stops for a 24px control while the absolutely positioned button occupies 64px. The line runs under the button, which can also overlap a leading handle in a tight layout. The header should reserve space for the rendered control.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/rule.tsx
- size: design
- cause: rule clearance uses a theme token instead of the rendered twisty width
- confidence: likely

## Plaque drops emphasis inherited from the surrounding frame
- where: packages/ui/src/components/MotifFrame/motifs/plaque.tsx:34 (plaque)
- scenario: Nest a plaque without explicit emphasis inside a frame with emphasis="low" and put a ghost button in the plaque → the button uses the normal foreground because the plaque resets the inherited emphasis token and emphasisStyle can only restore an emphasis set directly on the plaque. The inherited low emphasis should still apply using the plaque's colors.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/plaque.module.css, packages/ui/src/components/MotifFrame/root.ts, packages/ui/src/components/appearance.ts
- size: design
- cause: redraw discards inherited emphasis without carrying forward its level
- confidence: sure

## Plaque ignores the title weight supplied by the frame kind and stance
- where: packages/ui/src/components/MotifFrame/motifs/plaque.module.css:41 (.head)
- scenario: Set --wzl-panel-title-weight to 400 and switch a PropertyPanel from sheet() to plaque() → the intended weight is replaced by the bold token while the panel's font family and size are retained. DefaultMotif documents that the panel keeps its title type in any motif.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: plaque hardcodes weight instead of reading the title slot
- confidence: sure

## Plaque's subtle text falls below normal-text contrast on midtone fills
- where: packages/ui/src/components/MotifFrame/motifs/plaque.module.css:21 (.content)
- scenario: Put a PropertyGroup description on a plaque tinted oklch(57% 0 0) → the title's solid black clears 4.5:1, but the note uses --wzl-fg-subtle, which mixes 40% of the fill back in and yields about 3.8:1. The text needs a contrasting foreground even when the base ink choice is correct.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: fixed tint blend erodes contrast without measuring the result
- confidence: sure

## Files read

packages/ui/src/components/MotifFrame/MotifFrame.module.css
packages/ui/src/components/MotifFrame/MotifFrame.stories.module.css
packages/ui/src/components/MotifFrame/MotifFrame.stories.tsx
packages/ui/src/components/MotifFrame/MotifFrame.tsx
packages/ui/src/components/MotifFrame/index.ts
packages/ui/src/components/MotifFrame/motifs/divider.module.css
packages/ui/src/components/MotifFrame/motifs/divider.tsx
packages/ui/src/components/MotifFrame/motifs/index.ts
packages/ui/src/components/MotifFrame/motifs/notch.module.css
packages/ui/src/components/MotifFrame/motifs/notch.tsx
packages/ui/src/components/MotifFrame/motifs/plaque.module.css
packages/ui/src/components/MotifFrame/motifs/plaque.tsx
packages/ui/src/components/MotifFrame/motifs/rule.module.css
<!-- done: 12 findings, files read: 13 -->

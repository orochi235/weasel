## Adding or removing a named motif map remounts every child
- where: packages/ui/src/components/MotifFrame/MotifFrame.tsx:46 (DefaultMotif)
- scenario: Type into an uncontrolled input under DefaultMotif, then enable a feature that changes named from undefined to an object while leaving the input's chosen motif unchanged. React replaces the provider at the root of this subtree and remounts the input, erasing its value and focus. Updating the motif lookup should preserve the input.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: conditional provider changes subtree identity
- confidence: sure

## A standalone disabled frame leaves its body controls enabled
- where: packages/ui/src/components/MotifFrame/MotifFrame.tsx:101 (MotifFrame)
- scenario: Render a disabled default MotifFrame with a native button in children and a separate re-enable button in actions. The body button remains tabbable and fires its click handler because the frame only marks its root and dims its title. The body should take no input while the header action stays usable.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: disabled state never reaches the body
- confidence: sure

## A long divider title pushes the heading controls outside the frame
- where: packages/ui/src/components/MotifFrame/motifs/divider.module.css:18 (.heading)
- scenario: In a narrow inspector, use a divider with a multiword title and an actions button. The heading's flex basis is its unwrapped width and its shrink factor is zero. After the rule runs out of room, the actions still overflow even though the title could wrap within the available space.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: title flex item cannot shrink
- confidence: likely

## The rule motif can overlap an adjacent action with a custom twisty
- where: packages/ui/src/components/MotifFrame/motifs/rule.module.css:72 (.title trailing rule)
- scenario: Give a narrow rule frame a trailing twisty that is a text button labeled "Expand details" and an adjacent Remove action. The trailing rule reserves only the standard disclosure target width while the custom button is positioned out of flow. Once the trailing rule shrinks to its minimum, the wider button can cover the adjacent action. The heading should reserve the actual button width.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: rule margin substitutes for in-flow twisty sizing
- confidence: likely

## Divider tint leaves both the title and its rule unchanged
- where: packages/ui/src/components/MotifFrame/motifs/divider.module.css:9 (.title)
- scenario: Pass tint={0} and then tint={1} to a default Subpanel with a title and no grade, stance, or emphasis. The two tints change the accent tokens for descendants, but the title and rule still use the same default slot colors. Subpanel documents that tint colors its title and rule.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: title and rule read slots independent of tint
- confidence: sure

## Plaque titles ignore the frame's configured title weight
- where: packages/ui/src/components/MotifFrame/motifs/plaque.module.css:41 (.head)
- scenario: Set a theme's panel title weight to light and render a PropertyPanel with plaque(). Its title is bold regardless of the panel's weight token, even though a panel is documented to keep its title typography across motifs.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: fixed bold token bypasses title weight slot
- confidence: sure

## A plaque drops the emphasis inherited from its enclosing frame
- where: packages/ui/src/components/MotifFrame/motifs/plaque.module.css:18 (.content)
- scenario: Put a plaque with no emphasis of its own inside a frame with emphasis="low", and render a ghost Button in the plaque. The plaque clears the inherited emphasis and the button uses the normal foreground. Low emphasis should cascade and resolve against the plaque's own palette.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/plaque.tsx, packages/ui/src/components/appearance.ts
- size: design
- cause: palette boundary discards the inherited emphasis setting
- confidence: sure

## The edge ink can choose black when only white meets 4.5:1
- where: packages/ui/src/components/MotifFrame/MotifFrame.module.css:17 (:where(.frame))
- scenario: Render a default-mix plaque with tint set to opaque #e00000. Its OKLCH lightness is about 0.569, so the ink rule selects black. The fill's relative luminance is about 0.158, giving black about 4.17:1 and white about 5.04:1. The title should use white to meet the stated 4.5:1 threshold.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: OKLCH lightness threshold substitutes for relative luminance
- confidence: sure

## A translucent plaque tint also makes its ink translucent
- where: packages/ui/src/components/MotifFrame/MotifFrame.module.css:17 (:where(.frame))
- scenario: Give plaque() a 25%-opaque black tint over a black surface. The fill stays black, but the relative oklch() ink inherits the fill's alpha and produces 25%-opaque white, which lands near #404040 over black. The plaque should draw opaque white for the title on this background.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: relative color inherits source alpha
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

<!-- done: 9 findings, files read: 13 -->

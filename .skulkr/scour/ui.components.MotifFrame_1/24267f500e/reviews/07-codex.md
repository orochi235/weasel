## Buttons on tinted heading bars can lose their visible keyboard focus indicator
- where: packages/ui/src/components/MotifFrame/motifs/ink.module.css:4 (.inked)
- scenario: Put the Heading Parts story's ghost button on a top stereo bar and use a saturated tint in a theme with a light foreground. The label and button text switch to the bar's contrast ink, but the button's keyboard outline still uses the frame's tint mixed with the theme foreground. That outline can be nearly the same color as the bar, where it should use a color that contrasts with the bar.
- evidence: read
- severity: medium
- size: line
- cause: focus-ring token left outside the local ink scope
- confidence: sure

## A rule group inside a plaque can paint unreadable input text
- where: packages/ui/src/components/MotifFrame/MotifFrame.module.css:32 (input surface override)
- scenario: In dark mode put a default PropertyGroup containing a framed PropertyField inside a light-tinted plaque. The plaque sets black foreground and a light local input surface. The nested rule frame keeps the black foreground and its sunken fill comes from the plaque, but its input-surface override restores the global dark surface. The field paints black text on that dark surface instead of using a surface that works with its inherited foreground.
- evidence: read
- severity: medium
- size: function
- cause: nested input surface resolves against the outer theme instead of the local palette
- confidence: sure

## Switching a PropertyPanel to plaque drops its action width and alignment
- where: packages/ui/src/components/MotifFrame/motifs/plaque.tsx:46 (plaque render)
- scenario: Set a PropertyPanel's documented action basis to a fixed width and its action alignment to baseline for a text action. With the default sheet the action area reserves the width and aligns with the title. Change the panel motif to plaque and the action becomes an ordinary child in a center-aligned row, so the reserved width and baseline alignment both disappear.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/plaque.module.css
- size: function
- cause: bare action slot bypasses panel action layout hooks
- confidence: sure

## An accent-relative tint can resolve to the frame's stance accent instead of the inherited accent
- where: packages/ui/src/components/MotifFrame/MotifFrame.module.css:227 (stance accent recolor)
- scenario: Under a blue accent, use a frame with a tint that references the accent and a confirm stance whose accent hook is green. useAppearance marks the tint as accent-relative so it should keep the inherited accent. Only the explicit-tint recolor rule checks that marker. The stance rule still writes green to the frame's own accent, so the tint reference resolves to green on the same element, and descendants also receive green.
- evidence: read
- severity: medium
- fix: packages/ui/scripts/stanceCss.ts
- size: line
- cause: stance recolor ignores the accent-relative tint guard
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
packages/ui/src/components/MotifFrame/motifs/ink.module.css
packages/ui/src/components/MotifFrame/motifs/notch.module.css
packages/ui/src/components/MotifFrame/motifs/notch.tsx
packages/ui/src/components/MotifFrame/motifs/plaque.module.css
packages/ui/src/components/MotifFrame/motifs/plaque.tsx
packages/ui/src/components/MotifFrame/motifs/rule.module.css

<!-- done: 4 findings, files read: 14 -->
